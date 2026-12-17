/**
 * Signing in as a persona without an inbox.
 *
 * The product's sign-in is: POST /api/auth/request-otp mints a link with the
 * service role and EMAILS it; the person opens /auth/confirm and presses
 * Continue. A test cannot read email, and the personas' addresses cannot
 * receive any. So this mints the same link the route would (admin
 * generateLink) and then walks the REAL confirm page — the verify, the
 * post-login call and the landing decision all run as they do for a person.
 * Only the email is skipped.
 *
 * Staging only: stagingEnv() throws for any other project before a link exists.
 */
import { createClient } from "@supabase/supabase-js"
import type { Page } from "@playwright/test"
import * as shared from "../../scripts/lib/personas.mjs"

export type PersonaKey = "consumerFree" | "consumerPro" | "recruiter" | "hiringManager"

type Persona = { email: string; fullName: string; hat: "consumer" | "recruiter" | "hiring" }

export const PERSONAS = shared.PERSONAS as Record<PersonaKey, Persona>
export const FIXTURE_AGENCY = shared.FIXTURE_AGENCY as { slug: string; name: string }
export const FIXTURE_CLIENT = shared.FIXTURE_CLIENT as { company: string }
export const FIXTURE_ROLE = shared.FIXTURE_ROLE as { title: string; company: string }

export const authFile = (key: PersonaKey) => `e2e/.auth/${key}.json`

function admin(schema: "public" | "agency" = "public") {
  const env = shared.stagingEnv() as { url: string; serviceKey: string }
  return createClient(env.url, env.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    db: { schema },
  })
}

/** Service-role client for the fixture agency's rows — setup and cleanup only. */
export const agencyAdmin = () => admin("agency")
export const publicAdmin = () => admin("public")

/** A one-time confirm path for a persona. Never logged. */
export async function confirmPath(key: PersonaKey, next?: string): Promise<string> {
  const persona = PERSONAS[key]
  if (!shared.isPersonaEmail(persona.email)) {
    throw new Error("Refusing to mint a sign-in link for a non-persona address.")
  }
  const { data, error } = await admin().auth.admin.generateLink({
    type: "magiclink",
    email: persona.email,
  })
  const tokenHash = (data?.properties as { hashed_token?: string } | undefined)?.hashed_token
  if (error || !tokenHash) {
    throw new Error(
      `Could not mint a sign-in link for ${key}. Has \`npm run personas:seed\` been run? ` +
        (error?.message ?? "")
    )
  }
  const qs = new URLSearchParams({ token_hash: tokenHash, type: "email" })
  if (next) qs.set("next", next)
  return `/auth/confirm?${qs.toString()}`
}

/**
 * Sign in through the real confirm page. With `next` the person lands there;
 * without it the app decides by hat, which is itself worth asserting on.
 */
export async function signIn(page: Page, key: PersonaKey, next?: string): Promise<void> {
  await page.goto(await confirmPath(key, next))
  await page.getByRole("button", { name: /continue to tailr/i }).click()
  await page.waitForURL((url) => !url.pathname.startsWith("/auth/confirm"), { timeout: 30_000 })
}
