/**
 * The admin Overview (4 Dec 2026): the story an admin reads top to bottom.
 * Pure and client-safe. Built to the Figma frames "Admin — Overview ·
 * Consumer tab / Agencies tab / Integrations tab".
 *
 *   Needs you   → what to act on today, across both products, urgent first
 *   The journey → the steps people go through, this week against last,
 *                 with the weakest step marked
 *   Stuck       → where people (or agencies) stop
 *
 * Everything here is counts. Agency data is counted per agency by name; no
 * candidate, CV or role content is read to build it.
 */
import type { ProductHealth } from "@/lib/admin-metrics"
import type { AdminInsights } from "@/lib/admin-insights"
import type { IntegrationSummary } from "@/lib/admin-integrations"
import { jobAttention } from "@/lib/admin-agencies"

const DAY = 86_400_000

export interface JourneyStep {
  key: string
  eyebrow: string
  value: string
  label: string
  /** A sentence comparing with last week, or null when there is nothing to compare. */
  change: string | null
  direction: "up" | "down" | "flat" | null
  weakest: boolean
}

export interface Story {
  headline: string
  detail: string
  cta: { label: string; target: string } | null
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

function countChange(now: number, before: number): Pick<JourneyStep, "change" | "direction"> {
  const d = now - before
  if (d === 0) return { change: "No change on last week", direction: "flat" }
  return d > 0
    ? { change: `+${d} on last week`, direction: "up" }
    : { change: `${-d} fewer than last week`, direction: "down" }
}

/** The step that fell furthest, as a share of where it was. None if nothing fell. */
function markWeakest(steps: JourneyStep[], drops: Array<number | null>): void {
  let worst = -1
  let worstDrop = 0
  drops.forEach((d, i) => {
    if (d !== null && d < worstDrop) { worstDrop = d; worst = i }
  })
  if (worst >= 0) steps[worst].weakest = true
}

// ── Consumer ──────────────────────────────────────────────────────────────

export interface ConsumerOverview { steps: JourneyStep[]; story: Story }

export function buildConsumerOverview(health: ProductHealth): ConsumerOverview {
  const days = health.volume.signupsPerDay
  const sum = (rows: typeof days) => rows.reduce((n, d) => n + d.value, 0)
  const signupsNow = sum(days.slice(-7))
  const signupsBefore = sum(days.slice(-14, -7))

  // The newest cohort is still inside its 7 days, so its rate is unfinished.
  // Compare the last COMPLETE week with the one before it.
  const complete = health.cohorts.slice(0, -1)
  const last = complete[complete.length - 1] ?? null
  const prior = complete[complete.length - 2] ?? null
  const rateDelta = last && prior && prior.signedUp > 0 && last.signedUp > 0 ? last.tailoredRate - prior.tailoredRate : null

  const ret = health.headlines.thirtyDayReturnRate
  const stage = (key: string) => health.outcomeFunnel.find((s) => s.key === key)?.count ?? 0
  const outcomes = stage("interview")

  const steps: JourneyStep[] = [
    { key: "arrive", eyebrow: "1 · Arrive", value: String(signupsNow), label: "new sign-ups in 7 days",
      ...countChange(signupsNow, signupsBefore), weakest: false },
    { key: "first_tailor", eyebrow: "2 · First tailor", value: last && last.signedUp > 0 ? `${last.tailoredRate}%` : "No data",
      label: "of last week's sign-ups tailored within 7 days",
      change: rateDelta === null ? null : rateDelta === 0 ? "No change on the week before" : `${Math.abs(rateDelta)} points ${rateDelta > 0 ? "up" : "down"} on the week before`,
      direction: rateDelta === null ? null : rateDelta === 0 ? "flat" : rateDelta > 0 ? "up" : "down", weakest: false },
    { key: "come_back", eyebrow: "3 · Come back", value: ret.activated > 0 ? `${ret.rate}%` : "No data",
      label: "tailored on a second day, last 30 days", change: null, direction: null, weakest: false },
    { key: "outcome", eyebrow: "4 · Outcome", value: String(outcomes),
      label: "reached interview or offer", change: null, direction: null, weakest: false },
  ]
  markWeakest(steps, [
    signupsBefore > 0 ? (signupsNow - signupsBefore) / signupsBefore : null,
    rateDelta !== null && prior && prior.tailoredRate > 0 ? rateDelta / prior.tailoredRate : null,
    null, null,
  ])

  const never = health.stuck.find((b) => b.key === "never_tailored")?.count ?? 0
  const hours = health.headlines.timeToFirstTailorHours
  const weakest = steps.find((s) => s.weakest)?.key
  let story: Story
  if (weakest === "first_tailor" && last && prior) {
    story = {
      headline: "Fewer people are reaching their first tailor.",
      detail: `${last.tailoredIn7d} of last week's ${plural(last.signedUp, "sign-up")} tailored within a week: ${last.tailoredRate}%, down from ${prior.tailoredRate}%.${hours != null ? ` People who do tailor take a median of ${hours} hours to get there.` : ""}`,
      cta: never > 0 ? { label: "See who has not tailored", target: "stuck:never_tailored" } : null,
    }
  } else if (weakest === "arrive") {
    story = {
      headline: "Fewer people are arriving.",
      detail: `${plural(signupsNow, "person", "people")} signed up in the last 7 days, down from ${signupsBefore} the week before. The rest of the journey is holding.`,
      cta: null,
    }
  } else if (never > 0) {
    story = {
      headline: "Nothing fell this week. The largest gap is still the first tailor.",
      detail: `${plural(never, "person has", "people have")} signed up and never tailored.`,
      cta: { label: "See who has not tailored", target: "stuck:never_tailored" },
    }
  } else {
    story = { headline: "Nothing fell this week.", detail: "Every step is level with or above last week.", cta: null }
  }
  return { steps, story }
}

// ── Agencies ──────────────────────────────────────────────────────────────

export interface AgencyFacts {
  now: number
  agencies: Array<{ id: string; name: string; created_at: string }>
  members: Array<{ agency_id: string; status: string }>
  roles: Array<{ id: string; agency_id: string; status: string; created_at: string }>
  /** One row per candidate: when it was added, to which role. Nothing else. */
  candidates: Array<{ agency_id: string; role_id: string; created_at: string }>
  /** One row per shortlist sent to a client. */
  submissions: Array<{ agency_id: string; role_id: string; generated_at: string }>
  rounds: Array<{ agency_id: string; status: string; created_at: string }>
  placements: Array<{ agency_id: string; created_at: string }>
  invites: Array<{ agency_id: string; accepted_at: string | null; revoked_at: string | null }>
  jobs: Array<{ agency_id: string; kind: string; status: string; created_at: string; started_at: string | null }>
  /** agency id → its most recent activity, if any. */
  lastActive: Record<string, string | null>
}

export interface AgencyRow {
  id: string
  name: string
  team: number
  openRoles: number
  putForward: number
  lastActive: string | null
  status: "healthy" | "jobs" | "quiet" | "new"
  statusLabel: string
}

export interface AgencyStuck {
  key: string
  label: string
  meaning: string
  count: number
  agencies: Array<{ id: string; name: string; count: number }>
}

export interface AgencyOverview {
  steps: JourneyStep[]
  story: Story
  rows: AgencyRow[]
  stuck: AgencyStuck[]
  jobsNeedingAttention: number
  agenciesWithJobs: Array<{ id: string; name: string; count: number }>
}

const FELL: Record<string, string> = {
  roles: "Fewer roles were opened this week.",
  candidates: "Fewer candidates were added this week.",
  interviews: "Fewer interviews were set up this week.",
  placed: "Fewer placements were recorded this week.",
}

export const QUIET_DAYS = 14
export const ROLE_STALL_DAYS = 7

export function buildAgencyOverview(f: AgencyFacts): AgencyOverview {
  const inWindow = (iso: string, from: number, to: number) => {
    const t = Date.parse(iso)
    return t > from && t <= to
  }
  const thisWeek = (iso: string) => inWindow(iso, f.now - 7 * DAY, f.now)
  const lastWeek = (iso: string) => inWindow(iso, f.now - 14 * DAY, f.now - 7 * DAY)
  const pair = <T,>(rows: T[], at: (r: T) => string) => [rows.filter((r) => thisWeek(at(r))).length, rows.filter((r) => lastWeek(at(r))).length] as const

  const liveRounds = f.rounds.filter((r) => r.status !== "cancelled")
  const [rolesNow, rolesBefore] = pair(f.roles, (r) => r.created_at)
  const [candNow, candBefore] = pair(f.candidates, (r) => r.created_at)
  const [subNow, subBefore] = pair(f.submissions, (r) => r.generated_at)
  const [roundNow, roundBefore] = pair(liveRounds, (r) => r.created_at)
  const [placeNow, placeBefore] = pair(f.placements, (r) => r.created_at)

  const step = (key: string, eyebrow: string, now: number, before: number, label: string): JourneyStep =>
    ({ key, eyebrow, value: String(now), label, ...countChange(now, before), weakest: false })
  const steps = [
    step("roles", "1 · Roles opened", rolesNow, rolesBefore, rolesNow === 1 ? "new role" : "new roles"),
    step("candidates", "2 · Candidates added", candNow, candBefore, "across all roles"),
    step("put_forward", "3 · Put forward", subNow, subBefore, subNow === 1 ? "shortlist sent to a client" : "shortlists sent to a client"),
    step("interviews", "4 · Interviews", roundNow, roundBefore, roundNow === 1 ? "round set up" : "rounds set up"),
    step("placed", "5 · Placed", placeNow, placeBefore, placeNow === 1 ? "placement recorded" : "placements recorded"),
  ]
  const rel = (now: number, before: number) => (before > 0 ? (now - before) / before : null)
  markWeakest(steps, [rel(rolesNow, rolesBefore), rel(candNow, candBefore), rel(subNow, subBefore), rel(roundNow, roundBefore), rel(placeNow, placeBefore)])

  const nameOf = new Map(f.agencies.map((a) => [a.id, a.name]))
  const tally = (ids: string[]) => {
    const counts = new Map<string, number>()
    for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1)
    return [...counts.entries()]
      .map(([id, count]) => ({ id, name: nameOf.get(id) ?? "Unknown agency", count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  }

  // Where agencies are stuck.
  const submittedRoles = new Set(f.submissions.map((s) => s.role_id))
  const rolesWithCandidates = new Set(f.candidates.map((c) => c.role_id))
  const stalledRoles = f.roles.filter((r) =>
    r.status !== "closed" && f.now - Date.parse(r.created_at) >= ROLE_STALL_DAYS * DAY &&
    rolesWithCandidates.has(r.id) && !submittedRoles.has(r.id))
  const openInvites = f.invites.filter((i) => !i.accepted_at && !i.revoked_at)
  const attention = f.jobs.filter((j) => jobAttention({ kind: j.kind, status: j.status, createdAt: j.created_at, startedAt: j.started_at }, f.now))
  const quiet = f.agencies.filter((a) => {
    if (f.now - Date.parse(a.created_at) < QUIET_DAYS * DAY) return false
    const last = f.lastActive[a.id]
    return !last || f.now - Date.parse(last) >= QUIET_DAYS * DAY
  })
  const quietIds = new Set(quiet.map((a) => a.id))
  const jobsBy = tally(attention.map((j) => j.agency_id))
  const jobsOf = new Map(jobsBy.map((j) => [j.id, j.count]))

  const stuck: AgencyStuck[] = [
    { key: "roles_stalled", label: `Roles open ${ROLE_STALL_DAYS} or more days with no one put forward`,
      meaning: "The role has candidates but no shortlist has gone to the client.", count: stalledRoles.length, agencies: tally(stalledRoles.map((r) => r.agency_id)) },
    { key: "invites_open", label: "Client invites not accepted",
      meaning: "A hiring manager was invited and has not signed in.", count: openInvites.length, agencies: tally(openInvites.map((i) => i.agency_id)) },
    { key: "jobs", label: "Jobs that failed or stalled",
      meaning: "CV reads, scoring, match scans or transcriptions that did not finish.", count: attention.length, agencies: jobsBy },
    { key: "quiet", label: `Agencies with no activity in ${QUIET_DAYS} days`,
      meaning: "Nothing recorded by anyone on the team.", count: quiet.length, agencies: quiet.map((a) => ({ id: a.id, name: a.name, count: 1 })) },
  ].sort((a, b) => b.count - a.count)

  const rows: AgencyRow[] = f.agencies.map((a) => {
    const jobs = jobsOf.get(a.id) ?? 0
    const isNew = f.now - Date.parse(a.created_at) < QUIET_DAYS * DAY
    const status: AgencyRow["status"] = jobs > 0 ? "jobs" : quietIds.has(a.id) ? "quiet" : isNew && !f.lastActive[a.id] ? "new" : "healthy"
    return {
      id: a.id, name: a.name,
      team: f.members.filter((m) => m.agency_id === a.id && m.status === "active").length,
      openRoles: f.roles.filter((r) => r.agency_id === a.id && r.status !== "closed").length,
      putForward: f.submissions.filter((s) => s.agency_id === a.id).length,
      lastActive: f.lastActive[a.id] ?? null,
      status,
      statusLabel: status === "jobs" ? `${plural(jobs, "job")} need attention` : status === "quiet" ? "Gone quiet" : status === "new" ? "New" : "Healthy",
    }
  }).sort((a, b) => {
    const rank = { jobs: 0, quiet: 1, new: 2, healthy: 3 }
    return rank[a.status] - rank[b.status] || (b.lastActive ?? "").localeCompare(a.lastActive ?? "")
  })

  // The story: the step that fell, else the biggest stuck group, else all clear.
  const weakest = steps.find((s) => s.weakest)?.key
  const addedNotForward = tally(f.candidates.filter((c) => thisWeek(c.created_at)).map((c) => c.agency_id))
    .filter((a) => !f.submissions.some((s) => s.agency_id === a.id && thisWeek(s.generated_at)))
  let story: Story
  if (f.agencies.length === 0) {
    story = { headline: "No agencies yet.", detail: "Create the first one from the Agencies screen.", cta: { label: "Open Agencies", target: "/admin/agencies" } }
  } else if (weakest === "put_forward") {
    story = {
      headline: "Candidates are being added but not put forward.",
      detail: `${plural(candNow, "candidate was", "candidates were")} added this week and ${plural(subNow, "shortlist")} went to a client, down from ${subBefore}.${addedNotForward.length ? ` ${plural(addedNotForward.length, "agency", "agencies")} added candidates and sent nothing.` : ""}`,
      cta: stalledRoles.length ? { label: "See those agencies", target: "stuck:roles_stalled" } : null,
    }
  } else if (weakest) {
    const s = steps.find((x) => x.weakest)!
    story = {
      headline: FELL[s.key] ?? `${s.eyebrow.replace(/^\d · /, "")} fell this week.`,
      detail: `${s.value} ${s.label} this week. ${s.change}.`,
      cta: null,
    }
  } else if (stuck[0].count > 0) {
    story = {
      headline: "Nothing fell this week. One thing is waiting.",
      detail: `${stuck[0].label}: ${stuck[0].count}. ${stuck[0].meaning}`,
      cta: { label: "See those agencies", target: `stuck:${stuck[0].key}` },
    }
  } else {
    story = { headline: "Nothing fell this week.", detail: "No role is stalled, no job is waiting and every agency has been active.", cta: null }
  }

  return { steps, story, rows, stuck, jobsNeedingAttention: attention.length, agenciesWithJobs: jobsBy }
}

// ── Needs you ─────────────────────────────────────────────────────────────

export type Urgency = "urgent" | "week" | "watch"
export const URGENCY_LABELS: Record<Urgency, string> = { urgent: "Urgent", week: "This week", watch: "Keep an eye on" }

export interface NeedsYouItem {
  key: string
  urgency: Urgency
  product: "Consumer" | "Agencies" | "Integration"
  title: string
  detail: string
  cta: { label: string; target: string } | null
}

/**
 * What an admin should act on, most urgent first. A failing integration is
 * always urgent: it is the one thing here that is stopping people right now.
 */
export function buildNeedsYou(input: {
  integrations: IntegrationSummary | null
  insights: Pick<AdminInsights, "courseOps" | "quota" | "alerts"> | null
  agencies: Pick<AgencyOverview, "jobsNeedingAttention" | "agenciesWithJobs"> | null
  /** Which screens this admin can open, so a button never leads to a refusal. */
  can: { courses: boolean; agencies: boolean }
}): NeedsYouItem[] {
  const items: NeedsYouItem[] = []

  for (const label of input.integrations?.failingLabels ?? []) {
    items.push({
      key: `integration:${label}`, urgency: "urgent", product: "Integration",
      title: `${label} is failing`,
      detail: "Its last use did not work. Open Integrations to see what went wrong and test it.",
      cta: { label: "Open Integrations", target: "tab:integrations" },
    })
  }

  const pending = input.insights?.courseOps.pendingTotal ?? 0
  if (pending > 0) {
    items.push({
      key: "courses_pending", urgency: pending >= 50 ? "urgent" : "week", product: "Consumer",
      title: `${plural(pending, "course is", "courses are")} waiting for review`,
      detail: "A skill with no approved course shows people an empty plan.",
      cta: input.can.courses ? { label: "Review courses", target: "/admin/courses" } : null,
    })
  }

  const jobs = input.agencies?.jobsNeedingAttention ?? 0
  if (jobs > 0) {
    const top = input.agencies!.agenciesWithJobs[0]
    const others = input.agencies!.agenciesWithJobs.length - 1
    items.push({
      key: "agency_jobs", urgency: "week", product: "Agencies",
      title: `${plural(jobs, "agency job needs", "agency jobs need")} attention`,
      detail: top ? `${top.count} at ${top.name}${others > 0 ? ` and ${plural(others, "other agency", "other agencies")}` : ""}. They failed or have not finished.` : "They failed or have not finished.",
      cta: input.can.agencies && top ? { label: "Open agency", target: `/admin/agencies/${top.id}` } : null,
    })
  }

  const stuckSkills = input.insights?.alerts.find((a) => a.key === "enrichment_stuck")?.count ?? 0
  if (stuckSkills > 0) {
    items.push({
      key: "enrichment_stuck", urgency: stuckSkills >= 20 ? "urgent" : "week", product: "Consumer",
      title: `${plural(stuckSkills, "career-path skill has", "career-path skills have")} no plan`,
      detail: "People see these skills with nothing to do under them.",
      cta: { label: "Open Insights", target: "/admin/insights" },
    })
  }

  const nearWall = input.insights?.quota.freeNearDailyWall ?? 0
  if (nearWall > 0) {
    items.push({
      key: "near_wall", urgency: "watch", product: "Consumer",
      title: `${plural(nearWall, "person is", "people are")} close to the free limit`,
      detail: "They tailored 40 or more times in the last 30 days and may hit the limit this week.",
      cta: { label: "Open Insights", target: "/admin/insights" },
    })
  }

  const mismatch = input.insights?.alerts.find((a) => a.key === "auth_profile_mismatch")?.count ?? 0
  if (mismatch > 0) {
    items.push({
      key: "auth_profile_mismatch", urgency: "watch", product: "Consumer",
      title: `${plural(mismatch, "account has", "accounts have")} no profile`,
      detail: "The number of sign-in accounts and profiles differ, so some totals on this page are slightly off.",
      cta: null,
    })
  }

  const rank: Record<Urgency, number> = { urgent: 0, week: 1, watch: 2 }
  return items.sort((a, b) => rank[a.urgency] - rank[b.urgency])
}
