import { expect, test } from "@playwright/test"
import { FIXTURE_AGENCY, FIXTURE_CLIENT, FIXTURE_ROLE, agencyAdmin } from "../support/personas"

/**
 * Tailr for Agencies, as the recruiter persona — owner of the fixture agency.
 */

async function fixtureAgencyId(): Promise<string> {
  const { data, error } = await agencyAdmin()
    .from("agencies")
    .select("id")
    .eq("slug", FIXTURE_AGENCY.slug)
    .single()
  if (error || !data) throw new Error("Fixture agency missing — run `npm run personas:seed`.")
  return data.id as string
}

test.describe("the recruiter's desk", () => {
  test("the dashboard leads with the fixture role and what it needs", async ({ page }) => {
    await page.goto("/agencies")
    await expect(page.getByRole("link", { name: FIXTURE_ROLE.title })).toBeVisible()
    await expect(page.getByText(FIXTURE_CLIENT.company).first()).toBeVisible()
  })

  test("the roles list shows it as open", async ({ page }) => {
    await page.goto("/agencies/roles")
    await expect(page.getByRole("heading", { name: "Roles", exact: true })).toBeVisible()
    await expect(page.getByRole("link", { name: FIXTURE_ROLE.title })).toBeVisible()
  })

  test("opening the role lands in the shortlist workflow with its requirements", async ({ page }) => {
    await page.goto("/agencies/roles")
    await page.getByRole("link", { name: FIXTURE_ROLE.title }).click()
    await expect(page).toHaveURL(/\/agencies\/roles\/[0-9a-f-]{36}/)
    await expect(page.getByRole("heading", { name: FIXTURE_ROLE.title })).toBeVisible()
    await expect(page.getByText("Three or more years as a business analyst").first()).toBeVisible()
  })

  test("client access shows the linked hiring manager", async ({ page }) => {
    await page.goto("/agencies/clients")
    await expect(page.getByText(FIXTURE_CLIENT.company).first()).toBeVisible()
    await expect(page.getByText(/1 with access/)).toBeVisible()
  })

  test("the audit log carries the seeded row with nobody's name on it", async ({ page }) => {
    await page.goto("/agencies/audit")
    await expect(page.getByText(/SEEDED FIXTURE/).first()).toBeVisible()
  })

  const adjuncts: Array<[string, string | RegExp]> = [
    ["/agencies/candidates", "Everyone the agency holds"],
    ["/agencies/briefs", "The terms of each search"],
    ["/agencies/settings", /How long you keep people/],
    ["/agencies/notifications", /What reaches you/],
  ]
  for (const [path, heading] of adjuncts) {
    test(`${path} loads`, async ({ page }) => {
      await page.goto(path)
      await expect(page.getByRole("heading", { name: heading })).toBeVisible()
    })
  }
})

test.describe("creating a role", () => {
  const TITLE = "E2E — Created By Test"

  test.afterEach(async () => {
    // Only this file's role, only inside the fixture agency.
    const agencyId = await fixtureAgencyId()
    await agencyAdmin().from("job_roles").delete().eq("agency_id", agencyId).eq("title", TITLE)
  })

  test("through the real route: numbered, audited, and on the desk", async ({ page }) => {
    const agencyId = await fixtureAgencyId()
    const response = await page.request.post("/api/agency/roles", {
      data: { title: TITLE, company: FIXTURE_CLIENT.company },
    })
    expect(response.status()).toBe(201)
    const { role } = (await response.json()) as {
      role: { id: string; ref: string; agency_id: string }
    }
    expect(role.agency_id).toBe(agencyId)
    expect(role.ref).toMatch(/^ROL-\d+$/)

    // Audit-coupling: the role and its audit row are one operation.
    const { count } = await agencyAdmin()
      .from("audit_log")
      .select("id", { count: "exact", head: true })
      .eq("role_id", role.id)
      .eq("action", "created")
    expect(count).toBe(1)

    await page.goto("/agencies/roles")
    await expect(page.getByRole("link", { name: TITLE })).toBeVisible()
  })
})

test.describe("a recruiter sees their own agency and nothing else", () => {
  test("the roles API returns only fixture-agency roles", async ({ page }) => {
    const agencyId = await fixtureAgencyId()
    const response = await page.request.get("/api/agency/roles")
    expect(response.status()).toBe(200)
    const { roles } = (await response.json()) as { roles: Array<{ agency_id: string }> }
    expect(roles.length).toBeGreaterThan(0)
    expect(roles.every((r) => r.agency_id === agencyId)).toBe(true)
  })

  test("another agency's role does not open", async ({ page }) => {
    const agencyId = await fixtureAgencyId()
    const { data: foreign } = await agencyAdmin()
      .from("job_roles")
      .select("id")
      .neq("agency_id", agencyId)
      .limit(1)
      .maybeSingle()
    test.skip(!foreign, "no other agency has a role on staging right now")
    const response = await page.request.get(`/api/agency/roles/${foreign!.id}`)
    expect([403, 404]).toContain(response.status())
  })

  test("the hiring workspace is not theirs: access is by invitation", async ({ page }) => {
    await page.goto("/hiring")
    await expect(page.getByText("This account has no client access yet.")).toBeVisible()
  })
})
