/**
 * The agency half of the admin Overview, read from the database (4 Dec 2026).
 * Server-only. The rules are in lib/admin-overview.ts.
 *
 * COUNTS ONLY. Every query selects ids, statuses and dates. No candidate
 * name, CV, job description or client detail is read.
 */
import { agencyAdmin } from "@/lib/agency/db"
import { buildAgencyOverview, type AgencyFacts, type AgencyOverview } from "@/lib/admin-overview"

export async function loadAgencyOverview(): Promise<AgencyOverview> {
  const db = agencyAdmin()
  const ok = <T,>(res: { data: T[] | null; error: { message: string } | null }): T[] => {
    if (res.error) throw new Error(res.error.message)
    return res.data ?? []
  }
  const [agencies, members, roles, candidates, submissions, rounds, placements, invites, jobs, recent] = await Promise.all([
    db.from("agencies").select("id, name, created_at").order("created_at", { ascending: false }).limit(500),
    db.from("members").select("agency_id, status").limit(5000),
    db.from("job_roles").select("id, agency_id, status, created_at").is("discarded_at", null).limit(5000),
    db.from("candidates").select("agency_id, role_id, created_at").order("created_at", { ascending: false }).limit(20000),
    db.from("submissions").select("agency_id, role_id, generated_at").limit(5000),
    db.from("interview_rounds").select("agency_id, status, created_at").order("created_at", { ascending: false }).limit(5000),
    db.from("placements").select("agency_id, created_at").is("voided_at", null).limit(5000),
    db.from("client_invites").select("agency_id, accepted_at, revoked_at").limit(5000),
    db.from("ingestion_jobs").select("agency_id, kind, status, created_at, started_at").in("status", ["queued", "running", "failed"]).limit(2000),
    db.from("audit_log").select("agency_id, created_at").order("created_at", { ascending: false }).limit(3000),
  ])

  const agencyRows = ok<AgencyFacts["agencies"][number]>(agencies)
  const lastActive: Record<string, string | null> = {}
  for (const r of ok<{ agency_id: string; created_at: string }>(recent)) lastActive[r.agency_id] ??= r.created_at
  // An agency missing from the newest rows may still have older activity.
  await Promise.all(agencyRows.filter((a) => !(a.id in lastActive)).map(async (a) => {
    const { data } = await db.from("audit_log").select("created_at").eq("agency_id", a.id).order("created_at", { ascending: false }).limit(1)
    lastActive[a.id] = (data as Array<{ created_at: string }> | null)?.[0]?.created_at ?? null
  }))

  return buildAgencyOverview({
    now: Date.now(),
    agencies: agencyRows,
    members: ok(members), roles: ok(roles), candidates: ok(candidates), submissions: ok(submissions),
    rounds: ok(rounds), placements: ok(placements), invites: ok(invites), jobs: ok(jobs),
    lastActive,
  })
}

