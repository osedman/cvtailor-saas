import { test as setup } from "@playwright/test"
import { authFile, signIn, type PersonaKey } from "./support/personas"

/**
 * One real sign-in per persona, saved so every other test starts signed in.
 * Each lands on an explicit, cheap page: where a persona lands by DEFAULT is
 * asserted in the landing tests, not assumed here.
 */
const LANDINGS: Record<PersonaKey, string> = {
  consumerFree: "/tracker",
  consumerPro: "/tracker",
  recruiter: "/agencies",
  hiringManager: "/hiring",
}

for (const [key, next] of Object.entries(LANDINGS) as [PersonaKey, string][]) {
  setup(`sign in as ${key}`, async ({ page }) => {
    await signIn(page, key, next)
    await page.context().storageState({ path: authFile(key) })
  })
}
