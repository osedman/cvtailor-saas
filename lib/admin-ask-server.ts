/**
 * "Ask about an issue" — the snapshot the assistant answers from
 * (4 Dec 2026). Server-only. See lib/admin-ask.ts for what is deliberately
 * left out.
 */
import { createAdminClient } from "@/lib/supabase/server"
import { loadIntegrations } from "@/lib/admin-integrations-server"
import { loadAgencyOverview } from "@/lib/admin-overview-server"
import { loadProductHealth } from "@/lib/admin-stats-server"
import { buildConsumerOverview } from "@/lib/admin-overview"
import { safeCronSummary } from "@/lib/admin-config"
import { redactAddresses } from "@/lib/admin-ask"

const DAY = 86_400_000

/** A part that could not be read says so, rather than emptying the whole snapshot. */
async function part<T>(load: () => Promise<T>): Promise<T | { unavailable: true }> {
  try {
    return await load()
  } catch (e) {
    console.error("[admin/ask] snapshot part failed:", e instanceof Error ? e.message : e)
    return { unavailable: true }
  }
}

export async function buildSnapshot(opts: { includeAgencies: boolean }): Promise<{ snapshot: Record<string, unknown>; agencies: Array<{ id: string; name: string }> }> {
  const admin = createAdminClient()
  const since = new Date(Date.now() - 14 * DAY).toISOString()
  const agencyList: Array<{ id: string; name: string }> = []

  const [integrations, consumer, agencies, cron, sync, activity] = await Promise.all([
    part(async () => (await loadIntegrations({ withSettings: false })).map((i) => ({
      name: i.label, used_for: i.usedFor, group: i.group, status: i.state,
      last_worked: i.lastOkAt, last_failed: i.lastFailAt, problem: i.problem,
      switched_off_at: i.state === "off" ? i.offAt : null,
    }))),
    part(async () => {
      const h = await loadProductHealth()
      const o = buildConsumerOverview(h)
      return {
        journey: o.steps.map((s) => ({ step: s.eyebrow, value: s.value, meaning: s.label, change: s.change, weakest: s.weakest })),
        headline: o.story.headline,
        // Counts only: the people in each group are not included.
        stuck: h.stuck.map((b) => ({ group: b.label, meaning: b.meaning, people: b.count })),
        totals: {
          users: h.volume.totalUsers, never_tailored: h.volume.neverTailored, paying: h.volume.proUsers,
          active_today: h.volume.dau, active_7_days: h.volume.wau, active_30_days: h.volume.mau,
          tailoring_runs_30_days: h.volume.tailorRuns30d, tracked_jobs: h.volume.trackedJobs,
        },
        sign_ups_last_14_days: h.volume.signupsPerDay.slice(-14),
        tailoring_runs_last_14_days: h.volume.tailorsPerDay.slice(-14),
        quality_30_days: { median_match_score: h.quality.medianScore, thumbs_up_rate: h.quality.feedbackRate, edited_after_rate: h.quality.editRate },
      }
    }),
    opts.includeAgencies
      ? part(async () => {
          const o = await loadAgencyOverview()
          for (const r of o.rows) agencyList.push({ id: r.id, name: r.name })
          return {
            pipeline_this_week: o.steps.map((s) => ({ step: s.eyebrow, value: s.value, meaning: s.label, change: s.change, weakest: s.weakest })),
            headline: o.story.headline,
            agencies: o.rows.map((r) => ({ id: r.id, name: r.name, team: r.team, open_roles: r.openRoles, shortlists_sent: r.putForward, last_active: r.lastActive, status: r.statusLabel })),
            stuck: o.stuck.map((s) => ({ group: s.label, meaning: s.meaning, count: s.count, agencies: s.agencies.map((a) => `${a.name} (${a.count})`) })),
          }
        })
      : Promise.resolve({ not_available_to_this_admin: true }),
    part(async () => {
      const { data, error } = await admin.from("cron_runs").select("job, started_at, finished_at, ok, summary").gte("finished_at", since).order("finished_at", { ascending: false }).limit(40)
      if (error) throw error
      return ((data ?? []) as Array<{ job: string; finished_at: string; ok: boolean; summary: unknown }>).map((r) => ({ job: r.job, finished: r.finished_at, ok: r.ok, summary: safeCronSummary(r.summary) }))
    }),
    part(async () => {
      const { data, error } = await admin.from("course_sync_runs").select("source, status, started_at, discovered_count, candidate_count").order("started_at", { ascending: false }).limit(12)
      if (error) throw error
      return ((data ?? []) as Array<{ source: string; status: string; started_at: string; discovered_count: number; candidate_count: number }>).map((r) => ({ source: r.source, status: r.status, started: r.started_at, found: r.discovered_count, sent_for_review: r.candidate_count }))
    }),
    part(async () => {
      const { data, error } = await admin.from("admin_audit_log").select("actor_id, area, action, target_type, target_id, to_value, created_at").order("created_at", { ascending: false }).limit(40)
      if (error) throw error
      const rows = (data ?? []) as Array<{ actor_id: string; area: string; action: string; target_type: string; target_id: string; to_value: unknown; created_at: string }>
      const ids = [...new Set(rows.map((r) => r.actor_id))]
      const { data: people } = ids.length ? await admin.from("profiles").select("id, full_name").in("id", ids) : { data: [] }
      const nameOf = new Map(((people ?? []) as Array<{ id: string; full_name: string | null }>).map((p) => [p.id, p.full_name]))
      return rows.map((r) => ({
        when: r.created_at,
        // The admin's name if they have set one; never their email address.
        who: redactAddresses(nameOf.get(r.actor_id) || "an admin"),
        area: r.area, action: r.action,
        // What kind of thing changed. Which person or agency, the values and
        // the reason are left out; a setting's key and on/off state are kept.
        on: r.target_type,
        ...(r.target_type === "setting" ? { setting: r.target_id, ...(r.target_id.startsWith("kill.") ? { now_off: !!(r.to_value && (r.to_value as { off?: unknown }).off === true) } : {}) } : {}),
      }))
    }),
  ])

  return {
    snapshot: {
      taken_at_utc: new Date().toISOString(),
      environment: process.env.VERCEL_ENV === "production" ? "production" : "staging or preview",
      integrations, scheduled_jobs_last_14_days: cron, course_sync_runs: sync, consumer, agencies, activity_log_newest_first: activity,
    },
    agencies: agencyList,
  }
}
