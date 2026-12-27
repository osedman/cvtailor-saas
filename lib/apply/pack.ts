/**
 * The Apply Pack's own rules, kept out of the routes so they can be tested
 * without a database (PRD FR-A6, FR-B3, FR-C2, FR-C4, FR-F, FR-G).
 *
 * Nothing here talks to the network or to Supabase.
 */

import type { ApplyProfile, FactKey, PackAnswer } from "./answers"
import type { JobQuestion, ReadJob } from "./job-reader"

/** The same link within this many days reopens its pack (FR-A6). */
export const PACK_WINDOW_DAYS = 30
export const MAX_PASTED_QUESTIONS = 20
export const MAX_ANSWER_CHARS = 6_000
export const MIN_JOB_TEXT = 80
export const MAX_JOB_TEXT = 20_000

export type LongForm = "Workday" | "iCIMS" | "Taleo" | "SuccessFactors"

/** Long forms behind a sign-in, recognised from the apply link (FR-G3). */
export function longFormFamily(link: string | null | undefined): LongForm | null {
  if (!link) return null
  let host: string
  try {
    host = new URL(/^[a-z][a-z0-9+.-]*:/i.test(link) ? link : `https://${link}`).hostname.toLowerCase()
  } catch {
    return null
  }
  const ends = (d: string) => host === d || host.endsWith(`.${d}`)
  if (ends("myworkdayjobs.com") || ends("myworkdaysite.com") || ends("workday.com")) return "Workday"
  if (ends("icims.com")) return "iCIMS"
  if (ends("taleo.net")) return "Taleo"
  if (ends("successfactors.com") || ends("successfactors.eu") || ends("sapsf.com") || ends("sapsf.eu")) return "SuccessFactors"
  return null
}

function filePart(s: string, maxWords: number): string {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .slice(0, maxWords)
    .join("-")
}

/** "Firstname-Lastname-Company-Role.pdf" (FR-B3). Missing parts are left out. */
export function cvFileName(name: string, company: string, role: string, ext: "pdf" | "docx"): string {
  const parts = [filePart(name, 4), filePart(company, 3), filePart(role, 5)].filter(Boolean)
  return `${parts.length ? parts.join("-") : "CV"}.${ext}`
}

const questionKey = (s: string) => s.toLowerCase().replace(/\W+/g, " ").trim()

/**
 * The questions a candidate pasted from the form (FR-G2): one per line, with
 * bullets and numbering removed, de-duplicated against what the pack has.
 */
export function parsePastedQuestions(text: string, existing: JobQuestion[] = []): JobQuestion[] {
  const seen = new Set(existing.map((q) => questionKey(q.label)))
  const out: JobQuestion[] = []
  for (const raw of text.split(/\r?\n/)) {
    const label = raw
      .replace(/^\s*(?:[-*•·▪◦]+|\(?\d{1,2}[.):]|\(?[a-z][.)])\s+/i, "")
      .replace(/\s*\*+\s*$/, "")
      .replace(/\s+/g, " ")
      .trim()
    if (label.length < 8 || label.length > 500) continue
    const key = questionKey(label)
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push({ label, required: false, kind: "long_text" })
    if (out.length >= MAX_PASTED_QUESTIONS) break
  }
  return out
}

/**
 * Add newly drafted answers to a pack without disturbing what is there: an
 * existing answer (and any edit the candidate made to it) always wins.
 */
export function mergeAnswers(existing: PackAnswer[], added: PackAnswer[]): PackAnswer[] {
  const out = [...existing]
  const ids = new Set(existing.map((a) => a.id))
  const facts = new Set(existing.filter((a) => a.kind === "fact" && a.key).map((a) => a.key as FactKey))
  const questions = new Set(existing.map((a) => questionKey(a.question)))
  let n = existing.length
  for (const a of added) {
    if (a.kind === "fact" && a.key && facts.has(a.key)) continue
    const key = questionKey(a.question)
    if (questions.has(key)) continue
    let id = `p${n++}`
    while (ids.has(id)) id = `p${n++}`
    ids.add(id)
    questions.add(key)
    if (a.kind === "fact" && a.key) facts.add(a.key)
    out.push({ ...a, id })
  }
  return out
}

export type EditOutcome =
  | { ok: true; answers: PackAnswer[]; answer: PackAnswer }
  | { ok: false; reason: "not_found" | "never_stored" | "too_long" }

