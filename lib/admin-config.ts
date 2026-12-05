/**
 * Admin configuration — the pure definitions (19 Nov 2026). Client-safe.
 * Phase 3 of the admin area. Database half:
 * supabase/migrations/20261119120000_admin_config.sql.
 *
 * OFF SWITCHES ONLY TURN THINGS OFF. A feature is live when the environment
 * has it on AND no off switch is set. An admin can therefore stop something
 * within a minute and with no deploy, but can never turn on a feature the
 * environment was not set up for (no API key, deliberately disabled).
 */

export const KILL_KEYS = [
  "kill.market_insights",
  "kill.course_sources",
  "kill.course_youtube",
  "kill.course_microsoft_learn",
] as const
export type KillKey = (typeof KILL_KEYS)[number]

export const ALLOWLIST_KEY = "email.staging_allowlist" as const

/**
 * Non-secret settings for an integration (4 Dec 2026), editable from the
 * Integrations tab. Database half: 20261204120000_admin_integrations.sql.
 * A missing row means "the environment's value, else the built-in default".
 * API keys are never settings: they stay in the environment.
 */
export const CONFIG_KEYS = ["config.youtube", "config.microsoft_learn", "config.course_region"] as const
export type ConfigKey = (typeof CONFIG_KEYS)[number]
export function isConfigKey(v: unknown): v is ConfigKey {
  return typeof v === "string" && (CONFIG_KEYS as readonly string[]).includes(v)
}

export type SettingKey = KillKey | typeof ALLOWLIST_KEY | ConfigKey

export function isKillKey(v: unknown): v is KillKey {
  return typeof v === "string" && (KILL_KEYS as readonly string[]).includes(v)
}

export const SWITCHES: Record<KillKey, { label: string; description: string }> = {
  "kill.market_insights": {
    label: "Live job market",
    description: "Job counts and employers on the career path, from Reed.",
  },
  "kill.course_sources": {
    label: "Course sync",
    description: "The scheduled collection of new courses from every source.",
  },
  "kill.course_youtube": {
    label: "YouTube courses",
    description: "Course collection from YouTube only.",
  },
  "kill.course_microsoft_learn": {
    label: "Microsoft Learn courses",
    description: "Course collection from Microsoft Learn only.",
  },
}

/** Which off switches stop a given course source. */
export function courseSourceKillKeys(sourceId: string): KillKey[] {
  const keys: KillKey[] = ["kill.course_sources"]
  if (sourceId === "youtube") keys.push("kill.course_youtube")
  if (sourceId === "microsoft-learn") keys.push("kill.course_microsoft_learn")
  return keys
}

export type Settings = Partial<Record<SettingKey, unknown>>

export function isKilled(settings: Settings, key: KillKey): boolean {
  const v = settings[key]
  return !!v && typeof v === "object" && (v as { off?: unknown }).off === true
}

export function extraAllowlist(settings: Settings): string[] {
  const v = settings[ALLOWLIST_KEY]
  const list = v && typeof v === "object" ? (v as { addresses?: unknown }).addresses : null
  return Array.isArray(list) ? list.filter((a): a is string => typeof a === "string") : []
}

export const ALLOWLIST_MAX = 50

/**
 * One exact address, or the sentence saying why not. Whole domains ("@x.com")
 * are refused on purpose: staging holds real CVs, and one careless domain
 * entry would let it email every stranger at a mail provider. Domains stay an
 * environment decision.
 */
export function parseAllowlistAddress(v: unknown): { email: string } | { error: string } {
  if (typeof v !== "string") return { error: "Enter an email address." }
  const email = v.trim().toLowerCase()
  if (email.startsWith("@")) return { error: "Whole domains can only be allowed in the environment settings. Enter one exact address." }
  if (!/^[^@\s,]+@[^@\s,]+\.[^@\s,]+$/.test(email) || email.length > 254) return { error: "Enter one exact email address." }
  return { email }
}

