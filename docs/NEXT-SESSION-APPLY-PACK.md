# Next session — Apply Pack build (consumer, step 1 of 3)

Paste this as the first message of the next session.

---

Read CLAUDE.md first and follow it exactly. Answer short and direct.
Work on the local branch `hm-final-choice`, which tracks `origin/staging`.
- If the container is fresh: `git checkout -q -B hm-final-choice --track origin/staging`.
- Push with: `git fetch origin staging && git merge origin/staging && git push origin HEAD:staging`.
- Run `git status` before every commit. Never commit `tsconfig.tsbuildinfo` or `next-env.d.ts`.
- Install with **pnpm** (`pnpm install --frozen-lockfile`); npm fails on this lockfile.
- Tests use placeholder env: `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder SUPABASE_SERVICE_ROLE_KEY=placeholder ./node_modules/.bin/vitest run`, then `./node_modules/.bin/tsc --noEmit -p .`.

**Nothing goes to production** (no merge to main, no prod migration) until Ose says so.

## What we're building

The **Apply Pack**. The user pastes a job link and gets:
- a tailored CV;
- answers to the application questions, each citing the CV lines it uses;
- copy fields;
- a tracker card.

The candidate applies on the employer's site themselves; **Tailr never submits**.
- PRD: https://claude.ai/artifact/WCWMo8vNK63eLSXFsNvdm9 (requirements FR-A to FR-G).
- Design: **Figma frame 48, approved by Ose on 18 Dec 2026**.
  - File `AWRRbEOX6rLsltutFDL3zs`, page `2:4` "03 · Consumer job board", wrapper node `766:2`.
  - Five screens: start, building, the pack (incl. the Workday-ready card and the "paste the form's questions" box), Apply profile, tracker card.
  - Build to the frame exactly.
  - Consumer product: Geist font and `ns-` tokens in `app/globals.css`, **no monospace** (a guardrail test fails on it).

## Done (on staging)