/**
 * The candidate's own edit to one answer. Equal-opportunity answers are never
 * stored, edited or not (FR-C4). An edited answer is the candidate's words, so
 * it no longer claims CV sources.
 */
export function editAnswer(answers: PackAnswer[], id: string, text: string): EditOutcome {
  const i = answers.findIndex((a) => a.id === id)
  if (i < 0) return { ok: false, reason: "not_found" }
  const current = answers[i]
  if (current.kind === "eo") return { ok: false, reason: "never_stored" }
  if (text.length > MAX_ANSWER_CHARS) return { ok: false, reason: "too_long" }
  const answer = text.trim()
  const count = answer ? answer.split(/\s+/).length : 0
  const next: PackAnswer = {
    ...current,
    answer,
    edited: true,
    sources: [],
    state: answer ? "ready" : current.kind === "fact" ? "need" : "dropped",
    note: answer
      ? `Edited by you${current.wordLimit ? ` · ${count} of ${current.wordLimit} words` : ""}`
      : current.kind === "fact" ? "Not in your profile yet. Add it once and every pack uses it." : "Write this one yourself.",
  }
  const copy = [...answers]
  copy[i] = next
  return { ok: true, answers: copy, answer: next }
}

/**
 * "This isn't true" on a drafted answer: the answer is removed and the report
 * is kept on the pack so it can be counted (the target is zero). Only an
 * answer Tailr drafted can be reported; a profile fact or the candidate's own
 * edit is theirs to change.
 */
export function flagNotTrue(answers: PackAnswer[], id: string): EditOutcome | { ok: false; reason: "not_drafted" } {
  const i = answers.findIndex((a) => a.id === id)
  if (i < 0) return { ok: false, reason: "not_found" }
  const current = answers[i]
  if (current.kind !== "free" || current.edited || current.state !== "ready" || !current.answer) return { ok: false, reason: "not_drafted" }
  const next: PackAnswer = { ...current, answer: "", sources: [], state: "dropped", flagged: true, note: "Removed, and reported to us. Write this one yourself." }
  const out = [...answers]
  out[i] = next
  return { ok: true, answers: out, answer: next }
}

/** True when the advert itself asks for a cover letter (FR-C6). */
export function asksForCoverLetter(job: { description?: string; questions?: Array<{ label?: string }> } | null | undefined): boolean {
  const re = /\bcover(?:ing)?[\s-]+letter\b/i
  return re.test(job?.description ?? "") || (job?.questions ?? []).some((q) => re.test(q?.label ?? ""))
}

/** A ready pack nobody has applied with is asked about once, from this day on (FR-E3). */
export const NUDGE_AFTER_DAYS = 3

/** Whole days since the pack was made, or null when the nudge isn't due. */
export function nudgeDays(createdAt: string | null | undefined, now: Date = new Date()): number | null {
  if (!createdAt) return null
  const t = new Date(createdAt).getTime()
  if (Number.isNaN(t)) return null
  const days = Math.floor((now.getTime() - t) / 86_400_000)
  return days >= NUDGE_AFTER_DAYS ? days : null
}

/** True when an answer runs past the form's word limit. */
export function overLimit(a: Pick<PackAnswer, "answer" | "wordLimit">): boolean {
  if (!a.wordLimit) return false
  return a.answer.trim().split(/\s+/).filter(Boolean).length > a.wordLimit
}

// ── The Apply profile ────────────────────────────────────────────────────

export interface StoredProfile extends ApplyProfile {
  legal_name?: string
  address?: string
  education?: Array<{ school: string; qualification: string; subject: string; from: string; to: string }>
  languages?: Array<{ language: string; level: string }>
  skills?: string[]
}

const TEXT_FIELDS = ["phone", "notice_period", "relocate", "legal_name", "address", "sponsorship", "over_18", "previously_employed", "heard_from"] as const
const TEXT_MAX: Record<(typeof TEXT_FIELDS)[number], number> = {
  phone: 40, notice_period: 120, relocate: 120, legal_name: 160, address: 400,
  sponsorship: 120, over_18: 40, previously_employed: 120, heard_from: 160,
}
const LINK_KEYS = ["linkedin", "portfolio", "github", "website"] as const
/** The facts whose "confirmed on" date the pack shows beside the answer. */
const CONFIRMABLE: FactKey[] = ["right_to_work", "sponsorship", "notice_period", "salary", "relocate", "over_18", "previously_employed", "heard_from"]

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "")

