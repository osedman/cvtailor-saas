/**
 * Integrations, the server half (4 Dec 2026). Gathers the evidence each
 * status rests on, and runs "Test now". Server-only.
 *
 * Nothing here returns the value of an environment variable: only whether it
 * is present. Errors are reduced to a plain sentence before they leave.
 */
import { createAdminClient } from "@/lib/supabase/server"
import { agencyAdmin } from "@/lib/agency/db"
import { isKilled, microsoftLearnMax, courseRegion, youtubeConfig, type KillKey, type Settings } from "@/lib/admin-config"
import { readSettings, recordIntegration, shortIntegrationError, type TrackedIntegration } from "@/lib/admin-settings"
import {
  INTEGRATIONS, deriveState, plainError,
  type IntegrationKey, type IntegrationRow, type IntegrationSettings,
} from "@/lib/admin-integrations"
import { PROVIDERS } from "@/lib/calendar/providers"
import { b2bMailDomain } from "@/lib/email-senders"
import { youtubeEffectiveConfig } from "@/lib/course-sources/youtube"
import { microsoftLearnEffectiveMax } from "@/lib/course-sources/microsoft-learn"

interface Evidence { configured: boolean; lastOkAt: string | null; lastFailAt: string | null; error: string | null }

const later = (a: string | null, b: string | null) => (!a ? b : !b ? a : a > b ? a : b)

function environmentConfigured(key: IntegrationKey): boolean {
  const courses = process.env.COURSE_SOURCES_ENABLED !== "0"
  switch (key) {
    case "database": return true
    case "ai": return Boolean(process.env.ANTHROPIC_API_KEY)
    case "email": return Boolean(process.env.RESEND_API_KEY)
    case "cron": return Boolean(process.env.CRON_SECRET)
    case "youtube": return courses && process.env.YOUTUBE_COURSES_ENABLED !== "0" && Boolean(process.env.YOUTUBE_API_KEY)
    case "microsoft_learn": return courses && process.env.MICROSOFT_LEARN_ENABLED !== "0"
    case "job_market": return process.env.MARKET_INSIGHTS_ENABLED !== "0" && Boolean(process.env.REED_API_KEY)
    case "matching": return true
    // Only the built-in placeholder exists; no real service can be connected yet.
    case "transcription": return false
    case "google_calendar": return PROVIDERS.google.configured()
    case "microsoft_calendar": return PROVIDERS.microsoft.configured()
    case "agency_mail": return Boolean(b2bMailDomain())
  }
}

function killKeysFor(key: IntegrationKey): KillKey[] {
  if (key === "youtube") return ["kill.course_sources", "kill.course_youtube"]
  if (key === "microsoft_learn") return ["kill.course_sources", "kill.course_microsoft_learn"]
  if (key === "job_market") return ["kill.market_insights"]
  return []
}

export function integrationSettings(settings: Settings): IntegrationSettings {
  const yt = youtubeEffectiveConfig(settings)
  return {
    youtube: {
      ...yt,
      regionFrom: courseRegion(settings) ? "admin" : process.env.COURSE_SOURCE_REGION ? "environment" : "default",
    },
    microsoftLearn: {
      maxRecords: microsoftLearnEffectiveMax(settings),
      from: microsoftLearnMax(settings) ? "admin" : process.env.MICROSOFT_LEARN_MAX_RECORDS ? "environment" : "default",
    },
  }
}

