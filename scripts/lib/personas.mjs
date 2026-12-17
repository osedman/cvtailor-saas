/**
 * The test personas, and the one guard every tool that touches them shares.
 *
 * Imported by scripts/seed-personas.mjs (which creates and removes them) and
 * by e2e/support (which signs in as them). One definition, so the seed and the
 * browser tests cannot disagree about who exists.
 *
 * WHY A RESERVED DOMAIN. Every persona lives at `@e2e.tailr.test`. `.test` is
 * reserved by RFC 2606 and can never resolve, so no message can reach a real
 * inbox even if the non-production email guard in lib/email.ts were ever
 * bypassed. It is also what makes reset safe: "delete the personas" means
 * exactly the addresses listed here, never a pattern over real users.
 *
 * This module has no side effects on import. It reads no env and opens no
 * connection until a function is called.
 */
import fs from "node:fs";
import path from "node:path";

export const PERSONA_DOMAIN = "e2e.tailr.test";

/** The fixture agency. Everything under it is fixture data by definition. */
export const FIXTURE_AGENCY = {
  slug: "e2e-fixture",
  name: "Fixture Search (E2E)",
};

export const FIXTURE_CLIENT = {
  company: "Northwind Fixtures Ltd",
};

export const FIXTURE_ROLE = {
  title: "Business Analyst (E2E fixture)",
  company: FIXTURE_CLIENT.company,
  location: "Leeds, hybrid",
  seniority: "Mid",
  salary_band: "£45,000 – £55,000",
};

/**
 * key → who they are. `hat` decides what the seed builds around them:
 *   consumer  a profile (plan as given) and a few tracker cards
 *   recruiter owner of the fixture agency
 *   hiring    a client contact of the fixture agency, linked to this user
 */
export const PERSONAS = {
  consumerFree: {
    email: `consumer-free@${PERSONA_DOMAIN}`,
    fullName: "Casey Free (fixture)",
    hat: "consumer",
    plan: "free",
    beta: false,
  },
  consumerPro: {
    email: `consumer-pro@${PERSONA_DOMAIN}`,
    fullName: "Parker Pro (fixture)",
    hat: "consumer",
    plan: "pro",
    beta: true,
  },
  recruiter: {
    email: `recruiter@${PERSONA_DOMAIN}`,
    fullName: "Riley Recruiter (fixture)",
    hat: "recruiter",
  },
  hiringManager: {
    email: `hiring-manager@${PERSONA_DOMAIN}`,
    fullName: "Harper Hiring (fixture)",
    hat: "hiring",
  },
};

export const PERSONA_EMAILS = Object.values(PERSONAS).map((p) => p.email);

/* ALLOW-LIST, not a deny-list — the lesson recorded in seed-walkthrough.mjs.
 * Naming the project these tools ARE for means a new or renamed project is
 * refused by default. There is deliberately no escape hatch here: these tools
 * create accounts and mint sign-in links, and nothing about that should ever
 * be aimed anywhere else. */
export const KNOWN_STAGING = ["pwonuqkpumgejqmotkwh"]; // tailr-staging

/**
 * Shell env wins, then the ordinary local files. Deliberately NOT
 * `.env.mail.local`: on this machine that file holds production credentials
 * for the mailers (see lib/__tests__/seed-script-safety.test.ts).
 */
export function loadEnv(rootDir = process.cwd()) {
  const merged = {};
  for (const name of [".env.development.local", ".env.local"]) {
    let text;
    try {
      text = fs.readFileSync(path.join(rootDir, name), "utf8");
    } catch {
      continue;
    }
    for (const line of text.split("\n")) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const withoutExport = t.replace(/^export\s+/, "");
      const i = withoutExport.indexOf("=");
      if (i <= 0) continue;
      const key = withoutExport.slice(0, i).trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
      if (key in merged) continue; // first file wins
      merged[key] = withoutExport.slice(i + 1).trim().replace(/^["']|["']$/g, "");
    }
  }
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined && v !== "") merged[k] = v;
  }
  return merged;
}

/**
 * Resolve the Supabase project and REFUSE unless it is staging.
 * Returns { url, serviceKey, anonKey, projectRef }; throws otherwise.
 */
export function stagingEnv(rootDir = process.cwd()) {
  const env = loadEnv(rootDir);
  const url = env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  if (!url || !serviceKey) {
    throw new Error(
      "Need NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (.env.development.local)."
    );
  }
  const projectRef = (url.match(/https:\/\/([a-z0-9]+)\.supabase\.co/) || [])[1] ?? "";
  if (!KNOWN_STAGING.includes(projectRef)) {
    throw new Error(
      `Refusing: ${projectRef || "that project"} is not a known staging project. ` +
        "The test personas exist on staging only."
    );
  }
  return { url, serviceKey, anonKey, projectRef };
}

/** True only for an address this module itself defines. */
export function isPersonaEmail(email) {
  return (
    typeof email === "string" &&
    email.endsWith(`@${PERSONA_DOMAIN}`) &&
    PERSONA_EMAILS.includes(email)
  );
}
