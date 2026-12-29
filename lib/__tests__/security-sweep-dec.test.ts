/**
 * Security sweep, 29 Dec 2026. Each test is one hole that was open on
 * production and the shape of the fix that closed it.
 */
import { describe, expect, it } from "vitest"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { isPrivateAddress, readTextCapped } from "@/lib/net/public-fetch"
import { exactEmailPattern } from "@/lib/email-match"
import { readCvAndJd, shortText, CV_RAW_LIMIT } from "@/lib/ai-input"
import { slotIsForRole } from "@/lib/agency/role-contacts"

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8")

describe("the public-fetch guard looks inside IPv6 addresses", () => {
  // new URL("http://[::ffff:127.0.0.1]/").hostname is "[::ffff:7f00:1]".
  it("the URL parser really does rewrite the mapped form to hex", () => {
    expect(new URL("http://[::ffff:169.254.169.254]/").hostname).toBe("[::ffff:a9fe:a9fe]")
  })
  it.each([
    "::ffff:7f00:1", // 127.0.0.1, as the URL parser spells it
    "::ffff:a9fe:a9fe", // 169.254.169.254
    "::ffff:10.0.0.1",
    "::ffff:c0a8:1", // 192.168.0.1
    "::7f00:1", // IPv4-compatible loopback
    "64:ff9b::a9fe:a9fe", // NAT64 to the metadata address
    "64:ff9b:1::1",
    "2002:7f00:1::", // 6to4 carrying 127.0.0.1
    "2002:a9fe:a9fe::1",
    "2001:0::1", // Teredo
    "2001:db8::1",
    "fec0::1",
    "fe80::1%eth0",
    "::",
    "::1",
    "fd00::1",
    "ff02::1",
    "not-an-address",
  ])("%s is refused", (ip) => expect(isPrivateAddress(ip)).toBe(true))

  it.each(["2606:4700::1111", "2a00:1450:4009:81f::200e", "::ffff:8.8.8.8", "::ffff:808:808", "64:ff9b::808:808", "8.8.8.8"])(
    "%s is still public",
    (ip) => expect(isPrivateAddress(ip)).toBe(false)
  )

  it("a fetched body stops at the cap instead of being read whole", async () => {
    const res = new Response("x".repeat(5000))
    expect((await readTextCapped(res, 1000)).length).toBe(1000)
    expect(await readTextCapped(new Response("short"), 1000)).toBe("short")
  })
})

describe("an invite matches one email address, not a pattern", () => {
  it("escapes the LIKE wildcards", () => {
    expect(exactEmailPattern("jo%@gmail.com")).toBe("jo\\%@gmail.com")
    expect(exactEmailPattern("first_last@x.com")).toBe("first\\_last@x.com")
    expect(exactEmailPattern("plain@x.com")).toBe("plain@x.com")
  })
  it("refuses the wildcard PostgREST cannot escape", () => {
    expect(exactEmailPattern("jo*@gmail.com")).toBeNull()
  })
  it("both invite paths use it", () => {
    for (const f of ["app/api/agency/team/route.ts", "lib/admin-agency-server.ts"]) {
      const src = read(f)
      expect(src).toMatch(/exactEmailPattern\(email\)/)
      expect(src).not.toMatch(/\.ilike\("email", email\)/)
    }
  })
})

describe("the generative routes cap what they send to the model", () => {
  it("refuses non-strings and oversize text", () => {
    expect(readCvAndJd({ cv: ["a"], jobDescription: "jd" }).ok).toBe(false)
    expect(readCvAndJd({ cv: "x".repeat(CV_RAW_LIMIT + 1), jobDescription: "jd" }).ok).toBe(false)
    expect(readCvAndJd(null).ok).toBe(false)
    expect(readCvAndJd({ cv: "cv", jobDescription: "jd" })).toEqual({ ok: true, cv: "cv", jobDescription: "jd" })
    expect(shortText({ a: 1 }, 10)).toBe("")
    expect(shortText("  " + "y".repeat(50), 10)).toBe("y".repeat(10))
  })
  it.each(["cover-letter", "pitches", "interview-prep"])("%s reads its input through the shared check", (r) => {
    expect(read(`app/api/${r}/route.ts`)).toMatch(/readCvAndJd\(/)
  })
})

describe("a general interview window belongs to its own client's roles", () => {
  const mine = new Set(["contact-a"])
  it("a window for this role is on offer", () => {
    expect(slotIsForRole({ role_id: "r1", contact_id: "contact-z" }, "r1", mine)).toBe(true)
  })
  it("a window for another role is not", () => {
    expect(slotIsForRole({ role_id: "r2", contact_id: "contact-a" }, "r1", mine)).toBe(false)
  })
  it("a general window counts only from one of the role's own contacts", () => {
    expect(slotIsForRole({ role_id: null, contact_id: "contact-a" }, "r1", mine)).toBe(true)
    expect(slotIsForRole({ role_id: null, contact_id: "contact-b" }, "r1", mine)).toBe(false)
  })
  it("the candidate doorway and the wave planner both apply it", () => {
    expect(read("lib/agency/booking.ts").match(/slotIsForRole\(/g)?.length).toBe(3)
    expect(read("lib/agency/waves.ts")).toMatch(/slotIsForRole\(s, roleId, roleContacts\)/)
  })
})

describe("database and doorway fixes", () => {
  const sql = read("supabase/migrations/20261229120000_security_sweep_dec.sql")
  it("the browser role can no longer write candidates", () => {
    expect(sql).toMatch(/revoke insert, update, delete on agency\.candidates from authenticated/)
    expect(sql).toMatch(/drop policy if exists "candidates_update"/)
    // …so the one insert that used the browser role moved to the service role.
    expect(read("lib/agency/ingest.ts")).toMatch(/await admin\s+\.from\("candidates"\)\s+\.insert\(/)
  })
  it("the recommendation guard runs as its caller", () => {
    expect(sql).toMatch(/alter function public\.guard_recommendation_state\(\) security invoker/)
  })
  it("a portal action must name someone on that client's shortlist", () => {
    const src = read("app/api/portal/[token]/route.ts")
    expect(src).toMatch(/sent\.some\(\(e\) => e\.ref === candidateRef\)/)
    expect(src.indexOf("sent.some(")).toBeLessThan(src.indexOf('from("client_actions").insert'))
  })
  it("a support admin cannot put themselves into an agency", () => {
    const src = read("app/api/admin/agencies/[id]/members/route.ts")
    expect(src.match(/selfGrantRefusal\(gate\.admin/g)?.length).toBe(2)
  })
  it("a consent link handed to the recruiter goes on the record", () => {
    const src = read("app/api/agency/roles/[roleId]/consent/route.ts")
    expect(src).toMatch(/capture_link_handed_to_recruiter/)
    expect(src).toMatch(/if \(emailed\) return NextResponse\.json\(\{ ok: true, emailed, resend: request\.resend \}\)/)
  })
})