/** What a cron summary may carry: counts and short status words only. */
export function safeCronSummary(input: unknown): Record<string, number | string | boolean> {
  const out: Record<string, number | string | boolean> = {}
  if (!input || typeof input !== "object") return out
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (typeof v === "number" || typeof v === "boolean") out[k] = v
    // No "@": a summary is never a place for an address.
    else if (typeof v === "string" && v.length <= 80 && !v.includes("@")) out[k] = v
  }
  return out
}

// ── Integration settings ──────────────────────────────────────────────────

export const YOUTUBE_MAX_QUERIES = 20
export const YOUTUBE_MAX_CHANNELS = 50
export const MS_LEARN_MIN = 100
export const MS_LEARN_MAX = 10_000

export interface YoutubeConfig { queries: string[]; channelIds: string[] }

const list = (v: unknown): string[] =>
  (Array.isArray(v) ? v : typeof v === "string" ? v.split(/[,\n]/) : [])
    .filter((x): x is string => typeof x === "string")
    .map((x) => x.trim())
    .filter(Boolean)

/** What the stored row says, with anything malformed dropped. Empty lists mean "not set". */
export function youtubeConfig(settings: Settings): YoutubeConfig {
  const v = settings["config.youtube"]
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {}
  return { queries: list(o.queries).slice(0, YOUTUBE_MAX_QUERIES), channelIds: list(o.channelIds).slice(0, YOUTUBE_MAX_CHANNELS) }
}

export function microsoftLearnMax(settings: Settings): number | null {
  const v = settings["config.microsoft_learn"]
  const n = v && typeof v === "object" ? (v as { maxRecords?: unknown }).maxRecords : null
  return typeof n === "number" && Number.isInteger(n) && n >= 1 ? n : null
}

export function courseRegion(settings: Settings): string | null {
  const v = settings["config.course_region"]
  const r = v && typeof v === "object" ? (v as { region?: unknown }).region : null
  return typeof r === "string" && /^[A-Z]{2}$/.test(r) ? r : null
}

/**
 * A validated integration setting, or the sentence saying why not.
 * `value: null` means "remove the row" (back to the environment or default).
 */
export function parseConfigValue(key: ConfigKey, body: Record<string, unknown> | null): { value: Record<string, unknown> | null } | { error: string } {
  if (key === "config.youtube") {
    const queries = [...new Set(list(body?.queries))]
    const channelIds = [...new Set(list(body?.channelIds))]
    if (queries.length > YOUTUBE_MAX_QUERIES) return { error: `Use at most ${YOUTUBE_MAX_QUERIES} search terms. Each one uses part of the daily YouTube quota.` }
    if (queries.some((q) => q.length > 80 || q.includes("@"))) return { error: "Each search term must be 80 characters or fewer." }
    if (channelIds.length > YOUTUBE_MAX_CHANNELS) return { error: `Use at most ${YOUTUBE_MAX_CHANNELS} channels.` }
    if (channelIds.some((c) => !/^UC[A-Za-z0-9_-]{22}$/.test(c))) return { error: "A channel ID starts with UC and is 24 characters long. Copy it from the channel's address." }
    return { value: queries.length || channelIds.length ? { queries, channelIds } : null }
  }
  if (key === "config.microsoft_learn") {
    const raw = body?.maxRecords
    if (raw === null || raw === undefined || raw === "") return { value: null }
    const n = typeof raw === "number" ? raw : Number(raw)
    if (!Number.isInteger(n) || n < MS_LEARN_MIN || n > MS_LEARN_MAX) return { error: `Enter a whole number between ${MS_LEARN_MIN} and ${MS_LEARN_MAX}.` }
    return { value: { maxRecords: n } }
  }
  const region = typeof body?.region === "string" ? body.region.trim().toUpperCase() : ""
  if (!region) return { value: null }
  if (!/^[A-Z]{2}$/.test(region)) return { error: "Enter a two-letter country code, for example GB." }
  return { value: { region } }
}