/** Every integration with its status. `withSettings` adds the editable values (support and up). */
export async function loadIntegrations(opts: { withSettings: boolean }): Promise<IntegrationRow[]> {
  const admin = createAdminClient()
  const db = agencyAdmin()
  const settings = await readSettings({ fresh: true })

  const [status, settingMeta, cron, syncs, lastTailor, scans] = await Promise.all([
    admin.from("integration_status").select("key, last_ok_at, last_fail_at, last_error"),
    admin.from("admin_settings").select("key, updated_by, updated_at"),
    admin.from("cron_runs").select("finished_at, ok").order("finished_at", { ascending: false }).limit(40),
    admin.from("course_sync_runs").select("source, status, started_at, finished_at, error").order("started_at", { ascending: false }).limit(60),
    admin.from("tailor_history").select("created_at").order("created_at", { ascending: false }).limit(1),
    db.from("ingestion_jobs").select("status, finished_at, updated_at").eq("kind", "match_scan").in("status", ["succeeded", "failed"]).order("updated_at", { ascending: false }).limit(40),
  ])

  // The database answered at all only if one of these reads did. The status
  // table being absent (migration not run) is not the database being down.
  const databaseOk = !settingMeta.error || !lastTailor.error
  const now = new Date().toISOString()

  const stored = new Map<string, { last_ok_at: string | null; last_fail_at: string | null; last_error: string | null }>()
  for (const r of (status.data ?? []) as Array<{ key: string; last_ok_at: string | null; last_fail_at: string | null; last_error: string | null }>) stored.set(r.key, r)

  const meta = new Map(((settingMeta.data ?? []) as Array<{ key: string; updated_by: string | null; updated_at: string }>).map((r) => [r.key, r]))
  const actorIds = [...new Set([...meta.values()].map((m) => m.updated_by).filter((v): v is string => !!v))]
  const { data: people } = actorIds.length ? await admin.from("profiles").select("id, full_name").in("id", actorIds) : { data: [] }
  const nameOf = new Map(((people ?? []) as Array<{ id: string; full_name: string | null }>).map((p) => [p.id, p.full_name || "an admin"]))

  const firstWhere = <T,>(rows: T[] | null, test: (r: T) => boolean) => (rows ?? []).find(test) ?? null
  const cronRows = (cron.data ?? []) as Array<{ finished_at: string; ok: boolean }>
  const syncRows = (syncs.data ?? []) as Array<{ source: string; status: string; started_at: string; finished_at: string | null; error: string | null }>
  const scanRows = (scans.data ?? []) as Array<{ status: string; finished_at: string | null; updated_at: string }>

  function syncEvidence(source: string): Pick<Evidence, "lastOkAt" | "lastFailAt" | "error"> {
    const ok = firstWhere(syncRows, (r) => r.source === source && r.status === "succeeded")
    const bad = firstWhere(syncRows, (r) => r.source === source && (r.status === "failed" || r.status === "partial"))
    return { lastOkAt: ok ? ok.finished_at ?? ok.started_at : null, lastFailAt: bad ? bad.finished_at ?? bad.started_at : null, error: bad?.error ?? null }
  }

  function evidence(key: IntegrationKey): Evidence {
    const configured = environmentConfigured(key)
    const s = stored.get(key)
    const base = { lastOkAt: s?.last_ok_at ?? null, lastFailAt: s?.last_fail_at ?? null, error: s?.last_error ?? null }
    switch (key) {
      case "database":
        return { configured, lastOkAt: databaseOk ? now : null, lastFailAt: databaseOk ? null : now, error: databaseOk ? null : "The database did not answer." }
      case "ai": {
        const t = ((lastTailor.data ?? []) as Array<{ created_at: string }>)[0]?.created_at ?? null
        return { configured, ...base, lastOkAt: later(base.lastOkAt, t) }
      }
      case "cron": {
        const ok = firstWhere(cronRows, (r) => r.ok)
        const bad = firstWhere(cronRows, (r) => !r.ok)
        return { configured, lastOkAt: ok?.finished_at ?? null, lastFailAt: bad?.finished_at ?? null, error: bad ? "A scheduled job reported a failure." : null }
      }
      case "youtube":
      case "microsoft_learn": {
        const sync = syncEvidence(key === "youtube" ? "youtube" : "microsoft-learn")
        const lastFailAt = later(sync.lastFailAt, base.lastFailAt)
        return {
          configured,
          lastOkAt: later(sync.lastOkAt, base.lastOkAt),
          lastFailAt,
          error: lastFailAt && lastFailAt === base.lastFailAt ? base.error : sync.error,
        }
      }
      case "matching": {
        const ok = firstWhere(scanRows, (r) => r.status === "succeeded")
        const bad = firstWhere(scanRows, (r) => r.status === "failed")
        return { configured, lastOkAt: ok ? ok.finished_at ?? ok.updated_at : null, lastFailAt: bad ? bad.finished_at ?? bad.updated_at : null, error: bad ? "A match scan failed." : null }
      }
      case "agency_mail": {
        // Same service as Email; it works when email works.
        const e = stored.get("email")
        return { configured, lastOkAt: e?.last_ok_at ?? null, lastFailAt: e?.last_fail_at ?? null, error: e?.last_error ?? null }
      }
      default:
        return { configured, ...base }
    }
  }

  const editable = opts.withSettings ? integrationSettings(settings) : null

  return INTEGRATIONS.map((def) => {
    const e = evidence(def.key)
    const offKey = killKeysFor(def.key).find((k) => isKilled(settings, k)) ?? null
    const state = deriveState({ configured: e.configured, switchedOff: !!offKey, lastOkAt: e.lastOkAt, lastFailAt: e.lastFailAt })
    const offMeta = offKey ? meta.get(offKey) : null
    const row: IntegrationRow = {
      key: def.key, group: def.group, label: def.label, usedFor: def.usedFor,
      state,
      lastOkAt: e.lastOkAt, lastFailAt: e.lastFailAt,
      problem: state === "failing" ? plainError(e.error) ?? "It failed without saying why." : null,
      offBy: offMeta?.updated_by ? nameOf.get(offMeta.updated_by) ?? "an admin" : null,
      offAt: offMeta?.updated_at ?? null,
      testable: def.testable && e.configured,
      killKey: def.killKey ?? null,
      setUp: def.setUp,
    }
    if (editable) {
      if (def.key === "youtube") row.settings = { youtube: editable.youtube }
      if (def.key === "microsoft_learn") row.settings = { microsoftLearn: editable.microsoftLearn }
    }
    return row
  })
}

