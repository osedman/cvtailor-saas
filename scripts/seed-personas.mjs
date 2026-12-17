#!/usr/bin/env node
/**
 * The test personas: one ready-made account for every hat Tailr has.
 *
 *   node scripts/seed-personas.mjs seed  [--dry]
 *   node scripts/seed-personas.mjs reset [--dry]
 *   node scripts/seed-personas.mjs state
 *
 * WHAT `seed` LEAVES BEHIND (all on tailr-staging, all fictional):
 *
 *   consumer-free@…   a free-plan consumer with three tracker cards
 *   consumer-pro@…    a pro-plan consumer with three tracker cards + career-path beta
 *   recruiter@…       owner of the agency "Fixture Search (E2E)"
 *   hiring-manager@…  the linked client contact at Northwind Fixtures Ltd
 *
 *   …and one open role in that agency, owned by the recruiter and assigned to
 *   the hiring manager's contact, with its requirements written and NO
 *   candidates. Candidates are deliberately not seeded: scores and evidence
 *   only stay honest when they come through the real ingest path (see
 *   scripts/seed-content/README.md), so add them in the app or with
 *   scripts/seed-candidates.ts.
 *
 * Nobody signs in to these by email. The addresses are on a reserved domain
 * that cannot receive mail; e2e/support mints a sign-in link for them with
 * the service role, and `npm run personas:link` prints one for a human.
 *
 * SAFETY, because this writes to a real database:
 *
 *  - STAGING ONLY, by allow-list (scripts/lib/personas.mjs). No escape hatch.
 *  - `--dry` prints what it would do and writes nothing.
 *  - `seed` is idempotent. Run it as often as you like.
 *  - `reset` deletes exactly two things: the agency whose slug is the fixture
 *    slug, and the auth users whose address is one of the personas listed in
 *    scripts/lib/personas.mjs. Never a pattern, never anything it did not
 *    itself create. Deleting a persona cascades their consumer rows; deleting
 *    the agency cascades everything under it.
 *  - Agency rows are stamped SEEDED FIXTURE in an audit row with a NULL actor.
 */
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";
import {
  FIXTURE_AGENCY,
  FIXTURE_CLIENT,
  FIXTURE_ROLE,
  PERSONAS,
  PERSONA_EMAILS,
  isPersonaEmail,
  stagingEnv,
} from "./lib/personas.mjs";

const argv = process.argv.slice(2);
const command = argv[0];
const dry = argv.includes("--dry");

function die(msg) {
  console.error(msg);
  process.exit(1);
}

let env;
try {
  env = stagingEnv();
} catch (e) {
  die(e.message);
}

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const pub = createClient(env.url, env.serviceKey, opts);
const agency = createClient(env.url, env.serviceKey, { ...opts, db: { schema: "agency" } });

const SEED_NOTE = "SEEDED FIXTURE - scripts/seed-personas.mjs - fictional people; not a person's act";

const TRACKER_CARDS = [
  { status: "saved", job_title: "Product Analyst", company_name: "Fixture Foods" },
  { status: "applied", job_title: "Business Analyst", company_name: "Fixture Rail" },
  { status: "interview", job_title: "Operations Analyst", company_name: "Fixture Energy" },
];

const REQUIREMENTS = [
  { text: "Three or more years as a business analyst", weight: "must", category: "Experience" },
  { text: "Requirements gathering with non-technical stakeholders", weight: "must", category: "Skills" },
  { text: "SQL for analysis and reporting", weight: "important", category: "Skills" },
  { text: "Experience on an agile delivery team", weight: "important", category: "Experience" },
  { text: "Process mapping (BPMN or similar)", weight: "nice", category: "Skills" },
];

/** Every write goes through here so --dry is one rule, not a habit. */
async function write(label, fn) {
  if (dry) return console.log(`  would ${label}`);
  const result = await fn();
  if (result?.error) die(`Could not ${label}: ${result.error.message}`);
  console.log(`  ${label}`);
  return result;
}

async function findUserId(email) {
  const { data } = await pub.from("profiles").select("id").eq("email", email).maybeSingle();
  if (data?.id) return data.id;
  // No profile row is possible if the signup trigger ever changes; fall back
  // to the auth listing rather than creating a twin.
  for (let page = 1; page <= 20; page++) {
    const { data: list, error } = await pub.auth.admin.listUsers({ page, perPage: 200 });
    if (error) die(`Could not list users: ${error.message}`);
    const hit = list.users.find((u) => u.email === email);
    if (hit) return hit.id;
    if (list.users.length < 200) break;
  }
  return null;
}

