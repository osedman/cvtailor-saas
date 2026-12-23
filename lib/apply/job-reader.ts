/**
 * Reading a job for the Apply Pack (PRD FR-A1–A5, 18 Dec 2026).
 *
 * Only what job sites publish for reuse, in this order:
 *   1. The job board's own public API — Greenhouse, Lever, Ashby,
 *      SmartRecruiters, Workable. These exist so third parties can show the
 *      jobs, and Greenhouse's also returns the application questions.
 *   2. Any other page: the schema.org JobPosting data it publishes for search
 *      engines, fetched only where robots.txt lets a general crawler read it.
 *   3. Otherwise: ask the candidate to paste the description.
 *
 * NEVER FETCHED: LinkedIn, Indeed, Glassdoor. Their terms forbid automated
 * access, and CLAUDE.md says we don't ship what they forbid. The answer for
 * those links is "paste the description", with the reason in one line.
 *
 * Outbound fetches go only to public addresses (no SSRF into our own network),
 * time out at 10 s each, and never follow a redirect to a blocked host.
 */

import { hasOnlyPublicAddresses } from "@/lib/course-validation"
import { normalizeJobUrl } from "@/lib/job-url"

export type ReadSource = "board_api" | "jobposting" | "pasted"

export interface JobQuestion {
  label: string
  required: boolean
  /** short_text, long_text, yes_no, select, file, other */
  kind: string
}

export interface ReadJob {
  source: ReadSource
  board: string | null
  title: string
  company: string
  location: string
  description: string
  questions: JobQuestion[]
  applyUrl: string | null
}

export type ReadOutcome =
  | { ok: true; job: ReadJob }
  | { ok: false; reason: "blocked_site" | "invalid_url" | "not_readable"; message: string }

const TIMEOUT_MS = 10_000

/** Hosts whose terms forbid automated access. Matched on the registrable end. */
const BLOCKED = ["linkedin.com", "lnkd.in", "indeed.com", "indeed.co.uk", "glassdoor.com", "glassdoor.co.uk"]

export function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase()
  return BLOCKED.some((b) => h === b || h.endsWith(`.${b}`)) || /(^|\.)indeed\.[a-z.]+$/.test(h)
}

/** HTML to readable text: block ends become newlines, tags go, entities decode. */
export function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|ul|ol)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

/** Greenhouse escapes its HTML once more inside JSON. */
function decodeEntities(s: string): string {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
}

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>

