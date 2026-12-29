/**
 * Input checks shared by the generative routes.
 *
 * The tailor route has always capped its two texts; the routes that run
 * after it (cover letter, pitches, interview prep, company analysis) passed
 * whatever arrived straight into the prompt, with no type or length check —
 * one account could send megabytes per call, 250 times a day (security
 * sweep, 29 Dec 2026). Same ceilings as the tailor, so anything the tailor
 * accepted is accepted here.
 */
export const CV_RAW_LIMIT = 30_000
export const JD_RAW_LIMIT = 20_000

export type CvAndJd =
  | { ok: true; cv: string; jobDescription: string }
  | { ok: false; error: string }

export function readCvAndJd(body: unknown): CvAndJd {
  const b = (body ?? {}) as Record<string, unknown>
  const cv = typeof b.cv === "string" ? b.cv : ""
  const jobDescription = typeof b.jobDescription === "string" ? b.jobDescription : ""
  if (!cv.trim() || !jobDescription.trim()) return { ok: false, error: "Missing inputs" }
  if (cv.length > CV_RAW_LIMIT || jobDescription.length > JD_RAW_LIMIT) {
    return { ok: false, error: "Input too long. CV max 30,000 chars, job description max 20,000." }
  }
  return { ok: true, cv, jobDescription }
}

/** A short free-text field for a prompt: a string, trimmed, capped. */
export function shortText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : ""
}
