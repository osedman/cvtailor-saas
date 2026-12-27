/**
 * The Apply Pack's job reader (PRD FR-A1–A5).
 *
 * What it promises, each checked here with a fake fetcher (no network):
 *   - LinkedIn, Indeed and Glassdoor are never fetched, whatever the path.
 *   - Known job boards are read through their own public APIs.
 *   - Any other page is read only from its published JobPosting data, and
 *     only where robots.txt allows a general crawler.
 *   - A page with no JobPosting is read from its own text, under the same
 *     rules; a redirect is followed only to a host those rules allow.
 *   - Private addresses are never fetched.
 */
import { describe, it, expect, vi } from "vitest"
import {
  detectBoard,
  extractJobPosting,
  isBlockedHost,
  readJobLink,
  robotsAllows,
  salaryBand,
  type Fetcher,
} from "../apply/job-reader"

const LONG = "Own the product roadmap for patient records. Work with clinicians and engineers. ".repeat(3)

function fakeFetch(routes: Record<string, { status?: number; json?: unknown; text?: string; headers?: Record<string, string> }>) {
  const calls: string[] = []
  const fetcher: Fetcher = async (url) => {
    calls.push(url)
    const r = routes[url]
    if (!r) return new Response("not found", { status: 404 })
    const status = r.status ?? 200
    const body = status >= 300 && status < 400 ? null : r.json !== undefined ? JSON.stringify(r.json) : (r.text ?? "")
    return new Response(body, { status, headers: r.headers })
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

describe("other pages: the page's own text, when it publishes no JobPosting", () => {
  const advert = `<p>We are hiring a Product Owner to join the records team.</p><h2>Responsibilities</h2><ul><li>${LONG}</li><li>${LONG}</li></ul><h2>Requirements</h2><p>Five years&#8217; experience &amp; strong skills.</p>`
  const page = `<html><head><title>Product Owner | Meridian careers</title><meta property="og:title" content="Product Owner"><meta property="og:site_name" content="Meridian Health">
    <script>window.secret = "do not read"</script><style>.x{color:red}</style></head>
    <body><nav><a href="/">Home</a> All jobs</nav><header>Cookie settings</header><main><h1>Product Owner</h1>${advert}</main><footer>Privacy policy</footer></body></html>`
  const robots = { text: "User-agent: *\nDisallow: /admin\n" }

  it("reads the advert, leaves out scripts and the site's furniture, and does not guess the title or company", async () => {
    const { fetcher } = fakeFetch({ "https://careers.meridian.example/robots.txt": robots, "https://careers.meridian.example/jobs/po": { text: page } })
    const out = await readJobLink("https://careers.meridian.example/jobs/po", { fetcher, checkHost: publicHost })
    expect(out.ok && out.job).toMatchObject({ source: "page_text", title: "", company: "", applyUrl: "https://careers.meridian.example/jobs/po" })
    const text = out.ok ? out.job.description : ""
    expect(text).toContain("Responsibilities")
    expect(text).toContain("Five years\u2019 experience & strong skills.")
    for (const noise of ["do not read", "color:red", "All jobs", "Cookie settings", "Privacy policy"]) expect(text).not.toContain(noise)
  })

  it("still obeys robots.txt", async () => {
    const { fetcher, calls } = fakeFetch({ "https://careers.meridian.example/robots.txt": { text: "User-agent: *\nDisallow: /jobs\n" }, "https://careers.meridian.example/jobs/po": { text: page } })
    const out = await readJobLink("https://careers.meridian.example/jobs/po", { fetcher, checkHost: publicHost })
    expect(out).toMatchObject({ ok: false, reason: "not_readable" })
    expect(calls).not.toContain("https://careers.meridian.example/jobs/po")
  })

  it("asks for a paste when the page is a shell that draws itself in the browser", async () => {
    const { fetcher } = fakeFetch({ "https://spa.example/robots.txt": { text: "" }, "https://spa.example/job/1": { text: `<html><body><div id="root"></div><script>${"x".repeat(5000)}</script></body></html>` } })
    expect(await readJobLink("https://spa.example/job/1", { fetcher, checkHost: publicHost })).toMatchObject({ ok: false, reason: "not_readable" })
  })

  it("asks for a paste when the page is long but is not an advert", async () => {
    const wall = `<html><body><main>${"Sign in to continue. Enter the code we sent to your phone. ".repeat(20)}</main></body></html>`
    const { fetcher } = fakeFetch({ "https://wall.example/robots.txt": { text: "" }, "https://wall.example/job/1": { text: wall } })
    expect(await readJobLink("https://wall.example/job/1", { fetcher, checkHost: publicHost })).toMatchObject({ ok: false, reason: "not_readable" })
  })

  it("does not read a file that is not a web page", async () => {
    const { fetcher } = fakeFetch({ "https://files.example/robots.txt": { text: "" }, "https://files.example/job.pdf": { text: page, headers: { "content-type": "application/pdf" } } })
    expect(await readJobLink("https://files.example/job.pdf", { fetcher, checkHost: publicHost })).toMatchObject({ ok: false, reason: "not_readable" })
  })

  it("uses the page text when the JobPosting has no real description, keeping its title and company", async () => {
    const thin = `<html><head><script type="application/ld+json">${JSON.stringify({ "@type": "JobPosting", title: "Senior Product Owner", description: "See below.", hiringOrganization: { name: "Meridian Ltd" } })}</script></head><body><article>${advert}</article></body></html>`
    const { fetcher } = fakeFetch({ "https://careers.meridian.example/robots.txt": robots, "https://careers.meridian.example/jobs/po": { text: thin } })
    const out = await readJobLink("https://careers.meridian.example/jobs/po", { fetcher, checkHost: publicHost })
    expect(out.ok && out.job).toMatchObject({ source: "page_text", title: "Senior Product Owner", company: "Meridian Ltd" })
  })
})

describe("redirects", () => {
  const advert = `<main><h1>Product Owner</h1><p>Responsibilities and requirements for the role.</p><p>${LONG.repeat(3)}</p></main>`

  it("follows a redirect to another allowed host, checking that host's robots.txt too", async () => {
    const { fetcher, calls } = fakeFetch({
      "https://short.example/robots.txt": { text: "" },
      "https://short.example/j/1": { status: 302, headers: { location: "https://careers.meridian.example/jobs/po" } },
      "https://careers.meridian.example/robots.txt": { text: "" },
      "https://careers.meridian.example/jobs/po": { text: advert },
    })
    const out = await readJobLink("https://short.example/j/1", { fetcher, checkHost: publicHost })
    expect(out.ok && out.job).toMatchObject({ source: "page_text", applyUrl: "https://short.example/j/1" })
    expect(calls).toContain("https://careers.meridian.example/robots.txt")
  })

  it("follows a relative redirect", async () => {
    const { fetcher } = fakeFetch({
      "https://careers.meridian.example/robots.txt": { text: "" },
      "https://careers.meridian.example/jobs/po": { status: 301, headers: { location: "/jobs/po/" } },
      "https://careers.meridian.example/jobs/po/": { text: advert },
    })
    expect((await readJobLink("https://careers.meridian.example/jobs/po", { fetcher, checkHost: publicHost })).ok).toBe(true)
  })

  it("never follows a redirect to a site whose terms forbid reading", async () => {
    const { fetcher, calls } = fakeFetch({
      "https://short.example/robots.txt": { text: "" },
      "https://short.example/j/1": { status: 302, headers: { location: "https://www.linkedin.com/jobs/view/1" } },
      "https://www.linkedin.com/jobs/view/1": { text: advert },
    })
    expect(await readJobLink("https://short.example/j/1", { fetcher, checkHost: publicHost })).toMatchObject({ ok: false, reason: "not_readable" })
    expect(calls.some((c) => c.includes("linkedin.com"))).toBe(false)
  })

  it("never follows a redirect to a private address", async () => {
    const { fetcher, calls } = fakeFetch({
      "https://short.example/robots.txt": { text: "" },
      "https://short.example/j/1": { status: 302, headers: { location: "https://intranet.example/hr" } },
      "https://intranet.example/hr": { text: advert },
    })
    const checkHost = async (h: string) => h !== "intranet.example"
    expect((await readJobLink("https://short.example/j/1", { fetcher, checkHost })).ok).toBe(false)
    expect(calls.some((c) => c.includes("intranet.example"))).toBe(false)
  })

  it("does not follow a redirect the next host's robots.txt disallows", async () => {
    const { fetcher, calls } = fakeFetch({
      "https://short.example/robots.txt": { text: "" },
      "https://short.example/j/1": { status: 302, headers: { location: "https://careers.meridian.example/jobs/po" } },
      "https://careers.meridian.example/robots.txt": { text: "User-agent: *\nDisallow: /\n" },
      "https://careers.meridian.example/jobs/po": { text: advert },
    })
    expect((await readJobLink("https://short.example/j/1", { fetcher, checkHost: publicHost })).ok).toBe(false)
    expect(calls).not.toContain("https://careers.meridian.example/jobs/po")
  })

  it("gives up after three redirects", async () => {
    const hop = (n: number) => ({ status: 302, headers: { location: `https://loop.example/${n}` } })
    const { fetcher } = fakeFetch({ "https://loop.example/robots.txt": { text: "" }, "https://loop.example/0": hop(1), "https://loop.example/1": hop(2), "https://loop.example/2": hop(3), "https://loop.example/3": hop(4), "https://loop.example/4": { text: advert } })
    expect((await readJobLink("https://loop.example/0", { fetcher, checkHost: publicHost })).ok).toBe(false)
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

describe("the pay an advert states", () => {
  const pay = (currency: string, value: unknown) => ({ baseSalary: { "@type": "MonetaryAmount", currency, value } })

  it.each([
    [pay("GBP", { minValue: 65000, maxValue: 75000, unitText: "YEAR" }), "£65–75k"],
    [pay("GBP", { minValue: "68,000", maxValue: "72,500" }), "£68–72.5k"],
    [pay("EUR", { value: 90000, unitText: "YEAR" }), "€90k"],
    [pay("GBP", { minValue: 450, maxValue: 500, unitText: "DAY" }), "£450–500 a day"],
    [pay("USD", 120000), "$120k"],
    [pay("CHF", { minValue: 100000, maxValue: 120000 }), "CHF 100–120k"],
  ])("reads %j as %s", (posting, expected) => {
    expect(salaryBand(posting)).toBe(expected)
  })

  it("says nothing when the advert states no pay", () => {
    expect(salaryBand({ title: "x" })).toBe("")
    expect(salaryBand(pay("GBP", { minValue: 0, maxValue: 0 }))).toBe("")
    expect(salaryBand(pay("GBP", "Competitive"))).toBe("")
    expect(salaryBand(null)).toBe("")
  })

  it("is carried on a job read from JobPosting data, and left off when absent", async () => {
    const make = (extra: object) => `<html><head><script type="application/ld+json">${JSON.stringify({ "@type": "JobPosting", title: "Product Owner", description: `<p>${LONG}</p>`, ...extra })}</script></head><body></body></html>`
    const read = async (html: string) => {
      const { fetcher } = fakeFetch({ "https://careers.meridian.example/robots.txt": { text: "" }, "https://careers.meridian.example/jobs/po": { text: html } })
      const out = await readJobLink("https://careers.meridian.example/jobs/po", { fetcher, checkHost: publicHost })
      return out.ok ? out.job : null
    }
    expect((await read(make(pay("GBP", { minValue: 65000, maxValue: 75000 }))))?.salary).toBe("£65–75k")
    expect(await read(make({}))).not.toHaveProperty("salary")
  })
})