async function getJson(fetcher: Fetcher, url: string): Promise<unknown | null> {
  try {
    const res = await fetcher(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

type Board =
  | { board: "greenhouse"; org: string; id: string }
  | { board: "lever"; org: string; id: string }
  | { board: "ashby"; org: string; id: string }
  | { board: "smartrecruiters"; org: string; id: string }
  | { board: "workable"; org: string; id: string }

/** Which public job board a link belongs to, and its org and job id. */
export function detectBoard(url: URL): Board | null {
  const host = url.hostname.toLowerCase()
  const parts = url.pathname.split("/").filter(Boolean)
  if (host === "boards.greenhouse.io" || host === "job-boards.greenhouse.io" || host === "job-boards.eu.greenhouse.io") {
    // /{org}/jobs/{id}
    const i = parts.indexOf("jobs")
    if (i === 1 && /^\d+$/.test(parts[2] ?? "")) return { board: "greenhouse", org: parts[0], id: parts[2] }
    const gh = url.searchParams.get("gh_jid")
    if (gh && parts[0] && /^\d+$/.test(gh)) return { board: "greenhouse", org: parts[0], id: gh }
    return null
  }
  if (host === "jobs.lever.co" || host === "jobs.eu.lever.co") {
    if (parts.length >= 2 && /^[0-9a-f-]{36}$/i.test(parts[1])) return { board: "lever", org: parts[0], id: parts[1] }
    return null
  }
  if (host === "jobs.ashbyhq.com") {
    if (parts.length >= 2 && /^[0-9a-f-]{36}$/i.test(parts[1])) return { board: "ashby", org: parts[0], id: parts[1] }
    return null
  }
  if (host === "jobs.smartrecruiters.com") {
    const m = (parts[1] ?? "").match(/^(\d+)/)
    if (parts[0] && m) return { board: "smartrecruiters", org: parts[0], id: m[1] }
    return null
  }
  if (host === "apply.workable.com") {
    const j = parts.indexOf("j")
    if (j === 1 && parts[2]) return { board: "workable", org: parts[0], id: parts[2] }
    return null
  }
  return null
}

const str = (v: unknown): string => (typeof v === "string" ? v : "")

function greenhouseKind(type: string): string {
  if (type === "input_text") return "short_text"
  if (type === "textarea") return "long_text"
  if (type === "input_file") return "file"
  if (type === "multi_value_single_select" || type === "multi_value_multi_select") return "select"
  return "other"
}

async function readBoard(fetcher: Fetcher, b: Board, original: URL): Promise<ReadJob | null> {
  const org = encodeURIComponent(b.org)
  const id = encodeURIComponent(b.id)
  switch (b.board) {
    case "greenhouse": {
      const d = (await getJson(fetcher, `https://boards-api.greenhouse.io/v1/boards/${org}/jobs/${id}?questions=true`)) as Record<string, unknown> | null
      if (!d || !str(d.title)) return null
      const questions = (Array.isArray(d.questions) ? d.questions : []).map((q) => {
        const qq = q as { label?: unknown; required?: unknown; fields?: Array<{ type?: unknown }> }
        return { label: str(qq.label), required: qq.required === true, kind: greenhouseKind(str(qq.fields?.[0]?.type)) }
      }).filter((q) => q.label)
      return {
        source: "board_api", board: "greenhouse",
        title: str(d.title),
        company: str((d as { company_name?: unknown }).company_name) || b.org,
        location: str((d.location as { name?: unknown } | undefined)?.name),
        description: htmlToText(decodeEntities(str(d.content))),
        questions,
        applyUrl: str(d.absolute_url) || original.toString(),
      }
    }
    case "lever": {
      const d = (await getJson(fetcher, `https://api.lever.co/v0/postings/${org}/${id}`)) as Record<string, unknown> | null
      if (!d || !str(d.text)) return null
      const lists = (Array.isArray(d.lists) ? d.lists : []) as Array<{ text?: unknown; content?: unknown }>
      const body = [str(d.descriptionPlain), ...lists.map((l) => `${str(l.text)}\n${htmlToText(str(l.content))}`), str(d.additionalPlain)]
        .filter(Boolean).join("\n\n")
      return {
        source: "board_api", board: "lever",
        title: str(d.text), company: b.org,
        location: str((d.categories as { location?: unknown } | undefined)?.location),
        description: body.trim(), questions: [],
        applyUrl: str(d.applyUrl) || str(d.hostedUrl) || original.toString(),
      }
    }
    case "ashby": {
      const d = (await getJson(fetcher, `https://api.ashbyhq.com/posting-api/job-board/${org}`)) as { jobs?: Array<Record<string, unknown>> } | null
      const job = d?.jobs?.find((j) => str(j.id) === b.id)
      if (!job) return null
      return {
        source: "board_api", board: "ashby",
        title: str(job.title), company: b.org, location: str(job.location),
        description: str(job.descriptionPlain) || htmlToText(str(job.descriptionHtml)),
        questions: [], applyUrl: str(job.applyUrl) || str(job.jobUrl) || original.toString(),
      }
    }
    case "smartrecruiters": {
      const d = (await getJson(fetcher, `https://api.smartrecruiters.com/v1/companies/${org}/postings/${id}`)) as Record<string, unknown> | null
      if (!d || !str(d.name)) return null
      const sections = ((d.jobAd as { sections?: Record<string, { title?: unknown; text?: unknown }> } | undefined)?.sections) ?? {}
      const body = Object.values(sections).map((sec) => `${str(sec.title)}\n${htmlToText(str(sec.text))}`).join("\n\n")
      const loc = d.location as { city?: unknown; country?: unknown } | undefined
      return {
        source: "board_api", board: "smartrecruiters",
        title: str(d.name), company: str((d.company as { name?: unknown } | undefined)?.name) || b.org,
        location: [str(loc?.city), str(loc?.country).toUpperCase()].filter(Boolean).join(", "),
        description: body.trim(), questions: [], applyUrl: original.toString(),
      }
    }
    case "workable": {
      const d = (await getJson(fetcher, `https://apply.workable.com/api/v1/widget/accounts/${org}?details=true`)) as { name?: unknown; jobs?: Array<Record<string, unknown>> } | null
      const job = d?.jobs?.find((j) => str(j.shortcode) === b.id)
      if (!job) return null
      return {
        source: "board_api", board: "workable",
        title: str(job.title), company: str(d?.name) || b.org,
        location: [str(job.city), str(job.country)].filter(Boolean).join(", "),
        description: htmlToText(`${str(job.description)}\n${str(job.requirements)}`),
        questions: [], applyUrl: str(job.application_url) || original.toString(),
      }
    }
  }
}

/**
 * robots.txt says a general crawler (User-agent: *) may read this path.
 * A missing robots.txt allows; one we cannot read refuses. Deliberately
 * simple: the longest matching Allow/Disallow under `*` wins.
 */
export function robotsAllows(robots: string, path: string): boolean {
  let inStar = false
  let best: { len: number; allow: boolean } = { len: -1, allow: true }
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim()
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/)
    if (!m) continue
    const key = m[1].toLowerCase()
    const val = m[2].trim()
    if (key === "user-agent") { inStar = val === "*"; continue }
    if (!inStar || (key !== "allow" && key !== "disallow")) continue
    if (!val) continue
    if (path.startsWith(val) && val.length > best.len) best = { len: val.length, allow: key === "allow" }
  }
  return best.allow
}

/** The first schema.org JobPosting in the page's JSON-LD, or null. */
export function extractJobPosting(html: string): Record<string, unknown> | null {
  const blocks = html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) ?? []
  for (const block of blocks) {
    const body = block.replace(/^<script[^>]*>/i, "").replace(/<\/script>$/i, "")
    let parsed: unknown
    try { parsed = JSON.parse(body) } catch { continue }
    const queue: unknown[] = [parsed]
    while (queue.length) {
      const item = queue.shift()
      if (Array.isArray(item)) { queue.push(...item); continue }
      if (!item || typeof item !== "object") continue
      const obj = item as Record<string, unknown>
      const type = obj["@type"]
      if (type === "JobPosting" || (Array.isArray(type) && type.includes("JobPosting"))) return obj
      if (Array.isArray(obj["@graph"])) queue.push(...(obj["@graph"] as unknown[]))
    }
  }
  return null
}

