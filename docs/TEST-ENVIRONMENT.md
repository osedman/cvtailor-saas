# Test environment

Ready-made test accounts for every kind of Tailr user, and a browser suite that
walks both products as them. It lives on **staging** (`tailr-staging`) — there
is no separate environment to keep in sync.

## The personas

| Key | Address | Who they are |
|---|---|---|
| `consumerFree` | `consumer-free@e2e.tailr.test` | Free-plan consumer, three tracker cards |
| `consumerPro` | `consumer-pro@e2e.tailr.test` | Pro-plan consumer, three tracker cards, career-path beta |
| `recruiter` | `recruiter@e2e.tailr.test` | Owner of the agency **Fixture Search (E2E)** |
| `hiringManager` | `hiring-manager@e2e.tailr.test` | Linked client contact at **Northwind Fixtures Ltd** |

The fixture agency holds one open role, *Business Analyst (E2E fixture)*, owned
by the recruiter and assigned to the hiring manager, with five requirements and
no candidates. Candidates are not seeded on purpose: scores and evidence are
only honest when they come through the real ingest path, so add them in the app
(`scripts/seed-content/` has paste-ready CVs) or with `scripts/seed-candidates.ts`.

`.test` is a reserved domain. These addresses can never receive mail, and the
fixture agency is a separate tenant, so nothing here mixes with Halcyon Search
or any real data on staging.

## Commands

```bash
npm run personas:seed     # create or repair everything above (safe to re-run)
npm run personas:state    # what exists right now
npm run personas:reset    # remove the personas and the fixture agency
npm run test:e2e          # the browser suite
```

Each of `seed` and `reset` takes `-- --dry` to print what it would do.

### Signing in as a persona by hand

```bash
npm run personas:link -- recruiter
npm run personas:link -- hiringManager --base https://cvtailor-saas-git-staging-ooifoh-gmailcoms-projects.vercel.app
npm run personas:link -- consumerPro --next /career-path
```

It prints a one-time link. Open it and press **Continue to Tailr**. Use a
private window per persona if you want two signed in at once.

## The browser suite

Playwright, in `e2e/`. It uses the Chrome already installed on the machine.

```bash
npm run test:e2e                              # against a local dev server (localhost:3000)
npm run test:e2e -- --project=consumer        # one product: public | consumer | b2b
npm run test:e2e:ui                           # watch it run
E2E_BASE_URL=https://cvtailor-saas-git-staging-ooifoh-gmailcoms-projects.vercel.app npm run test:e2e
E2E_AI=1 npm run test:e2e -- --project=consumer   # also run a real tailor (calls the model)
```

Local runs test your working tree; `E2E_BASE_URL` tests what is deployed. Either
way the database is staging. Failures leave a screenshot and a trace in
`e2e/.results/`; the HTML report is `e2e/.report/`.

What it covers today (55 tests):

- **Public** — landing, pricing, privacy, both sign-in doors; signed-out
  visitors on signed-in surfaces; all five token doorways with a dead token;
  the APIs refusing a stranger.
- **Consumer** — tracker (seeded cards, adding a job and checking the row),
  tailor, history, settings, found, career path and career arc; being kept out
  of admin, the recruiter workspace and the hiring workspace; opt-in real tailor.
- **Recruiter** — dashboard, roles, the shortlist workflow, client access,
  audit log, candidates, briefs, settings, notifications; creating a role
  through the real route (numbered and audited); tenant isolation.
- **Hiring manager** — to-do, roles, empty shortlist, diary; landing by hat;
  no recording-consent state in their payload; refused by the recruiter API.

What it does **not** cover yet: adding candidates and scoring, the submission,
interview rounds, booking, consent, references and handover; live-token
doorways; Stripe checkout; CV file upload and export. Those need either model
calls or multi-actor fixtures and are the next tests to write.

## How sign-in works in tests

The product emails a link from `/api/auth/request-otp`. Tests cannot read
email, so `e2e/support/personas.ts` mints the same link with the service role
and then walks the real `/auth/confirm` page. Only the email is skipped.

## Safety

- Every tool resolves its project through `stagingEnv()` in
  `scripts/lib/personas.mjs`, an allow-list of one with no override.
- None of them reads `.env.mail.local` (production credentials for the mailers).
- Sign-in links are minted only for the four listed addresses.
- `reset` deletes the agency with the fixture slug and those four users, and
  nothing else. `lib/__tests__/seed-personas-safety.test.ts` fails the build if
  any of this stops being true.

## Not wired into CI

CI runs on `main`, which carries no agency code, and the suite needs the
staging service-role key. It is run on demand for now.
