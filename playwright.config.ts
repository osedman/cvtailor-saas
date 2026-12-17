import { defineConfig, devices } from "@playwright/test"

/**
 * Browser tests for both products, signed in as the seeded personas.
 *
 *   npm run personas:seed     once, and after any personas:reset
 *   npm run test:e2e          everything
 *   npm run test:e2e -- --project=consumer
 *
 * WHERE IT RUNS. By default against a local dev server on :3000, which reads
 * .env.development.local and therefore talks to tailr-staging. Set
 * E2E_BASE_URL to the staging deployment to test what is actually deployed:
 *
 *   E2E_BASE_URL=https://cvtailor-saas-git-staging-ooifoh-gmailcoms-projects.vercel.app npm run test:e2e
 *
 * Either way the DATABASE is staging, and e2e/support refuses any other
 * project before it mints a single sign-in link.
 *
 * Specs are named *.e2e.ts, not *.spec.ts, so `vitest run` never picks them up.
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000"
const isLocal = /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(baseURL)

// The installed Chrome by default, so nobody has to download a browser to run
// the suite. E2E_BROWSER=chromium uses Playwright's own build instead
// (`npx playwright install chromium` first).
const browser =
  process.env.E2E_BROWSER === "chromium"
    ? { ...devices["Desktop Chrome"] }
    : { ...devices["Desktop Chrome"], channel: "chrome" as const }

const auth = (persona: string) => `e2e/.auth/${persona}.json`

export default defineConfig({
  testDir: "e2e",
  testMatch: /.*\.e2e\.ts$/,
  outputDir: "e2e/.results",
  // One worker: the personas share one staging database, and tests that write
  // (a tracker card, a role) must not race each other.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { outputFolder: "e2e/.report", open: "never" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts$/, use: browser },
    {
      name: "public",
      testMatch: /public\/.*\.e2e\.ts$/,
      use: browser,
    },
    {
      name: "consumer",
      testMatch: /consumer\/.*\.e2e\.ts$/,
      dependencies: ["setup"],
      use: { ...browser, storageState: auth("consumerFree") },
    },
    {
      name: "b2b",
      testMatch: /b2b\/.*\.e2e\.ts$/,
      dependencies: ["setup"],
      use: { ...browser, storageState: auth("recruiter") },
    },
  ],
  webServer: isLocal
    ? {
        command: "npm run dev",
        url: baseURL,
        reuseExistingServer: true,
        timeout: 180_000,
      }
    : undefined,
})