function httpLink(v: unknown): string {
  const s = str(v, 300)
  if (!s) return ""
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`)
    return (u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".") ? u.toString() : ""
  } catch {
    return ""
  }
}

function wholeAmount(v: unknown): number | undefined {
  const n = typeof v === "string" ? Number(v.replace(/[,\s£$€]/g, "")) : v
  return typeof n === "number" && Number.isFinite(n) && n > 0 && n < 100_000_000 ? Math.round(n) : undefined
}

/**
 * What the profile form sent, reduced to the columns that exist and the
 * shapes they hold. Only the fields present in the body are returned, so a
 * partial save ("save this answer to my profile") leaves the rest alone.
 * Unknown keys, including anything resembling a diversity answer, are dropped:
 * there is no column for them and there never will be (FR-C4).
 */
export function cleanProfile(body: unknown, previous: StoredProfile = {}, now: Date = new Date()): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) return {}
  const b = body as Record<string, unknown>
  const out: Record<string, unknown> = {}

  for (const f of TEXT_FIELDS) if (f in b) out[f] = str(b[f], TEXT_MAX[f])

  if ("links" in b) {
    const src = b.links && typeof b.links === "object" ? (b.links as Record<string, unknown>) : {}
    const links: Record<string, string> = {}
    for (const k of LINK_KEYS) {
      const v = httpLink(src[k])
      if (v) links[k] = v
    }
    out.links = links
  }

  if ("right_to_work" in b) {
    const v = b.right_to_work
    const answer = str(typeof v === "string" ? v : (v as { answer?: unknown } | null)?.answer, 200)
    out.right_to_work = answer ? { answer } : {}
  }

  if ("salary" in b) {
    const s = b.salary && typeof b.salary === "object" ? (b.salary as Record<string, unknown>) : {}
    const min = wholeAmount(s.min)
    let max = wholeAmount(s.max)
    if (min && max && max < min) max = undefined
    const currency = ["GBP", "EUR", "USD"].includes(String(s.currency)) ? String(s.currency) : "GBP"
    const salary: Record<string, unknown> = { currency }
    if (min) salary.min = min
    if (max) salary.max = max
    if (s.ask_each_time === true) salary.ask_each_time = true
    out.salary = min || max || salary.ask_each_time ? salary : {}
  }

  if ("education" in b) {
    out.education = (Array.isArray(b.education) ? b.education : [])
      .slice(0, 8)
      .map((e) => {
        const r = (e && typeof e === "object" ? e : {}) as Record<string, unknown>
        return { school: str(r.school, 160), qualification: str(r.qualification, 160), subject: str(r.subject, 160), from: str(r.from, 20), to: str(r.to, 20) }
      })
      .filter((e) => e.school || e.qualification)
  }

  if ("languages" in b) {
    out.languages = (Array.isArray(b.languages) ? b.languages : [])
      .slice(0, 12)
      .map((l) => {
        const r = (l && typeof l === "object" ? l : {}) as Record<string, unknown>
        return { language: str(r.language, 60), level: str(r.level, 60) }
      })
      .filter((l) => l.language)
  }

  if ("skills" in b) {
    const seen = new Set<string>()
    out.skills = (Array.isArray(b.skills) ? b.skills : [])
      .map((s) => str(s, 60))
      .filter((s) => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()))
      .slice(0, 60)
  }

  // A fact is "confirmed" on the day the candidate last typed or changed it.
  const confirmed: Record<string, string> = { ...(previous.confirmed_at ?? {}) }
  let touched = false
  for (const key of CONFIRMABLE) {
    if (!(key in out)) continue
    const before = JSON.stringify((previous as Record<string, unknown>)[key] ?? (key === "right_to_work" || key === "salary" ? {} : ""))
    const after = JSON.stringify(out[key])
    const empty = after === '""' || after === "{}"
    if (empty) {
      if (key in confirmed) { delete confirmed[key]; touched = true }
    } else if (before !== after || !confirmed[key]) {
      confirmed[key] = now.toISOString()
      touched = true
    }
  }
  if (touched) out.confirmed_at = confirmed
  return out
}

// ── The tracker card ─────────────────────────────────────────────────────

/** The card a ready pack adds to the tracker: always "saved", never further. */
export function trackerCard(
  pack: { id: string; job_url: string | null; job: Partial<ReadJob> },
  history: { id: string; job_title?: string | null; company_name?: string | null; match_score?: number | null; result?: { tailoredCV?: string } | null },
  position: number
): Record<string, unknown> {
  return {
    status: "saved",
    position,
    job_title: (pack.job.title || history.job_title || "").slice(0, 200),
    company_name: (pack.job.company || history.company_name || "").slice(0, 200),
    job_url: (pack.job.applyUrl || pack.job_url || "").slice(0, 500),
    job_description: (pack.job.description || "").slice(0, MAX_JOB_TEXT),
    tailored_cv: history.result?.tailoredCV ?? "",
    history_id: history.id,
    match_score: typeof history.match_score === "number" ? Math.round(history.match_score) : null,
    pack_id: pack.id,
    notes: [],
  }
}

/** Facts older than this are flagged for a quick check (FR-F2). */
export const STALE_FACT_DAYS = 90

/** "Confirmed 2 Dec", or a nudge once the fact is more than 90 days old. */
export function confirmedLabel(iso: string | undefined | null, now: Date = new Date()): { text: string; stale: boolean } | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const day = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })
  const stale = now.getTime() - d.getTime() > STALE_FACT_DAYS * 86_400_000
  return { text: stale ? `Confirmed ${day} — check it's still right` : `Confirmed ${day}`, stale }
}