- `lib/apply/job-reader.ts` and `lib/__tests__/apply-job-reader.test.ts` (16 tests).
  - Reads through public job-board APIs: Greenhouse (with the form's questions), Lever, Ashby, SmartRecruiters, Workable.
  - Otherwise reads a page's published schema.org JobPosting data, only where robots.txt allows and only from public addresses.
  - Never fetches LinkedIn, Indeed or Glassdoor.
  - `hasOnlyPublicAddresses` is exported from `lib/course-validation.ts`.
- Migrations, applied on **staging only** (`pwonuqkpumgejqmotkwh`). Row security checked: users see only their own packs; anon has no access.
  - `supabase/migrations/20261218120000_apply_pack.sql`:
    - `apply_profiles` and `apply_packs`, owner-only row security;
    - `job_tracker.pack_id` and `job_tracker.applied_at`.
  - `supabase/migrations/20261218130000_apply_profile_long_forms.sql`: Workday-ready fields on `apply_profiles` (legal_name, address, education, languages, skills, sponsorship, over_18, previously_employed, heard_from).
- `lib/apply/answers.ts`: **written and typechecked, but no tests yet.**
  - `classifyQuestion`:
    - facts come from the profile only;
    - equal-opportunity and diversity questions are never answered;
    - contact fields and file uploads are skipped.
  - `buildAnswers` drafts free text with one structured-output call (`claude-opus-5-5`, effort medium). An answer is dropped unless its cited lines are really in the CV (`quoteInCv`).
  - The installed `@anthropic-ai/sdk` is 0.100.1 and has no server-side fallbacks. A refusal or failure therefore turns those answers into "Write this one yourself".

## To do, in order

1. **Tests for `lib/apply/answers.ts`.** Inject a fake drafter (no network).
   - Classification, including that EO questions are never sent to the model.
   - Facts only come from the profile; a missing fact gives `need`.
   - Citations not in the CV mean the answer is dropped.
   - Word limits; de-duplication; the standard question set.
2. **Pipeline and routes.** Client-orchestrated, like `app/tailor/page.tsx`:
   - `POST /api/apply-pack`, body `{url}` or `{text}`.
     - Read with `readJobLink`; dedupe on (user, url_hash) within 30 days (FR-A6).
     - Insert an `apply_packs` row with status `building`; return the job and questions.
     - A blocked or unreadable link returns the reader's message, so the UI shows the paste fallback.
   - Then the client calls the existing **`POST /api/tailor`** with `{cv, jobDescription, jobUrl}`.
     - It keeps plan limits, caching and history; a pack counts as one tailor.
     - In parallel, it calls `POST /api/apply-pack/[id]/answers` with `{cv}`, which runs `buildAnswers` with the user's profile.
     - Then `PATCH /api/apply-pack/[id]` with `{tailorHistoryId}` sets status `ready` and adds a `job_tracker` card: status `saved`, `pack_id` set.
     - The tracker statuses are fixed: saved / applied / interview / offer.
   - Base CV: the user's latest `tailor_history.original_cv`, with a "Change" option (nothing else stores a base CV).
   - `POST /api/apply-pack/[id]/questions`: pasted extra questions (FR-G2).
   - `POST /api/apply-pack/[id]/applied`: status `applied`, `applied_at`, and the tracker card moves to `applied`.
   - `PATCH` an answer: mark it edited, and offer to save it to the profile.
   - `GET` and `PUT /api/apply-profile`.
   - Rate-limit with `checkRateLimit(user.id, 'ai')`.
   - Use `sessionUser` + `createClient` like the other consumer routes.
3. **UI to frame 48.** Building screen 3 is new work, needing a new route such as `/apply` and `/apply/[id]`:
   - `/apply`: start a pack, recent packs.
   - The building screen: four real steps.
   - The pack:
     - CV column: PDF/Word download through the existing templates, file named `Firstname-Lastname-Company-Role.pdf`, parse check (FR-B3).
     - Answers column: "2 fields need you", sources behind "From your CV ›".
     - Copy fields column, plus work history role by role.
     - Workday card when the apply link is on myworkdayjobs / icims / taleo / successfactors (FR-G3).
     - Paste-questions box.
     - "Open application" and "I've applied" buttons.
   - The Apply profile in settings.
   - The "Ready to apply" card state in `components/tracker/job-tracker-board.tsx`.
   - Then run the `web-design-guidelines` skill and check desktop and mobile widths in a real browser.
4. **Tracking.** Add a `docs/PROJECT.md` row and a Notion card (data source `4dd8b2b7-23f0-48a5-92a3-4ffdfbb32fa6`, property "Name") for each change.
5. **Prod is only on Ose's go.** Run both migrations on prod first, then port the code to main as a code-only PR (like #73), CI green, then merge.

## Open decisions (ask Ose; don't guess)

1. ~~Remove the LinkedIn guest fetch?~~ **Decided 23 Dec: removed.** `/api/scrape-job` now refuses LinkedIn and lnkd.in links (422, "paste the description") and never sends them to the reader service either.
2. ~~Free or paid?~~ **Decided 23 Dec: free.** Same as tailoring: no paywall, only the shared `ai`/`tailor` rate limits. A pack's tailor still adds to `tailors_used` (a usage metric, not a quota).
3. Right-to-work wording: UK only, or UK and EU?
4. Should "why this company" use `/api/company-analysis` (one more call, about 10 s)?
5. Beta group: the existing consumer users, or a waitlist?

## Known issue (not ours)

- `lib/__tests__/email-environment-guard.test.ts` has **6 failing tests on staging**, with or without the Apply Pack.
- They came in with the separate admin-area work (PR #79, another session).
- Leave those files to that work; mention it to Ose if CI is red because of them.

## Fixtures — never touch

Role ROL-2421 and its candidates, ROL-2422, and Ose's two consumer accounts.
