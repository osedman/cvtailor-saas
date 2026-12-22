/**
 * The Apply Pack's own rules (PRD FR-A6, FR-B3, FR-C4, FR-F, FR-G), with no
 * database and no network.
 */
import { describe, it, expect } from "vitest"
import {
  cleanProfile,
  confirmedLabel,
  profilePatch,
  cvFileName,
  editAnswer,
  longFormFamily,
  mergeAnswers,
  overLimit,
  parsePastedQuestions,
  trackerCard,
} from "../apply/pack"
import { urlHash } from "../apply/url-hash"
import { buildAnswers, type PackAnswer } from "../apply/answers"
import type { ReadJob } from "../apply/job-reader"

const u = (s: string) => new URL(s)

const answer = (over: Partial<PackAnswer>): PackAnswer => ({
  id: "f0", question: "Why Northwind?", kind: "free", answer: "Because of the clinical work.", sources: ["A line from the CV that is long enough."],
  state: "ready", note: "From your CV · 1 line", wordLimit: null, edited: false, ...over,
})

describe("one pack per job link (FR-A6)", () => {
  it("gives the same link the same hash, whatever tracking was added", () => {
    const base = urlHash(u("https://boards.greenhouse.io/meridian/jobs/4471"))
    expect(urlHash(u("https://boards.greenhouse.io/meridian/jobs/4471/"))).toBe(base)
    expect(urlHash(u("https://boards.greenhouse.io/meridian/jobs/4471?gh_src=abc&utm_source=x"))).toBe(base)
    expect(urlHash(u("https://www.Boards.Greenhouse.io/meridian/jobs/4471#app"))).toBe(base)
    expect(urlHash(u("http://boards.greenhouse.io/meridian/jobs/4471"))).toBe(base)
  })

  it("gives different jobs different hashes", () => {
    expect(urlHash(u("https://boards.greenhouse.io/meridian/jobs/4472"))).not.toBe(urlHash(u("https://boards.greenhouse.io/meridian/jobs/4471")))
  })

  it("keeps the part of the query that names the job, in any order", () => {
    const a = urlHash(u("https://careers.example.com/apply?gh_jid=77&team=product"))
    expect(urlHash(u("https://careers.example.com/apply?team=product&gh_jid=77&utm_medium=email"))).toBe(a)
    expect(urlHash(u("https://careers.example.com/apply?gh_jid=78&team=product"))).not.toBe(a)
  })
})

describe("long forms, from the apply link (FR-G3)", () => {
  it.each([
    ["https://acme.wd3.myworkdayjobs.com/en-US/careers/job/London/PM_R123", "Workday"],
    ["https://careers-acme.icims.com/jobs/1234/job", "iCIMS"],
    ["https://acme.taleo.net/careersection/2/jobdetail.ftl?job=1", "Taleo"],
    ["https://career5.successfactors.eu/career?company=acme", "SuccessFactors"],
    ["acme.wd1.myworkdayjobs.com/careers", "Workday"],
  ])("recognises %s as %s", (link, family) => {
    expect(longFormFamily(link)).toBe(family)
  })

  it("does not flag ordinary boards, look-alike hosts or nonsense", () => {
    expect(longFormFamily("https://boards.greenhouse.io/meridian/jobs/4471")).toBeNull()
    expect(longFormFamily("https://notmyworkdayjobs.com/x")).toBeNull()
    expect(longFormFamily("https://example.com/?next=acme.icims.com")).toBeNull()
    expect(longFormFamily("")).toBeNull()
    expect(longFormFamily(null)).toBeNull()
    expect(longFormFamily("not a link")).toBeNull()
  })
})