/**
 * What to send to the Apply profile when a fact typed on a pack is saved for
 * every pack. Null when the text cannot be stored as that fact as written
 * (a salary with no yearly figure in it): the answer then stays on the pack.
 */
export function profilePatch(key: FactKey | undefined, text: string): Record<string, unknown> | null {
  const value = text.replace(/\s+/g, " ").trim()
  if (!key || !value) return null
  if (key === "right_to_work") return { right_to_work: { answer: value } }
  if (key === "salary") {
    const amounts = [...value.matchAll(/(\d{1,3}(?:[,\s]\d{3})+|\d+(?:\.\d+)?)\s*(k\b)?/gi)]
      .map((m) => Math.round(Number(m[1].replace(/[,\s]/g, "")) * (m[2] ? 1000 : 1)))
      .filter((n) => n >= 10_000 && n <= 10_000_000)
    if (amounts.length === 0 || amounts.length > 2) return null
    const currency = /€|eur/i.test(value) ? "EUR" : /\$|usd/i.test(value) ? "USD" : "GBP"
    const [min, max] = [Math.min(...amounts), Math.max(...amounts)]
    return { salary: max > min ? { min, max, currency } : { min, currency } }
  }
  return { [key]: value }
}

/**
 * The long-form facts as copy rows, in the order Workday-style forms ask for
 * them (FR-G1). Only what the candidate has filled in; nothing is inferred.
 */
export function longFormRows(p: StoredProfile | null | undefined): Array<[string, string]> {
  if (!p) return []
  const rows: Array<[string, string]> = []
  if (p.legal_name) rows.push(["Legal name", p.legal_name])
  if (p.address) rows.push(["Address", p.address])
  for (const e of p.education ?? []) {
    const years = [e.from, e.to].filter(Boolean).join(" \u2013 ")
    const text = [[e.qualification, e.subject].filter(Boolean).join(" "), e.school, years].filter(Boolean).join(" \u00b7 ")
    if (text) rows.push(["Education", text])
  }
  const languages = (p.languages ?? []).map((l) => (l.level ? `${l.language} (${l.level})` : l.language)).filter(Boolean).join(", ")
  if (languages) rows.push(["Languages", languages])
  if ((p.skills ?? []).length > 0) rows.push(["Skills", (p.skills ?? []).join(", ")])
  return rows
}

/** "English (native), French" as the candidate typed it, to the stored shape. */
export function parseLanguages(text: string): Array<{ language: string; level: string }> {
  return text.split(/[,;\n]/).map((part) => {
    const m = part.trim().match(/^(.*?)\s*(?:\(([^)]*)\)|[-\u2013:]\s*(.+))?$/)
    return { language: (m?.[1] ?? "").trim(), level: (m?.[2] ?? m?.[3] ?? "").trim() }
  }).filter((l) => l.language)
}
