import { expect, test } from "@playwright/test"
import { FIXTURE_ROLE, PERSONAS, authFile, signIn } from "../support/personas"

/**
 * The client's side, as the hiring-manager persona — a linked contact of the
 * fixture agency and nothing else.
 */
test.use({ storageState: authFile("hiringManager") })

test.describe("the hiring manager's workspace", () => {
  test("to-do is calm when nothing is theirs to do", async ({ page }) => {
    await page.goto("/hiring")
    await expect(page.getByRole("heading", { name: "Nothing needs you." })).toBeVisible()
  })

  test("their roles list shows the fixture role and who holds it", async ({ page }) => {
    await page.goto("/hiring/roles")
    await expect(page.getByRole("heading", { name: "Your roles" })).toBeVisible()
    await expect(page.getByRole("link", { name: FIXTURE_ROLE.title })).toBeVisible()
    await expect(page.getByText(new RegExp(PERSONAS.recruiter.fullName.split(" (")[0])).first()).toBeVisible()
  })

  test("an empty shortlist explains itself instead of looking broken", async ({ page }) => {
    await page.goto("/hiring/roles")
    await page.getByRole("link", { name: FIXTURE_ROLE.title }).click()
    await expect(page).toHaveURL(/\/hiring\/roles\/[0-9a-f-]{36}\/shortlist$/)
    await expect(page.getByText("Nothing shortlisted yet.")).toBeVisible()
  })

  test("the diary loads", async ({ page }) => {
    await page.goto("/hiring/diary")
    await expect(page.getByRole("heading", { name: "Diary" })).toBeVisible()
  })
})

test.describe("what a hiring manager must never reach", () => {
  test("the dashboard payload carries no recording-consent state", async ({ page }) => {
    // The consent copy promises "the people interviewing you are not told
    // what you chose". This is that promise, checked on the wire.
    const response = await page.request.get("/api/hiring/dashboard")
    expect(response.status()).toBe(200)
    expect(await response.text()).not.toMatch(/capture_consent/)
  })

  test("the recruiter API refuses them", async ({ page }) => {
    expect((await page.request.get("/api/agency/roles")).status()).toBe(403)
  })

  test("the recruiter workspace says they are not in an agency", async ({ page }) => {
    await page.goto("/agencies")
    await expect(page.getByText("Your account is not part of an agency yet.")).toBeVisible()
  })
})

test.describe("landing by hat", () => {
  // A fresh sign-in with no destination: the app decides where this person belongs.
  test.use({ storageState: { cookies: [], origins: [] } })

  test("a hiring manager lands in the hiring workspace, not the consumer app", async ({ page }) => {
    await signIn(page, "hiringManager")
    await expect(page).toHaveURL(/\/hiring$/)
  })
})