describe("the CV's file name (FR-B3)", () => {
  it("is Firstname-Lastname-Company-Role", () => {
    expect(cvFileName("Amara Okafor", "Northwind", "Lead Product Manager", "pdf")).toBe("Amara-Okafor-Northwind-Lead-Product-Manager.pdf")
    expect(cvFileName("Amara Okafor", "Northwind", "Lead Product Manager", "docx")).toBe("Amara-Okafor-Northwind-Lead-Product-Manager.docx")
  })

  it("is safe on any filesystem", () => {
    expect(cvFileName("Zoë O'Brien-Smith", "AT&T / UK", "Sr. PM (Payments): EMEA", "pdf")).toBe("Zoe-O-Brien-Smith-AT-T-UK-Sr-PM-Payments-EMEA.pdf")
    expect(cvFileName("../../etc", "a\\b", "c:d", "pdf")).toBe("etc-a-b-c-d.pdf")
  })

  it("leaves out what it doesn't know, and keeps long titles short", () => {
    expect(cvFileName("Amara Okafor", "", "", "pdf")).toBe("Amara-Okafor.pdf")
    expect(cvFileName("", "", "", "pdf")).toBe("CV.pdf")
    expect(cvFileName("Amara Okafor", "Northwind", "Lead Product Manager for Clinical Tools and Patient Records", "pdf")).toBe("Amara-Okafor-Northwind-Lead-Product-Manager-for-Clinical.pdf")
  })
})

describe("pasted questions (FR-G2)", () => {
  it("takes one question per line, without bullets or numbering", () => {
    const out = parsePastedQuestions("1. Why do you want this role?\n- Describe a launch you led. *\n\n(b) What is your notice period?\n• Tell us about a failure.")
    expect(out.map((q) => q.label)).toEqual([
      "Why do you want this role?",
      "Describe a launch you led.",
      "What is your notice period?",
      "Tell us about a failure.",
    ])
    expect(out.every((q) => q.kind === "long_text" && q.required === false)).toBe(true)
  })

  it("skips fragments, repeats, and anything the pack already has", () => {
    const out = parsePastedQuestions("Name\nWhy Northwind?\nwhy northwind\nDescribe a launch you led.", [{ label: "Describe a launch you led", required: true, kind: "long_text" }])
    expect(out.map((q) => q.label)).toEqual(["Why Northwind?"])
  })

  it("takes at most twenty", () => {
    const text = Array.from({ length: 40 }, (_, i) => `Question number ${i} about your work?`).join("\n")
    expect(parsePastedQuestions(text)).toHaveLength(20)
  })
})

describe("adding answers to a pack", () => {
  it("keeps what is there and adds only what is new, each with its own id", () => {
    const existing = [
      answer({ id: "q0", kind: "fact", key: "salary", question: "Salary expectation", answer: "£85,000–£95,000", sources: [] }),
      answer({ id: "f0", question: "Why Northwind?", edited: true, answer: "My own words." }),
    ]
    const added = [
      answer({ id: "q0", kind: "fact", key: "salary", question: "Desired compensation?", answer: "£1", sources: [] }),
      answer({ id: "f0", question: "why northwind", answer: "A redraft." }),
      answer({ id: "f1", question: "Describe a launch you led." }),
      answer({ id: "q1", kind: "eo", question: "What is your gender?", answer: "", sources: [], state: "never" }),
    ]
    const out = mergeAnswers(existing, added)
    expect(out.slice(0, 2)).toEqual(existing)
    expect(out.map((a) => a.question)).toEqual(["Salary expectation", "Why Northwind?", "Describe a launch you led.", "What is your gender?"])
    expect(new Set(out.map((a) => a.id)).size).toBe(4)
  })

  it("drafts only the pasted questions when the standard set is switched off", async () => {
    const job: ReadJob = { source: "pasted", board: null, title: "PM", company: "Northwind", location: "", description: "x", questions: [], applyUrl: null }
    const sent: string[] = []
    const out = await buildAnswers(
      { job, profile: {}, cv: "irrelevant", standard: false, questions: [{ label: "Describe a launch you led.", required: false, kind: "long_text" }] },
      async ({ questions }) => { sent.push(...questions.map((q) => q.label)); return null }
    )
    expect(sent).toEqual(["Describe a launch you led."])
    expect(out).toHaveLength(1)
  })
})