async function ensureUser(persona) {
  if (!isPersonaEmail(persona.email)) die(`Refusing: ${persona.email} is not a persona address.`);
  let id = await findUserId(persona.email);
  if (id) {
    console.log(`  ${persona.email} exists`);
  } else if (dry) {
    console.log(`  would create ${persona.email}`);
    return null;
  } else {
    const { data, error } = await pub.auth.admin.createUser({
      email: persona.email,
      email_confirm: true,
      user_metadata: { full_name: persona.fullName, fixture: true },
    });
    if (error) die(`Could not create ${persona.email}: ${error.message}`);
    id = data.user.id;
    console.log(`  created ${persona.email}`);
  }
  await write(`set profile for ${persona.email} (plan ${persona.plan ?? "free"})`, () =>
    pub
      .from("profiles")
      .upsert(
        { id, email: persona.email, full_name: persona.fullName, plan: persona.plan ?? "free" },
        { onConflict: "id" }
      )
  );
  return id;
}

async function seedConsumer(persona, userId) {
  if (!userId) return;
  const { count } = await pub
    .from("job_tracker")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if ((count ?? 0) === 0) {
    await write(`add ${TRACKER_CARDS.length} tracker cards for ${persona.email}`, () =>
      pub.from("job_tracker").insert(
        TRACKER_CARDS.map((c, i) => ({ ...c, user_id: userId, position: i }))
      )
    );
  } else {
    console.log(`  ${persona.email} already has ${count} tracker cards`);
  }
  if (persona.beta) {
    await write(`grant career-path beta to ${persona.email}`, () =>
      pub
        .from("beta_access")
        .upsert({ email: persona.email, note: SEED_NOTE }, { onConflict: "email" })
    );
  }
}

async function seedAgency(recruiterId, hiringId) {
  let { data: row } = await agency
    .from("agencies")
    .select("id")
    .eq("slug", FIXTURE_AGENCY.slug)
    .maybeSingle();
  if (!row) {
    const created = await write(`create agency "${FIXTURE_AGENCY.name}"`, () =>
      agency.from("agencies").insert(FIXTURE_AGENCY).select("id").single()
    );
    row = created?.data ?? null;
  } else {
    console.log(`  agency "${FIXTURE_AGENCY.name}" exists`);
  }
  const agencyId = row?.id;
  if (!agencyId || !recruiterId || !hiringId) return; // dry run on an empty desk

  await write(`make ${PERSONAS.recruiter.email} the owner`, () =>
    agency
      .from("members")
      .upsert(
        { agency_id: agencyId, user_id: recruiterId, role: "owner", status: "active" },
        { onConflict: "agency_id,user_id" }
      )
  );

  const contact = await write(`link ${PERSONAS.hiringManager.email} as the client contact`, () =>
    agency
      .from("client_contacts")
      .upsert(
        {
          agency_id: agencyId,
          email: PERSONAS.hiringManager.email,
          full_name: PERSONAS.hiringManager.fullName,
          company: FIXTURE_CLIENT.company,
          user_id: hiringId,
          archived_at: null,
        },
        { onConflict: "agency_id,email" }
      )
      .select("id")
      .single()
  );
  const contactId = contact?.data?.id;

  const { data: existing } = await agency
    .from("job_roles")
    .select("id, ref")
    .eq("agency_id", agencyId)
    .eq("title", FIXTURE_ROLE.title)
    .is("discarded_at", null)
    .maybeSingle();
  if (existing) return console.log(`  role ${existing.ref} exists`);
  if (dry) return console.log("  would create the fixture role and its requirements");
  if (!contactId) die("No contact id; refusing to create a role the hiring manager cannot see.");

  // The same service-role RPC the product uses, so the role is numbered the
  // way every other role is.
  const { data: ref, error: refErr } = await agency.rpc("next_role_ref", { p_agency: agencyId });
  if (refErr) die(`Could not mint a role ref: ${refErr.message}`);

  let jd = "";
  try {
    jd = fs.readFileSync(path.join(process.cwd(), "scripts/seed-content/00-job-description.txt"), "utf8");
  } catch {
    /* the role is still usable without a JD */
  }

  const role = await write(`create role ${ref}`, () =>
    agency
      .from("job_roles")
      .insert({
        ...FIXTURE_ROLE,
        agency_id: agencyId,
        ref,
        status: "open",
        jd_raw: jd,
        company_context: "",
        recruiter_notes: "",
        owner_id: recruiterId,
        contact_id: contactId, // hiring is contact-scoped: without this the HM sees nothing
        created_by: null,
      })
      .select("id")
      .single()
  );
  const roleId = role.data.id;

  await write(`write ${REQUIREMENTS.length} requirements`, () =>
    agency.from("requirements").insert(
      REQUIREMENTS.map((r, i) => ({
        ...r,
        agency_id: agencyId,
        role_id: roleId,
        ref: `R${String(i + 1).padStart(2, "0")}`,
        origin: "recruiter",
        sort_order: i,
      }))
    )
  );

  await write("stamp the audit trail", () =>
    agency.from("audit_log").insert({
      agency_id: agencyId,
      role_id: roleId,
      actor_id: null,
      entity_type: "role",
      entity_ref: ref,
      action: "created",
      to_value: { title: FIXTURE_ROLE.title, requirements: REQUIREMENTS.length },
      reason: SEED_NOTE,
    })
  );
}

