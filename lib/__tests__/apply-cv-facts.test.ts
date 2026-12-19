/** What the pack reads off the CV: copy fields, work history, parse check (FR-B3). */
import { describe, it, expect } from "vitest"
import { parseCheck, readCvFacts, readRoles } from "../apply/cv-facts"

const SINGLE = `Amara Okafor
amara.okafor@example.com | +44 7700 900123 | linkedin.com/in/amaraokafor | London

PROFILE
Product manager with eight years in health technology.

EXPERIENCE
Senior Product Manager, Northwind Health — Mar 2022 to Present
• Led discovery for the referrals flow: 40 clinician interviews.
• Cut referral time from 9 days to 3.

Product Manager, Northwind Health — Jan 2020 to Feb 2022
• Launched appointment booking to 30 NHS trusts.

Associate PM, CareLink — Aug 2018 to Dec 2019
• Ran the patient feedback programme.

EDUCATION
BSc Economics, UCL — 2014 to 2017
`

const STACKED = `Amara Okafor
amara.okafor@example.com

WORK HISTORY
Senior Product Manager
NORTHWIND HEALTH
March 2022 – Present
- Led discovery for the referrals flow.

Product Manager
CareLink
Jan 2019 – Feb 2022
- Ran the patient feedback programme.
`

const NOW = new Date("2026-12-18T00:00:00Z")

describe("reading the CV's roles", () => {
  it("reads single-line roles, in order, and leaves education out", () => {
    const roles = readRoles(SINGLE)
    expect(roles.map((r) => [r.title, r.company, r.dates])).toEqual([
      ["Senior Product Manager", "Northwind Health", "Mar 2022 to Present"],
      ["Product Manager", "Northwind Health", "Jan 2020 to Feb 2022"],
      ["Associate PM", "CareLink", "Aug 2018 to Dec 2019"],
    ])
  })

  it("keeps each role's own lines for pasting", () => {
    const [first, second] = readRoles(SINGLE)
    expect(first.text).toContain("Cut referral time from 9 days to 3.")
    expect(first.text).not.toContain("Launched appointment booking")
    expect(second.text).toContain("Launched appointment booking to 30 NHS trusts.")
  })

  it("reads stacked roles, whether or not the company is in capitals", () => {
    expect(readRoles(STACKED).map((r) => [r.title, r.company, r.dates])).toEqual([
      ["Senior Product Manager", "NORTHWIND HEALTH", "March 2022 – Present"],
      ["Product Manager", "CareLink", "Jan 2019 – Feb 2022"],
    ])
  })

  it("finds nothing in a CV with no dated roles", () => {
    expect(readRoles("Amara Okafor\nI like products.")).toEqual([])
  })
})

describe("the copy fields", () => {
  it("reads only what the CV states", () => {
    expect(readCvFacts(SINGLE, NOW)).toMatchObject({
      name: "Amara Okafor", email: "amara.okafor@example.com", phone: "+44 7700 900123",
      linkedin: "linkedin.com/in/amaraokafor", currentTitle: "Senior Product Manager",
      currentEmployer: "Northwind Health", yearsOfExperience: 8,
    })
  })

  it("leaves a field empty rather than guess it", () => {
    const f = readCvFacts("amara@example.com\nSome text with no roles", NOW)
    expect(f).toMatchObject({ name: "", phone: "", linkedin: "", currentTitle: "", currentEmployer: "", yearsOfExperience: null })
  })
})

describe("the parse check (FR-B3)", () => {
  it("passes when the laid-out document still gives up the name, email and every title", () => {
    expect(parseCheck(SINGLE)).toEqual({ ok: true, missing: [], summary: "Name, email and all 3 job titles found by a plain parser" })
    expect(parseCheck(STACKED).ok).toBe(true)
  })

  it("says what a parser would miss", () => {
    const out = parseCheck(SINGLE, (cv) => cv.replace("amara.okafor@example.com", "").replace("Associate PM", ""))
    expect(out.ok).toBe(false)
    expect(out.summary).toBe("A plain parser could not find your email or 1 of 3 job titles")
  })

  it("does not pass a CV with no readable roles", () => {
    expect(parseCheck("Amara Okafor\namara@example.com\nI like products.").ok).toBe(false)
  })
})
