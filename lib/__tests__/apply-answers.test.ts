/**
 * The Apply Pack's answers (PRD FR-C1–C5, FR-G2).
 *
 * What it promises, each checked here with a fake drafter (no network):
 *   - Equal-opportunity questions are never answered and never reach the model.
 *   - Facts come from the Apply profile only; a missing fact is "need", not a guess.
 *   - A drafted answer is kept only if its cited lines are really in the CV.
 *   - Contact fields and file uploads are not answers.
 */
import { describe, it, expect, vi } from "vitest"

const parse = vi.hoisted(() => vi.fn())
vi.mock("@/lib/anthropic", () => ({ anthropic: { messages: { parse } } }))

import {
  ANSWERS_MODEL,
  buildAnswers,
  classifyQuestion,
  draftWithClaude,
  factAnswer,
  needsYou,
  quoteInCv,
  wordLimit,
  type ApplyProfile,
  type PackAnswer,
} from "../apply/answers"
import type { JobQuestion, ReadJob } from "../apply/job-reader"

const CV = `Amara Okafor
Senior Product Manager, Meridian Health (2021–2025)
Led the redesign of patient records, cutting clinician admin time by 32%.
Ran discovery with 40 clinicians across six NHS trusts.
Product Manager, Lumen Pay (2018–2021)
Launched instant payouts to 12,000 merchants in the UK.`

const JOB: ReadJob = {
  source: "board_api", board: "greenhouse", title: "Lead Product Manager", company: "Northwind",
  location: "London", description: "Own the roadmap for clinical tools.", questions: [], applyUrl: "https://boards.greenhouse.io/northwind/jobs/1",
}

const q = (label: string, kind = "long_text", required = false): JobQuestion => ({ label, kind, required })

type DraftInput = { cv: string; job: ReadJob; questions: Array<{ index: number; label: string; limit: number | null }> }

/** A drafter that answers every question it is given, citing a real CV line. */
function fakeDrafter(reply?: (input: DraftInput) => Array<{ index: number; answer: string; sources: string[] }> | null) {
  const calls: DraftInput[] = []
  const draft = async (input: DraftInput) => {
    calls.push(input)
    if (reply) return reply(input)
    return input.questions.map((x) => ({
      index: x.index,
      answer: "I led the redesign of patient records at Meridian Health.",
      sources: ["Led the redesign of patient records, cutting clinician admin time by 32%."],
    }))
  }
  return { draft, calls }
}

const FULL_PROFILE: ApplyProfile = {
  right_to_work: { answer: "Yes, British citizen" },
  notice_period: "One month",
  salary: { min: 85000, max: 95000, currency: "GBP" },
  relocate: "No",
  sponsorship: "No",
  over_18: "Yes",
  previously_employed: "No",
  heard_from: "Company careers page",
}

const find = (answers: PackAnswer[], re: RegExp) => answers.find((a) => re.test(a.question))

describe("classifying a question", () => {
  it.each([
    "What is your gender?",
    "Ethnicity",
    "Do you consider yourself to have a disability?",
    "Veteran status",
    "Voluntary self-identification",
    "What are your pronouns?",
    "Date of birth",
    "Equal opportunities monitoring",
  ])("treats %s as equal-opportunity", (label) => {
    expect(classifyQuestion(q(label, "select"))).toEqual({ kind: "eo" })
  })

  it.each([
    ["Do you have the right to work in the UK?", "right_to_work"],
    ["Are you legally authorized to work in the United Kingdom?", "right_to_work"],
    ["Will you now or in the future require sponsorship?", "sponsorship"],
    ["What is your notice period?", "notice_period"],
    ["When could you start?", "notice_period"],
    ["Salary expectations", "salary"],
    ["Are you willing to relocate to Manchester?", "relocate"],
    ["Are you at least 18 years of age?", "over_18"],
    ["Have you previously worked for Northwind?", "previously_employed"],
    ["How did you hear about us?", "heard_from"],
  ])("treats %s as the fact %s", (label, key) => {
    expect(classifyQuestion(q(label, "short_text"))).toEqual({ kind: "fact", key })
  })

  it("asks about sponsorship, not right to work, when a question names both", () => {
    expect(classifyQuestion(q("Do you need sponsorship for the right to work in the UK?"))).toEqual({ kind: "fact", key: "sponsorship" })
  })

  it.each(["First Name", "Last name", "Email", "Phone", "LinkedIn Profile", "Postcode"])("skips the contact field %s", (label) => {
    expect(classifyQuestion(q(label, "short_text"))).toEqual({ kind: "contact" })
  })

  it("skips file uploads, by field type or by name", () => {
    expect(classifyQuestion(q("Anything else to attach?", "file"))).toEqual({ kind: "file" })
    expect(classifyQuestion(q("Resume/CV", "other"))).toEqual({ kind: "file" })
    expect(classifyQuestion(q("Cover Letter", "long_text"))).toEqual({ kind: "file" })
  })

  it("treats everything else as free text", () => {
    expect(classifyQuestion(q("Tell us about a product you shipped that you are proud of."))).toEqual({ kind: "free" })
    expect(classifyQuestion(q("Why Northwind?"))).toEqual({ kind: "free" })
  })

  it("puts equal-opportunity first, even when a fact word is present", () => {
    expect(classifyQuestion(q("Diversity survey: how did you hear about us?"))).toEqual({ kind: "eo" })
  })
})

