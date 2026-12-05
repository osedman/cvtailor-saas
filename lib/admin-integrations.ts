/**
 * Integrations, for the admin Overview (4 Dec 2026). Pure and client-safe.
 * Server half: lib/admin-integrations-server.ts. Database half:
 * supabase/migrations/20261204120000_admin_integrations.sql.
 *
 * STATUS COMES FROM EVIDENCE, NOT FROM A KEY BEING PRESENT. "Working" means
 * the last real use (or the last Test now) succeeded. A key that is present
 * but has never been seen to work reads "No record yet", never "Working".
 */
import type { ConfigKey, KillKey } from "@/lib/admin-config"

export const INTEGRATION_KEYS = [
  "database", "ai", "email", "cron",
  "youtube", "microsoft_learn", "job_market",
  "matching", "transcription", "google_calendar", "microsoft_calendar", "agency_mail",
] as const
export type IntegrationKey = (typeof INTEGRATION_KEYS)[number]

export function isIntegrationKey(v: unknown): v is IntegrationKey {
  return typeof v === "string" && (INTEGRATION_KEYS as readonly string[]).includes(v)
}

export type IntegrationGroup = "shared" | "consumer" | "agencies"
export type IntegrationState = "working" | "failing" | "off" | "not_set_up" | "no_record"

export const STATE_LABELS: Record<IntegrationState, string> = {
  working: "Working",
  failing: "Failing",
  off: "Switched off",
  not_set_up: "Not set up",
  no_record: "No record yet",
}

export const GROUPS: Array<{ id: IntegrationGroup; title: string; note: string }> = [
  { id: "shared", title: "Shared by both", note: "If one of these stops, consumer and agencies both stop." },
  { id: "consumer", title: "Consumer", note: "Used by the consumer product only." },
  { id: "agencies", title: "Agencies", note: "Used by Tailr for Agencies only." },
]

export interface IntegrationDef {
  key: IntegrationKey
  group: IntegrationGroup
  label: string
  /** Who provides it and what Tailr uses it for. */
  usedFor: string
  /** True when "Test now" can make a real, harmless request. */
  testable: boolean
  /** The off switch that stops just this integration, if it has one. */
  killKey?: KillKey
  /** Settings an admin may edit for it. */
  configKeys?: ConfigKey[]
  /** What to tell someone when it is not set up. */
  setUp: string
}

export const INTEGRATIONS: IntegrationDef[] = [
  { key: "database", group: "shared", label: "Database and sign-in", usedFor: "Supabase · every page", testable: true,
    setUp: "Set in the environment. Nothing works without it." },
  { key: "ai", group: "shared", label: "AI", usedFor: "Anthropic · tailoring, scoring, career path", testable: true,
    setUp: "Add the Anthropic key in Vercel for this environment." },
  { key: "email", group: "shared", label: "Email", usedFor: "Resend · sign-in codes, invites, notices", testable: true,
    setUp: "Add the Resend key in Vercel for this environment. Until then no email is sent." },
  { key: "cron", group: "shared", label: "Scheduled jobs", usedFor: "The daily agency job and the weekly job", testable: false,
    setUp: "Add the scheduled-job secret in Vercel for this environment." },
  { key: "youtube", group: "consumer", label: "YouTube courses", usedFor: "Course suggestions in the career path", testable: true,
    killKey: "kill.course_youtube", configKeys: ["config.youtube", "config.course_region"],
    setUp: "Add the YouTube key in Vercel for this environment." },
  { key: "microsoft_learn", group: "consumer", label: "Microsoft Learn courses", usedFor: "Course suggestions in the career path", testable: true,
    killKey: "kill.course_microsoft_learn", configKeys: ["config.microsoft_learn"],
    setUp: "It needs no key. It is turned off in this environment's settings." },
  { key: "job_market", group: "consumer", label: "Live job market", usedFor: "Reed · job counts and employers in the career path", testable: true,
    killKey: "kill.market_insights",
    setUp: "Add the Reed key in Vercel for this environment." },
  { key: "matching", group: "agencies", label: "Consumer to agency matching", usedFor: "Finds consumer accounts that fit an open role", testable: false,
    setUp: "Built in. Nothing to set up." },
  { key: "transcription", group: "agencies", label: "Call transcription", usedFor: "Interview recordings to text", testable: false,
    setUp: "No transcription service is connected. Recordings get a placeholder transcript, clearly marked as not real. Connecting a service needs it named in the data processing agreement first." },
  { key: "google_calendar", group: "agencies", label: "Google Calendar", usedFor: "Interview booking", testable: false,
    setUp: "Add the Google Calendar client ID and secret in Vercel for this environment." },
  { key: "microsoft_calendar", group: "agencies", label: "Microsoft Calendar", usedFor: "Interview booking", testable: false,
    setUp: "Add the Microsoft Calendar client ID and secret in Vercel for this environment." },
  { key: "agency_mail", group: "agencies", label: "Agency email domain", usedFor: "A separate sending domain for agency mail", testable: false,
    setUp: "Not set, so agency mail goes from the main Tailr address. It still sends." },
]

