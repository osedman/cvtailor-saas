import { expect, test } from "@playwright/test"

/**
 * Signed out. What a stranger, or someone holding a dead link, sees.
 */

test.describe("marketing and sign-in pages", () => {
  test("the landing page renders its headline", async ({ page }) => {
    await page.goto("/")
    await expect(
      page.getByRole("heading", { name: /CV platform built for every application/i })
    ).toBeVisible()
  })

  test("pricing shows both plans", async ({ page }) => {
    await page.goto("/pricing")
    await expect(page.getByRole("heading", { name: "Simple, honest pricing" })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Free", exact: true })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Pro", exact: true })).toBeVisible()
  })

  test("the privacy policy is reachable", async ({ page }) => {
    await page.goto("/privacy")
    await expect(page.getByRole("heading", { name: "Privacy Policy" })).toBeVisible()
  })

  test("each product has its own sign-in door", async ({ page }) => {
    await page.goto("/login")
    await expect(page.getByRole("heading", { name: "Sign in to Tailr" })).toBeVisible()
    await page.goto("/agencies/sign-in")
    await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible()
    await expect(page.getByRole("button", { name: "Email me a link" })).toBeVisible()
  })
})

test.describe("signed out on a signed-in surface", () => {
  test("the tracker sends a stranger to the tailor page", async ({ page }) => {
    await page.goto("/tracker")
    await expect(page).toHaveURL(/\/tailor$/)
  })

  test("the recruiter workspace asks for sign-in rather than looking empty", async ({ page }) => {
    await page.goto("/agencies")
    await expect(page.getByText("Sign in to see your agency.")).toBeVisible()
    await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/agencies/sign-in"
    )
  })

  test("the hiring workspace asks for sign-in rather than looking empty", async ({ page }) => {
    await page.goto("/hiring")
    await expect(page.getByText("Sign in to see your hiring.")).toBeVisible()
  })
})

/**
 * The doorways are how candidates, referees and clients reach Tailr without
 * an account. A dead or mistyped token must explain itself — a compliance
 * state should never read as a broken page.
 */
test.describe("doorways with a dead token explain themselves", () => {
  const doors: Array<[string, RegExp]> = [
    ["/portal/not-a-real-token", /This link is no longer active/],
    ["/rights/not-a-real-token", /This link is no longer active/],
    ["/consent/not-a-real-token", /This link isn't valid any more/],
    ["/reference/not-a-real-token", /This link isn't valid any more/],
    ["/booking/not-a-real-token", /That link is not valid/],
  ]
  for (const [path, message] of doors) {
    test(path.split("/")[1], async ({ page }) => {
      const response = await page.goto(path)
      expect(response?.status()).toBeLessThan(500)
      await expect(page.getByText(message).first()).toBeVisible()
    })
  }
})

test.describe("the API refuses a stranger", () => {
  const routes: Array<["get" | "post", string]> = [
    ["post", "/api/tailor"],
    ["get", "/api/tracker"],
    ["get", "/api/agency/roles"],
    ["get", "/api/hiring/dashboard"],
  ]
  for (const [method, path] of routes) {
    test(`${method.toUpperCase()} ${path} → 401`, async ({ request }) => {
      const response =
        method === "post" ? await request.post(path, { data: {} }) : await request.get(path)
      expect(response.status()).toBe(401)
    })
  }
})
