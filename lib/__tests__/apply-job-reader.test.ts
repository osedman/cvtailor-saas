/**
 * The Apply Pack's job reader (PRD FR-A1–A5).
 *
 * What it promises, each checked here with a fake fetcher (no network):
 *   - LinkedIn, Indeed and Glassdoor are never fetched, whatever the path.
 *   - Known job boards are read through their own public APIs.
 *   - Any other page is read only from its published JobPosting data, and
 *     only where robots.txt allows a general crawler.
 *   - Private addresses are never fetched.
 */
import { describe, it, expect, vi } from "vitest"
import {
  detectBoard,
  extractJobPosting,
  isBlockedHost,
  readJobLink,
  robotsAllows,
  type Fetcher,
} from "../apply/job-reader"

const LONG = "Own the product roadmap for patient records. Work with clinicians and engineers. ".repeat(3)

function fakeFetch(routes: Record<string, { status?: number; json?: unknown; text?: string }>) {
  const calls: string[] = []
  const fetcher: Fetcher = async (url) => {
    calls.push(url)
    const r = routes[url]
    if (!r) return new Response("not found", { status: 404 })
    return new Response(r.json !== undefined ? JSON.stringify(r.json) : (r.text ?? ""), { status: r.status ?? 200 })
  }
  return { fetcher, calls }
}

const publicHost = async () => true

describe("sites whose terms forbid reading", () => {
  it.each([
    "https://www.linkedin.com/jobs/view/4012345678/",
    "linkedin.com/jobs/collections/recommended/?currentJobId=1",
    "https://uk.indeed.com/viewjob?jk=abc",
    "https://www.indeed.de/job/1",
    "https://www.glassdoor.co.uk/job-listing/x",
  ])("never fetches %s and asks for a paste", async (link) => {
    const { fetcher, calls } = fakeFetch({})
    const out = await readJobLink(link, { fetcher, checkHost: publicHost })
    expect(out).toMatchObject({ ok: false, reason: "blocked_site" })
    expect(calls).toEqual([])
  })

  it("does not block hosts that merely contain the name", () => {
    expect(isBlockedHost("notlinkedin.co")).toBe(false)
    expect(isBlockedHost("jobs.indeedly.io")).toBe(false)
  })
})

describe("job boards, through their public APIs", () => {
  it("recognises each board's link shape", () => {
    expect(detectBoard(new URL("https://boards.greenhouse.io/meridian/jobs/4471"))).toEqual({ board: "greenhouse", org: "meridian", id: "4471" })
    expect(detectBoard(new URL("https://job-boards.greenhouse.io/meridian/jobs/4471?gh_src=x"))).toEqual({ board: "greenhouse", org: "meridian", id: "4471" })
    expect(detectBoard(new URL("https://jobs.lever.co/acme/0b9a8c3e-1111-4a2b-9c3d-123456789abc"))?.board).toBe("lever")
    expect(detectBoard(new URL("https://jobs.ashbyhq.com/acme/0b9a8c3e-1111-4a2b-9c3d-123456789abc"))?.board).toBe("ashby")
    expect(detectBoard(new URL("https://jobs.smartrecruiters.com/Acme/743999-product-owner"))).toEqual({ board: "smartrecruiters", org: "Acme", id: "743999" })
    expect(detectBoard(new URL("https://apply.workable.com/acme/j/AB12CD34EF/"))).toEqual({ board: "workable", org: "acme", id: "AB12CD34EF" })
    expect(detectBoard(new URL("https://careers.example.com/jobs/1"))).toBeNull()
  })

  it("reads a Greenhouse job with its application questions", async () => {
    const { fetcher, calls } = fakeFetch({
      "https://boards-api.greenhouse.io/v1/boards/meridian/jobs/4471?questions=true": {
        json: {
          title: "Product Owner",
          company_name: "Meridian Health",
          location: { name: "London" },
          content: `&lt;p&gt;${LONG}&lt;/p&gt;`,
          absolute_url: "https://boards.greenhouse.io/meridian/jobs/4471",
          questions: [
            { label: "First Name", required: true, fields: [{ type: "input_text" }] },
            { label: "Why Meridian?", required: false, fields: [{ type: "textarea" }] },
            { label: "Resume", required: true, fields: [{ type: "input_file" }] },
          ],
        },
      },
    })
    const out = await readJobLink("https://boards.greenhouse.io/meridian/jobs/4471", { fetcher, checkHost: publicHost })
    expect(out.ok).toBe(true)
    if (!out.ok) return
    expect(out.job).toMatchObject({ source: "board_api", board: "greenhouse", title: "Product Owner", company: "Meridian Health", location: "London" })
    expect(out.job.description).toContain("patient records")
    expect(out.job.description).not.toContain("<p>")
    expect(out.job.questions).toEqual([
      { label: "First Name", required: true, kind: "short_text" },
      { label: "Why Meridian?", required: false, kind: "long_text" },
      { label: "Resume", required: true, kind: "file" },
    ])
    // Only the board's API, never the page itself.
    expect(calls).toEqual(["https://boards-api.greenhouse.io/v1/boards/meridian/jobs/4471?questions=true"])
  })

  it("reads a Lever job", async () => {
    const id = "0b9a8c3e-1111-4a2b-9c3d-123456789abc"
    const { fetcher } = fakeFetch({
      [`https://api.lever.co/v0/postings/acme/${id}`]: {
        json: { text: "Product Lead", categories: { location: "Remote, UK" }, descriptionPlain: LONG, lists: [{ text: "You have", content: "<li>5 years in product</li>" }], applyUrl: "https://jobs.lever.co/acme/x/apply" },
      },
    })
    const out = await readJobLink(`https://jobs.lever.co/acme/${id}`, { fetcher, checkHost: publicHost })
    expect(out.ok && out.job).toMatchObject({ board: "lever", title: "Product Lead", location: "Remote, UK", applyUrl: "https://jobs.lever.co/acme/x/apply" })
    expect(out.ok && out.job.description).toContain("5 years in product")
  })

  it("asks for a paste when the board API has no such job", async () => {
    const { fetcher } = fakeFetch({})
    const out = await readJobLink("https://boards.greenhouse.io/meridian/jobs/999", { fetcher, checkHost: publicHost })
    expect(out).toMatchObject({ ok: false, reason: "not_readable" })
  })
})