export const integrationDef = (key: IntegrationKey): IntegrationDef => INTEGRATIONS.find((i) => i.key === key)!

export interface IntegrationEvidence {
  /** The environment has what it needs (a key, or it needs none). */
  configured: boolean
  /** An admin off switch is set. */
  switchedOff: boolean
  lastOkAt: string | null
  lastFailAt: string | null
}

/** The one rule for a status. See the note at the top of this file. */
export function deriveState(e: IntegrationEvidence): IntegrationState {
  if (!e.configured) return "not_set_up"
  if (e.switchedOff) return "off"
  const ok = e.lastOkAt ? Date.parse(e.lastOkAt) : NaN
  const fail = e.lastFailAt ? Date.parse(e.lastFailAt) : NaN
  if (Number.isFinite(fail) && (!Number.isFinite(ok) || fail > ok)) return "failing"
  return Number.isFinite(ok) ? "working" : "no_record"
}

/**
 * A stored error as one plain sentence. Addresses, links and anything that
 * looks like a key are removed first: an upstream error can quote the request.
 */
export function plainError(raw: string | null | undefined): string | null {
  if (!raw) return null
  const clean = raw
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\S+@\S+/g, "")
    .replace(/\b(key|token|secret|authorization)\b\s*[=:]\s*\S+/gi, "")
    .replace(/\s+/g, " ")
    .trim()
  if (/quota/i.test(clean)) return "The daily quota is used up. It resets by itself, usually within a day."
  if (/\b(401|403)\b|unauthor|forbidden|refused|invalid.*key/i.test(clean)) return "The key was refused. It may have been replaced or have expired."
  if (/\b429\b|rate.?limit/i.test(clean)) return "It is being asked too often and is slowing requests down."
  if (/timeout|timed out|abort/i.test(clean)) return "It did not answer in time."
  if (/\b5\d\d\b/.test(clean)) return "The service itself reported a fault."
  return clean ? clean.slice(0, 140) : "It failed without saying why."
}

export interface IntegrationRow {
  key: IntegrationKey
  group: IntegrationGroup
  label: string
  usedFor: string
  state: IntegrationState
  lastOkAt: string | null
  lastFailAt: string | null
  /** Plain sentence, only when failing. */
  problem: string | null
  /** Who switched it off and when, when off. */
  offBy: string | null
  offAt: string | null
  testable: boolean
  killKey: KillKey | null
  setUp: string
  /** Present for support and up only. */
  settings?: IntegrationSettings
}

export interface IntegrationSettings {
  youtube?: {
    queries: string[]; channelIds: string[]; region: string
    queriesFrom: "admin" | "environment" | "default"
    channelsFrom: "admin" | "environment" | "default"
    regionFrom: "admin" | "environment" | "default"
  }
  microsoftLearn?: { maxRecords: number; from: "admin" | "environment" | "default" }
}

export interface IntegrationSummary {
  working: number
  failing: number
  off: number
  notSetUp: number
  noRecord: number
  failingLabels: string[]
}

export function summarise(rows: Array<Pick<IntegrationRow, "state" | "label">>): IntegrationSummary {
  const count = (s: IntegrationState) => rows.filter((r) => r.state === s).length
  return {
    working: count("working"), failing: count("failing"), off: count("off"),
    notSetUp: count("not_set_up"), noRecord: count("no_record"),
    failingLabels: rows.filter((r) => r.state === "failing").map((r) => r.label),
  }
}

/** "3 minutes ago", "yesterday", "28 Nov". */
export function ago(iso: string | null, now: number = Date.now()): string {
  if (!iso) return ""
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return ""
  const mins = Math.max(0, Math.round((now - t) / 60_000))
  if (mins < 1) return "just now"
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`
  const days = Math.round(hours / 24)
  if (days === 1) return "yesterday"
  if (days < 7) return `${days} days ago`
  return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
}

/** The right-hand line of a row: what the status rests on. */
export function evidenceLine(row: Pick<IntegrationRow, "state" | "lastOkAt" | "lastFailAt" | "offBy" | "offAt">, now?: number): string {
  switch (row.state) {
    case "working": return `Worked ${ago(row.lastOkAt, now)}`
    case "failing": return `Failed ${ago(row.lastFailAt, now)}`
    case "off": return row.offBy ? `Switched off by ${row.offBy}, ${ago(row.offAt, now)}` : "Switched off by an admin"
    case "not_set_up": return "Not set up in this environment"
    case "no_record": return "Set up, but not seen working yet"
  }
}
