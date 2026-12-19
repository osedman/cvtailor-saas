/**
 * What the pack reads straight off the candidate's CV text: the copy fields
 * (frame 48 screen 3, "Copy into the form"), the work history role by role,
 * and the parse check (FR-B3).
 *
 * Read, never inferred: a field the CV does not state is left empty, and the
 * page leaves an empty row out rather than guessing.
 */
import { buildCvHtml } from "@/lib/word"
import {
  isBulletLine, isDateOnlyLine, isRoleLine, isSectionHeading,
  isStackedCompanyLine, isStackedRoleTitleLine, nextContentIdx,
} from "@/lib/cv-lines"

export interface CvRole {
  title: string
  company: string
  dates: string
  /** The role as written, for pasting into a form's description box. */
  text: string
}

export interface CvFacts {
  name: string
  email: string
  phone: string
  linkedin: string
  roles: CvRole[]
  currentTitle: string
  currentEmployer: string
  yearsOfExperience: number | null
}

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/
const PHONE = /(?:\+|\b0)\d[\d\s().-]{7,16}\d/
const LINKEDIN = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[A-Za-z0-9_%-]+/i
const WORK = /\b(EXPERIENCE|EMPLOYMENT|WORK HISTORY|CAREER HISTORY|PROFESSIONAL HISTORY)\b/
const DATES = /\(?\b(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+)?(?:19|20)\d{2}\b.*$/i

function splitHead(head: string): { title: string; company: string } {
  const clean = head.replace(/[\s,|·•—–-]+$/, "").trim()
  for (const sep of [" at ", " @ ", " | ", " · ", " — ", " – ", " - ", ", "]) {
    const i = clean.indexOf(sep)
    if (i > 0) return { title: clean.slice(0, i).trim(), company: clean.slice(i + sep.length).trim() }
  }
  return { title: clean, company: "" }
}

function body(lines: string[], from: number): string[] {
  const out: string[] = []
  for (let j = from; j < lines.length; j++) {
    const s = lines[j].trim()
    if (!s) { if (out.length && !lines[nextContentIdx(lines, j)]?.trim().match(/^[•\-*·]/)) break; continue }
    if (isSectionHeading(s) || isStackedRoleTitleLine(lines, j) || (isRoleLine(s) && !isBulletLine(s))) break
    out.push(s)
  }
  return out
}

/** The CV's roles, in the order written (most recent first, by convention). */
export function readRoles(cv: string): CvRole[] {
  const lines = cv.split(/\r?\n/)
  const hasWorkHeading = lines.some((l) => isSectionHeading(l.trim()) && WORK.test(l.trim()))
  let inWork = !hasWorkHeading
  const roles: CvRole[] = []
  for (let i = 0; i < lines.length; i++) {
    const s = lines[i].trim()
    if (!s) continue
    if (isSectionHeading(s)) { inWork = hasWorkHeading ? WORK.test(s) : true; continue }
    if (!inWork || isBulletLine(s)) continue

    if (isStackedRoleTitleLine(lines, i)) {
      const c = nextContentIdx(lines, i)
      const d = nextContentIdx(lines, c)
      const rest = body(lines, d + 1)
      roles.push({ title: s, company: lines[c].trim(), dates: lines[d].trim(), text: [s, lines[c].trim(), lines[d].trim(), ...rest].join("\n") })
      i = d
      continue
    }
    if (isRoleLine(s) && !isDateOnlyLine(s) && !isStackedCompanyLine(lines, i) && !EMAIL.test(s)) {
      const m = s.match(DATES)
      if (!m || m.index === undefined || m.index < 3) continue
      const { title, company } = splitHead(s.slice(0, m.index))
      if (!title) continue
      const rest = body(lines, i + 1)
      roles.push({ title, company, dates: m[0].replace(/^\(|\)$/g, "").trim(), text: [s, ...rest].join("\n") })
    }
  }
  return roles
}

export function readCvFacts(cv: string, now: Date = new Date()): CvFacts {
  const lines = cv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  const first = lines[0] ?? ""
  const name = first.length <= 60 && !/[@\d]/.test(first) && !isBulletLine(first) ? first.replace(/\s+/g, " ") : ""
  const roles = readRoles(cv)
  const years = roles
    .flatMap((r) => r.dates.match(/\b(?:19|20)\d{2}\b/g) ?? [])
    .map(Number)
    .filter((y) => y >= 1960 && y <= now.getFullYear())
  return {
    name,
    email: cv.match(EMAIL)?.[0] ?? "",
    phone: (cv.match(PHONE)?.[0] ?? "").replace(/\s+/g, " ").trim(),
    linkedin: (cv.match(LINKEDIN)?.[0] ?? "").replace(/^https?:\/\//i, ""),
    roles,
    currentTitle: roles[0]?.title ?? "",
    currentEmployer: roles[0]?.company ?? "",
    yearsOfExperience: years.length ? Math.max(0, now.getFullYear() - Math.min(...years)) : null,
  }
}

export interface ParseCheck {
  ok: boolean
  /** "Name, email and all 4 job titles found by a plain parser" */
  summary: string
  missing: string[]
}

const plain = (html: string) =>
  html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&rsquo;|&apos;/g, "'").replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .toLowerCase()

/**
 * FR-B3: does the CV, as the document is actually laid out, still read as
 * plain text? Renders the chosen template, strips it back to text the way a
 * simple applicant-tracking parser would, and looks for the name, the email
 * and every job title.
 */
export function parseCheck(cv: string, render: (cv: string) => string = (t) => buildCvHtml(t)): ParseCheck {
  const facts = readCvFacts(cv)
  const text = plain(render(cv))
  const has = (s: string) => !!s && text.includes(s.replace(/\s+/g, " ").toLowerCase())
  const missing: string[] = []
  if (!has(facts.name)) missing.push("your name")
  if (!has(facts.email)) missing.push("your email")
  const titles = facts.roles.map((r) => r.title)
  const lost = titles.filter((t) => !has(t))
  if (titles.length === 0) missing.push("any job titles")
  else if (lost.length) missing.push(`${lost.length} of ${titles.length} job titles`)
  const n = titles.length
  return {
    ok: missing.length === 0,
    missing,
    summary: missing.length === 0
      ? `Name, email and ${n === 1 ? "the job title" : `all ${n} job titles`} found by a plain parser`
      : `A plain parser could not find ${missing.join(", ").replace(/, ([^,]*)$/, " or $1")}`,
  }
}