describe("word limits", () => {
  it.each([
    ["Why us? (150 words max)", 150],
    ["Describe a launch in 200 words or fewer", 200],
    ["Tell us more. Max 100", 100],
    ["Maximum 250 words", 250],
  ])("reads the limit in %s", (label, n) => {
    expect(wordLimit(label)).toBe(n)
  })

  it("finds no limit where none is given, or where the number is not a sensible one", () => {
    expect(wordLimit("Why do you want this role?")).toBeNull()
    expect(wordLimit("Summarise yourself in 5 words")).toBeNull()
    expect(wordLimit("Write 5000 words on leadership")).toBeNull()
  })
})

describe("facts, from the profile only", () => {
  it("gives each fact exactly as the candidate typed it", () => {
    expect(factAnswer("right_to_work", FULL_PROFILE)).toBe("Yes, British citizen")
    expect(factAnswer("notice_period", { notice_period: "  One month " })).toBe("One month")
    expect(factAnswer("heard_from", FULL_PROFILE)).toBe("Company careers page")
  })

  it("formats a salary range, or a floor", () => {
    expect(factAnswer("salary", FULL_PROFILE)).toBe("£85,000–£95,000")
    expect(factAnswer("salary", { salary: { min: 70000, currency: "EUR" } })).toBe("From €70,000")
    expect(factAnswer("salary", { salary: { min: 90000, max: 110000, currency: "USD" } })).toBe("$90,000–$110,000")
  })

  it("gives nothing for a fact the profile does not hold", () => {
    expect(factAnswer("right_to_work", {})).toBeNull()
    expect(factAnswer("notice_period", { notice_period: "   " })).toBeNull()
    expect(factAnswer("salary", {})).toBeNull()
    expect(factAnswer("salary", { salary: { max: 90000 } })).toBeNull()
  })

  it("gives no salary when the candidate chose to decide each time", () => {
    expect(factAnswer("salary", { salary: { min: 85000, max: 95000, ask_each_time: true } })).toBeNull()
  })
})

describe("checking a citation against the CV", () => {
  it("accepts a line that is in the CV, whatever the spacing, case or quote style", () => {
    expect(quoteInCv("Ran discovery with 40 clinicians across six NHS trusts.", CV)).toBe(true)
    expect(quoteInCv("ran  discovery with 40\nclinicians across six nhs trusts", CV)).toBe(true)
    expect(quoteInCv("the team\u2019s roadmap for payments", "Owned the team's roadmap for payments")).toBe(true)
  })

  it("rejects a line that is not in the CV, or is too short to mean anything", () => {
    expect(quoteInCv("Grew revenue by 300% in one quarter.", CV)).toBe(false)
    expect(quoteInCv("Led the", CV)).toBe(false)
    expect(quoteInCv("", CV)).toBe(false)
  })
})