async function seed() {
  console.log(`\nSeeding personas on ${env.projectRef}${dry ? " (DRY RUN)" : ""}`);
  const ids = {};
  for (const [key, persona] of Object.entries(PERSONAS)) {
    ids[key] = await ensureUser(persona);
    if (persona.hat === "consumer") await seedConsumer(persona, ids[key]);
  }
  await seedAgency(ids.recruiter, ids.hiringManager);
  console.log(dry ? "\n--dry: nothing written.\n" : "\nDone.\n");
}

async function reset() {
  console.log(`\nRemoving personas from ${env.projectRef}${dry ? " (DRY RUN)" : ""}`);

  const { data: row } = await agency
    .from("agencies")
    .select("id, slug")
    .eq("slug", FIXTURE_AGENCY.slug)
    .maybeSingle();
  if (row && row.slug === FIXTURE_AGENCY.slug) {
    const fixtureAgencyId = row.id;
    // Roles and briefs first: a few tables hold a contact as RESTRICT (the
    // attribution trail), and a bare agency delete can trip on them mid-cascade.
    await write("delete the fixture agency's roles", () =>
      agency.from("job_roles").delete().eq("agency_id", fixtureAgencyId)
    );
    await write("delete the fixture agency's briefs", () =>
      agency.from("search_briefs").delete().eq("agency_id", fixtureAgencyId)
    );
    await write("delete the fixture agency's role briefs", () =>
      agency.from("role_briefs").delete().eq("agency_id", fixtureAgencyId)
    );
    await write(`delete agency "${FIXTURE_AGENCY.name}"`, () =>
      agency.from("agencies").delete().eq("id", fixtureAgencyId).eq("slug", FIXTURE_AGENCY.slug)
    );
  } else {
    console.log("  no fixture agency");
  }

  await write("remove persona beta access", () =>
    pub.from("beta_access").delete().in("email", PERSONA_EMAILS)
  );
  await write("remove persona mailing-list rows", () =>
    pub.from("mailing_list").delete().in("email", PERSONA_EMAILS)
  );

  for (const email of PERSONA_EMAILS) {
    if (!isPersonaEmail(email)) die(`Refusing: ${email} is not a persona address.`);
    const id = await findUserId(email);
    if (!id) {
      console.log(`  ${email} not present`);
      continue;
    }
    await write(`delete ${email} and their consumer rows`, () => pub.auth.admin.deleteUser(id));
  }
  console.log(dry ? "\n--dry: nothing deleted.\n" : "\nDone.\n");
}

async function state() {
  console.log(`\nPersonas on ${env.projectRef}`);
  for (const persona of Object.values(PERSONAS)) {
    const id = await findUserId(persona.email);
    if (!id) {
      console.log(`  ${persona.email.padEnd(34)} missing`);
      continue;
    }
    const { data: profile } = await pub.from("profiles").select("plan").eq("id", id).maybeSingle();
    const { count } = await pub
      .from("job_tracker")
      .select("id", { count: "exact", head: true })
      .eq("user_id", id);
    console.log(
      `  ${persona.email.padEnd(34)} ${persona.hat.padEnd(9)} plan=${profile?.plan ?? "?"} tracker=${count ?? 0}`
    );
  }
  const { data: row } = await agency
    .from("agencies")
    .select("id")
    .eq("slug", FIXTURE_AGENCY.slug)
    .maybeSingle();
  if (!row) return console.log(`  agency ${FIXTURE_AGENCY.slug}: missing\n`);
  const count = async (table) =>
    (await agency.from(table).select("*", { count: "exact", head: true }).eq("agency_id", row.id))
      .count ?? 0;
  const { data: roles } = await agency
    .from("job_roles")
    .select("ref, status")
    .eq("agency_id", row.id)
    .is("discarded_at", null);
  console.log(
    `  agency ${FIXTURE_AGENCY.slug}: members=${await count("members")} contacts=${await count(
      "client_contacts"
    )} candidates=${await count("candidates")}`
  );
  for (const r of roles ?? []) console.log(`    ${r.ref} (${r.status})`);
  console.log("");
}

const commands = { seed, reset, state };
if (!commands[command]) {
  die("Usage: node scripts/seed-personas.mjs <seed|reset|state> [--dry]");
}
commands[command]().catch((e) => die(e?.message ?? String(e)));