describe("editing an answer", () => {
  it("marks it edited, in the candidate's words, with no CV sources claimed", () => {
    const out = editAnswer([answer({ wordLimit: 150 })], "f0", "  I want to work on clinical tools.  ")
    expect(out).toMatchObject({ ok: true, answer: { answer: "I want to work on clinical tools.", edited: true, sources: [], state: "ready", note: "Edited by you · 7 of 150 words" } })
  })

  it("rescues a dropped answer once the candidate writes it", () => {
    const out = editAnswer([answer({ state: "dropped", answer: "", sources: [] })], "f0", "Written by me.")
    expect(out).toMatchObject({ ok: true, answer: { state: "ready", edited: true } })
  })

  it("never stores an answer to an equal-opportunity question (FR-C4)", () => {
    const answers = [answer({ id: "q3", kind: "eo", question: "What is your gender?", answer: "", sources: [], state: "never" })]
    expect(editAnswer(answers, "q3", "anything")).toEqual({ ok: false, reason: "never_stored" })
  })

  it("refuses an unknown answer and a runaway paste, and leaves the rest untouched", () => {
    const answers = [answer({}), answer({ id: "f1", question: "Another?" })]
    expect(editAnswer(answers, "nope", "x")).toEqual({ ok: false, reason: "not_found" })
    expect(editAnswer(answers, "f0", "x".repeat(6001))).toEqual({ ok: false, reason: "too_long" })
    const out = editAnswer(answers, "f1", "Changed.")
    expect(out.ok && out.answers[0]).toEqual(answers[0])
  })

  it("puts a cleared fact back to needing the candidate", () => {
    const out = editAnswer([answer({ id: "q0", kind: "fact", key: "notice_period", question: "Notice period?", answer: "One month", sources: [] })], "q0", " ")
    expect(out).toMatchObject({ ok: true, answer: { state: "need", answer: "" } })
  })

  it("knows when an answer runs past the form's limit", () => {
    expect(overLimit({ answer: "one two three", wordLimit: 2 })).toBe(true)
    expect(overLimit({ answer: "one two", wordLimit: 2 })).toBe(false)
    expect(overLimit({ answer: "one two three", wordLimit: null })).toBe(false)
  })
})

describe("saving the Apply profile", () => {
  const now = new Date("2026-12-18T10:00:00Z")

  it("keeps only real columns, in the shapes they hold", () => {
    const out = cleanProfile({
      phone: "  07700 900123 ", notice_period: "One month", right_to_work: { answer: "Yes, British citizen" },
      salary: { min: "85,000", max: 95000, currency: "GBP" },
      links: { linkedin: "linkedin.com/in/amara", github: "javascript:alert(1)", other: "https://x.test" },
      skills: ["SQL", "sql", " Roadmapping ", ""],
      education: [{ school: "UCL", qualification: "BSc", subject: "Economics", from: "2011", to: "2014" }, {}],
      languages: [{ language: "French", level: "Fluent" }, { level: "Basic" }],
    }, {}, now)
    expect(out).toMatchObject({
      phone: "07700 900123", notice_period: "One month", right_to_work: { answer: "Yes, British citizen" },
      salary: { min: 85000, max: 95000, currency: "GBP" },
      links: { linkedin: "https://linkedin.com/in/amara" },
      skills: ["SQL", "Roadmapping"],
      education: [{ school: "UCL", qualification: "BSc", subject: "Economics", from: "2011", to: "2014" }],
      languages: [{ language: "French", level: "Fluent" }],
    })
  })

  it("has nowhere to put a diversity answer, an owner or a date (FR-C4)", () => {
    const out = cleanProfile({ gender: "x", ethnicity: "y", disability: "z", user_id: "someone-else", created_at: "2020", confirmed_at: { salary: "1999-01-01" }, notice_period: "One month" }, {}, now)
    expect(Object.keys(out).sort()).toEqual(["confirmed_at", "notice_period"])
    expect(out.confirmed_at).toEqual({ notice_period: now.toISOString() })
  })

  it("changes only the fields that were sent", () => {
    expect(cleanProfile({ heard_from: "Careers page" }, { notice_period: "One month" }, now)).toEqual({
      heard_from: "Careers page", confirmed_at: { heard_from: now.toISOString() },
    })
    expect(cleanProfile({}, {}, now)).toEqual({})
    expect(cleanProfile("nope", {}, now)).toEqual({})
    expect(cleanProfile([1], {}, now)).toEqual({})
  })

  it("stamps a fact when it is typed or changed, not when it is re-saved", () => {
    const previous = { notice_period: "One month", relocate: "No", confirmed_at: { notice_period: "2026-11-01T00:00:00.000Z", relocate: "2026-11-01T00:00:00.000Z" } }
    const out = cleanProfile({ notice_period: "One month", relocate: "Yes, within the UK" }, previous, now)
    expect(out.confirmed_at).toEqual({ notice_period: "2026-11-01T00:00:00.000Z", relocate: now.toISOString() })
  })

  it("forgets the date of a fact that was cleared", () => {
    const out = cleanProfile({ notice_period: "" }, { notice_period: "One month", confirmed_at: { notice_period: "2026-11-01T00:00:00.000Z" } }, now)
    expect(out).toEqual({ notice_period: "", confirmed_at: {} })
  })

  it("accepts a plain right-to-work answer, and drops a salary range that is upside down", () => {
    expect(cleanProfile({ right_to_work: "Yes" }, {}, now).right_to_work).toEqual({ answer: "Yes" })
    expect(cleanProfile({ salary: { min: 90000, max: 50000 } }, {}, now).salary).toEqual({ currency: "GBP", min: 90000 })
    expect(cleanProfile({ salary: { ask_each_time: true } }, {}, now).salary).toEqual({ currency: "GBP", ask_each_time: true })
    expect(cleanProfile({ salary: { min: "lots" } }, {}, now).salary).toEqual({})
  })
})