describe("building a pack's answers", () => {
  it("never sends an equal-opportunity question to the model, and never answers it", async () => {
    const { draft, calls } = fakeDrafter()
    const answers = await buildAnswers({
      job: JOB, profile: FULL_PROFILE, cv: CV,
      questions: [q("What is your gender?", "select"), q("Ethnicity", "select"), q("Tell us about a launch you led.")],
    }, draft)

    const sent = calls.flatMap((c) => c.questions.map((x) => x.label))
    expect(sent).toContain("Tell us about a launch you led.")
    expect(sent.some((l) => /gender|ethnic/i.test(l))).toBe(false)

    for (const re of [/gender/i, /Ethnicity/]) {
      expect(find(answers, re)).toMatchObject({ kind: "eo", state: "never", answer: "", sources: [] })
    }
  })

  it("never sends a fact, a contact field or a file upload to the model", async () => {
    const { draft, calls } = fakeDrafter()
    await buildAnswers({
      job: JOB, profile: FULL_PROFILE, cv: CV,
      questions: [q("First Name", "short_text"), q("Resume/CV", "file"), q("Do you have the right to work in the UK?", "yes_no"), q("Salary expectations", "short_text")],
    }, draft)
    const sent = calls.flatMap((c) => c.questions.map((x) => x.label))
    expect(sent).toEqual(["Why do you want to join Northwind?", "Why are you interested in this Lead Product Manager?"])
  })

  it("leaves contact fields and file uploads out of the answers altogether", async () => {
    const { draft } = fakeDrafter()
    const answers = await buildAnswers({ job: JOB, profile: FULL_PROFILE, cv: CV, questions: [q("First Name", "short_text"), q("Email", "short_text"), q("Resume/CV", "file")] }, draft)
    expect(answers.some((a) => /name|email|resume/i.test(a.question))).toBe(false)
  })

  it("answers a fact from the profile, under the form's own wording", async () => {
    const { draft } = fakeDrafter()
    const answers = await buildAnswers({
      job: JOB, cv: CV, questions: [q("Are you legally authorized to work in the United Kingdom?", "yes_no")],
      profile: { ...FULL_PROFILE, confirmed_at: { right_to_work: "2026-12-10T09:00:00Z" } },
    }, draft)
    const a = find(answers, /authorized to work/)
    expect(a).toMatchObject({ kind: "fact", key: "right_to_work", state: "ready", answer: "Yes, British citizen", sources: [] })
    expect(a?.note).toBe("From your Apply profile · confirmed 10 Dec")
  })

  it("marks a missing fact as needing the candidate, with no answer", async () => {
    const { draft } = fakeDrafter()
    const answers = await buildAnswers({ job: JOB, profile: {}, cv: CV, questions: [q("What is your notice period?", "short_text")] }, draft)
    expect(find(answers, /notice period/)).toMatchObject({ kind: "fact", state: "need", answer: "" })
    // Every standard fact is missing too, and none was guessed.
    const facts = answers.filter((a) => a.kind === "fact")
    expect(facts.length).toBe(5)
    expect(facts.every((a) => a.state === "need" && a.answer === "")).toBe(true)
  })

  it("says why salary is missing when the candidate decides each time", async () => {
    const { draft } = fakeDrafter()
    const answers = await buildAnswers({ job: JOB, profile: { salary: { min: 1, max: 2, ask_each_time: true } }, cv: CV, questions: [] }, draft)
    expect(find(answers, /Salary/)).toMatchObject({ state: "need", note: "You chose to decide salary for each role." })
  })

  it("adds the standard set after the job's own questions", async () => {
    const { draft } = fakeDrafter()
    const answers = await buildAnswers({ job: JOB, profile: FULL_PROFILE, cv: CV, questions: [] }, draft)
    expect(answers.filter((a) => a.kind === "fact").map((a) => a.key)).toEqual(["right_to_work", "notice_period", "salary", "relocate", "heard_from"])
    expect(answers.filter((a) => a.kind === "free").map((a) => a.question)).toEqual([
      "Why do you want to join Northwind?",
      "Why are you interested in this Lead Product Manager?",
    ])
  })

  it("falls back to plain wording when the job has no company or title", async () => {
    const { draft } = fakeDrafter()
    const answers = await buildAnswers({ job: { ...JOB, company: "", title: "" }, profile: FULL_PROFILE, cv: CV, questions: [] }, draft)
    expect(answers.filter((a) => a.kind === "free").map((a) => a.question)).toEqual([
      "Why do you want to join this company?",
      "Why are you interested in this role?",
    ])
  })

  it("asks each fact once: the form's question replaces the standard one", async () => {
    const { draft } = fakeDrafter()
    const answers = await buildAnswers({
      job: JOB, profile: FULL_PROFILE, cv: CV,
      questions: [q("Salary expectations", "short_text"), q("Desired compensation?", "short_text")],
    }, draft)
    const salary = answers.filter((a) => a.key === "salary")
    expect(salary.map((a) => a.question)).toEqual(["Salary expectations"])
  })

  it("asks each free-text question once, ignoring case and punctuation", async () => {
    const { draft, calls } = fakeDrafter()
    await buildAnswers({
      job: JOB, profile: FULL_PROFILE, cv: CV,
      questions: [q("Why do you want to join Northwind?"), q("why do you want to join northwind")],
      extraQuestions: ["Why do you want to join Northwind"],
    }, draft)
    const sent = calls[0].questions.map((x) => x.label)
    expect(sent.filter((l) => /join northwind/i.test(l))).toHaveLength(1)
  })

  it("keeps a drafted answer whose sources are in the CV", async () => {
    const { draft } = fakeDrafter()
    const answers = await buildAnswers({ job: JOB, profile: FULL_PROFILE, cv: CV, questions: [q("Tell us about a launch you led.")] }, draft)
    expect(find(answers, /launch you led/)).toMatchObject({
      kind: "free", state: "ready",
      answer: "I led the redesign of patient records at Meridian Health.",
      sources: ["Led the redesign of patient records, cutting clinician admin time by 32%."],
      note: "From your CV · 1 line",
    })
  })

  it("drops an answer whose citations are not in the CV", async () => {
    const { draft } = fakeDrafter((input) => input.questions.map((x) => ({
      index: x.index, answer: "I grew revenue by 300%.", sources: ["Grew revenue by 300% in one quarter."],
    })))
    const answers = await buildAnswers({ job: JOB, profile: FULL_PROFILE, cv: CV, questions: [q("Tell us about a launch you led.")] }, draft)
    const free = answers.filter((a) => a.kind === "free")
    expect(free.length).toBe(3)
    for (const a of free) expect(a).toMatchObject({ state: "dropped", answer: "", sources: [] })
    expect(free[0].note).toMatch(/^Write this one yourself/)
  })

  it("keeps only the citations that check out, and at most three", async () => {
    const { draft } = fakeDrafter((input) => input.questions.map((x) => ({
      index: x.index, answer: "An answer.",
      sources: [
        "Invented line that is nowhere in the CV.",
        "Ran discovery with 40 clinicians across six NHS trusts.",
        "Launched instant payouts to 12,000 merchants in the UK.",
        "Led the redesign of patient records, cutting clinician admin time by 32%.",
        "Senior Product Manager, Meridian Health (2021–2025)",
      ],
    })))
    const answers = await buildAnswers({ job: JOB, profile: FULL_PROFILE, cv: CV, questions: [] }, draft)
    const a = answers.find((x) => x.kind === "free")!
    expect(a.state).toBe("ready")
    expect(a.sources).toHaveLength(3)
    expect(a.sources).not.toContain("Invented line that is nowhere in the CV.")
    expect(a.note).toBe("From your CV · 3 lines")
  })

  it("drops an answer with no sources, an empty answer, or no reply at all", async () => {
    const { draft } = fakeDrafter(() => [
      { index: 0, answer: "An answer with nothing behind it.", sources: [] },
      { index: 1, answer: "   ", sources: ["Ran discovery with 40 clinicians across six NHS trusts."] },
    ])
    const answers = await buildAnswers({
      job: JOB, profile: FULL_PROFILE, cv: CV,
      questions: [q("Question one about your work?"), q("Question two about your work?")],
    }, draft)
    expect(answers.filter((a) => a.kind === "free").map((a) => a.state)).toEqual(["dropped", "dropped", "dropped", "dropped"])
  })

  it("turns every free-text answer into 'write this yourself' when the model declines or fails", async () => {
    for (const draft of [async () => null, async () => { throw new Error("upstream detail that must not leak") }]) {
      const spy = vi.spyOn(console, "error").mockImplementation(() => {})
      const answers = await buildAnswers({ job: JOB, profile: FULL_PROFILE, cv: CV, questions: [q("Tell us about a launch you led.")] }, draft)
      const free = answers.filter((a) => a.kind === "free")
      expect(free.length).toBe(3)
      expect(free.every((a) => a.state === "dropped" && a.answer === "")).toBe(true)
      // Facts still stand: they never depended on the model.
      expect(answers.filter((a) => a.kind === "fact").every((a) => a.state === "ready")).toBe(true)
      expect(JSON.stringify(spy.mock.calls)).not.toContain("upstream detail")
      spy.mockRestore()
    }
  })

  it("drafts every free-text question in one call", async () => {
    const { draft, calls } = fakeDrafter()
    await buildAnswers({ job: JOB, profile: FULL_PROFILE, cv: CV, questions: [q("One free question?"), q("Another free question?")] }, draft)
    expect(calls).toHaveLength(1)
  })

  it("passes the word limit to the drafter and reports the count", async () => {
    const { draft, calls } = fakeDrafter()
    const answers = await buildAnswers({ job: JOB, profile: FULL_PROFILE, cv: CV, questions: [q("Why Northwind? (150 words max)")] }, draft)
    expect(calls[0].questions[0]).toEqual({ index: 0, label: "Why Northwind? (150 words max)", limit: 150 })
    expect(find(answers, /150 words max/)).toMatchObject({ wordLimit: 150, note: "From your CV · 1 line · 10 of 150 words" })
    expect(find(answers, /join Northwind/)?.wordLimit).toBeNull()
  })

  it("treats pasted extra questions like the form's own (FR-G2)", async () => {
    const { draft, calls } = fakeDrafter()
    const answers = await buildAnswers({
      job: JOB, profile: FULL_PROFILE, cv: CV, questions: [],
      extraQuestions: ["Describe a time you changed a roadmap.", "What is your gender?", "Will you require sponsorship?", "  "],
    }, draft)
    expect(calls[0].questions.map((x) => x.label)).toContain("Describe a time you changed a roadmap.")
    expect(find(answers, /gender/)).toMatchObject({ state: "never" })
    expect(find(answers, /sponsorship/)).toMatchObject({ kind: "fact", key: "sponsorship", state: "ready", answer: "No" })
    expect(answers.some((a) => a.question === "")).toBe(false)
  })

  it("gives every answer its own id", async () => {
    const { draft } = fakeDrafter()
    const answers = await buildAnswers({
      job: JOB, profile: FULL_PROFILE, cv: CV,
      questions: [q("What is your gender?", "select"), q("Tell us about a launch you led."), q("Will you require sponsorship?", "yes_no"), q("Ethnicity", "select")],
    }, draft)
    expect(new Set(answers.map((a) => a.id)).size).toBe(answers.length)
  })

  it("counts what still needs the candidate", async () => {
    const { draft } = fakeDrafter()
    const answers = await buildAnswers({
      job: JOB, cv: CV, questions: [q("What is your gender?", "select")],
      profile: { ...FULL_PROFILE, notice_period: undefined },
    }, draft)
    // The EO question and the missing notice period.
    expect(needsYou(answers)).toBe(2)
  })
})

