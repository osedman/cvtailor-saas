/**
 * Building a pack from the page's side, with a fake fetcher (no network).
 * The steps reported are the ones that really happened.
 */
import { describe, it, expect } from "vitest"
import { buildPack, type BuildStep, type StepState } from "../apply/run"

const PACK = {
  id: "p1", job_url: "https://boards.greenhouse.io/northwind/jobs/1", status: "building", applied_at: null,
  job: { source: "board_api", board: "greenhouse", title: "Lead PM", company: "Northwind", location: "London", description: "Own the roadmap.", questions: [], applyUrl: null },
  questions: [], answers: [], tailor_history_id: null, tracker_id: null,
}
const ANSWERS = [{ id: "f0", question: "Why Northwind?", kind: "free", answer: "Because.", sources: ["a line"], state: "ready", note: "", wordLimit: null, edited: false }]

type Route = { status?: number; body?: unknown; throws?: boolean }

function harness(routes: Record<string, Route>) {
  const calls: Array<{ key: string; body: unknown }> = []
  const steps: Array<[BuildStep, StepState]> = []
  const fetcher = async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${url}`
    calls.push({ key, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    const r = routes[key]
    if (!r) return new Response("{}", { status: 500 })
    if (r.throws) throw new Error("network down")
    return new Response(JSON.stringify(r.body ?? {}), { status: r.status ?? 200 })
  }
  return { calls, steps, deps: { fetcher, onStep: (s: BuildStep, st: StepState) => { steps.push([s, st]) } } }
}

const happy: Record<string, Route> = {
  "POST /api/apply-pack": { body: { pack: PACK, existing: false } },
  "POST /api/tailor": { body: { historyId: "h1", result: {} } },
  "POST /api/apply-pack/p1/answers": { body: { answers: ANSWERS } },
  "PATCH /api/apply-pack/p1": { body: { pack: { ...PACK, status: "ready", tailor_history_id: "h1", tracker_id: "t1" } } },
}

const last = (steps: Array<[BuildStep, StepState]>) => Object.fromEntries(steps)

describe("building a pack", () => {
  it("reads, tailors and drafts side by side, then puts the pack together", async () => {
    const h = harness(happy)
    const out = await buildPack({ url: "boards.greenhouse.io/northwind/jobs/1", cv: "my cv" }, h.deps)
    expect(out).toMatchObject({ ok: true, reopened: false, answersFailed: false, pack: { status: "ready", tracker_id: "t1", answers: ANSWERS } })
    expect(last(h.steps)).toEqual({ read: "done", tailor: "done", answers: "done", assemble: "done" })
    expect(h.calls.map((c) => c.key)).toEqual(["POST /api/apply-pack", "POST /api/tailor", "POST /api/apply-pack/p1/answers", "PATCH /api/apply-pack/p1"])
  })

  it("counts as one tailor: the existing route, with the job as it was read", async () => {
    const h = harness(happy)
    await buildPack({ url: "x.com/job", cv: "my cv" }, h.deps)
    expect(h.calls.find((c) => c.key === "POST /api/tailor")?.body).toEqual({ cv: "my cv", jobDescription: "Own the roadmap.", jobUrl: PACK.job_url })
    expect(h.calls.at(-1)?.body).toEqual({ tailorHistoryId: "h1" })
  })

  it("does not start assembling before the tailor is back", async () => {
    const h = harness(happy)
    await buildPack({ url: "x.com/job", cv: "my cv" }, h.deps)
    const at = (s: BuildStep, st: StepState) => h.steps.findIndex(([a, b]) => a === s && b === st)
    expect(at("assemble", "running")).toBeGreaterThan(at("tailor", "done"))
    expect(at("tailor", "running")).toBeGreaterThan(at("read", "done"))
  })

  it("asks for a paste when the link can't be read, and starts nothing else", async () => {
    const h = harness({ "POST /api/apply-pack": { status: 422, body: { error: "This site's terms don't allow us to read its pages.", fallback: "paste" } } })
    const out = await buildPack({ url: "linkedin.com/jobs/view/1", cv: "my cv" }, h.deps)
    expect(out).toEqual({ ok: false, kind: "paste", message: "This site's terms don't allow us to read its pages." })
    expect(h.calls).toHaveLength(1)
    expect(last(h.steps)).toEqual({ read: "failed" })
  })

  it("reopens a finished pack for the same link without tailoring again", async () => {
    const h = harness({ "POST /api/apply-pack": { body: { pack: { ...PACK, status: "ready" }, existing: true } } })
    const out = await buildPack({ url: "x.com/job", cv: "my cv" }, h.deps)
    expect(out).toMatchObject({ ok: true, reopened: true })
    expect(h.calls).toHaveLength(1)
  })

  it("finishes a pack that was left half-built", async () => {
    const h = harness({ ...happy, "POST /api/apply-pack": { body: { pack: PACK, existing: true } } })
    const out = await buildPack({ url: "x.com/job", cv: "my cv" }, h.deps)
    expect(out).toMatchObject({ ok: true, reopened: false })
    expect(h.calls).toHaveLength(4)
  })

  it("still gives the pack when the answers could not be drafted", async () => {
    const h = harness({ ...happy, "POST /api/apply-pack/p1/answers": { status: 500, body: { error: "x" } } })
    const out = await buildPack({ url: "x.com/job", cv: "my cv" }, h.deps)
    expect(out).toMatchObject({ ok: true, answersFailed: true, pack: { status: "ready" } })
    expect(last(h.steps)).toMatchObject({ answers: "failed", assemble: "done" })
  })

  it("fails the build, and says so on the pack, when the tailor fails", async () => {
    const h = harness({ ...happy, "POST /api/tailor": { status: 503, body: { error: "The AI service is busy right now." } } })
    const out = await buildPack({ url: "x.com/job", cv: "my cv" }, h.deps)
    expect(out).toEqual({ ok: false, kind: "error", message: "The AI service is busy right now.", packId: "p1" })
    expect(h.calls.at(-1)).toEqual({ key: "PATCH /api/apply-pack/p1", body: { failed: true } })
    expect(last(h.steps)).toMatchObject({ tailor: "failed" })
    expect(h.steps.some(([s]) => s === "assemble")).toBe(false)
  })

  it("passes on the too-many-requests message as a limit, not an error", async () => {
    const h = harness({ ...happy, "POST /api/tailor": { status: 429, body: { error: "You're doing that a lot." } } })
    expect(await buildPack({ url: "x.com/job", cv: "my cv" }, h.deps)).toEqual({ ok: false, kind: "limit", message: "You're doing that a lot." })
  })

  it("sends a signed-out candidate back to sign in", async () => {
    const h = harness({ "POST /api/apply-pack": { status: 401, body: { error: "Unauthorised" } } })
    expect(await buildPack({ text: "a pasted advert", cv: "my cv" }, h.deps)).toMatchObject({ ok: false, kind: "signed_out" })
  })

  it("never shows a raw failure: a dropped connection reads as a plain message", async () => {
    const h = harness({ "POST /api/apply-pack": { throws: true } })
    expect(await buildPack({ url: "x.com/job", cv: "my cv" }, h.deps)).toEqual({ ok: false, kind: "error", message: "Something went wrong on our side. Please try again." })
  })

  it("fails the build when the pack can't be put together", async () => {
    const routes = { ...happy }
    const h = harness(routes)
    let patches = 0
    const fetcher = async (url: string, init?: RequestInit) => {
      if (init?.method === "PATCH" && ++patches === 1) return new Response(JSON.stringify({ error: "That tailored CV isn't one of yours." }), { status: 400 })
      return h.deps.fetcher(url, init)
    }
    const out = await buildPack({ url: "x.com/job", cv: "my cv" }, { ...h.deps, fetcher })
    expect(out).toMatchObject({ ok: false, kind: "error", packId: "p1" })
    expect(last(h.steps)).toMatchObject({ assemble: "failed" })
  })
})