// ── Test now ──────────────────────────────────────────────────────────────

const TIMEOUT = 10_000

/** One real, read-only request. Resolves to ok, or throws with the reason. */
async function probe(key: IntegrationKey): Promise<void> {
  switch (key) {
    case "database": {
      const { error } = await createAdminClient().from("profiles").select("id", { head: true, count: "exact" }).limit(1)
      if (error) throw new Error(error.message)
      return
    }
    case "ai": {
      // Lists models: proves the key is accepted and costs nothing.
      const res = await fetch("https://api.anthropic.com/v1/models?limit=1", {
        headers: { "x-api-key": process.env.ANTHROPIC_API_KEY ?? "", "anthropic-version": "2023-06-01" },
        signal: AbortSignal.timeout(TIMEOUT),
      })
      if (!res.ok) throw new Error(`Answered ${res.status}`)
      return
    }
    case "email": {
      const res = await fetch("https://api.resend.com/domains", {
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY ?? ""}` },
        signal: AbortSignal.timeout(TIMEOUT),
      })
      if (res.ok) return
      // A send-only key may not list domains. Resend says so by name, which
      // still proves the key itself is accepted.
      const body = await res.text().catch(() => "")
      if (res.status === 401 && body.includes("restricted_api_key")) return
      throw new Error(`Answered ${res.status}`)
    }
    case "youtube": {
      const url = new URL("https://www.googleapis.com/youtube/v3/videos")
      url.search = new URLSearchParams({ part: "id", id: "jNQXAC9IVRw", key: process.env.YOUTUBE_API_KEY ?? "" }).toString()
      const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) })
      if (res.ok) return
      const body = await res.text().catch(() => "")
      throw new Error(/quota/i.test(body) ? "quota used up" : `Answered ${res.status}`)
    }
    case "microsoft_learn": {
      const res = await fetch("https://learn.microsoft.com/api/catalog/?locale=en-us&type=levels", { signal: AbortSignal.timeout(TIMEOUT) })
      if (!res.ok) throw new Error(`Answered ${res.status}`)
      return
    }
    case "job_market": {
      const url = new URL("https://www.reed.co.uk/api/1.0/search")
      url.searchParams.set("keywords", "analyst")
      url.searchParams.set("resultsToTake", "1")
      const res = await fetch(url, {
        headers: { Authorization: `Basic ${Buffer.from(`${(process.env.REED_API_KEY ?? "").trim()}:`).toString("base64")}` },
        signal: AbortSignal.timeout(TIMEOUT),
      })
      if (!res.ok) throw new Error(`Answered ${res.status}`)
      return
    }
    default:
      throw new Error("not_testable")
  }
}

const RECORDED: Partial<Record<IntegrationKey, TrackedIntegration>> = {
  ai: "ai", email: "email", youtube: "youtube", microsoft_learn: "microsoft_learn", job_market: "job_market",
}

/** Run the check, record the outcome, and say what happened in plain words. */
export async function testIntegration(key: IntegrationKey): Promise<{ ok: boolean; message: string }> {
  if (!environmentConfigured(key)) return { ok: false, message: "It is not set up in this environment, so there is nothing to test." }
  let ok = true
  let reason: string | null = null
  try {
    await probe(key)
  } catch (e) {
    ok = false
    reason = shortIntegrationError(e)
  }
  const tracked = RECORDED[key]
  if (tracked) await recordIntegration(tracked, ok, reason, "test")
  return ok
    ? { ok: true, message: "It answered just now." }
    : { ok: false, message: plainError(reason) ?? "It did not answer." }
}
