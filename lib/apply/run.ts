/**
 * Building a pack, from the page's side (frame 48 screen 2: four real steps).
 *
 * The page orchestrates, like /tailor does: read the job, then the tailor and
 * the answers side by side, then put the pack together. Each step reported is
 * one that is really happening; nothing here is a timer.
 *
 * No React and no DOM: the fetcher is passed in, so this is tested without a
 * network.
 */
import type { PackAnswer } from "./answers"
import type { JobQuestion, ReadJob } from "./job-reader"

export type BuildStep = "read" | "tailor" | "answers" | "assemble"
export type StepState = "waiting" | "running" | "done" | "failed"
export const BUILD_STEPS: BuildStep[] = ["read", "tailor", "answers", "assemble"]

export interface ClientPack {
  id: string
  job_url: string | null
  job: ReadJob
  questions: JobQuestion[]
  answers: PackAnswer[]
  tailor_history_id: string | null
  tracker_id: string | null
  status: "building" | "ready" | "failed" | "applied" | "archived"
  applied_at: string | null
}

export type BuildOutcome =
  | { ok: true; pack: ClientPack; reopened: boolean; answersFailed: boolean }
  /** The link couldn't be read: show the reader's message and the paste box. */
  | { ok: false; kind: "paste"; message: string }
  /** Too many tailors in a short time: the same message /tailor shows. */
  | { ok: false; kind: "limit"; message: string }
  | { ok: false; kind: "signed_out"; message: string }
  | { ok: false; kind: "error"; message: string; packId?: string }

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>

const GENERIC = "Something went wrong on our side. Please try again."

async function call(fetcher: Fetcher, url: string, method: string, body?: unknown): Promise<{ status: number; data: Record<string, unknown> }> {
  try {
    const res = await fetcher(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    let data: Record<string, unknown> = {}
    try {
      const j = await res.json()
      if (j && typeof j === "object") data = j as Record<string, unknown>
    } catch { /* an empty or non-JSON body is just "no detail" */ }
    return { status: res.status, data }
  } catch {
    return { status: 0, data: {} }
  }
}

const message = (data: Record<string, unknown>) => (typeof data.error === "string" && data.error ? data.error : GENERIC)

/**
 * Build one pack. `onStep` is told as each step starts and ends.
 *
 * A pack whose answers could not be drafted is still a pack: the CV is the
 * part that must work, and every undrafted answer already reads "Write this
 * one yourself". A failed tailor fails the build.
 */
export async function buildPack(
  input: { url?: string; text?: string; cv: string },
  deps: { fetcher: Fetcher; onStep?: (step: BuildStep, state: StepState) => void }
): Promise<BuildOutcome> {
  const { fetcher } = deps
  const step = (s: BuildStep, state: StepState) => deps.onStep?.(s, state)

  step("read", "running")
  const started = await call(fetcher, "/api/apply-pack", "POST", { url: input.url || undefined, text: input.text || undefined })
  if (started.status === 401) { step("read", "failed"); return { ok: false, kind: "signed_out", message: "Please sign in again." } }
  if (started.status === 422) { step("read", "failed"); return { ok: false, kind: "paste", message: message(started.data) } }
  const pack = started.data.pack as ClientPack | undefined
  if (started.status !== 200 || !pack?.id) { step("read", "failed"); return { ok: false, kind: "error", message: message(started.data) } }
  step("read", "done")

  // FR-A6: the same link reopens its pack. A finished one needs no rebuild.
  if (started.data.existing === true && (pack.status === "ready" || pack.status === "applied")) {
    for (const s of ["tailor", "answers", "assemble"] as BuildStep[]) step(s, "done")
    return { ok: true, pack, reopened: true, answersFailed: false }
  }

  const fail = async (failedStep: BuildStep, outcome: BuildOutcome): Promise<BuildOutcome> => {
    step(failedStep, "failed")
    await call(fetcher, `/api/apply-pack/${pack.id}`, "PATCH", { failed: true })
    return outcome
  }

  step("tailor", "running")
  step("answers", "running")
  const [tailor, answers] = await Promise.all([
    call(fetcher, "/api/tailor", "POST", { cv: input.cv, jobDescription: pack.job.description, jobUrl: pack.job_url ?? "" }).then((r) => {
      step("tailor", r.status === 200 && typeof r.data.historyId === "string" ? "done" : "failed")
      return r
    }),
    call(fetcher, `/api/apply-pack/${pack.id}/answers`, "POST", { cv: input.cv }).then((r) => {
      step("answers", r.status === 200 ? "done" : "failed")
      return r
    }),
  ])

  if (tailor.status !== 200 || typeof tailor.data.historyId !== "string") {
    const kind = tailor.status === 401 ? "signed_out" : tailor.status === 429 ? "limit" : "error"
    const outcome: BuildOutcome = kind === "error"
      ? { ok: false, kind, message: message(tailor.data), packId: pack.id }
      : { ok: false, kind, message: message(tailor.data) }
    return fail("tailor", outcome)
  }

  step("assemble", "running")
  const linked = await call(fetcher, `/api/apply-pack/${pack.id}`, "PATCH", { tailorHistoryId: tailor.data.historyId })
  const ready = linked.data.pack as ClientPack | undefined
  if (linked.status !== 200 || !ready?.id) {
    return fail("assemble", { ok: false, kind: "error", message: message(linked.data), packId: pack.id })
  }
  step("assemble", "done")
  const drafted = answers.status === 200 && Array.isArray(answers.data.answers) ? (answers.data.answers as PackAnswer[]) : null
  return { ok: true, pack: drafted ? { ...ready, answers: drafted } : ready, reopened: false, answersFailed: !drafted }
}
