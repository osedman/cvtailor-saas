import fs from "node:fs"
import { expect, test } from "@playwright/test"
import { PERSONAS, authFile, publicAdmin } from "../support/personas"

/**
 * The consumer product, as the free-plan persona unless a block says otherwise.
 */

async function personaId(email: string): Promise<string> {
  const { data, error } = await publicAdmin()
    .from("profiles")
    .select("id")
    .eq("email", email)
    .single()
  if (error || !data) throw new Error("Persona missing — run `npm run personas:seed`.")
  return data.id as string
}

test.describe("job tracker", () => {
  const TEST_TITLE = "E2E — Tracker Card"

  test.afterEach(async () => {
    // Remove only the card this file adds, only from this persona.
    const id = await personaId(PERSONAS.consumerFree.email)
    await publicAdmin().from("job_tracker").delete().eq("user_id", id).eq("job_title", TEST_TITLE)
  })

  test("shows the seeded cards in their columns", async ({ page }) => {
    await page.goto("/tracker")
    await expect(page.getByRole("heading", { name: "Job tracker" })).toBeVisible()
    for (const company of ["Fixture Foods", "Fixture Rail", "Fixture Energy"]) {
      await expect(page.getByText(company)).toBeVisible()
    }
  })

  test("adding a job writes a row and shows the card", async ({ page }) => {
    await page.goto("/tracker")
    await page.getByRole("button", { name: "Add job" }).first().click()
    await page.getByPlaceholder("Senior Product Manager").fill(TEST_TITLE)
    await page.getByPlaceholder("Acme Corp").fill("Fixture Works")
    await page.getByRole("button", { name: "Add job" }).last().click()

    await expect(page.getByText(TEST_TITLE)).toBeVisible()

    // The effect, not the optimistic UI: the row exists for this user.
    const id = await personaId(PERSONAS.consumerFree.email)
    await expect
      .poll(async () => {
        const { count } = await publicAdmin()
          .from("job_tracker")
          .select("id", { count: "exact", head: true })
          .eq("user_id", id)
          .eq("job_title", TEST_TITLE)
        return count
      })
      .toBe(1)
  })
})

test.describe("the signed-in consumer surfaces load", () => {
  test("tailor page offers the CV and job inputs", async ({ page }) => {
    await page.goto("/tailor")
    await expect(page.getByRole("textbox", { name: "Your CV" })).toBeVisible()
    await expect(page.getByRole("textbox", { name: "Job Description" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Tailor my CV" }).first()).toBeVisible()
  })

  test("history", async ({ page }) => {
    await page.goto("/history")
    await expect(page.getByRole("heading", { name: "Tailor history" })).toBeVisible()
  })

  test("settings shows the recruiter-visibility choices", async ({ page }) => {
    await page.goto("/settings")
    await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Let roles find me" })).toBeVisible()
  })

  test("found says nothing has matched yet, without alarm", async ({ page }) => {
    await page.goto("/found")
    await expect(page.getByRole("heading", { name: "A role found you" })).toBeVisible()
    await expect(page.getByText(/Nothing yet/)).toBeVisible()
  })
})

test.describe("a consumer is kept out of what is not theirs", () => {
  test("admin sends a non-admin back to the app", async ({ page }) => {
    await page.goto("/admin")
    await expect(page).toHaveURL(/\/tailor$/)
  })

  test("the recruiter workspace says they are not in an agency", async ({ page }) => {
    await page.goto("/agencies")
    await expect(page.getByText("Your account is not part of an agency yet.")).toBeVisible()
  })

  test("the hiring workspace says access is by invitation", async ({ page }) => {
    await page.goto("/hiring")
    await expect(page.getByText("This account has no client access yet.")).toBeVisible()
  })

  test("the agency and hiring APIs answer 403, not data", async ({ page }) => {
    expect((await page.request.get("/api/agency/roles")).status()).toBe(403)
    expect((await page.request.get("/api/hiring/dashboard")).status()).toBe(403)
  })

  test("the tracker API returns only this persona's rows", async ({ page }) => {
    const id = await personaId(PERSONAS.consumerFree.email)
    const response = await page.request.get("/api/tracker")
    expect(response.status()).toBe(200)
    const { jobs } = (await response.json()) as { jobs: Array<{ user_id: string }> }
    expect(jobs.length).toBeGreaterThan(0)
    expect(jobs.every((j) => j.user_id === id)).toBe(true)
  })
})

test.describe("the pro persona, with career-path beta", () => {
  test.use({ storageState: authFile("consumerPro") })

  test("career path opens at its starting point", async ({ page }) => {
    await page.goto("/career-path")
    await expect(page.getByRole("heading", { name: "Let's see where you stand." })).toBeVisible()
    await expect(page.getByRole("button", { name: "Scan my CV" })).toBeVisible()
  })

  test("career arc opens at its starting point", async ({ page }) => {
    await page.goto("/career-arc")
    await expect(page.getByRole("heading", { name: "Build your Career Arc" })).toBeVisible()
  })
})

/**
 * The core loop, for real: paste a CV and a job, tailor, and check a history
 * row was written. This calls the model and spends a tailor, so it only runs
 * when asked for:  E2E_AI=1 npm run test:e2e -- --project=consumer
 */
test.describe("tailoring a CV end to end", () => {
  test.skip(!process.env.E2E_AI, "calls the model — set E2E_AI=1 to run")
  test.setTimeout(240_000)

  test("writes a tailor-history row for this persona", async ({ page }) => {
    const id = await personaId(PERSONAS.consumerFree.email)
    const rows = async () =>
      (
        await publicAdmin()
          .from("tailor_history")
          .select("id", { count: "exact", head: true })
          .eq("user_id", id)
      ).count ?? 0
    const before = await rows()

    await page.goto("/tailor")
    // A first visit opens the welcome modal over the page, a beat after load
    // (it waits for the session). A person presses "Let's go" before they can
    // do anything, so the test does too — and carries on if it never shows.
    const welcome = page.getByRole("button", { name: "Let's go" })
    await welcome
      .waitFor({ state: "visible", timeout: 10_000 })
      .then(() => welcome.click())
      .catch(() => {})
    await page.getByRole("textbox", { name: "Your CV" }).fill(fs.readFileSync("scripts/seed-content/can-01.txt", "utf8"))
    await page
      .getByRole("textbox", { name: "Job Description" })
      .fill(fs.readFileSync("scripts/seed-content/00-job-description.txt", "utf8"))

    const tailored = page.waitForResponse(
      (r) => new URL(r.url()).pathname === "/api/tailor" && r.request().method() === "POST",
      { timeout: 200_000 }
    )
    await page.getByRole("button", { name: "Tailor my CV" }).first().click()
    expect((await tailored).status()).toBe(200)

    await expect.poll(rows, { timeout: 30_000 }).toBe(before + 1)
  })
})
