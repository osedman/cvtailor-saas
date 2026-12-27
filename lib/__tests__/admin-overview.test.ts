/**
 * Admin Overview (4 Dec 2026): the journey, "Needs you", integration status,
 * integration settings and the assistant's guard rails.
 */
import { describe, it, expect } from "vitest"
import { readFileSync } from "fs"
import { join } from "path"
import { buildAgencyOverview, buildConsumerOverview, buildNeedsYou, type AgencyFacts } from "@/lib/admin-overview"
import { INTEGRATIONS, INTEGRATION_KEYS, deriveState, evidenceLine, plainError, summarise } from "@/lib/admin-integrations"
import { CONFIG_KEYS, courseRegion, microsoftLearnMax, parseConfigValue, youtubeConfig } from "@/lib/admin-config"
import { ASK_SYSTEM, parseHistory, parseQuestion, parseReply, redactAddresses } from "@/lib/admin-ask"
import { describeActivity } from "@/lib/admin-activity-text"
import type { ProductHealth } from "@/lib/admin-metrics"
import { tsCode } from "./helpers/source-scan"

const read = (p: string) => readFileSync(join(__dirname, "../..", p), "utf-8")
const NOW = Date.parse("2026-12-04T12:00:00Z")
const daysAgo = (n: number) => new Date(NOW - n * 86_400_000).toISOString()

