/**
 * Frame 49 (signed off 27 Dec 2026): the pieces frame 48 left out.
 * "This isn't true", the cover-letter ask, the day-3 nudge and the long-form
 * copy rows.
 */
import { describe, it, expect } from "vitest"
import { asksForCoverLetter, flagNotTrue, longFormRows, nudgeDays, parseLanguages } from "../apply/pack"
import type { PackAnswer } from "../apply/answers"

const answer = (over: Partial<PackAnswer>): PackAnswer => ({
  id: "q1", question: "Why us?", kind: "free", answer: "Because of the work.", sources: ["Led the rollout"], state: "ready", note: "From your CV", wordLimit: null, edited: false, ...over,
})

describe("\"This isn't true\" on a drafted answer", () => {
  it("removes the answer and its sources, and keeps the report on the pack", () => {
    const out = flagNotTrue([answer({}), answer({ id: "q2" })], "q1")
    expect(out.ok).toBe(true)
    if (!out.ok) return
    expect(out.answer).toMatchObject({ id: "q1", answer: "", sources: [], state: "dropped", flagged: true })
    expect(out.answer.note).toMatch(/reported/i)
    expect(out.answers[1].answer).toBe("Because of the work.")
  })

  it("never applies to a profile fact, the candidate's own edit, or an answer already gone", () => {
    expect(flagNotTrue([answer({ kind: "fact", key: "notice_period" })], "q1")).toEqual({ ok: false, reason: "not_drafted" })
    expect(flagNotTrue([answer({ edited: true })], "q1")).toEqual({ ok: false, reason: "not_drafted" })
    expect(flagNotTrue([answer({ state: "dropped", answer: "" })], "q1")).toEqual({ ok: false, reason: "not_drafted" })
    expect(flagNotTrue([answer({ kind: "eo", state: "never", answer: "" })], "q1")).toEqual({ ok: false, reason: "not_drafted" })
  })

  it("says so when the answer isn't on the pack", () => {
    expect(flagNotTrue([answer({})], "nope")).toEqual({ ok: false, reason: "not_found" })
  })

  it("does not change the list it was given", () => {
    const list = [answer({})]
    flagNotTrue(list, "q1")
    expect(list[0].answer).toBe("Because of the work.")
  })
})

describe("does the advert ask for a cover letter (FR-C6)", () => {
  it("reads it from the advert's words or its form", () => {
    expect(asksForCoverLetter({ description: "Please send a CV and covering letter." })).toBe(true)
    expect(asksForCoverLetter({ description: "Apply with your CV.", questions: [{ label: "Cover Letter" }] })).toBe(true)
    expect(asksForCoverLetter({ description: "Attach a cover-letter." })).toBe(true)
  })
  it("is quiet when nothing asks", () => {
    expect(asksForCoverLetter({ description: "We cover lettering and signage for shops." })).toBe(false)
    expect(asksForCoverLetter(null)).toBe(false)
  })
})

describe("the day-3 nudge (FR-E3)", () => {
  const now = new Date("2026-12-21T12:00:00Z")
  it("is not due before three whole days", () => {
    expect(nudgeDays("2026-12-18T12:00:01Z", now)).toBeNull()
    expect(nudgeDays("2026-12-21T09:00:00Z", now)).toBeNull()
  })
  it("is due from day 3, and counts the days", () => {
    expect(nudgeDays("2026-12-18T12:00:00Z", now)).toBe(3)
    expect(nudgeDays("2026-12-11T08:00:00Z", now)).toBe(10)
  })
  it("is never due without a real date", () => {
    expect(nudgeDays(null, now)).toBeNull()
    expect(nudgeDays("not a date", now)).toBeNull()
  })
})

describe("long-form copy rows (FR-G1)", () => {
  it("lists only what the candidate filled in, in the form's order", () => {
    expect(longFormRows({
      legal_name: "Amara Ngozi Okafor",
      address: "14 Calder Street, Leeds",
      education: [{ school: "University of Leeds", qualification: "BSc", subject: "Computer Science", from: "2014", to: "2017" }],
      languages: [{ language: "English", level: "native" }, { language: "French", level: "" }],
      skills: ["SQL", "Roadmapping"],
    })).toEqual([
      ["Legal name", "Amara Ngozi Okafor"],
      ["Address", "14 Calder Street, Leeds"],
      ["Education", "BSc Computer Science · University of Leeds · 2014 – 2017"],
      ["Languages", "English (native), French"],
      ["Skills", "SQL, Roadmapping"],
    ])
  })
  it("is empty for an empty profile", () => {
    expect(longFormRows({})).toEqual([])
    expect(longFormRows(null)).toEqual([])
  })
})

describe("languages as typed", () => {
  it("keeps the level when one is given", () => {
    expect(parseLanguages("English (native), French (conversational), Yoruba")).toEqual([
      { language: "English", level: "native" },
      { language: "French", level: "conversational" },
      { language: "Yoruba", level: "" },
    ])
    expect(parseLanguages("Spanish - fluent")).toEqual([{ language: "Spanish", level: "fluent" }])
    expect(parseLanguages(" , ")).toEqual([])
  })
})
