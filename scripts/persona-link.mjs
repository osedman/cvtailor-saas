#!/usr/bin/env node
/**
 * Print a one-time sign-in link for a test persona, for clicking through by hand.
 *
 *   node scripts/persona-link.mjs recruiter
 *   node scripts/persona-link.mjs hiringManager --base https://<staging-host>
 *   node scripts/persona-link.mjs consumerPro --next /career-path
 *
 * The personas' addresses cannot receive mail, so this is how a person gets
 * in as one. The link works once and opens the ordinary confirm page; press
 * Continue there. Staging only (scripts/lib/personas.mjs refuses anything else).
 */
import { createClient } from "@supabase/supabase-js";
import { PERSONAS, isPersonaEmail, stagingEnv } from "./lib/personas.mjs";

const argv = process.argv.slice(2);
const key = argv[0];
const flag = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};

const persona = PERSONAS[key];
if (!persona || !isPersonaEmail(persona.email)) {
  console.error(`Usage: node scripts/persona-link.mjs <${Object.keys(PERSONAS).join("|")}> [--base URL] [--next /path]`);
  process.exit(1);
}

let env;
try {
  env = stagingEnv();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

const base = flag("base", "http://localhost:3000").replace(/\/$/, "");
const defaults = { consumer: "/tailor", recruiter: "/agencies", hiring: "/hiring" };
const next = flag("next", defaults[persona.hat]);

const admin = createClient(env.url, env.serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: persona.email });
const tokenHash = data?.properties?.hashed_token;
if (error || !tokenHash) {
  console.error(`Could not mint a link (${error?.message ?? "no token"}). Run \`npm run personas:seed\` first.`);
  process.exit(1);
}

const qs = new URLSearchParams({ token_hash: tokenHash, type: "email", next });
console.log(`\n${persona.fullName} — ${persona.hat}\n${base}/auth/confirm?${qs.toString()}\n`);