describe("the tracker card a ready pack adds", () => {
  const pack = { id: "pack-1", job_url: "https://boards.greenhouse.io/northwind/jobs/1?gh_src=x", job: { title: "Lead Product Manager", company: "Northwind", description: "Own the roadmap.", applyUrl: "https://boards.greenhouse.io/northwind/jobs/1" } }
  const history = { id: "hist-1", job_title: "Lead PM", company_name: "Northwind Ltd", match_score: 81.6, result: { tailoredCV: "The tailored CV" } }

  it("is always 'saved', linked to the pack and the tailored CV", () => {
    expect(trackerCard(pack, history, 4)).toEqual({
      status: "saved", position: 4, job_title: "Lead Product Manager", company_name: "Northwind",
      job_url: "https://boards.greenhouse.io/northwind/jobs/1", job_description: "Own the roadmap.",
      tailored_cv: "The tailored CV", history_id: "hist-1", match_score: 82, pack_id: "pack-1", notes: [],
    })
  })

  it("takes the title and company from the tailor when the advert was pasted", () => {
    const card = trackerCard({ id: "pack-2", job_url: null, job: { description: "Pasted text." } }, { ...history, match_score: null }, 0)
    expect(card).toMatchObject({ job_title: "Lead PM", company_name: "Northwind Ltd", job_url: "", match_score: null })
  })
})

describe("when a fact was last confirmed (FR-F2)", () => {
  const now = new Date("2026-12-18T10:00:00Z")
  it("gives the day, and asks for a check after 90 days", () => {
    expect(confirmedLabel("2026-12-02T09:00:00Z", now)).toEqual({ text: "Confirmed 2 Dec", stale: false })
    expect(confirmedLabel("2026-08-14T09:00:00Z", now)).toEqual({ text: "Confirmed 14 Aug — check it's still right", stale: true })
  })
  it("says nothing for a fact that was never confirmed", () => {
    expect(confirmedLabel(undefined, now)).toBeNull()
    expect(confirmedLabel("not a date", now)).toBeNull()
  })
})

describe("saving a fact typed on a pack to the profile", () => {
  it("sends each fact in the shape the profile stores", () => {
    expect(profilePatch("notice_period", " One  month ")).toEqual({ notice_period: "One month" })
    expect(profilePatch("right_to_work", "Yes, British citizen")).toEqual({ right_to_work: { answer: "Yes, British citizen" } })
  })
  it("reads a yearly salary as typed, never as free text that would wipe the stored one", () => {
    expect(profilePatch("salary", "£68,000 – £72,000")).toEqual({ salary: { min: 68000, max: 72000, currency: "GBP" } })
    expect(profilePatch("salary", "around 70k")).toEqual({ salary: { min: 70000, currency: "GBP" } })
    expect(profilePatch("salary", "€65 000")).toEqual({ salary: { min: 65000, currency: "EUR" } })
  })
  it("saves nothing when there is no yearly figure to store", () => {
    expect(profilePatch("salary", "Negotiable")).toBeNull()
    expect(profilePatch("salary", "£450 a day")).toBeNull()
    expect(profilePatch("notice_period", "  ")).toBeNull()
    expect(profilePatch(undefined, "x")).toBeNull()
  })
})