describe("the one model call", () => {
  const input = { cv: CV, job: JOB, questions: [{ index: 0, label: "Why Northwind? (150 words max)", limit: 150 }] }

  it("sends the CV, the job and the numbered questions with their limits", async () => {
    parse.mockReset().mockResolvedValue({ stop_reason: "end_turn", parsed_output: { answers: [] } })
    await draftWithClaude(input)
    const req = parse.mock.calls[0][0]
    expect(req.model).toBe(ANSWERS_MODEL)
    const text = req.messages[0].content as string
    expect(text).toContain("<cv>\n" + CV)
    expect(text).toContain("Company: Northwind")
    expect(text).toContain("0. Why Northwind? (150 words max) (at most 150 words)")
  })

  it("keeps sources exactly as copied, dashes included, so they still match the CV", async () => {
    const source = "Senior Product Manager, Meridian Health (2021–2025)"
    parse.mockReset().mockResolvedValue({
      stop_reason: "end_turn",
      parsed_output: { answers: [{ index: 0, answer: "I led product at Meridian Health — four years.", sources: [source] }] },
    })
    const out = await draftWithClaude(input)
    expect(out).toEqual([{ index: 0, answer: "I led product at Meridian Health, four years.", sources: [source] }])
    expect(quoteInCv(out![0].sources[0], CV)).toBe(true)

    // End to end: the answer survives the citation check.
    const answers = await buildAnswers({ job: JOB, profile: FULL_PROFILE, cv: CV, questions: [] })
    expect(answers.find((a) => a.id === "f0")).toMatchObject({ state: "ready", sources: [source] })
  })

  it("gives nothing when the model declines or returns nothing usable", async () => {
    parse.mockReset().mockResolvedValue({ stop_reason: "refusal", parsed_output: { answers: [{ index: 0, answer: "x", sources: [] }] } })
    expect(await draftWithClaude(input)).toBeNull()
    parse.mockReset().mockResolvedValue({ stop_reason: "end_turn", parsed_output: null })
    expect(await draftWithClaude(input)).toBeNull()
  })
})
