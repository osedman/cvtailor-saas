/**
 * LinkedIn's terms forbid automated fetching, so /api/scrape-job never
 * fetches a LinkedIn link: not its guest API, and not through the reader
 * service either. The user is asked to paste the description.
 */
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/public-tool-limit", () => ({ checkPublicToolLimit: vi.fn(async () => null) }))

import { POST } from "@/app/api/scrape-job/route"

const fetchSpy = vi.fn()

function req(url: string) {
  return new Request("http://localhost/api/scrape-job", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  })
}

beforeEach(() => {
  fetchSpy.mockReset()
  vi.stubGlobal("fetch", fetchSpy)
})

describe("scrape-job and LinkedIn", () => {
  it.each([
    "https://www.linkedin.com/jobs/view/4012345678/",
    "linkedin.com/jobs/search/?currentJobId=4012345678",
    "https://uk.linkedin.com/jobs/view/product-owner-4012345678",
    "https://lnkd.in/abc123",
  ])("never fetches %s and asks for a paste", async (url) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const res = await POST(req(url) as any)
    expect(res.status).toBe(422)
    const body = await res.json()
    expect(body.linkedin).toBe(true)
    expect(body.error).toMatch(/paste/i)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("still reads other job pages through the reader", async () => {
    fetchSpy.mockResolvedValue(new Response("A".repeat(200), { status: 200 }))
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const res = await POST(req("https://boards.greenhouse.io/acme/jobs/1") as any)
    expect(res.status).toBe(200)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(String(fetchSpy.mock.calls[0][0])).not.toMatch(/linkedin/i)
  })
})