describe("other pages: published JobPosting data, where robots allow", () => {
  const page = `<html><head><script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [{ "@type": "Organization", name: "x" }, { "@type": "JobPosting", title: "Product Owner", description: `<p>${LONG}</p>`, hiringOrganization: { name: "Meridian Health" }, jobLocation: { address: { addressLocality: "Leeds", addressCountry: "GB" } } }],
  })}</script></head><body>…</body></html>`

  it("reads the JobPosting from a page whose robots.txt allows it", async () => {
    const { fetcher } = fakeFetch({
      "https://careers.meridian.example/robots.txt": { text: "User-agent: *\nDisallow: /admin\n" },
      "https://careers.meridian.example/jobs/po": { text: page },
    })
    const out = await readJobLink("https://careers.meridian.example/jobs/po", { fetcher, checkHost: publicHost })
    expect(out.ok && out.job).toMatchObject({ source: "jobposting", title: "Product Owner", company: "Meridian Health", location: "Leeds, GB" })
  })

  it("does not read the page when robots.txt disallows the path", async () => {
    const { fetcher, calls } = fakeFetch({
      "https://careers.meridian.example/robots.txt": { text: "User-agent: *\nDisallow: /jobs\n" },
      "https://careers.meridian.example/jobs/po": { text: page },
    })
    const out = await readJobLink("https://careers.meridian.example/jobs/po", { fetcher, checkHost: publicHost })
    expect(out.ok).toBe(false)
    expect(calls).not.toContain("https://careers.meridian.example/jobs/po")
  })

  it("never fetches a host that resolves to a private address", async () => {
    const { fetcher, calls } = fakeFetch({})
    const checkHost = vi.fn(async () => false)
    const out = await readJobLink("https://intranet.example/jobs/1", { fetcher, checkHost })
    expect(out.ok).toBe(false)
    expect(calls).toEqual([])
  })

  it("asks for a paste when a page publishes no JobPosting", async () => {
    const { fetcher } = fakeFetch({ "https://example.org/robots.txt": { text: "" }, "https://example.org/job": { text: "<html>no data</html>" } })
    const out = await readJobLink("https://example.org/job", { fetcher, checkHost: publicHost })
    expect(out).toMatchObject({ ok: false, reason: "not_readable" })
  })
})

describe("robots.txt", () => {
  it("applies the longest matching rule under User-agent: *", () => {
    const r = "User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nDisallow: /careers\nAllow: /careers/jobs\n"
    expect(robotsAllows(r, "/careers/jobs/1")).toBe(true)
    expect(robotsAllows(r, "/careers/internal")).toBe(false)
    expect(robotsAllows(r, "/about")).toBe(true)
  })

  it("finds a JobPosting inside an array", () => {
    expect(extractJobPosting(`<script type="application/ld+json">[{"@type":"JobPosting","title":"x"}]</script>`)).toMatchObject({ title: "x" })
    expect(extractJobPosting(`<script type="application/ld+json">{bad json</script>`)).toBeNull()
  })
})