async function readJobPosting(fetcher: Fetcher, url: URL, checkHost: (h: string) => Promise<boolean>): Promise<ReadJob | null> {
  if (!(await checkHost(url.hostname))) return null
  try {
    const robotsRes = await fetcher(`${url.origin}/robots.txt`, { signal: AbortSignal.timeout(TIMEOUT_MS), redirect: "manual" })
    if (robotsRes.status >= 500) return null
    if (robotsRes.ok && !robotsAllows(await robotsRes.text(), url.pathname)) return null
    const res = await fetcher(url.toString(), { headers: { Accept: "text/html" }, signal: AbortSignal.timeout(TIMEOUT_MS), redirect: "manual" })
    if (!res.ok) return null
    const posting = extractJobPosting(await res.text())
    if (!posting || !str(posting.title)) return null
    const org = posting.hiringOrganization as { name?: unknown } | undefined
    const place = (Array.isArray(posting.jobLocation) ? posting.jobLocation[0] : posting.jobLocation) as
      | { address?: { addressLocality?: unknown; addressCountry?: unknown } } | undefined
    return {
      source: "jobposting", board: null,
      title: str(posting.title), company: str(org?.name),
      location: [str(place?.address?.addressLocality), str(place?.address?.addressCountry)].filter(Boolean).join(", "),
      description: htmlToText(str(posting.description)), questions: [],
      applyUrl: str(posting.url) || url.toString(),
    }
  } catch {
    return null
  }
}

/** A pasted description, as a job with only the text Tailr was given. */
export function pastedJob(text: string): ReadJob {
  return { source: "pasted", board: null, title: "", company: "", location: "", description: text.trim(), questions: [], applyUrl: null }
}

/** Read one job link. Never throws; every failure says what the candidate should do. */
export async function readJobLink(
  raw: string,
  deps: { fetcher?: Fetcher; checkHost?: (hostname: string) => Promise<boolean> } = {}
): Promise<ReadOutcome> {
  const fetcher = deps.fetcher ?? fetch
  const checkHost = deps.checkHost ?? hasOnlyPublicAddresses
  const url = normalizeJobUrl(raw)
  if (!url) return { ok: false, reason: "invalid_url", message: "That doesn't look like a link. Paste the job description instead." }
  if (isBlockedHost(url.hostname)) {
    return { ok: false, reason: "blocked_site", message: "This site's terms don't allow us to read its pages. Paste the job description instead; it takes the same time." }
  }
  const board = detectBoard(url)
  const job = board ? await readBoard(fetcher, board, url) : await readJobPosting(fetcher, url, checkHost)
  if (job && job.description.length >= 80) return { ok: true, job }
  return { ok: false, reason: "not_readable", message: "We couldn't read this page. Paste the job description instead." }
}
