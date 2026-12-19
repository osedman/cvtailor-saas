"use client"

/**
 * Frame 48, screen 2: "Building your pack".
 *
 * Four lines, each one a step that is really happening (lib/apply/run.ts).
 * A slow read shows as reading, not as a frozen screen.
 */
import type { BuildStep, StepState } from "@/lib/apply/run"

export type StepStates = Record<BuildStep, StepState>
export const WAITING: StepStates = { read: "waiting", tailor: "waiting", answers: "waiting", assemble: "waiting" }

export function BuildSteps({ steps, jobLine, questionCount }: { steps: StepStates; jobLine: string; questionCount: number | null }) {
  const found: StepState = steps.read === "done" ? "done" : steps.read === "failed" ? "failed" : "waiting"
  const rows: Array<{ key: string; state: StepState; label: string }> = [
    { key: "read", state: steps.read, label: steps.read === "done" ? "Read the job" : "Reading the job" },
    {
      key: "found", state: found,
      label: questionCount === null ? "Looking for the form's questions"
        : questionCount > 0 ? `Found ${questionCount} question${questionCount === 1 ? "" : "s"} on the form`
        : "No questions published with the job; using the standard ones",
    },
    { key: "tailor", state: steps.tailor, label: steps.tailor === "done" ? "Tailored your CV" : "Tailoring your CV" },
    { key: "answers", state: steps.answers, label: steps.answers === "done" ? "Drafted your answers" : steps.answers === "failed" ? "Couldn't draft the answers; you can write them in the pack" : "Drafting your answers" },
  ]
  return (
    <section className="ns-panel" aria-labelledby="building-title">
      <h2 id="building-title" className="t-title text-xl">Building your pack</h2>
      {jobLine && <p className="t-small mt-2">{jobLine}</p>}
      <ol className="mt-5 space-y-3.5" role="status" aria-live="polite">
        {rows.map((r) => (
          <li key={r.key} className="flex items-center gap-3">
            <span className="ns-step-dot" data-state={r.state} aria-hidden="true" />
            <span className="t-body" style={{ color: r.state === "waiting" ? "var(--ns-ink-55)" : "var(--ns-ink)" }}>
              {r.label}
              <span className="sr-only">{r.state === "done" ? " (done)" : r.state === "running" ? " (in progress)" : r.state === "failed" ? " (failed)" : " (waiting)"}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="t-small mt-5 max-w-[46ch]">Usually about 45 seconds. Keep this page open while it builds.</p>
    </section>
  )
}
