/**
 * The persona tools create accounts, mint sign-in links and delete things.
 * These pin the properties that make that safe — the same lessons as
 * seed-script-safety.test.ts, applied to scripts/seed-personas.mjs,
 * scripts/persona-link.mjs and the module they share.
 */
import { describe, it, expect } from "vitest"
import { readFileSync } from "fs"
import { join } from "path"

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8")
/** Comments stripped, so a guard cannot be satisfied by its own explanation. */
const code = (p: string) =>
  read(p).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "")

const SHARED = "scripts/lib/personas.mjs"
const SEED = "scripts/seed-personas.mjs"
const LINK = "scripts/persona-link.mjs"
const E2E = "e2e/support/personas.ts"

describe("the persona tools cannot wander into production", () => {
  it("decide by allow-list, with no escape hatch", () => {
    const src = code(SHARED)
    expect(src).toMatch(/!KNOWN_STAGING\.includes\(projectRef\)/)
    expect(src).not.toMatch(/--i-know|PROD_REFS|DENY|BLOCKLIST/i)
  })

  it("never read the mailers' env file, which holds production credentials", () => {
    for (const p of [SHARED, SEED, LINK, E2E]) {
      expect(code(p)).not.toMatch(/\.env\.mail\.local|loadMailEnv|mail-env/)
    }
  })

  it("every tool resolves its project through the shared guard", () => {
    for (const p of [SEED, LINK, E2E]) {
      const src = code(p)
      expect(src).toMatch(/stagingEnv\(\)/)
      // No tool builds its own client from raw env — that is how a guard gets bypassed.
      expect(src).not.toMatch(/process\.env\.SUPABASE_SERVICE_ROLE_KEY/)
    }
  })
})

describe("personas are unmistakably fixtures", () => {
  it("live on a reserved domain that can never receive mail", () => {
    expect(code(SHARED)).toMatch(/PERSONA_DOMAIN = "e2e\.tailr\.test"/)
  })

  it("sign-in links are only ever minted for a listed persona", () => {
    for (const p of [LINK, E2E]) expect(code(p)).toMatch(/isPersonaEmail\(/)
  })

  it("the seed offers a --dry, routed through one write helper", () => {
    const src = code(SEED)
    expect(src).toMatch(/--dry/)
    expect(src).toMatch(/if \(dry\) return/)
  })

  it("agency rows are stamped as fixtures with nobody's name on them", () => {
    const src = code(SEED)
    expect(src).toMatch(/SEEDED FIXTURE/)
    expect(src).toMatch(/actor_id: null/)
  })
})

describe("reset deletes only what the seed created", () => {
  it("every row delete is scoped to the fixture agency or the persona list", () => {
    const src = code(SEED)
    const deletes = [...src.matchAll(/\.delete\(\)\s*\.(eq|in)\("([a-z_]+)",\s*([A-Za-z_.]+)/g)]
    expect(deletes.length).toBeGreaterThan(0)
    // Nothing deletes without an immediate scope…
    expect([...src.matchAll(/\.delete\(\)/g)].length).toBe(deletes.length)
    // …and each scope is the fixture agency's id or the exact persona emails.
    for (const [, , column, value] of deletes) {
      const ok =
        (column === "agency_id" && value === "fixtureAgencyId") ||
        (column === "id" && value === "fixtureAgencyId") ||
        (column === "email" && value === "PERSONA_EMAILS")
      expect(ok, `unscoped delete on ${column} = ${value}`).toBe(true)
    }
  })

  it("the agency is found by the fixture slug and re-checked before deletion", () => {
    const src = code(SEED)
    expect(src).toMatch(/\.eq\("slug", FIXTURE_AGENCY\.slug\)/)
    expect(src).toMatch(/row\.slug === FIXTURE_AGENCY\.slug/)
  })

  it("a user is deleted only after the address is checked against the persona list", () => {
    const src = code(SEED)
    const guard = src.indexOf("if (!isPersonaEmail(email))")
    const del = src.indexOf("auth.admin.deleteUser(")
    expect(guard).toBeGreaterThan(-1)
    expect(del).toBeGreaterThan(guard)
    expect([...src.matchAll(/deleteUser\(/g)].length).toBe(1)
  })
})