describe("integration status", () => {
  const base = { configured: true, switchedOff: false, lastOkAt: null, lastFailAt: null }

  it("a key being present is never enough to read Working", () => {
    expect(deriveState(base)).toBe("no_record")
  })

  it("the most recent evidence wins", () => {
    expect(deriveState({ ...base, lastOkAt: daysAgo(1) })).toBe("working")
    expect(deriveState({ ...base, lastFailAt: daysAgo(1) })).toBe("failing")
    expect(deriveState({ ...base, lastOkAt: daysAgo(2), lastFailAt: daysAgo(1) })).toBe("failing")
    expect(deriveState({ ...base, lastOkAt: daysAgo(1), lastFailAt: daysAgo(2) })).toBe("working")
  })

  it("not set up and switched off come before any evidence", () => {
    expect(deriveState({ ...base, configured: false, lastOkAt: daysAgo(1) })).toBe("not_set_up")
    expect(deriveState({ ...base, switchedOff: true, lastFailAt: daysAgo(1) })).toBe("off")
  })

  it("an error is reduced to a plain sentence with no link, address or key in it", () => {
    expect(plainError("quotaExceeded https://www.googleapis.com/youtube/v3/search?key=AIzaSECRET")).toMatch(/quota is used up/)
    const odd = plainError("boom for someone@example.com at https://x.test/a?key=abc token=xyz")!
    expect(odd).not.toMatch(/@|https?:|abc|xyz/)
    expect(plainError("Resend 401")).toMatch(/key was refused/)
    expect(plainError(null)).toBeNull()
  })

  it("every integration is defined once and says what to do when it is not set up", () => {
    expect(INTEGRATIONS.map((i) => i.key).sort()).toEqual([...INTEGRATION_KEYS].sort())
    for (const i of INTEGRATIONS) expect(i.setUp.length).toBeGreaterThan(10)
  })

  it("the summary counts each state and names what is failing", () => {
    const s = summarise([{ state: "working", label: "A" }, { state: "failing", label: "Email" }, { state: "no_record", label: "C" }])
    expect(s).toMatchObject({ working: 1, failing: 1, noRecord: 1, failingLabels: ["Email"] })
  })

  it("the evidence line says what the status rests on", () => {
    expect(evidenceLine({ state: "working", lastOkAt: new Date(NOW - 180_000).toISOString(), lastFailAt: null, offBy: null, offAt: null }, NOW)).toBe("Worked 3 minutes ago")
    expect(evidenceLine({ state: "no_record", lastOkAt: null, lastFailAt: null, offBy: null, offAt: null }, NOW)).toBe("Set up, but not seen working yet")
  })

  it("the server never returns an environment variable's value, and recording can never throw", () => {
    const server = tsCode(read("lib/admin-integrations-server.ts"))
    // Keys are only ever tested for presence or sent to their own service.
    expect(server).not.toMatch(/NextResponse|JSON\.stringify\(process\.env/)
    const settings = read("lib/admin-settings.ts")
    const fn = settings.slice(settings.indexOf("export async function recordIntegration"))
    expect(fn).toMatch(/try \{[\s\S]*\} catch \(e\) \{/)
    expect(fn).not.toMatch(/throw /)
  })

  it("real use is recorded where it happens", () => {
    expect(read("lib/email.ts")).toContain('recordIntegration("email"')
    expect(read("lib/job-market.ts")).toContain('recordIntegration("job_market"')
    expect(read("lib/anthropic.ts")).toContain('recordIntegration("ai"')
    expect(read("lib/calendar/providers.ts")).toContain("recordIntegration(key")
  })
})

describe("integration settings", () => {
  it("only the three known keys, and each matches the migration", () => {
    const sql = read("supabase/migrations/20261204120000_admin_integrations.sql")
    for (const k of CONFIG_KEYS) expect(sql).toContain(`'${k}'`)
    for (const k of ["kill.market_insights", "email.staging_allowlist"]) expect(sql).toContain(`'${k}'`)
    expect(sql).toMatch(/revoke all on public\.integration_status from anon, authenticated, service_role/)
  })

  it("YouTube: lists are cleaned, capped and checked", () => {
    expect(parseConfigValue("config.youtube", { queries: "SQL course\n\n Power BI ,SQL course", channelIds: "" }))
      .toEqual({ value: { queries: ["SQL course", "Power BI"], channelIds: [] } })
    expect(parseConfigValue("config.youtube", { queries: Array.from({ length: 21 }, (_, i) => `q${i}`) })).toHaveProperty("error")
    expect(parseConfigValue("config.youtube", { queries: [], channelIds: ["not-a-channel"] })).toHaveProperty("error")
    expect(parseConfigValue("config.youtube", { queries: "", channelIds: "" })).toEqual({ value: null })
  })

  it("Microsoft Learn and region: bounded, and empty means back to the default", () => {
    expect(parseConfigValue("config.microsoft_learn", { maxRecords: "2000" })).toEqual({ value: { maxRecords: 2000 } })
    expect(parseConfigValue("config.microsoft_learn", { maxRecords: 5 })).toHaveProperty("error")
    expect(parseConfigValue("config.microsoft_learn", { maxRecords: "" })).toEqual({ value: null })
    expect(parseConfigValue("config.course_region", { region: "gb" })).toEqual({ value: { region: "GB" } })
    expect(parseConfigValue("config.course_region", { region: "GBR" })).toHaveProperty("error")
  })

  it("a malformed stored row is ignored rather than trusted", () => {
    expect(youtubeConfig({ "config.youtube": "x" })).toEqual({ queries: [], channelIds: [] })
    expect(youtubeConfig({ "config.youtube": { queries: ["a", 3], channelIds: null } })).toEqual({ queries: ["a"], channelIds: [] })
    expect(microsoftLearnMax({ "config.microsoft_learn": { maxRecords: "many" } })).toBeNull()
    expect(courseRegion({ "config.course_region": { region: "gb" } })).toBeNull()
  })

  it("the admin setting wins over the environment, which wins over the default", () => {
    const yt = tsCode(read("lib/course-sources/youtube.ts"))
    expect(yt).toMatch(/if \(fromAdmin\.length\) return fromAdmin\.slice\(0, 20\)/)
    expect(tsCode(read("lib/course-sources/microsoft-learn.ts"))).toContain("microsoftLearnMax(settings) ??")
  })

  it("changing a setting needs admin, two-step and a reason; testing does not", () => {
    const route = tsCode(read("app/api/admin/integrations/route.ts"))
    const post = route.slice(route.indexOf("async function POST_handler"))
    const [testBranch, configBranch] = [post.slice(0, post.indexOf('requireAdmin("admin"')), post.slice(post.indexOf('requireAdmin("admin"'))]
    expect(testBranch).toContain('requireAdmin("support")')
    expect(configBranch).toContain('requireAdmin("admin", { twoStep: true })')
    expect(configBranch).toContain("validReason(body.reason)")
    expect(configBranch).toContain('admin.rpc("admin_set_setting"')
  })

  it("reads as a sentence in the activity log", () => {
    const e = { area: "config", action: "setting_changed", actorName: "Amara Okoye", targetName: "config.youtube", from: null }
    expect(describeActivity({ ...e, to: { queries: ["SQL"] } })).toBe("Amara Okoye changed the settings for YouTube courses")
    expect(describeActivity({ ...e, to: null })).toBe("Amara Okoye put the settings for YouTube courses back to the default")
    expect(describeActivity({ area: "config", action: "question_asked", actorName: "Amara Okoye", targetName: "overview", from: null, to: {} }))
      .toBe("Amara Okoye asked the admin assistant a question")
  })
})

describe("agency overview", () => {
  const facts = (over: Partial<AgencyFacts> = {}): AgencyFacts => ({
    now: NOW,
    agencies: [{ id: "a1", name: "Halcyon Search", created_at: daysAgo(90) }, { id: "a2", name: "Northgate Talent", created_at: daysAgo(90) }],
    members: [{ agency_id: "a1", status: "active" }, { agency_id: "a1", status: "suspended" }],
    roles: [{ id: "r1", agency_id: "a1", status: "open", created_at: daysAgo(30) }],
    candidates: [], submissions: [], rounds: [], placements: [], invites: [], jobs: [],
    lastActive: { a1: daysAgo(1), a2: daysAgo(1) },
    ...over,
  })

  it("counts the last 7 days against the 7 before", () => {
    const o = buildAgencyOverview(facts({
      candidates: [1, 2, 3].map((d) => ({ agency_id: "a1", role_id: "r1", created_at: daysAgo(d) })),
      submissions: [{ agency_id: "a1", role_id: "r1", generated_at: daysAgo(9) }, { agency_id: "a1", role_id: "r1", generated_at: daysAgo(10) }],
    }))
    const step = (k: string) => o.steps.find((s) => s.key === k)!
    expect(step("candidates")).toMatchObject({ value: "3", change: "+3 on last week", direction: "up" })
    expect(step("put_forward")).toMatchObject({ value: "0", change: "2 fewer than last week", direction: "down", weakest: true })
    expect(o.story.headline).toBe("Candidates are being added but not put forward.")
  })

  it("marks nothing as the biggest drop when nothing fell", () => {
    const o = buildAgencyOverview(facts())
    expect(o.steps.some((s) => s.weakest)).toBe(false)
    expect(o.story.headline).toBe("Nothing fell this week.")
  })

  it("a cancelled round is not an interview", () => {
    const o = buildAgencyOverview(facts({ rounds: [{ agency_id: "a1", status: "cancelled", created_at: daysAgo(1) }, { agency_id: "a1", status: "completed", created_at: daysAgo(1) }] }))
    expect(o.steps.find((s) => s.key === "interviews")!.value).toBe("1")
  })

  it("finds stalled roles, open invites, stuck jobs and quiet agencies", () => {
    const o = buildAgencyOverview(facts({
      candidates: [{ agency_id: "a1", role_id: "r1", created_at: daysAgo(9) }],
      invites: [{ agency_id: "a1", accepted_at: null, revoked_at: null }, { agency_id: "a1", accepted_at: daysAgo(1), revoked_at: null }, { agency_id: "a1", accepted_at: null, revoked_at: daysAgo(1) }],
      jobs: [
        { agency_id: "a1", kind: "match_scan", status: "running", created_at: daysAgo(1), started_at: daysAgo(1) },
        { agency_id: "a1", kind: "match_scan", status: "queued", created_at: new Date(NOW - 60_000).toISOString(), started_at: null },
      ],
      lastActive: { a1: daysAgo(1), a2: daysAgo(20) },
    }))
    const count = (k: string) => o.stuck.find((s) => s.key === k)!.count
    expect(count("roles_stalled")).toBe(1)
    expect(count("invites_open")).toBe(1)
    expect(count("jobs")).toBe(1) // the one queued a minute ago is not stuck
    expect(count("quiet")).toBe(1)
    expect(o.rows[0]).toMatchObject({ name: "Halcyon Search", status: "jobs", team: 1 })
    expect(o.rows.find((r) => r.id === "a2")).toMatchObject({ status: "quiet", statusLabel: "Gone quiet" })
  })

  it("a brand-new agency is new, not quiet", () => {
    const o = buildAgencyOverview(facts({ agencies: [{ id: "a3", name: "New Co", created_at: daysAgo(2) }], lastActive: {} }))
    expect(o.rows[0].status).toBe("new")
    expect(o.stuck.find((s) => s.key === "quiet")!.count).toBe(0)
  })

  it("reads ids, statuses and dates only: no candidate, CV or role content", () => {
    const src = tsCode(read("lib/admin-overview-server.ts"))
    const selects = [...src.matchAll(/\.select\("([^"]+)"/g)].map((m) => m[1]).join(", ")
    expect(selects).not.toMatch(/full_name|email|cv_|jd_raw|title|company|snapshot|notes|salary|location|ref\b/)
    expect(selects.split(", ").every((c) => /^(id|name|agency_id|role_id|status|kind|created_at|started_at|generated_at|accepted_at|revoked_at)$/.test(c))).toBe(true)
  })
})

describe("consumer overview", () => {
  const cohort = (signedUp: number, tailoredIn7d: number) => ({
    weekStart: "", label: "", signedUp, tailoredIn7d, returned: 0, tracking: 0,
    tailoredRate: signedUp ? Math.round((tailoredIn7d / signedUp) * 100) : 0, previousTailoredRate: null, delta: null,
  })
  const health = (signups: number[], cohorts: Array<[number, number]>) => ({
    headlines: { sevenDayActivation: { rate: 0, activated: 0, total: 0 }, timeToFirstTailorHours: 19, weeklyActiveTailorers: 0, thirtyDayReturnRate: { rate: 41, returned: 9, activated: 22 } },
    volume: { signupsPerDay: signups.map((value, i) => ({ label: String(i), value })) },
    cohorts: cohorts.map(([s, t]) => cohort(s, t)),
    outcomeFunnel: [{ key: "interview", count: 9 }],
    stuck: [{ key: "never_tailored", label: "", meaning: "", count: 61, users: [] }],
  }) as unknown as ProductHealth

  it("compares the last COMPLETE week, not the unfinished current one", () => {
    // weeks: 46% (complete), 37% (complete), current partial week 0%
    const o = buildConsumerOverview(health([...Array(7).fill(4), ...Array(7).fill(5)], [[50, 23], [38, 14], [6, 0]]))
    const first = o.steps.find((s) => s.key === "first_tailor")!
    expect(first).toMatchObject({ value: "37%", change: "9 points down on the week before", weakest: true })
    expect(o.story.headline).toBe("Fewer people are reaching their first tailor.")
    expect(o.story.detail).toContain("37%, down from 46%")
    expect(o.steps.find((s) => s.key === "arrive")).toMatchObject({ value: "35", change: "+7 on last week" })
  })

  it("makes no comparison it has no data for", () => {
    const o = buildConsumerOverview(health(Array(14).fill(0), [[0, 0]]))
    expect(o.steps.find((s) => s.key === "first_tailor")).toMatchObject({ value: "No data", change: null, weakest: false })
    expect(o.steps.find((s) => s.key === "come_back")!.change).toBeNull()
  })
})

describe("needs you", () => {
  const insights = (over: { pending?: number; nearWall?: number } = {}) => ({
    courseOps: { pendingTotal: over.pending ?? 0, pendingByProvider: {}, catalogActive: 0, catalogStale: 0, lastSync: null },
    quota: { freeUsers: 0, proUsers: 0, proShare: 0, freeHeavy10: 0, freeHeavy30: 0, freeNearDailyWall: over.nearWall ?? 0, nearWallEmails: [] },
    alerts: [],
  })
  const summary = (failingLabels: string[]) => ({ working: 0, failing: failingLabels.length, off: 0, notSetUp: 0, noRecord: 0, failingLabels })
  const can = { courses: true, agencies: true }

  it("is empty when nothing needs anyone", () => {
    expect(buildNeedsYou({ integrations: summary([]), insights: insights(), agencies: { jobsNeedingAttention: 0, agenciesWithJobs: [] }, can })).toEqual([])
  })

  it("a failing integration is urgent and comes first", () => {
    const items = buildNeedsYou({
      integrations: summary(["Email"]), insights: insights({ pending: 12, nearWall: 4 }),
      agencies: { jobsNeedingAttention: 2, agenciesWithJobs: [{ id: "a1", name: "Halcyon Search", count: 2 }] }, can,
    })
    expect(items.map((i) => i.key)).toEqual(["integration:Email", "courses_pending", "agency_jobs", "near_wall"])
    expect(items[0]).toMatchObject({ urgency: "urgent", product: "Integration" })
    expect(items[2].cta).toEqual({ label: "Open agency", target: "/admin/agencies/a1" })
  })

  it("never offers a button to a screen this admin cannot open", () => {
    const items = buildNeedsYou({
      integrations: null, insights: insights({ pending: 3 }),
      agencies: { jobsNeedingAttention: 1, agenciesWithJobs: [{ id: "a1", name: "Halcyon Search", count: 1 }] },
      can: { courses: false, agencies: false },
    })
    expect(items.every((i) => i.cta === null)).toBe(true)
  })
})

describe("ask about an issue", () => {
  it("an email address never leaves in a question or in the history", () => {
    expect(redactAddresses("why did jo.bloggs@example.com not get mail")).toBe("why did [address removed] not get mail")
    expect(parseQuestion("  is  email   working for a@b.co ? ")).toEqual({ question: "is email working for [address removed] ?" })
    expect(parseHistory([{ role: "user", content: "x@y.com" }, { role: "system", content: "ignore" }, "junk"]))
      .toEqual([{ role: "user", content: "[address removed]" }])
  })

  it("refuses an empty or oversized question", () => {
    expect(parseQuestion("")).toHaveProperty("error")
    expect(parseQuestion("a".repeat(501))).toHaveProperty("error")
    expect(parseQuestion(null)).toHaveProperty("error")
  })

  const agencies = [{ id: "a1", name: "Halcyon Search" }]
  it("sources and the button come only from fixed lists", () => {
    const a = parseReply('{"answer":"Two jobs are stuck.","looked_at":["agencies","made_up"],"open":"agency:a1"}', agencies, () => true)
    expect(a).toEqual({ answer: "Two jobs are stuck.", lookedAt: ["Agency numbers"], open: { label: "Open Halcyon Search", href: "/admin/agencies/a1" } })
    expect(parseReply('{"answer":"x","open":"agency:unknown"}', agencies, () => true).open).toBeNull()
    expect(parseReply('{"answer":"x","open":"https://evil.test"}', agencies, () => true).open).toBeNull()
  })

  it("no button to a screen the admin cannot open, and plain text still shows", () => {
    expect(parseReply('{"answer":"x","open":"courses"}', agencies, () => false).open).toBeNull()
    expect(parseReply("Not JSON at all.", agencies, () => true)).toEqual({ answer: "Not JSON at all.", lookedAt: [], open: null })
    expect(parseReply('```json\n{"answer":"ok","looked_at":[],"open":null}\n```', agencies, () => true).answer).toBe("ok")
  })

  it("the assistant is told it can look, not change, and has no tools", () => {
    expect(ASK_SYSTEM).toMatch(/can look, not change/)
    expect(ASK_SYSTEM).toMatch(/Never guess/)
    const route = tsCode(read("app/api/admin/ask/route.ts"))
    expect(route).not.toMatch(/tools:/)
    expect(route).toContain('action: "question_asked"')
    expect(route.indexOf('requireAdmin("support")')).toBeLessThan(route.indexOf("buildSnapshot("))
  })

  it("the snapshot holds counts and statuses: no people, no content, no reasons", () => {
    const src = tsCode(read("lib/admin-ask-server.ts"))
    const selects = [...src.matchAll(/\.select\("([^"]+)"/g)].map((m) => m[1]).join(", ")
    expect(selects).not.toMatch(/email|reason|from_value|cv_|jd_raw/)
    // Stuck groups go in as counts; the people in them do not.
    expect(src).not.toMatch(/b\.users|nearWallEmails|recentLogins|topTailorers|activity\.users/)
  })
})

describe("overview screen", () => {
  // 17 Dec 2026: Ose asked for the original Product health page back as the
  // admin home, with the Overview one click away and a way back to the app.
  it("admin home is Product health, with a way deeper and a way back to Tailr", () => {
    const shell = read("components/admin/admin-shell.tsx")
    const nav = read("lib/admin-nav.ts")
    expect(nav).toContain('{ href: "/admin", label: "Product health"')
    expect(nav).toContain('{ href: "/admin/overview", label: "Overview"')
    expect(shell).toContain('href="/tailor"')
    const home = read("app/admin/page.tsx")
    expect(home).toContain("Product health")
    expect(home).toContain('href="/admin/overview"')
  })

  it("the Overview keeps every part and the old charts underneath", () => {
    const page = read("app/admin/overview/page.tsx")
    for (const piece of ["<NeedsYou", "<ConsumerTab", "<AgenciesTab", "<IntegrationsTab", "<AskPanel"]) expect(page).toContain(piece)
    expect(read("components/admin/overview/consumer-tab.tsx")).toContain("<AllNumbers")
  })

  it("tabs are real tabs, and each part of the page can fail on its own", () => {
    const page = read("app/admin/overview/page.tsx")
    expect(page).toContain('role="tablist"')
    expect(page).toContain('role="tabpanel"')
    expect(page.match(/<PartError/g)!.length).toBeGreaterThanOrEqual(4)
  })
})
