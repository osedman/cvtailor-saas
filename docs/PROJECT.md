# Tailr — Project Log

A living record of what has been built, what is in flight, and what is on the backlog.
The visual Kanban view of this lives in Notion; this file is the source of truth in the repo.

**How this is maintained:** every feature, change, or bug fix gets an entry here and a card on the Notion board. Shipped items link to their PR. Update the status when it moves.

Legend: ✅ Shipped · 🔧 In progress · 📋 Backlog · 🐛 Bug

---

## 📊 Feature status audit — 28 July 2026 (input to next sprint)

Requested in the 27 Jul sync: every feature, one line, where it actually is.
"Validated" means a real user (not us) used it and it did its job.

| Feature | Where | Status | Validated? | Priority next sprint |
|---|---|---|---|---|
| Tailor pipeline (2-pass, compression, cache) | **Prod** | Done | ✅ real users | Maintain |
| Match score + gaps / ATS / JD coverage | **Prod** | Done | ✅ confirmed good in sync | Maintain |
| Job fetch from any URL | **Prod** | Done | ✅ any board + bare-host normalize | Maintain |
| Cover letter | **Prod** | Done | Partial | Maintain |
| Interview prep, tracker, history | **Prod** | Done | Partial | Maintain |
| Magic-link auth + rate limiting + RLS | **Prod** | Done | ✅ | Maintain |
| Evidence-first First CV builder | **Prod** | Done | 🔶 Oje testing parser with varied files | Await Oje's findings |
| Editable output (CV + letter) | Staging | Done, needs migration 014 at port | ✅ praised in sync | **Port to prod** |
| CV templates ×6 + live preview | Staging | Done, needs migration 015 at port | ✅ demoed well | **Port to prod** |
| Quick Wins (Upskill merged, evidence gate, promotion/expiry) | Staging | Done, needs migration 016 **before** code | Not yet | **Port to prod** |
| North Star career path (journey, readiness, forecast) | Staging | Done | 🔶 demoed 27 Jul, real E2E still owed | Refine per sync feedback |
| Live job market (Reed.co.uk, flagged off) | Staging | Built (`0cd9f67` swapped Adzuna→Reed 28 Jul) | Prod env vars set (verified 11 Aug); NOT scoped to Preview, so staging market stays dark | Scope REED_API_KEY to Preview if staging needs it |
| Pace forecast + weekly digest | Staging | Done | Not yet | Port with career path |
| Career Arc | Staging | Done | Not yet | Hold — not in sync priorities |
| Font/design-system consistency | Staging (this commit) | **Fixed + guardrail test** | Pending Oje re-check | Verify on staging |
| Admin dashboard: product health (aggregates + masked drill-down) | Branch `feat/admin-product-health` | **In progress** | — | Staging verify → port to prod on approval |
| Sentry activation | — | Inert, needs DSN | — | Low |
| Free-tier quota enforcement | — | Not started | — | Med (needs Stripe) |
| Recruitment platform prototype | Separate | Ideation only | — | **Paused pending Y's feedback** — by decision |

**Standing rule:** gap referencing and all generated CV text are governed by
[docs/EVIDENCE-RULE.md](EVIDENCE-RULE.md) — *Tailr reframes evidence; it never
manufactures it. Empty beats invented.* (Decided 28 Jul.)

### Landing page scroll story (7 Aug 2026) — on staging

Replaced the three-card "How it works" section with a pinned, scroll-driven 3D
card sequence (`components/landing/scroll-story.tsx`, no new dependencies, CSS
3D + rAF, no WebGL). One candidate's application moves through four beats:
tailor (card lifts off a deck, coral lines draw), match score (87 ring + the
hero mock's evidence chips), interview prep (question-card carousel), tracker
(cards snap into Applied/Interview/Offer with the "Moved to Interview" toast),
ending on a Tailor my CV CTA. Desktop + motion-safe only; small screens and
reduced-motion get a static four-beat fallback (`motion-safe:lg:` gating).
`#how-it-works` anchor preserved. **Retired with disclosure:** the old 3-step
copy ("Drop in your CV / Paste the job / Tailor & apply") and its FileText/Link2
icons. Verified locally beat-by-beat at 1280px + mobile 375px (no console
errors, no horizontal overflow). Figma skipped — Ose said ship straight to
staging from the approved artifact prototype. Watch after ship: hero CTA
clickthrough + tailor-start rate.

### Prod port cut: PR #61 (11 Aug 2026)

Consumer port branch `port/consumer-gaps-scroll-story` opened as PR #61 after
Ose's staging pass: scroll-story landing, condensed results view + persistent
summary bar, collapsible Gaps tab + optimistic Add to path, strip removal,
plus the prerequisite evidence sidebar layer (panel, ledger, career-evidence
lib/route, tailor-match, tests, two exports appended to lib/anthropic).
Build + 244 tests green on the branch. **Merge gate: Ose runs
019_career_evidence.sql in PRODUCTION Supabase first, then merges.**

### Gaps tab restructure + persistent tailor summary bar (11 Aug 2026) — on staging

Ose flagged the Gaps tab told the same story three times (Evidence Matched
panel, standalone Requirements coverage card, separate gap-advice list).
Approved Figma frames: https://www.figma.com/design/Xsa5coXGNKKCqfXXbdr4FA
Three collapse levels now: the whole Evidence Matched panel collapses to a
one-line strip (chevron in header, open by default); named gaps collapse to a
strip of gap names (open by default) with the tall cards replaced by one-line
rows; and a new `CoverageMap` disclosure (closed by default) absorbs the old
coverage card AND the gap-advice rows, grouped Strong/Transferable/Partial/
Missing. **Disclosed:** the bank-traceability "N matched · view detail" list
now renders only in the compact CV-tab rail, not on the Gaps tab. Also fixed:
clicking "Tailor another" used to swap the job summary bar for the input
panels with no way back — the bar now persists above the inputs as "Back to
results". Files: `evidence-match-panel.tsx`, `results-tabs.tsx`,
`app/tailor/page.tsx`.

Follow-up (same day): Ose flagged "Close these gaps" duplicated the named
gaps. First pass condensed the strip to one row (`5657155`); Ose then called
it: **remove the strip from the Gaps tab entirely**. The named gap rows are
now the single add-to-path action there. `UpskillStrip` was then deleted
outright on Ose's confirmation (the career path's `UpskillSection` and the
quick-win cards in the same file are untouched and keep the same
`/api/upskill` write path). Consequence
worth knowing: beta users with no evidence bank see no gap actions on the
Gaps tab now (the panel needs bank rows to render). Also made "Add to path"
optimistic like the 7 Aug screening-controls fix — the row flips to "On your
path" on click and rolls back with an error toast if the save fails.

### Admin product health (6 Aug 2026) — in progress on `feat/admin-product-health`

Rebuilt `/admin` around product health, not volume + PII tables. `/api/admin/stats`
now returns server-side aggregates only (no emails/IPs/CV/JD). Dashboard: 7-day
activation, median time-to-first-tailor, weekly active tailorers, 30-day return;
weekly signup cohorts; strict outcome funnel through Offer; quality (match score,
feedback, edit rate, cover letters); feature adoption (Path, North Star, Arc,
Evidence, First CV); stuck segments with masked ids (`User ··A7F2`). No migration.
Figma skipped by request (MCP rate-limited). Notion card owed — no Notion connector
in this session. Staging verify next; prod port only on explicit approval.

**Descoped / retired:** Upskill tab (merged into Quick Wins) · migration 009 ·
long university programmes in roadmaps (focused, free OCW modules may enter
the reviewed course repository when they meet the same practical duration bar).

**Prod port order when approved:** migrations 014 + 015 + 016 (016 strictly
before its code) → editable output + templates + quick wins + career path
North Star in one cut, backfill at cutover.

## 🎫 Tickets from the 27 Jul sync (backlog until prioritised)

| # | Ticket | Type | Priority | Notes |
|---|---|---|---|---|
| S1 | Font consistency across CV output, tooltips, career path, edit view | Bug | High | **Done on staging 28 Jul** — editor now typeset in the selected template's face; paste boxes + tracker + `.t-quote` in brand sans; `typography-consistency.test.ts` fails the build on new unapproved mono |
| S2 | Salary + specific job details in role search / recommendations | Feature | Med | Provider swapped to Reed.co.uk 28 Jul (`0cd9f67`) — salaries are employer-posted so no "predicted" caveat needed. Unblocks when REED_API_KEY is set |
| S3 | Loading tooltip during live job research | UX | Low | Brand-consistent loading state on role search |
| S4 | Core vs non-core skill categorisation + explanatory tooltips | Feature | Med | Career path UI restructure agreed in sync |
| S5 | Missing skills coloured red in gap map | UX | Low | Pairs with S4 |
| S6 | "Next"/"Later" clarity — sequence not priority | UX | Low | Copy/tooltip fix |
| S7 | Career path performance/speed | Perf | Med | Measure before optimising |
| S8 | Job-fetch wording: "paste any URL", not LinkedIn/Indeed | Copy | Low | **Done 28 Jul** — copy updated across tailor UI, onboarding, marketing; bare hosts (`www.indeed.com/…`) now normalize to `https://` via `lib/job-url.ts` |
| S9 | Tailr Course Repository + Udemy sourcing | Feature | Med | **Repository implementation ready 28 Jul**: global RLS-backed catalogue, reviewed seed, Microsoft Learn + key-gated YouTube adapters, weekly sync/liveness checks, candidate review queue, deterministic skill/region/free ranking, and catalogue IDs resolved server-side across all roadmap/upskill paths. Migration `20260728172335_course_catalog.sql` must run in staging then prod before deploy. Remaining external dependency: Udemy Affiliate API approval; scraping remains ruled out by ToS. |

---

## ✅ Shipped

| Item | Type | PR | Notes |
|------|------|----|-------|
| **DMARC for gettailr.com — live** | Chore | — | 29 Sep. `docs/DOMAINS.md` gains a mail-authentication section: DKIM, SPF and bounce MX verified present on both sender domains by DNS lookup; `_dmarc.gettailr.com` **absent**. That is the likely reason Workspace filters gettailr.com sign-in mail while consumer Gmail takes it (gmail received, lean-frame did not, 29 Sep). Record to add: `_dmarc` TXT `v=DMARC1; p=none; rua=mailto:ose@lean-frame.com`, plus `gettailr.com._report._dmarc` TXT `v=DMARC1` on lean-frame.com or reports are skipped (RFC 7489 §7.1). **Applied by Ose and verified live 29 Sep** — same answer from `ns1.vercel-dns.com` and from Cloudflare/Google/system resolver, so published and propagated; DKIM, `send.` SPF/MX and the `app.` A records re-checked undisturbed. Still outstanding: `gettailr.com._report._dmarc` on lean-frame.com is NXDOMAIN, so no aggregate reports flow yet. Not a same-day deliverability fix — DMARC earns reputation over weeks. Do not raise past `p=none` until reports are clean |
| **Noto Sans across all B2B surfaces** | Design | — | 28 Sep. Ose's call: Noto Sans replaces Geist on body/chrome **and Fraunces on display** across all seven B2B layouts (`/agencies`, `/hiring`, `/portal`, `/rights`, `/consent`, `/booking`, `/reference`). The 7 Aug specimen-E serif headline fork is deliberately retired — the `tailr-b2b` skill's design lineage is updated in the same commit so it is not restored as a regression. `--ag-display` survives as a token (now resolving to the sans, with a sans fallback instead of Georgia) so a separate headline face stays one line away. Faces now declared once in `app/fonts.ts` instead of seven times; the guardrail's four per-layout mono entries consolidate into one. Geist Mono untouched — the Noto package carries no monospace. Real italic now loaded (Geist was upright-only, so italics were synthesised). Verified: 1091 tests pass, `tsc` clean, `next build` exit 0, and an A/B screenshot against pristine staging shows serif→sans. Re-verified after merging 118 commits of staging in: 1984 tests, tsc clean, build exit 0, rendered check on the merged build. **Approved by Ose on Figma frame 30 (592:2) and merged to staging as `fb89ac6`.** No migration, no env vars |
| **Beta gate moved to the DB (`beta_access`, migration 017)** | Feature | — | Shipped 28 Jul (`94f1077`). Adding a tester is an INSERT, not a redeploy. Ose, Oje and Daniel inserted in BOTH prod and staging; admins always pass; `BETA_EMAILS` survives as an emergency override. 9 unit tests pin the decisions incl. DB-failure fallback. `isMarketEnabled()` now needs only `REED_API_KEY` |
| **Career-path era → production (private beta)** | Feature | [#30](https://github.com/osedman/cvtailor-saas/pull/30) | Shipped 28 Jul (`04f3f12`), endpoints verified live. Gated by `BETA_EMAILS` (Ose, Oje, Daniel): North Star path, quick wins, Reed market, evidence, Career Arc. Ungated for all: 6 CV templates as real .docx, inline editing, font fixes. Prod DB migrated 012–016 (016 backfill verified). Env vars: REED_API_KEY + MARKET_INSIGHTS_ENABLED confirmed Production-scoped in Vercel (verified 11 Aug); BETA_EMAILS unneeded since the DB beta gate (017) |
| Custom domain gettailr.com | Chore | [#1](https://github.com/osedman/cvtailor-saas/pull/1) | Brand URLs moved to gettailr.com |
| First-run onboarding (welcome modal + checklist) | Feature | [#2](https://github.com/osedman/cvtailor-saas/pull/2) | Gated to admin, then rolled out |
| Stateless magic-link sign-in (`/auth/confirm`) | Feature | [#3](https://github.com/osedman/cvtailor-saas/pull/3) | token_hash flow; fixes "request the link again" |
| Tailr brand logo (favicon, app icons, email, header) | Feature | [#4](https://github.com/osedman/cvtailor-saas/pull/4) | Replaced default Vercel mark |
| Prominent coral CV section headings + company-analyser source fix | Fix | [#5](https://github.com/osedman/cvtailor-saas/pull/5) | Faint headings; company now from JD only |
| Enhanced workspace UI (gated) | Feature | [#7](https://github.com/osedman/cvtailor-saas/pull/7) | Oat canvas, cards, score bar, tab icons |
| Enhanced workspace UI rolled out to all users | Feature | [#8](https://github.com/osedman/cvtailor-saas/pull/8) | Flag flipped on |
| Richer onboarding guidance (coachmarks, feature strip, nudge, 7-step checklist) | Feature | [#9](https://github.com/osedman/cvtailor-saas/pull/9) | Gated to admin |
| Per-user rate limiting on AI endpoints | Feature | [#10](https://github.com/osedman/cvtailor-saas/pull/10) | Postgres counters; migration applied |
| Unit tests + GitHub Actions CI | Chore | [#11](https://github.com/osedman/cvtailor-saas/pull/11) | 20 Vitest tests on sanitiser + scoring |
| CI hardening: `pnpm build` in the workflow | Chore | [#16](https://github.com/osedman/cvtailor-saas/pull/16) | Catches typecheck/build errors on PRs, not just after merge |
| Sentry error tracking (`@sentry/nextjs`) | Feature | [#17](https://github.com/osedman/cvtailor-saas/pull/17) | Native instrumentation, no next.config wrapper. Inert until DSN set |
| Staging environment (isolated Supabase + branch-scoped Vercel env) | Chore | [#18](https://github.com/osedman/cvtailor-saas/pull/18) | Dedicated tailr-staging Supabase project; verified end-to-end (sign-in landed in staging DB, not prod) |
| Landing page accessibility (reduced motion, contrast, focus rings) | Fix | [#13](https://github.com/osedman/cvtailor-saas/pull/13) | WCAG contrast + prefers-reduced-motion |
| Build-break hotfix (vitest.config type error) | Bug | [#14](https://github.com/osedman/cvtailor-saas/pull/14) | Broke production build; `singleFork` invalid |
| Privacy policy page (`/privacy`) + footer link | Feature | [#15](https://github.com/osedman/cvtailor-saas/pull/15) | UK/EU GDPR, grounded in real data practices |
| Welcome email + mailing list | Feature | — | Resend; one-time welcome; `mailing_list` table |
| PDF upload fix (unpdf + DOMMatrix polyfill) | Bug | — | Production 500 on PDF parse |
| Word CV download template + "Made with Tailr" footer | Feature | — | Modern Clean template |
| Weekly digest newsletter automation | Chore | — | Scheduled task; drafts HTML + LeanFrame Gmail draft |
| Mailing list cleanup (test/bounce rows) | Chore | — | Removed 4 junk rows |

---

## ⚠️ Trap: Vercel env vars are scoped, and a missing one looks like success

**Cost: three rounds of "still not working" on 28 Jul 2026.**

The live job market was switched on for staging in the morning by adding
`REED_API_KEY` in Vercel. That saved into the **Preview** scope only. When the
career-path era shipped to production the same afternoon, production had
`MARKET_INSIGHTS_ENABLED` but **no Reed key at all** — so `isMarketEnabled()`
was false, `fetchMarket()` returned null, and the salary lines silently never
rendered.

**Why it took three rounds:** `/api/career-path/market` answers
`200 {enabled:false}` when the integration is off. The runtime logs showed
`POST /api/career-path/market 200` — indistinguishable from success. Only the
empty `market_snapshots` table gave it away.

**The rules that follow from it:**
1. A Vercel env var set while working on staging is **Preview-scoped**. Shipping
   the feature to production means editing that row to tick **Production**, or
   adding a second row. Setting it once is not enough.
2. Never treat a 200 from a route that can return `{enabled:false}` as proof.
   Verify the *effect* (a row written, a value rendered), not the status code.
3. `/api/admin/market-check` (admin-only) exists for exactly this: it reports
   which precondition failed, lists which env var NAMES are actually present
   (values never returned), and probes Reed both directly and through
   `fetchMarket`. Reach for it before speculating. The env-name list is what
   finally settled this one — it showed no `REED_*` variable existed at all.

_Recorded 28 July 2026._

---

## 🐛 Staging locked out by production's key rotation (30 July 2026)

**Symptom:** staging loaded fine for anyone, but the sign-in modal returned
`Invalid API key`. Reported as "I don't have access to staging", which sent the
first 20 minutes down the Vercel Deployment Protection path — the wrong tree.
Staging was returning **200** to an unauthenticated `curl` the whole time.

**Cause:** collateral damage from the `service_role` rotation logged above. When
production moved to the new `sb_publishable_…` / secret key pair and Vercel was
updated, the new **production** values landed at a scope that also covered the
`staging` branch's Preview environment. Staging ended up with
`NEXT_PUBLIC_SUPABASE_URL` → `tailr-staging` but **both keys** → production's
project. Supabase rejects a key belonging to another project.

**Two separate breakages, one cause — the second was hidden behind the first:**

| Variable | Effect |
|---|---|
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser auth calls 401 |
| `SUPABASE_SERVICE_ROLE_KEY` | `POST /api/auth/request-otp` → 400 `Invalid API key`; **no login email is ever sent** |

Fixing only the anon key looked like progress and changed nothing user-visible.
The service-role key is what actually sends the magic link.

**Status: RESOLVED same day.** Both keys replaced with `tailr-staging`'s own, each
edited in place in the Vercel dashboard (nothing deleted), then redeployed.
Verified: the staging bundle ships staging URL + staging key, `/auth/v1/settings`
returns 200, and `POST /api/auth/request-otp` returns `{"ok":true}` — the same
call that returned `Invalid API key` before the fix. Production was checked
before and after every change and never changed.

**Rules that follow:**
1. Rotating a production key is a **staging event too**. After any rotation, run
   `vercel env pull --environment=preview --git-branch=staging` and confirm the
   URL's project ref matches the keys' project.
2. Diagnose the layer first. `curl -o /dev/null -w "%{http_code}"` on the staging
   URL separates "Vercel is blocking you" (403) from "the app is broken" (200)
   in one command.
3. Avoid `vercel env rm <name> preview staging`. It removed the branch-scoped
   entry *and* stripped `Preview` + `Development` off the shared variable,
   briefly leaving every PR preview with no key. Edit in the dashboard instead.
4. Staging Auth SMTP was **not** the problem, contrary to the note in
   docs/STAGING.md's history — login goes through `/api/auth/request-otp`, so
   Supabase's mailer config is not on the critical path.

Full diagnosis and the verification commands: [docs/STAGING.md](STAGING.md).

_Recorded 30 July 2026._

---

## ✅ SHIPPED: Word export matches the preview for stacked CVs (4 August 2026)

Follow-up to the display fix below. The preview learned the stacked
role/company/dates format, but `lib/word.ts` still classified lines the old
way, so the downloaded .docx didn't match what the user saw. Line
classification now lives once in `lib/cv-lines.ts`, imported by FormattedCV,
`buildCvHtml` and `buildCvParagraphs`, so the three can't drift again. Five
tests pin the behaviour, including that an ALL-CAPS company exports as a bold
company line rather than a section heading.

[PR #43](https://github.com/osedman/cvtailor-saas/pull/43) squash-merged to
main (`ccbf77c`), production deployment READY and verified in the live bundle.
Ported to staging (`9969117`). No migrations.

---

## ✅ SHIPPED: every company renders consistently in the displayed CV (4 August 2026)

Reported by Ose with a prod screenshot: YOOX NET-A-PORTER rendered as a giant
section header while Fairmatic, BP, Optum and State Street were plain body
text, and bare date lines went bold. Cause: `FormattedCV` only understood
ALL-CAPS headings and single-line "Role | 2019–2021" rows — the three-stacked-
lines format (role title / company / dates) had no pattern. Fix: detect the
date-only line and classify upward; every company is now a bold sub-heading
with the role above and dates in muted company style.

[PR #42](https://github.com/osedman/cvtailor-saas/pull/42) squash-merged to
main (`d131653`), verified live in the prod bundle. Ported to staging
(`858a234`) same day. Follow-up owed: the Word export (`lib/word.ts`) still
uses the old line classification for this format.

---

## ✅ VERIFIED ON PREVIEW: pace lag, CORE tags, multi-document First CV upload (4 August 2026)

Three small fixes shipped with the enrichment work below (commit `117cbd4`,
Ose verified all three on the branch preview 4 Aug; ported to staging same day):

1. **Pace control was slow.** Changing hrs/week awaited the save round-trip plus
   a full path reload before the forecast moved. The forecast is computed
   client-side, so the pin now updates instantly (optimistic local state) and
   saves in the background, reverting with a toast if the save fails.
2. **CORE tag on every North Star skill.** The skill map only tagged skills the
   model judged `importance === "core"`, so most missing skills carried no tag.
   Every researched North Star skill now shows CORE — the model's core/common/edge
   split is still stored, just no longer trusted for the badge.
3. **First CV builder reads documents, plural.** The evidence uploader accepts
   multiple files in one pick (sequential extract calls, per-file errors, one
   combined toast) and all copy/errors now say "documents" rather than
   file/CV-of-it language ("Upload documents", "Reading your documents…",
   "We could not read evidence from that document.").

**Status:** verified working on the branch preview by Ose (4 Aug); ported to
staging. No production deployment until explicitly approved.

---

## 🐛 FIXED: North Star skills kept empty plan placeholders (2 August 2026)

**Symptom:** after choosing a North Star, skills appeared but their courses and
project ideas stayed empty.

**Cause:** the fast-build change saved empty placeholders and delegated plans to
one fire-and-forget `enrich-plan` request. Errors were swallowed, only the first
five gaps were attempted, there was no retry on a later visit, and model-shortened
skill names failed an exact-name merge.

**Fix on `fix/north-star-enrichment`:** the living path now retries pending plans
on load, runs every five-skill batch until all researched gaps are covered, reports
failures instead of hiding them, and aligns model output to app-owned skill names
before catalog resolution. Regression tests cover shortened names, complete-batch
fallback, duplicate prevention, multi-batch enrichment, and revisit recovery.

**Status:** shipped with `117cbd4` and verified on the branch preview 4 Aug
(plans filled in on load); ported to staging. No production deployment until
explicitly approved.

---

## 🐛 FIXED: skills showed no courses — relevance was never actually required (31 July 2026)

**Symptom:** career-path skills rendered with a project brief and **no courses at all**.

**Two wrong diagnoses first, both mine.** "The catalog is empty" (it was, and filling it
did not fix this) and then "rebuild the path". The path Ose built at 18:43 — *after* the
catalog held 4,443 courses — still produced 0 resources for 4 skills. Populating data and
re-running are the obvious moves and neither touched the real cause.

**Actual cause:** in `rankCourses` (`lib/course-catalog.ts`) relevance and fit were a
single score. A free, short Microsoft module scored **~66 on metadata alone** (quality +
provider preference + free + duration) against a threshold of **15**, so every skill
returned five results however unrelated. Production was serving:

- *"Direct line management"* → **"Build and deploy apps for Microsoft Teams"**
- *"Target Operating Model"* → **"Advanced Model-Driven Apps with Power Apps"** — matched
  on the word *"model"*

**Why that showed up as silence rather than bad courses.** `fullCoverage` (every skill
has ≥2 records) suppresses the web-search fallback in `catalogAwareRoadmapTools`. So
business and leadership skills had only irrelevant candidates *and no way to look
elsewhere*. The model correctly attached nothing — and that is what reached users. **A
false positive in matching surfaced as a missing feature.**

**Fix ([PR #39](https://github.com/osedman/cvtailor-saas/pull/39), `25bea91`):**
- Relevance is scored separately and **gates eligibility**; fit only reorders records that
  already match.
- A match needs a phrase hit, or enough distinct token hits to stop being coincidence,
  **scaled to the skill's length** — two hits is convincing for "Power BI" and meaningless
  for a nine-word skill. The Teams module cleared a flat bar of two on "team" (matching
  the tag "office teams") and "developers" (matching "developer").
- Substring matching between words needs length ≥5, so a two-letter tag like `ai` no
  longer matches `email`.

Verified against the live catalog: business skills now return nothing and re-enable web
search, while Power BI, Azure DevOps, Python, Kubernetes, Power Automate and data analysis
all still resolve. Tests were checked to fail against the old logic.

**Being strict is cheap here** — falling short of coverage turns the fallback on, which
beats a confident irrelevant answer. That is the design principle to preserve.

**Blast radius: zero real users.** All 6 course-less items belonged to Ose's own two
accounts; 9 of 62 users have built a path at all. No backfill needed. Old items do not
self-heal (already stored with empty resources) — re-locking a North Star regenerates
them, and the fallback now fires properly for business skills.

**OPEN — next session:** Ose asked for **tooltips / UI** making this legible to users:
why a skill has no course yet, and how to refresh it. Not started. Per the standing rule,
this is designed in **Figma before any UI code**.

_Recorded 31 July 2026._

---

## 🚀 SHIPPED: Faster North Star, daily course sync, real approval gate (31 July 2026)

Three merges to `main`, all live in production.

**[PR #35](https://github.com/osedman/cvtailor-saas/pull/35) — North Star build returns
in about half the time.** `set-target` now responds as soon as role research completes;
placeholder items render immediately and a follow-up `enrich-plan` call fills in course
plans behind them. Per-stage timing logs added so the remaining cost is measurable rather
than guessed at. This also closed the staging↔prod gap: the only intentional difference
left is `lib/feature-gate.ts` (staging keeps the pre-GA allowlist, main has GA).

**[PR #36](https://github.com/osedman/cvtailor-saas/pull/36) — courses.** Three things:

1. **Why courses weren't showing at all.** Prod's `course_catalog` was **empty**. The
   table shipped with the 30 Jul port but the first sync never ran — the cron only fired
   Sundays. Roadmap generation asked the catalog for URLs, got nothing, and produced
   items with project ideas and no courses.
2. **Cron is now daily at 03:00**, and Microsoft Learn's record cap went 2,000 → 5,000.
   The old ceiling was silently discarding over half of Microsoft's ~4.4k catalog, and
   *which* half depended on their ordering rather than on quality. Prod went
   **2,012 → 4,443 active courses**.
3. **The approval gate is real now.** It used to key off *source trust*: anything marked
   `trusted: true` wrote straight to users, so 4,440 records went live unreviewed and the
   queue looked permanently empty. The split is now **catalog membership** — a record
   already in the catalog is refreshed in place, anything unseen goes to review whatever
   its provider. `/admin/courses` gained exact per-provider pending counts and
   Approve/Reject-all, because gating everything only works if approving is cheap.

Link-rot sweep also went 100 → 250 rows per run in waves of 25. At the old rate a catalog
this size took **over a year** to verify once; it is now under three weeks. The waves
matter because the catalog is dominated by one host — a single large `Promise.all` risks
throttling that looks exactly like mass link rot in our own data.

**Watch tomorrow (1 Aug):** the 03:00 run is the first time YouTube actually executes in
production, so the review queue gets real candidates for the first time. Check
`/admin/courses` and the `course_sync_runs` table.

_Recorded 31 July 2026._

---

## 🚀 SHIPPED: Career path GA — gate lifted, announcement sent (30 July 2026)

[PR #34](https://github.com/osedman/cvtailor-saas/pull/34) merged to main (`e4aefd2`):
the full staging port (course catalog + YouTube sync + review queue + cron, North
Star lock fix, onboarding walkthrough, Concept B skills UI) plus the beta-gate
lift — `isCareerPathBeta` returns true for everyone. Verified on prod:
`/api/career-path/access` → `{"beta":true}` unauthenticated, `/career-path` 200,
all course routes returning correct auth refusals (no 500s), `course_catalog`
migration applied with RLS. Prod env: `COURSE_SOURCE_REGION=GB`,
`YOUTUBE_COURSES_ENABLED=1` (channel IDs deliberately unset in prod — the
in-code `DEFAULT_TRUSTED_CHANNELS` list applies).

**Announcement email sent same day: 60 of 62 delivered** (2 failures, addresses
not captured — check Resend dashboard if needed). Copy:
`email/career-path-out-of-beta.md`; send script: `scripts/send-career-path-ga.mjs`
(same safety ladder as win-back). CTA asks for a one-word reply — **watch the
hello@gettailr.com inbox for "right"/"wrong" replies**; that's the North Star
quality signal.

Note: the gate lift is on **main only** — staging still runs the allowlist
version of `lib/feature-gate.ts` until staging next syncs from main.

Open follow-ups: first course-sync cron run unverified (skim logs); perf work on
career-path generation still to do; service_role rotation ticket above now MORE
urgent (the prod key also sits in `.env.development.local` locally for the send
script).

_Recorded 30 July 2026._

---

## 🎯 Feature: Core = the North Star only; JD skills live in Upskill (28 July 2026)

**Decision (Ose):** every skill Tailr researches for the chosen North Star role
is **core**. Every skill arriving from a job description is **upskill**, and
stays there — there is no promotion onto core, because core is the role you
chose to aim at and a single application does not get to change that.

**The bug this fixed.** `add-skill-for-jd` called `addItems()` without a
horizon, and the column defaults to `'core'` — so JD-derived skills were
silently joining the North Star path and inflating its readiness. Nothing
errored; the numbers were quietly wrong. Both DBs were checked before shipping:
no real rows were affected, so migration 018's repair clause is preventative.
A second instance of the same family: `/api/upskill` accept-mode explicitly
wrote `'core'`.

**Why the value was renamed.** `'quick'` described SIZE (a small auto-captured
win). The distinction users care about is ORIGIN. Effort still decides
auto-capture vs explicit accept — it just no longer names the horizon.

**`add-skill` now takes an explicit `origin`.** One endpoint serves two callers:
the career path's own skill map (a real North Star skill → core) and the tailor
results panel (`origin:"jd"` → upskill). Inferring server-side is how core got
polluted in the first place.

**Removed:** `promoteToCore`, `promotionEligible`, and the promotion UI. The
`promote` endpoint answers 410 rather than silently ignoring a stale client.

**Design:** done in Figma first per the rule in `CLAUDE.md` —
https://www.figma.com/design/PyzSuQcvilrl80EjFrUP73

**Guard:** `lib/__tests__/horizon-assignment.test.ts` fails the build if
anything pairs `horizon: 'core'` with `source: 'tailor_run'`, if `add-skill`
reverts to inferring origin, or if promotion returns. The DB constraint is now
`horizon in ('upskill','core')`, so `'quick'` cannot be written at all.

**Shipped:** staging `27e0ed3`, prod `17dbe2b`. Migration 018 applied to BOTH
databases before the code deployed. Verified on staging with real data:
5 core (all `north_star`) / 1 upskill (`tailor_run`), zero JD-in-core
violations; Ose confirmed the user flow end to end.

_Last updated: 28 July 2026_

---

## 📌 29 July 2026 — staging work not yet in production

Everything below is on `staging` and verified there. It has NOT been ported.
Prod is at the 28 Jul cut (career-path era behind the private beta).

| Item | Notes |
|---|---|
| Upskill UI — Concept B segmented switch | Concept A's tinted panel read as bolted on. One segmented control now does all the separating; "Your skills." heads one area with North Star / Upskill as views. Upskill tab carries its open count so the hidden half is discoverable |
| Tailr course repository + sync (Cursor agent) | `course_catalog` / `course_candidates` / `course_sync_runs`. **Prod needs migration `20260728172335_course_catalog.sql` BEFORE this code ships** |
| Course review queue + catalogue browse | `/admin/courses`, two views. Bulk approve/reject; catalogue search + paging in Postgres. Retire sets `status='stale'` rather than deleting, so the unique `canonical_url` index still blocks re-adds |
| YouTube sourcing aimed at our users | Queries now RPA/BA/automation, not generic dev topics. Ten trusted channels by default |
| Provider cap (`diversifyByProvider`) | Microsoft Learn was 2,000 of 2,012 rows and filled every shortlist slot. Capped at 2 of 5, soft — backfills rather than returning fewer |
| Win-back email + `scripts/send-winback.mjs` | Built, **not sent**. Blocked on the key rotation below |
| `/walkthrough` onboarding page | Seven-slide walkthrough on the marketing site, linked from the hero |

**Two bugs worth remembering, both found by shipping:**
`vettedChannels()` returned an EMPTY set when its env var was unset, so every
channel was untrusted and a sync appeared to do nothing. And `hydrate()` sent
every video id in one request against YouTube's hard 50-id limit — fine at 8
search queries, a 400 at 16. Batched now, with a failed batch skipped rather
than losing the whole run.

## 🔐 OPEN — rotate the exposed Supabase `service_role` key

The production `service_role` key was pasted into a chat transcript on 29 Jul.
It bypasses all RLS: full read/write on every user's CV text, email and history.

It is a **legacy symmetric JWT**, so it cannot be rotated directly. The path is:
migrate JWT secret → rotate signing keys → **revoke** the previous key (without
revoke the old key stays valid) → create new secret/publishable API keys →
update Vercel → verify → **only then** disable the legacy pair. Disabling before
Vercel is updated takes gettailr.com down. `supabase-js` takes the new secret key
in the same position, so no code changes are needed — only env values.

Blocks: sending the win-back email, and any unattended end-to-end testing.

**Progress verified 30 Jul:** production is on the new `sb_publishable_…` key and
its **legacy `anon` JWT is disabled**, so the publishable half of this is done.
The legacy secret half was not checked. Note the fallout: updating Vercel during
the rotation overwrote staging's scoped keys and locked staging out — see the
30 July entry below.

_Last updated: 30 July 2026_

## 🔧 In progress / open PRs

| Item | Type | PR | Notes |
|------|------|----|-------|
| **Admin home no longer shows the full admin tabs** | Bug | (pushed to `staging`, no PR) | **27 Dec.** Ose reported that `/admin` on production showed every admin tab by default, when the full set should appear only after choosing to enter the full admin. Cause: code, not configuration. The nav (`components/admin/admin-shell.tsx`) wraps every `/admin` page and filtered its tabs by role only, never by page, so the home showed all nine; the 17 Dec work restored the Product health page and added "Go deeper: full admin" but left the tabs on the home. `main` and `staging` were identical here; no env var, flag or migration is involved. Fix: the tab list and its rule moved to `lib/admin-nav.ts`; on `/admin` the bar keeps the Tailr ADMIN mark, "Back to Tailr" and the role pill but shows no section tabs; every page inside the full admin (from `/admin/overview`) shows the role's tabs as before. The "Health" tab inside the full admin returns to the home, where the tabs are hidden again. No new Figma frame: nothing new is drawn, an existing row is hidden on one page. New `lib/__tests__/admin-nav.test.ts` failed before the fix and passes after; type check clean; full suite passes except the six known `email-environment-guard` failures. **Not checked in a browser** (no admin sign-in available to the agent): Ose to confirm on staging. **Not on production**: needs Ose's go-ahead to merge to `main`. |
| **Admin home: original Product health page restored; Overview moved to its own tab; "Back to Tailr" link** | Feature | (not yet in a PR) | **17 Dec.** On branch `claude/sleepy-ride-xqoyhd` only; not on staging or production. Ose asked for the initial admin page back, a way to go deeper into the full admin, and a way back to the app. `/admin` is again the Product health page (restored from `0e73f97`, with a "Go deeper: full admin" link). The Overview (Needs you, product tabs, integrations, Ask) is unchanged but now lives at `/admin/overview` with its own nav tab; Ask and its links point there. The admin nav gains "Back to Tailr" (to `/tailor`); tab labels use their short forms below very wide screens so all nine tabs fit at 1024 and 1280. No Figma frame: a restored existing page plus two links in existing styles; Ose to review in the browser. Checked in a browser at 1280 and 390 with mocked data (page renders, link opens Overview, back link lands on `/tailor`, no horizontal scroll); not checked against real data. Also 17 Dec: #78 merged to `main` (`c727fa1`), **but its production deployment FAILED on Vercel, so production still runs `ff3ef2f` and two-step is still required there.** The same commit builds cleanly locally and `main` has no code difference from `staging` (one test file); every main-based build has failed on Vercel since 5 Dec 15:24 (#76 docs-only, #78 preview, this deploy) while `staging` builds pass. Vercel logs are not readable from the agent session (connector 403/404); Ose to read the build error. |
| **Admin Overview: Needs you, Consumer / Agencies / Integrations tabs, integration settings, Ask** | Feature | [#74](https://github.com/osedman/cvtailor-saas/pull/74) | **5 Dec: merged into `staging` (#74) and deployed there. Not on production. Not yet exercised against real services.** Earlier note: 4 Dec. Branch `claude/sleepy-ride-xqoyhd`. Replaces the "Product health" wall of charts at `/admin` (old charts kept, folded under "All the numbers"). Built to Figma frames Ose signed off 4 Dec (Tailr file `PyzSuQcvilrl80EjFrUP73`: Consumer `25:130`, Agencies `26:149`, Integrations `26:325`, Ask `26:581`; desktop only, mobile frame owed). **Migration `20261204120000_admin_integrations.sql` (three `config.*` keys on `admin_settings`, new `integration_status` table) must be run on `tailr-staging` BEFORE the code is deployed there, then production before any prod release. Run and verified on `tailr-staging` 4 Dec (constraint, table, RLS on, service-role grants only); NOT run on production.** Integration status is evidence-based (last real use or "Test now"), never "a key is present". Editable settings are non-secret only (YouTube search terms and channels, course region, Microsoft Learn record limit, off switches); admin + two-step + reason, logged in Activity. Ask (`/api/admin/ask`, support and up) sees counts, statuses, job results and the activity log only, cannot change anything, and logs each question; needs `ANTHROPIC_API_KEY` in the target environment. Differences from the frames: a fifth status "No record yet"; no "most courses per run" setting for YouTube (region instead); Call transcription reads "Not set up" (placeholder only); viewers see integration totals only. Checked in a browser at 1280 and 390 with mocked data; **not exercised against real services** (Test now, Ask and settings saves untested live). |
| **Admin: two-step requirement for changes turned off** | Fix | [#77](https://github.com/osedman/cvtailor-saas/pull/77), [#78](https://github.com/osedman/cvtailor-saas/pull/78) | **7 Dec: #77 merged to `staging` and deployed. #78 (into `main`) open, NOT merged: its Vercel preview build failed and the log could not be read. Production `agency` schema exposed 7 Dec by SQL (`alter role authenticator set pgrst.db_schemas = 'public, graphql_public, agency'`), not via the dashboard; undo with `alter role authenticator reset pgrst.db_schemas`. Not yet confirmed by a real request.** Ose could not create an agency from `/admin/agencies` on staging or production. Cause 1 (both): every admin write needs two-step verification and nobody had completed setup (production: no factors; staging: one unverified from 2 Dec), so the forms were disabled and the routes answered `two_step_required`. Ose asked for the requirement to be turned off. One switch, `TWO_STEP_ENFORCED` in `lib/admin-roles.ts` (now `false`), drives the route gate, `/api/admin/me`, the banner and `/admin/two-step`; set it to `true` to restore. Role limits, mandatory reasons and the activity log are unchanged. Cause 2 (production only, NOT a code fix): the `agency` schema is not in the production Supabase project's exposed API schemas, so every agency read/write returns 406 and the nightly `purge_expired` fails. (Set by SQL on 7 Dec, see above.) `admin_create_agency` dry-run (rolled back) passes on both databases. Not yet confirmed end to end in a browser against real services. |
| **Admin area Phase 3: configuration** | Feature | [#72](https://github.com/osedman/cvtailor-saas/pull/72) | **2 Dec: merged into `staging` (#72) and migration `20261119120000_admin_config.sql` run and verified on `tailr-staging`. Not on production; migration NOT run on production. Not yet exercised through the app.** Earlier note: 19 Nov. Branch `claude/sleepy-ride-xqoyhd`, in the same PR, not merged. Server + UI; Ose asked for it to be built through, so the Figma frame (Tailr file `PyzSuQcvilrl80EjFrUP73`, Configuration `21:130`, desktop only) and the screen are reviewed together. **Migration `20261119120000_admin_config.sql` — NOT yet run anywhere; staging then prod BEFORE the code** (needs `20261112120000`): `admin_settings` (fixed keys only), `admin_set_setting()` (change + audit row in one transaction), `cron_runs`. **Off switches** for the live job market, all course sync, YouTube courses, Microsoft Learn courses: a switch can only turn a feature OFF and back to what the environment says — live = environment on AND not switched off (`isMarketLive`, `collectCourseSources`). Read once a minute per lambda; a failed read follows the environment. **Staging email**: exact addresses added from the screen ADD to `EMAIL_ALLOWLIST` / the default list outside production; domains refused; production returns before the list is read. **Scheduled jobs**: the agency daily cron and the weekly cron now record each run (counts only) and the screen lists them with course sync runs. `DOMAIN_SPLIT_ENABLED` deliberately left in the environment (read on every request in the proxy). `/admin/config`, Configuration tab. Browser-checked at 1280 and 390 against mocked responses; not exercised on staging |
| **Admin area Phase 2: consumer account support** | Feature | [#72](https://github.com/osedman/cvtailor-saas/pull/72) | **2 Dec: merged into `staging` (#72). Not on production. Not yet exercised through the app.** Earlier note: 19 Nov. Branch `claude/sleepy-ride-xqoyhd`, on top of Phases 0–1 in the same PR, not merged. Server + UI. Screens `/admin/users` and `/admin/users/[id]` built to the Figma frames Ose signed off 19 Nov (Tailr file `PyzSuQcvilrl80EjFrUP73`: Users `18:130`, User detail `18:173`; frames are desktop only, the phone layout follows the other admin screens). New Users tab in the admin nav. Browser-checked at 1280 and 390 against mocked API responses; NOT yet exercised on staging. No migration. `/api/admin/users?q=` finds a person by email or name (3+ characters, 20 results, support level). `/api/admin/users/[id]` shows plan, usage, sign-in times, limit counters, mailing-list state and agency hats — counts only, never CV or job text, IP or user agent. Five actions (support + two-step + reason, each verified by read-back then logged to `admin_audit_log` area `users`): reset limits (AI and sign-in counters for both doors), reset usage count, suspend, reinstate, remove from mailing list. An admin cannot be suspended from here. **Dropped from the original plan, with reasons:** resend sign-in link (resetting the sign-in limit lets the person request their own, and avoids admin-triggered auth mail), beta access (the gate was lifted 30 Jul and the table is unread), change plan (billing is not live; everyone is treated as Pro). `lib/admin-log.ts` is now the one writer for admin actions that have no database function of their own |
| **Admin area Phase 1: agency operations** | Feature | [#72](https://github.com/osedman/cvtailor-saas/pull/72) | **2 Dec: merged into `staging` (#72); migration `20261114130000_admin_agency_ops.sql` is on `tailr-staging`, NOT on production. Browser review still owed.** Earlier note: 14 Nov. Branch `claude/sleepy-ride-xqoyhd` (rebased onto `staging` 14 Nov), not merged. Server + UI. **UI has NO Figma frame:** the Figma MCP Starter-plan call limit blocked creating one, and Ose asked (14 Nov) for it to be built to the Phase 0 admin patterns and reviewed in the browser — review still owed. Screens: `/admin/agencies` (list, search, create form for admins) and `/admin/agencies/[id]` (settings, team with reason-under-the-row changes, read-only roles); new Agencies tab in the admin nav. Browser-checked at 1280 and 390 against mocked API responses. Migration `20261114130000_admin_agency_ops.sql` (needs `20261112120000` first; staging then prod BEFORE the code): `admin_create_agency`, `admin_set_agency_member`, `admin_update_agency_settings` — each writes its change and both audit rows (`admin_audit_log` + `agency.audit_log` as "Tailr support") in one transaction; an agency can never be left with no active owner; members are suspended, never deleted. Routes: `/api/admin/agencies` (list; create agency + first owner, replacing manual SQL), `/api/admin/agencies/[id]` (settings, team, read-only role titles — no candidate data), `/api/admin/agencies/[id]/members` (add in any role, re-role, suspend, reactivate). Reads are support level; team changes support + two-step; create and settings admin + two-step. Verified on a local Postgres with stub tables; both admin migrations were then run on `tailr-staging` by Ose and confirmed there by reading the catalog (16 Nov: tables, grants and all four functions present; nothing yet exercised through the app). File renamed from `20261114120000_…` on 17 Nov because `consent_asks` on staging took the same timestamp — the SQL is unchanged, nothing to re-run. **Rest of Phase 1 (14 Nov, no migration):** `/api/admin/agencies/[id]/clients` — list client contacts with access state; send/resend an invite or remove a linked contact's access, through the SAME `createClientInvite` / `unlinkClientContact` the recruiter screen uses (new optional `support` argument writes the agency audit row with no actor and a `Tailr support:` reason). No link action exists: acceptance on the invited address stays the only way in (§5.4). `/api/admin/agencies/[id]/jobs` — jobs from the last 14 days that are waiting or running >15 min, or failed; run a match scan / transcription again via the cron's own runners, or mark a dead job failed. A failed transcription is never rerun from admin (the recruiter re-requests, which re-checks consented audio). Error detail is never sent, only the code. These two write to `admin_audit_log` from the route after the action, not in one transaction. Two new sections on the agency page. Phase 1 complete pending Ose's browser review and the staging migrations |
| **Admin area Phase 0: admin roles in the DB, one access gate, audit log** | Feature | [#72](https://github.com/osedman/cvtailor-saas/pull/72) | **2 Dec: merged into `staging` (#72); migration `20261112120000_platform_admins.sql` is on `tailr-staging`, NOT on production. First real two-step enrolment still to do.** Earlier note: 12 Nov. Branch `claude/sleepy-ride-xqoyhd`, not merged. Server (12 Nov) + UI (13 Nov, frames signed off by Ose). Migration `20261112120000_platform_admins.sql` (run staging then prod BEFORE the code): `platform_admins` (viewer / support / admin), append-only `admin_audit_log`, and `admin_set_platform_admin()` which writes a change and its audit row in one transaction. `lib/admin-access.ts` `requireAdmin(level, { twoStep })` now gates all `/api/admin` routes (the six existing ones moved onto it; behaviour unchanged, the lists in `lib/admin.ts` remain as a floor and the owner as break-glass). New routes: `/api/admin/admins` (list/add/re-role/remove, reason + two-step required), `/api/admin/activity` (read-only log), `/api/admin/me`. UI: shared admin nav on every `/admin` page (`components/admin/admin-shell.tsx`, tabs follow `/api/admin/me`), `/admin/admins`, `/admin/activity`, `/admin/two-step` (set up, or pass it for a returning sign-in). Course writes (approve/reject/retire/restore/sync) now require two-step too. Onboarding checklist no longer shows on `/admin` (it covered the controls on mobile). Browser-checked at 1280 and 390 against a stand-in auth server — NOT yet against real Supabase MFA: first real enrolment on staging is the verification still owed. Figma frames in the Tailr file (`PyzSuQcvilrl80EjFrUP73`): Admins desktop `13:32` + mobile `13:219`, Activity `13:139`, two-step setup `13:198`. Plan for Phases 1–3 (consumer support, B2B agency ops, configuration) agreed in session 12 Nov |
| Weekly digest 28 Sep — "Some of those jobs were never real" | Content | — | 826 posts, 21–28 Sep. Themes delivered as a Word doc ([email/digest-themes-2026-09-28.docx](../email/digest-themes-2026-09-28.docx)) — Ose wants the options as a .docx, not an inline picker. Ose picked A (ghost jobs). Sent 70 of 77 subscribed, 0 failures, all delivered |
| Weekly digest 14 Sep — "The headlines say your job is over" | Content | — | Fresh pull in [email/reddit-digest-2026-09-14.md](../email/reddit-digest-2026-09-14.md): 821 posts, 7–14 Sep, all ten feeds landed (1–7 Sep is the recurring `t=week` coverage gap). Format change this cycle: full report with FOUR candidate themes written up neutrally, Ose picked — chose D (AI career panic) over my ranking. Editorial line held in the copy: **no company named anywhere** — the report, quotes and hiring-data rebuttal all reached us second-hand via Reddit, and a Claude-drafted Tailr digest adjudicating Anthropic claims would be compromised in either direction; the email argues the pattern instead ("a press release is a belief; a job posting is money behind one") and widens beyond devs for the general list. Sent 67 of 74 subscribed, 0 failures, all delivered. Commit deliberately excludes the concurrent agency-session working tree; PROJECT.md staged by single hunk to avoid the 13 Aug commit-collision repeat |
| Weekly digest 1 Sep — "You do not owe them that answer" | Content | — | Fresh pull in [email/reddit-digest-2026-09-01.md](../email/reddit-digest-2026-09-01.md): 577+ posts, 25 Aug–1 Sep (note: `t=week` feeds only reach 7 days back, so 20–25 Aug is a coverage gap). Theme: interview questions you can decline + the paper trail — chosen on resonance over volume (the salary-history story topped two subs at once; layoff despair was bigger at 46 posts but is mood, not advice — same call as the 6 Aug mental-health cluster). Legality phrased jurisdiction-carefully for the UK-heavy list ("a growing list of places ban it; everywhere, you can decline"); identity details in the source story generalised out per the standing rule. Sent to 64 of 71 subscribed, 0 failures, all confirmed `delivered`. Test initially hard to find in Gmail (promotions/spam) — worth watching deliverability trend next send |
| Social: "The resume arms race" — first Tailr social content | Design + Content | — | 22 Aug. Repurposes Theme 3 of [email/reddit-digest-2026-08-06.md](../email/reddit-digest-2026-08-06.md), unused in any send so not a repeat for subscribers. Copy for four surfaces in [Marketing/social/arms-race-2026-08-22.md](../Marketing/social/arms-race-2026-08-22.md): 8-slide carousel, 45s TikTok script with beat timings, Facebook long-form, IG caption. **New Figma file `Tailr — Social`** (`HCgBalqZ1wbKOzQ9ca1jiO`) — the three existing files are all product design, so marketing had no home. 8 frames at 1080x1350 on brand cream/ink/coral in Hanken Grotesk (note: its bold style is `ExtraBold`, no space, unlike Inter's `Extra Bold`); slide 8 inverts to ink with a coral CTA. Verified: no text overflow on any slide, screenshot-checked. **Deliberately NOT used: the original Reddit reply's best line** — it is another person's writing and lifting it into commercial marketing is not the same as quoting it in internal research; the argument is paraphrased throughout. **Blocked on:** Ose's sign-off on the frames, and confirmation of which account posts (no Tailr social handle recorded anywhere in the repo) |
| Weekly digest 22 Aug — "The part of your CV you are afraid to write" | Content | — | Fresh Reddit pull recorded in [email/reddit-digest-2026-08-20.md](../email/reddit-digest-2026-08-20.md): 836 unique posts, 13–20 Aug, five subs, two passes each (`top/.rss?t=week` + `new/.rss`), deduped by post id. Seven of ten feeds 429'd on first request; ~40 min of escalating backoff for the set. Theme: the history people are afraid to list (61 posts, the only cluster spread across all five subs) — the mirror of the 13 Aug send about lines doing no work. Sensitive specifics (disability, sex work, immigration status) generalised out deliberately. Sent to 62 of 69 subscribed, 0 failures, all 62 confirmed `delivered` by Resend. CTA moved to `app.gettailr.com/tailor` (canonical — `www.gettailr.com/tailor` redirects there) from the `.vercel.app` link the previous four used |
| Mailer credentials: prod list is in a different project than the env file points at | Bug | — | 21–22 Aug. `send-digest.mjs` could not read the list: `.env.development.local` points `NEXT_PUBLIC_SUPABASE_URL` at **staging** (`pwonuqkpumgejqmotkwh`, 3 subscribers) and its `SUPABASE_SERVICE_ROLE_KEY` has been a `SET_…` placeholder since 25 Jul. The 13 Aug send worked only because the session environment supplied production values, which the loader prefers over files — nothing was scrubbed. Real list is **`Cv-Tailor tool` (`wgpaaafseibcqagiiavt`), 69 subscribed**. Trap avoided: dropping a *staging* key into the env file authenticates fine and silently mails 3 people instead of 62. Fix: `scripts/lib/mail-env.mjs` now reads `.env.mail.local` **first** — mailer-only, gitignored, and NOT loaded by Next.js, so prod credentials there do not repoint the dev server at the live DB. Added a placeholder guard (`eyJ`/`sb_secret`/`sbp_` prefix check) that names the problem instead of dying on an opaque Supabase 401. Note: prod has legacy `anon`/`service_role` JWTs **disabled** — the key needed is an `sb_secret_…` under Settings → API Keys → Secret keys |
| First human click-through of the agency product — 7 findings, 2 fixed | Bug + Chore | — | `staging` 14 Aug. **The standing gap is closed: the loop has now been walked by a person**, signed in, against real data (`hm-smoke-halcyon` booking→consent-ask→complete→write-up, and `rls-test-alpha` ROL-2402 submission→portal→revoke). **The revoked-token path is proven end to end** — the thing flagged as never driven by hand: minted a fresh portal link (portal format mints only, it sends no email — worth knowing, the button says "Send to client"), opened it, revoked it, re-opened and got the refusal, with **zero candidate data in the revoked response** and the other recipient untouched. Also verified by driving them, not by status code: non-shortlisted candidates never reach the portal payload; the **disclosure freeze works** (call notes toggled off did not render); **"Known gaps, stated plainly" survives** (it lives behind *See evidence*, which is why a flat text scan reports it missing); decline copy still says "never removes anyone"; portal carries `noindex` + `cache-control: private, no-store`. **Fixed here (2):** (1) **the dossier scrolled sideways by 358px** — `.ag-dossier-grid`'s stacked rule used a bare `1fr`, which floors the column at min-content, and the requirement names set `white-space: nowrap`, so the column grew past the viewport; the desktop rule already used `minmax(0, 1fr)` and the stacked one now does too. Dossier-only; the workflow screens do not overflow. (2) **sent links were indistinguishable and revocation cannot be undone** — two links to the same contact rendered as identical rows (`Test Hiring Manager · Meridian Test Ltd · opened`), so a recruiter killing a leaked link was picking blind; `listRecipientsForRole` already selected `created_at` but never returned it, so the row now carries `sentAt` and renders "Sent 14 Aug 2026 · expires/revoked/expired …", reusing the clients screen's date shape. **Still open (5), not fixed here:** the Supabase **magic-link email template is malformed** (`token_hash{…` — missing `=`), so the button cannot authenticate and only the code path works — **check production's template, this would break real sign-ins**; the sign-in modal says "6-digit code" but the mail sends 8; `saveNarrative` writes the client-facing write-up into `review.notes`, the same column the "From your screening call" callout reads, so the two collide and the text renders three times ([candidates/[candidateId]/page.tsx:86](../app/agencies/roles/[roleId]/candidates/[candidateId]/page.tsx)); **the portal has no confidentiality footer** — it exists only in the Document format ([roles/[roleId]/page.tsx:1846](../app/agencies/roles/[roleId]/page.tsx)), yet the portal is the artefact the client actually opens; and role deep links by ref 404 (`/agencies/roles/ROL-2402` → "Role not found in your agency") even though every breadcrumb and card shows the ref — routing is by uuid. Sidebar "Candidates *n*" is a counter, not a route: there is no candidates list, you reach a person only through a role. tsc clean, build clean (80/80), **495/495 tests**. **Test data left on staging:** one extra submission + recipient on ROL-2402, revoked, with its audit rows; the original fixture link is untouched. |
| Mailer env drift + sender verification (`scripts/lib/mail-env.mjs`) | Bug | — | 13 Aug: `send-digest.mjs` read `.env.local` while `send-winback.mjs` and `send-career-path-ga.mjs` read `.env.development.local`, so the digest died on "RESEND_API_KEY missing" while the other two worked. New shared `scripts/lib/mail-env.mjs` resolves shell env → `.env.local` → `.env.development.local` and owns one copy of the guards. Digest's sender check was the loose `/gettailr\.com/` (would have passed `hi@gettailr.com.attacker.net`); all three now use the anchored `/@gettailr\.com>?\s*$/` plus `assertVerifiedSender()`, which calls Resend `GET /domains` and refuses unless the From domain returns `verified` — a regex only checks the env var's spelling, not deliverability. Also fixed: subject parsing swallowed `-->` when the HTML comment closed on the same line, so this week's digest would have shipped with it in the subject. Verified: guards reject spoofed/unrelated/missing-key cases; `--list --dry` gives 65 rows → 58 after screening |
| Staging admin sign-in dead-end (`/login` + `/dashboard` 404) | Bug | — | Reproduced 10 Aug on staging: unsigned `/admin` redirected to `/login` (404); 403 path + back link used `/dashboard` (also 404). Cause: those routes were never implemented — sign-in is the modal on `/tailor`. Fix on `staging`: real `/login?next=` page reusing SignInModal, admin redirects to `/login?next=/admin` and `/tailor`, magic-link confirm stays on the current host (no yank to prod via `getAppOrigin`), OTP request forwards safe `next`. Verify: open staging `/admin` signed out → login UI → after OTP land back on `/admin` |
| Staging missing `/admin/insights` (prod-only ship) | Bug | — | 10 Aug: staging logs showed repeated `GET /admin/insights` → 404. Insights & ops (`8c2e694`) shipped to `main`/prod only and was never ported. Ported page + `/api/admin/insights` + `lib/admin-insights` onto `staging`, with `userLabel` helper and Product health → Insights link. |
| Tailor results discovery (score CTAs, job-kit tabs, auto-scroll) | UX | — | Branch `fix/tailor-results-discovery` → staging. Score bar launches Gaps/CV/Cover letter; primary tabs CV·Gaps·Letter·Prep + More; post-tailor scrolls to results (Gaps if score &lt; 75) |
| Admin product-health dashboard | Feature | — | Branch `feat/admin-product-health`. Server aggregates only; masked stuck segments; cohorts + outcome funnel + quality + feature adoption. No migration. Staging verify next |
| Long-CV handling (Pass 0 compression, higher limits) | Feature | [#6](https://github.com/osedman/cvtailor-saas/pull/6) | Adds a Haiku pre-compress pass; awaiting review |
| Career-memory Phase 1: pattern-spotting banner | Feature | [#19](https://github.com/osedman/cvtailor-saas/pull/19) | `staging` only, not merged. Client-side aggregation of weak-evidence keywords across tailor history (`lib/career-signal.ts`), dismissible banner on `/tailor` |
| Career-memory Phase 2/3: generated roadmap + checklist | Feature | — | `staging` only, not merged. New `/career-path` page + `/api/career-path` route: Sonnet + web search finds free resources per skill gap, project brief, CV phrasing; progress checklist persisted in `career_roadmaps` table (migration 004). Entry point is the Phase 1 banner's "See your career path" link |
| Schema drift fix (`tailor_history.job_description`, `profiles.full_name`) | Bug | — | `staging` DB was missing columns production actually has, discovered while testing career-memory. `schema.sql` corrected + migration 003 added |
| `/api/tailor` and `/api/career-path` timeout fix (`maxDuration` 60→300) | Bug | — | `staging` only, not merged. See "Bug: AI endpoints timing out at 60s" below |
| CV/job description too long — automatic compression | Bug | [#6](https://github.com/osedman/cvtailor-saas/pull/6) | Fixed on `staging`: PR #6's CV pre-compression ported (Haiku Pass 0, >12k chars, 30k cap) plus new JD compression (>6k chars, 20k cap, strips EEO/benefits boilerplate), run in parallel. LengthBar warnings in both panel footers. PR #6 itself now superseded — close when staging merges |
| Inconsistent match scores on identical re-runs — input-hash cache | Bug | — | `staging` only. Same CV+JD produced different scores each run (non-deterministic extraction pass). Migration 006 adds `tailor_history.input_hash`; identical re-runs now return the stored result instantly (checked before rate limit, zero API cost) with a toast |
| Living skills profile: roadmap updates through the tailor flow | Feature | — | `staging` only, not merged. CareerSyncPanel under tailor results compares each run's evidence against the roadmap: one-click 'mark done' when a roadmap skill shows strong evidence, status chips for gaps already on the path, copy-CV-bullet for done skills, one-click 'add to career path' for new gaps (single-skill AI generation, `add-skill` mode on /api/career-path) |
| Living Career Path (career-path rework) | Feature | — | `staging` only, all 4 stages. Reworks the generate-once roadmap into a living path: continuous journey line (milestones -> you-are-here -> target readiness ring), compute layer (`lib/career-path-compute.ts`: unlock-ranking + readiness from `tailor_history`+`job_tracker`, migration 007 adds `current_title`+`milestones`), intake form killed/seeded, rebuild confirm dialog; update actions (I-got-the-job, add-project, add-skill-for-JD) that also write to the Arc; and a money-path-safe feedback edge in `/api/tailor` (closed path skills become evidence, no-op when empty). Owed before prod: 1 real end-to-end generation test + independent money-path verification of the feedback edge |
| Career Arc: private CV highlight-reel page | Feature | — | `staging` only, not merged. New `/career-arc` page + `/api/career-profile` route: Sonnet extraction (no web search, pure CV extraction, explicitly told never to invent facts) into timeline/skills/growth/projects/inferred qualities, all click-to-edit inline. Auto-generates from the user's most recent `tailor_history.original_cv`; paste-box fallback if none exists. `career_profiles` table (migration 005) has a `source` column left room for an aggregated (multi-tailor) generator later. Needs migration 005 run manually in `tailr-staging` SQL Editor before testing |
| Career Arc rebuild — design of record (1–2 Aug) | Design | — | Direction: evidence bank + shareable story cards (Ledger structure × Tailr skin). Approved set: `mockups/career-arc-refined-tailr*.html` (6 screens). Staged plan locked in `docs/CAREER-ARC-REBUILD-PLAN.md` (5 stages; constrained editing only, "NOTHING INVENTED" trust language, per-claim redaction). Figma port owed when MCP quota resets — gates stages 2–5 |
| Career Arc rebuild stage 1: evidence bank backend | Feature | — | Branch `feat/arc-evidence-bank`. Migration 019 `career_evidence` (RLS four-policy). `/api/career-profile` build pass now emits evidence cards (category/claim/source/cv_line) behind a deterministic no-invention validator (figures must appear literally in the CV; rebuilds preserve pinned/rephrased rows). New `/api/career-evidence`: GET with "used in N CVs" computed from `tailor_history` at read time; PATCH constrained actions pin/hide/reorder/rephrase (Haiku, fact-guarded) /add-from-cv (server rejects text not a substring of the stored CV). 16 unit tests on the truth boundary. Migration 019 applied to tailr-staging 2 Aug (via Supabase MCP — SQL-editor paste never landed). Extraction fixed same day: dedicated parallel Sonnet evidence pass (single pass starved evidence to 5 unsourced cards); rebuilds now use the fullest CV of the last 10 runs. Real-CV E2E PASSED 2 Aug: 15 cards / 4 categories / 6 quant / 14 sourced / validator kept 14 of 14; 422 on invented add-from-cv text |
| Career Arc: redactions survive rebuilds (bug found by full-flow E2E) | Fix | — | `staging` 4 Aug (`5b34c73`). Running wizard steps 1-3 end-to-end exposed it: rebuilds reinsert non-pinned/non-rephrased rows with new ids, orphaning share claim_redactions — the public page silently un-redacted a banded claim to raw figures. `remapClaimRedactions` (pure, 6 tests, 247 total) carries the map across: surviving ids untouched, replaced rows followed by exact normalized claim match then ≥70% word overlap, unmatched dropped (never jumps to an unchosen claim), no double-mapping. Best-effort in the rebuild path. Verified live: pin + band + public page all survived a real rebuild with zero dead ids. Also verified same session: fresh-build wizard flow auto-fires the new reveal |
| Career Arc: reveal rebuilt, evidence-led | Feature | — | `staging` 4 Aug (`0e42981`). Old reveal predated the evidence bank (opened on role line, ran on stats/achievements/qualities, never mentioned proofs). New reveal argues for the ledger it opens: proofs count → span → origin (their words) → climb → one number with role/company/CV-line named → NOTHING INVENTED stamp slamming in. Six beats, each conditional on real data (lib/career-arc-reveal, 8 tests, 241 total); thin profiles get short reveals, never padded. Tap/skip/replay/dots kept; reduced-motion collapses all animation. Verified live (5 beats on Ose's data — origin correctly self-omitted). Marketing assets same day: product GIF of the real reveal (Marketing/tailr-career-arc-reveal.gif) + animated ink teaser (Marketing/career-arc-teaser.html) |
| Career Arc: all four alternate concepts as live previews | Feature | — | `staging` 3 Aug (`026821f`). Mission Control / Metro Map / One-Sheet / Ledger built as real pages at `/career-arc/preview/[concept]` rendering the user's own arc, with a switcher. Invented telemetry from the mockups (momentum 87/100, readiness 78%, skill ratings /100, named target role, P&L line) deliberately NOT rendered — no source in the product. Honest substitutes: proof counts, reuse counts, promotions from same-employer title changes, skill counts. Metro lines = evidence categories joining at first-sourced role; One-Sheet quotes = the user's own claims verbatim. 10 unit tests. Verified live on staging (all four render Ose's 6 roles / 15 cards / 188 reuses) |
| Career Arc: design fidelity pass | Feature | — | `staging` 3 Aug (`cff8880`+`8669e04`). Closes the adaptations: MASK redaction tier (fixed-width blackout bars, constant width so magnitude can't be inferred; masked claims can't source the Number card); EV·NN chips inline on tailored-CV bullets (0.5 similarity floor, one card per bullet, screen-only — copy/editor/Word export read unchanged text); evidence panel as sticky rail beside the CV on xl; chapter proof counts from span/role overlap; Promotions stat derived from same-employer title changes, omitted at zero. 233 tests. Verified live: MASK end-to-end (public HTML shows bars, `80%`/`$3M` absent), 14 unique chips on bullets, stored CV chip-free. Still open: LinkedIn OAuth, sector labels (no honest source) |
| Career Arc rebuild stage 5: tailor evidence sidebar | Feature | — | `staging` 3 Aug (`1a71155`). Gaps tab opens with EVIDENCE MATCHED panel: segmented N-of-M coverage meter over the extract pass's strengths, covered requirements traced to bank cards (EV·NN chips + snippets, 'implied' when uncarded), named gap cards → existing add-skill (origin jd). ZERO changes to /api/tailor — matching is deterministic client-side (lib/career-arc-tailor-match, stemmed keyword-weighted overlap, 7 tests); silent for non-beta users. Fixed live: plural forms not matching (automations≠automation) + normalizeForMatch moved client-safe after the Anthropic SDK leaked into the browser bundle. REBUILD COMPLETE: all 5 stages on staging |
| Career Arc rebuild stage 3: share links + public page | Feature | — | `staging` 3 Aug (`1d30dcb`). Migration 020 `career_arc_shares` applied to tailr-staging via MCP. 192-bit token capability; deterministic redaction at one tested boundary (`buildPublicArc`); FULL/BAND/HIDE per claim; identity flags (first-name default ON, break default OFF); expiry 7/30/never; revoke instant (`force-dynamic`); 404 for missing=revoked=expired; noindex + generic title; share writes rate-limited. Security sweep: no critical/high. Staging E2E 18/18 incl. anonymous redaction assertions; browser-verified. MASK + cards deferred to stage 4 |
| Career Arc rebuild stage 4: share cards | Feature | — | `staging` 3 Aug (`efebb93`). Five-card 1080×1080 set (Cover/Number/Proudest/Path/CTA) as pure models in `lib/career-arc-cards` (12 tests), SVG previews + canvas→PNG downloads, no new deps. Live redaction state applied: Number = figure on FULL, band word on BAND, skipped when no quant survives; Proudest = pinned verbatim only. Verified live: 4-card set with hide-redacted pin correctly excluded, 5-card set after valid pin, download-all toast on staging. Stage 5 (tailor sidebar) remains |
| Career Arc rebuild stage 2: private arc ledger page | Feature | — | `staging` 2 Aug (`feat/arc-evidence-bank`). `/career-arc` rebuilt to the approved Ledger × Tailr skin (screens 01+02): ledger head + NOTHING INVENTED stamp, at-a-glance (incl. reuses via `usedCvCount`), ascending path chart (milestone nodes, you-are-here, dashed open next chapter), evidence bank grid (ink pinned card, hover PIN/REPHRASE/UP/HIDE, hidden drawer, add-from-CV UI), notes, tailor bridge. Thin-CV chapter-list state under 3 roles; break chapters "recorded, not counted against you". Reveal wizard kept. Dropped per approved design: old cover/staircase/organisations/skills/projects/qualities sections. Share button = stage-3 placeholder. Verified in-browser on staging (desktop+mobile, no overflow, skin boundary held); web-interface-guidelines pass applied. Awaiting Ose's look; Figma port still owed |

| Tailr for Agencies — B2B backend (schema + full API surface) | Feature | — | `agency-b2b` → staging 5 Aug. Design agreed in [docs/AGENCIES_SCHEMA.md](AGENCIES_SCHEMA.md) (dedicated `agency` Postgres schema; audit-coupled write model — anything with an AUDIT LOGGED pill is service-role-write-only, audit row in the same operation). **All 7 migrations applied to tailr-staging via MCP + RLS-verified** (two-agency isolation, cross-tenant denial, missing⇔quote evidence constraint, identities/suppressions lockdown, retention trigger +180d, purge drill end-to-end, Art 14 notice cap 28d, opt-in bridge probe-denied; exposed schemas toggled + REST-verified). Server code: `lib/agency/{types,db,scoring,ingest,rescore}.ts` (context/tenancy/audit layer; computeScore port w/ inputsHash + 10 unit tests; ingestion pipeline w/ verbatim-quote verification — unbacked strengths downgraded to missing — objection pre-block, dedupe, notice scheduling) + routes: roles CRUD, JD parse, candidate ingest (PDF/DOCX/TXT/paste), screening review/overrides/reset (per-override audit w/ parsed-vs-human from/to), decisions (human-only, null=undecided), submission generation (scores recomputed at generation, immutable snapshot, per-recipient sha256 portal tokens raw-once), anonymous portal (hash-matched, revocable, snapshot-only, client actions never change state), cron (purge+notices, CRON_SECRET). Consumer touch: 2 opt-in columns on profiles + `recruiter_profile_snapshot()` (service-role-only) + optional `from` on sendEmail. tsc clean, 51/51 tests. **Owed:** cron wiring (vercel.json+CRON_SECRET), notice copy review, teammate invites, rights routes, UI (Figma-gated; mono-guardrail allowlist decision needed), consumer opt-in UI, staging E2E, DPA/DPIA before real CVs. Recruiter validation: meeting notes in docs/meetings/2026-08-05 |
| Agency dashboard: role stage, score movement, one clock strip | Feature | — | `staging` 6 Aug (`1d64e50`). Design review of the shipped `/agencies` dashboard (built 7 Aug as PRs #54/#55, never design-reviewed), acted on. **Role rows now carry the six step rail** — intake, parse, add, calls, compare, send — derived server-side in `/api/agency/dashboard` from data the route already loaded (requirements, candidates, reviews, decisions, submissions, active recipients), so no extra queries. Segment states: done, here, blocked (parse failure or screened-with-no-decision), waiting (sent, no client reply). Rows also show the role's **top score and its movement since parse**, from `score_breakdowns.original_overall`, a column that existed for exactly this delta and was never selected. **Seven stat tiles collapsed to one strip**: pipeline and compliance were two banks competing at equal weight, mostly reading zero; anything non-zero gets a tile, every zero folds into one line naming what is clear. Attention rows gained a **severity rail** (coral = erasure/objection/decline, amber = soon, sage = waiting) so a rights request no longer looks like a client question — urgency now has its own ladder because coral already means "strong evidence" everywhere else. Headline **names the role that needs doing first** (new `focus` field, ranked broken → stalled → waiting) instead of generalising. Role list gained Live / Needs action / Closed filters (closed roles no longer sit in the live list). Tiles deep link into the step they belong to via `?step=` on the role page, read off `window.location.search` so no Suspense boundary is needed. Design source: [mockups/agency-dashboard-v2.html](../mockups/agency-dashboard-v2.html) — HTML-mockup fallback, Figma port still owed (Starter MCP limit). tsc clean, build clean, 296/296 tests; CSS geometry measured in browser (no overflow, 73px consistent row heights, no stage-label collisions). **Superseded same day by `683d7fa`:** Ose chose the full restructure to the mockup. `/agencies` rebuilt to the three-band design — dated hero naming how many things need you and which client slips; ≤3 Needs-you-now cards, worst first, severity rails (coral/amber/sage); one Queue panel with two tenses (Still to do derived from next calls, undecided screens, chases, notices, worth-a-look; Just happened from the audit log); role rows with company mark, salary band, day count, six step rail, top score + two-point spark of movement since parse; Clients band from portal open telemetry; Desk health = brief→first shortlist, shortlist→client reply, positive-response %, each naming its breaching row, rolling 90 days. Judgment features folded in, not dropped. Route additions: caller identity, per-role last activity from audit rows, notice detail with names, client actions linked to their role, health aggregation. Keyboard: `/` search, `n` new role. **Owed unchanged:** logged-in click-through with real data, web-design-guidelines pass, Figma port. |

| Agency workflow: screening responsiveness, Fraunces headlines, handoff chrome | Fix + Feature | — | `staging` 7 Aug (`84b8d42` + `a8ffce3` + `b7423c5`). **Bugs (Ose reported the star lag):** review edits painted only after three sequential round trips — now optimistic with rollback + error banner (stars, Mark reviewed, overrides, decisions); availability/salary/notice/notes inputs were keyed by field name so switching candidates could save one candidate's text onto another's review (keyed by candidate now, save only on change); screening tile switches refired a review fetch per candidate (once per candidate now); Reset call destroys the review with no confirm — asks first now. **Font:** Ose called Geist "super AI"; five specimens rendered on the dark ground; he chose **Fraunces headlines over Geist body** (variable font + opsz via next/font). Display face = screen titles, dashboard hero, attention/role card titles only; prose stays Geist, machine data stays Geist Mono. Deliberate agencies-side fork from brand v1.0. **Handoff chrome restored (from Ose's 7 Aug prototype recording):** breadcrumb + Back/Next, coral step eyebrows, rail checkmarks on completed steps, compare legend + five weighted sub-score bars (API sent them since day one, never drawn) + delta pills + sticky decisions strip, screening CV→post-call score pair + confidence strip + labelled call fields, parse two-line title. **Knowingly not built** (needs backend): call-script probe questions (nothing generates/stores them), submission document/email/portal previews. tsc+build+296 tests green each push; geometry browser-measured. Owed: logged-in click-through, web-design-guidelines pass. |

| Agency: probe questions + submission previews | Feature | — | `staging` 7 Aug (`25a0963`). The two things previously called "needs backend". **Probe questions — no migration, no model call.** `agency.candidate_reviews.call_answers` jsonb has existed since migration 3 and the review PATCH already validated it; only UI was missing. Two question sources: (1) **gap-derived** from this candidate's own must/important requirements whose effective strength is missing, partial or transferable (exactly what a call is for), keyed by requirement ref; (2) a **12-question standard library** (`PROBE_LIBRARY`: motivation, logistics, seniority, ways of working, depth), keyed L01–L12. Both fit the API's 10-char key cap. Recruiter picks from a grouped picker into the handoff's dark call-script card, answers inline, saves optimistically; a picked-but-unanswered question is stored as `""`, which drives the "n/m answered" counter. **Submission previews — my earlier "needs backend" was wrong.** The POST already returned the full immutable snapshot and `/portal/[token]` already rendered that exact shape, so the recruiter was the only actor who could not see what the client gets. Three containers over one snapshot: client-ready **document** (summary, per-candidate narrative, strengths with verbatim quotes, gaps stated plainly, not-put-forward count), **email** (recipients, subject, body, copy-to-clipboard as plain text), **portal** (per-recipient links with copy buttons + what the client will see). Tabs switch container; the recorded format stays the one generated and the card says so. Also: candidates list route now selects `call_answers`. tsc+build+296 tests green; picker geometry browser-measured (question text 307px, was ~170px squeezed). |

| Agency workflow: full prototype parity audit | Feature | — | `staging` 7 Aug (`0f82390` + `9ecc018`). Ose called out that screens were arriving in pieces — correct, I had been reconstructing from video frames while the prototype source sat in `mockups/agency-prototype/screens/`. Audited all seven screens line by line against it. **Client submission (`0f82390`):** the missing point was **Suggested interview focus** — the handoff closes every candidate in the client doc with the probe areas; now fed by the probe questions the recruiter actually picked, via a shared `lib/agency/probes.ts` so the submission route resolves the same ids and freezes `probe_areas` into the snapshot. Document rebuilt (paper on a mat + shadow, 720px measure, 2px header rule, per-candidate rule, middot bullets, confidentiality footer naming the client); email gained Copy email + the **Strengths** and **To probe** lines; portal gained the **full portal mockup** (dark header, At a glance grid, per-candidate cards with confidence bars + three client actions, per-recipient footer) instead of a bare link list; **Not shortlisted (internal record)** card built. Role GET now returns agency name so the doc signs itself. **Remaining screens (`9ecc018`):** detail — header role/years/location + confidence signal, evidence rows with weight·category and strength pills, MISSING as a chip, nutrition score breakdown, screening-call Q&A pairs, dark probe card with answered struck through, Recruiter override labels; screening — role line + salary band, rail NOT CALLED / delta, requirement weights; compare — confidence signal on cards and **S/H/R keyboard shortcuts actually bound** (the action bar had advertised them since the first build with nothing listening); intake — evidence-first principle block in its drawn form + JD char count/autosaved. tsc+build+296 tests green on each push; rendered and measured in browser. **Owed:** logged-in click-through, web-design-guidelines pass, Figma port. |

| Agency workflow: v0 redesign + performance pass | Feature | — | `staging` 7 Aug (`e81a455` + `164aabe` + `6b3a071`). Implemented from Ose's `candidate-discovery-dashboard.zip` (v0). **Compare:** the key correction — the tint now marks where a **recruiter overrode** the parse, not where the parse said "strong" (on a board whose claim is "a human decided this", the human's fingerprints are what's worth colouring), with a RECRUITER OVERRIDE marker; evidence quotes render **inside** matrix cells (2-line clamp) so the board reads without opening anything; grid not table with sticky header, zebra rows, coral weight for musts; sort (score/must/name), must-haves-only filter, hide+restore (view-only — never removes a candidate); summary cards gain rank, reviewed badge, delta, nutrition panel, confidence, and a **Top risk** line clamped to 2 lines so decision controls align. **Screening:** 3 columns (call queue / workspace / **sticky live score** — the score moving as you override is the product's argument, so it must not scroll away); queue tiles show CALL LOGGED / NOT CALLED + delta; probes above evidence (real call order); each requirement is a card that gains a coral border + wash + "was transferable · now strong" when overridden, with the parse quote inside it; strength picker is 4 dots; soft signals a 2×2 grid of 1–5 segments; **Save and next candidate** jumps to the next uncalled person or to compare. **Candidates:** expandable profile cards (trend line, evidence snippets, overall fit, must-have coverage + delta, location, experience, evidence-mix tally); CSS expansion, no animation dependency added. **Submission:** disclosure switches for scores/evidence/probes/notes/logistics — **deliberately frozen INTO the snapshot at generation, not applied at render**, because the snapshot is immutable and audit-coupled and a view-setting would let a stored submission look different later; plus an audit-trail panel (role, requirements, calls logged, override count). **PERFORMANCE:** compare matrix was doing `evidence.find()` per cell = candidates × requirements × evidence-rows scans per render (tens of thousands per keystroke at 8 candidates); evidence now indexed into a Map once per data change. Decision totals: 4 passes → 1. Ranked lists, probe catalogue and derived lists memoised; strength helpers are stable callbacks. Rendering: interaction feedback is transform/opacity only (compositor, no layout); `content-visibility` + `contain-intrinsic-size` on matrix rows, evidence cards and dashboard role rows; single eased width transition on bars; full `prefers-reduced-motion` honouring. **Deliberately NOT built:** "Fill from transcript" (no transcript capture, storage or consent basis exists — a fake button is worse than none). v0's index-keyed `callAnswers` rejected in favour of id-keyed (index keys break when a question is added). tsc+build+296 tests green on each push. **Owed:** logged-in click-through, web-design-guidelines pass, Figma port. |

| Agency workflow: screenshot parity pass (v0 zip, round 2) | Feature | — | `staging` 7 Aug (`3b1dea6`). From Ose's five screenshots of `candidate-discovery-dashboard.zip` against staging. **Profile cards:** CV source row (real filename from `source_detail`, or "Pasted text"), comp expectation from `salary_text`, Top strengths chips derived from requirements the candidate actually evidences strong (2 + overflow), fit pill arrow; candidates route now selects `source_detail`. **Parse:** constraints footer restored ("filters, not scoring inputs"). **Screening:** probes eyebrow copy per drawing, coral field labels on soft signals/fields, legend inside Evidence after the call, **Fill from transcript as a disabled control** with an honest tooltip (no transcript capture/consent basis exists — visible intent, no faked capability). **Submission:** live **client-facing preview** above Generate — dark header, editable intro, reviewed/shortlisted/must-haves/held stats, per-candidate client view (rank, call done, confidence, score, narrative from call notes, must-have evidence with quotes, probe list, comp/location/availability); disclosure switches drive it live, and **on generate the intro + switches freeze into the immutable snapshot** (document render uses frozen intro as summary, frozen availability + comp per entry). Audit trail gains Recruiter/Held rows. tsc+build+296 green. |

| Agency submission: two-column layout to the screenshot | Feature | — | `staging` 7 Aug (`0889f56`). Ose: "everything is expanded" — correct, the screen had become one long column of stacked cards. Rebuilt to the drawn layout: **preview left, controls as a sticky rail right** (what the client sees / held back / recipients / audit trail / close role). Header matches the screenshot (`N candidates, with the reasoning attached.`, Back to compare, single **Send to client** that generates in the selected container then reads ✓ Submission sent). **Document/Email/Portal toggle kept and made meaningful:** all three now render from ONE normalised row set, so it genuinely is the same content in a different container. Rows come from live state before sending and are **read back out of the frozen snapshot after sending** — the preview stops being a projection and becomes what the client received; a frozen banner names format + time, the intro goes read-only, and the disclosure switches lock (they were written into the submission, so they must not look editable). Recipients moved into the rail beside the portal option; held-back candidates listed with scores; the duplicated post-generation preview removed now one preview serves both states. tsc+build+296 green, rendered against the screenshot. |

| Agency workflow: self-audit and repair | Fix | — | `staging` 7 Aug (`ae5415f`). Reviewed the flow against itself rather than a design. **Regression I introduced in `0889f56`:** rebuilding the submission around Ose's screenshot dropped the client document's closing matter — the **confidentiality footer** and the **Known gaps** section. The footer is the worst loss: it is the paragraph telling a hiring manager the scores trace to source content and nobody was auto-rejected, i.e. the whole evidence-first claim, in the one artefact that leaves the building. Both restored (gaps in amber per the handoff). **Two dark headers on portal:** the document's dark cover was rendering above every format, so portal stacked it on the portal mock's own dark header and email showed a cover it doesn't need — the cover is now document-only; email/portal get a light introduction strip so the greeting stays editable everywhere. **Held listed twice** (rail "Held back" + "Not shortlisted (internal record)") — the internal record now covers rejected + undecided only. **Dead CSS:** 72 rules / 56 classes left by the dashboard, matrix, screening, candidate and submission rebuilds, removed after checking every class against every agency/portal/rights page; stylesheet 687 → 617 lines. **Verified and unchanged:** no unused state or locals under `--noUnusedLocals`, every class referenced by a page is still defined, compare keyboard handler + probe id resolution + frozen-snapshot path all behave. tsc+build+296 green. |

| Agency workflow: the seventh step | Fix | — | `staging` 7 Aug (`45f01be`). Ose caught it: the handoff rail has **seven** steps and the build showed six since the first UI commit, with Client submission mislabelled 06 and **Candidate detail missing from the rail entirely**. Cause worth recording: the rail was built from the *panes the workflow page renders* rather than from the workflow — step 06 is per-candidate and lives on its own route (`/candidates/[candidateId]`) so it should be deep-linkable, and it fell straight out of a pane-derived list. New `lib/agency/steps.ts` is now the single source of truth (`WORKFLOW_STEPS`, `stepNumber()`), imported by both pages so they cannot disagree again. Workflow rail renders all seven; Candidate detail routes to the active candidate's evidence map, ticks once any candidate exists, locks with a plain reason before that. **Detail page gains the same rail with 06 active**, a Viewing card, breadcrumb, step eyebrow and Compare/Submission buttons — it stops being an orphan with one Back button. Numbering flows from the shared list so Client submission reads 07 in rail badge, breadcrumb and eyebrow. tsc+build+296 green. **Also updated `~/.claude/skills/tailr-b2b`** (400→262 lines): stale build-plan/surface-inventory replaced with current state, the seven-step table, design lineage (prototype source is in-repo at `mockups/agency-prototype/screens/`), embedded product decisions, performance invariants, and the deliberately-not-built list. |

| Candidate detail (step 06) rebuilt to the prototype | Feature | — | `staging` 7 Aug (`01e662f`). Ose: "yours is scattered, the screenshot is organised" — and named three whole sections that were absent. **Built:** **Recruiter narrative** card at the top (Call done + score delta in the head, editable write-up that saves to `candidate_reviews.notes` — the same field the client submission narrative reads, so what you type is what the hiring manager gets, plus the *From your screening call* box on a coral rule); **Strengths** and **Risks and gaps** as two counted cards side by side, derived from actual evidence strengths; **Call answers** at the bottom (every scripted question + its answer, unanswered ones named, still-unevidenced refs listed after); **Soft signals** and **Logistics** as separate rail cards (call vs CV); **Prev / Next / Add to submission** in the header. **Reworked:** *Evidence by requirement* is now one compact row per requirement (dot · ref · text · weight · scoring multiplier +3.0/+2.0/+1.0 · chevron) opening to the verbatim quote and source, with overridden rows coral-bordered and tagged "Your call" — was nine stacked blocks; score breakdown gains the confidence signal and "Score moved up N points after your screening call."; Your decision states "Decisions are yours and reversible. Tailr never rejects a candidate." Layout is now `1fr / 320px` with a sticky rail, matching the drawing. tsc+build+296 green. |

| Tailr for Agencies — hiring-manager loop concept (Figma) | Design | — | Figma concept 12 Aug: [Tailr — Hiring Manager Concept](https://www.figma.com/design/AWRRbEOX6rLsltutFDL3zs), 8 frames / 5 pages, **awaiting Ose sign-off — no schema, routes or UI code started.** Decisions locked in session: HM posts the brief → recruiter owns the role and holds the **Push to job board** gate (publication is a recruiter action, never automatic); the board publishes into the consumer app — candidate-initiated per-role consent (applying shares the tailored CV + evidence map for that role only, never a searchable pool — resolves the parked sourcing thread through the agreed door); applicant pool shows **all** applicants ranked-not-cut (no-auto-rejection survives volume). Interview loop: Tailr-generated link is the capture mechanism (consent collected at slot-booking; candidate-declines falls back to a structured HM debrief, marked by source); transcript evidence passes the **existing** verbatim-quote gate (unbacked → MISSING); recordings deleted after transcript verification; per-round enrichment gates progression. Frames: concept map (four-actor swimlane), HM dashboard (dark `agd` theme: needs-you-now severity cards, role step rails BRIEF→DECIDE, availability chips), pre-round briefing (gap-derived focus + consent state + structured-debrief fallback), brief-received intake + publish rail, applicant pool (214 ranked, EVIDENCE MAP badges), close-out (references w/ referee notices, handover-pack doc w/ confidentiality footer, "when the hire is made, Tailr forgets" retention rail), consumer job board (**"what they'll score you on — same list the recruiter uses"** transparency panel; Geist only, Fraunces stays agency-side), and the two heroes: **evidence stratigraphy** (per-requirement strata CV→SCREEN→R1→R2 with verbatim quotes + timestamps, contradiction rail resolved-in-R2, MISSING explicit, "1 of 11 still unknown" inverse panel, advance/hold/decline strip with "declining never hides a candidate") and **round delta** ("what 45 minutes added": added/resolved/changed/still-open columns, R3-ready strip). Compliance carried in-design: Art 13 at application, AI-Act posture stated on-screen ("prompts questions, never scores the person"). Next: Ose reviews frames → workshop the client-actor auth model (`client_contacts` → optional auth) before any migration. **13 Aug:** Ose called stratigraphy v1 out — "just a board" — correct: it listed strata without drawing depth. **v2 built alongside** (same page, right of v1): a **time-machine scrubber** (view the dossier as it stood after any round), a **provenance colour ramp** (sand → amber → coral → ink, the deeper the colour the more recent the proof) applied to every mark on the page, the **core sample** (11 requirement blocks coloured by the round that proved them, the open one dashed), a **score waterfall** (87 = 66 CV + 9 screening + 7 R1 + 5 R2 — "no round ever subtracts"), per-requirement **certainty step-charts** (the on-call row reads flat-flat-flat-SPIKE; NHS reads flat-and-still-open), the contradiction row rebuilt so **both quotes survive side by side** before the resolving quote, ▸ tap-to-hear timestamps on every quote, and the "**if you only ask one thing in R3**" handoff card. Ose picked v2 same day: v1 deleted, ramp propagated to the round-delta frame (R2 ink rails + ▸ tap-to-hear on every quote, round-dot tags on prior values, amber dropped from the CHANGED column header because it collided with screening's ramp colour, ramp legend in the footer). |

| Client-actor auth model — workshopped and decided | Decision | — | 13 Aug, [docs/AGENCIES_SCHEMA.md](AGENCIES_SCHEMA.md) **§5.4**. The one schema decision the HM concept hangs off. **One auth pool** (auth.users = the person; consumer/recruiter/HM are orthogonal hats, post-login routing by hat lookup); **linkage** = nullable `client_contacts.user_id → auth.users on delete set null`, **invite-only** (audited grant, no email-matching self-claim), multi-agency = N per-agency contact rows per user, each independently revocable; **zero RLS grants for HMs** — API-only via service-role routes shaped by disclosure rules, extending the portal's anonymous-to-Postgres precedent (live tables hold recruiter-private material; a read policy is one mistake from showing a client the recruiter's notes); **client_actions not widened** — the interview loop gets its own audit-coupled tables keyed by (agency_id, contact_id), DDL is the next workshop; **magic-link-only** sign-in v1; **portal tokens coexist permanently** (revocation UI gets built as part of this); **same app, own route group**. No migration written yet — that gate is the loop-tables DDL workshop. |

| Interview-loop DDL — workshopped and decided | Decision | — | 13 Aug, [docs/AGENCIES_SCHEMA.md](AGENCIES_SCHEMA.md) **§5.5**. Nine-table set for invites + the loop, all agency-schema, recruiter-read RLS, service-role-write + same-op audit, HM zero policies per §5.4: `client_invites` (raw-once token, binds `client_contacts.user_id`), `role_briefs` (**pre-role object; recruiter converts** — ROL ref minted at accept, declining a brief is allowed and audited), `availability_slots` (booked = a round references it, unique index not a status column), `interview_rounds` (candidate-cascade — a round is candidate PII; per-round **candidate consent columns with their own token trail**), `round_artifacts` (kind transcript/**debrief** so declined consent is a kind not a missing row; **transcript jsonb in Postgres**, recording in Storage deleted after verification via cron sweep; `purge_candidate()` extended to return recording paths), evidence **reused not rebuilt** (origin widened + round_id — `evidence_quote_iff_present` polices transcript claims for free), `round_decisions` (**append-only**, latest wins, never touches visibility), `candidate_references` (referee `notice_sent_at` — referees are data subjects), `handover_packs` (immutable snapshot, **in-app delivery to the contact only** v1). Job board / applicant-pool DDL deliberately excluded — own workshop (consumer schema + Art 13). Next: write the migration files (linkage+invites first, then loop), staging only, Ose runs SQL per the standing rule. **Same day:** both files written — `supabase/migrations/20260813120000_agency_client_auth.sql` (user_id linkage + client_invites + audit entity types widened once for the whole build) and `20260813121000_agency_interview_loop.sql` (7 loop tables + evidence origin/round_id + purge). Three as-built deltas recorded in §4.1: **purge zero-breakage design** (purge_candidate untouched; new `candidate_recording_paths()` collector + `purge_expired()` recreated with an *added* recording_paths column, so deployed cron survives the apply-to-deploy window), **evidence.round_id CASCADE not set-null** (set null would trip the new `evidence_round_iff_interview` constraint), **booking = partial unique index on rounds.slot_id**, no status column to drift. **Applied to staging 13 Aug (pwonuqkpumgejqmotkwh) — production untouched.** Pre-flight confirmed both live constraint names matched what the files assume (so the widened checks replaced the old ones rather than coexisting). **Verification: 24/24 passed, fixture cleaned up, zero residue.** Structure: 8 new tables RLS-on, one SELECT policy each, zero authenticated write paths. Behaviour (17/17): slot double-booking rejected by the partial unique index; duplicate round_number rejected; interview evidence without a round rejected; **a transcript claim with no quote rejected — the existing quote⇔present constraint policing the new origin exactly as designed**; debrief-with-recording rejected; `capture_consent_status='assumed'` rejected; the recording collector returned the fixture path; purge cascaded rounds/artifacts/interview-evidence/decisions/references to zero while the handover pack survived with candidate_id nulled + ref intact, the audit `erased` row was written, and no suppression row was created for a non-erasure reason. RLS (7/7): alpha member sees own briefs, **0** beta briefs/rounds/invites; member's direct INSERT into round_decisions denied `42501`; **non-member (the HM case) sees 0 rows across all 8 loop tables**. Structural proof of §5.4: **0 of 38** agency policies reference `client_contacts` — linkage grants no DB access at all. Advisors: no new findings, new functions absent from the anon/authenticated SECURITY-DEFINER lists. Consent copy + DPIA update remain gates before any real interview is captured. |

| Agency settings: retention + notice delay | Feature | — | `staging` 14 Aug (`1689775`). Figma frame designed first. **`retention_days` and `notice_delay_days` have existed since migration 1 with no UI** — every agency was frozen on Tailr's defaults rather than its own policy, despite the migration comment saying "only owners may rename or change retention". `/agencies/settings`, owners only (a recruiter can run the desk without deciding how long the agency keeps third-party data; the screen reads `canEdit` from the server rather than assuming). Writes go through the service role with an audit row carrying **from → to**, so "who shortened retention, and from what" is answerable. **Known gap recorded in the module:** `agency.agencies` is still authenticated-writable by owners under RLS, so a determined member could PATCH via PostgREST and skip the audit row — closing it needs a one-line migration revoking authenticated UPDATE, which is what the audit-coupling rule asks for everywhere else. Copy carries the weight: each field says what it does *to a person*, retention names why 180 is the default (Equality Act tribunal window), and the notice field states the 28-day cap is not adjustable and that **zero is a legitimate choice**. **Build trap worth remembering:** the page first imported its limits from `lib/agency/settings`, which imports `agencyAdmin` → `next/headers` + service-role key → whole server chain into the browser bundle, failing the build. Bounds now live in `settings-limits.ts` with no server imports. *Types are erased and travel fine; constants are not, and do not* — the same trap `round-delta` was written to avoid. tsc clean, build clean (80/80), **495/495 tests** (8 new). |

| Audit log viewer + web-guidelines pass + a delta fix | Feature + Fix | — | `staging` 14 Aug (`47ce5dd`, `2fb8ec1`, `9b3102f`). **Audit viewer** (`/agencies/audit`, Figma frame designed first): every AUDIT LOGGED pill wrote a row nobody could read — the same shape of gap as the missing revocation control. **The care is in "who":** `actor_id` is nullable and its absence is *meaningful* — a candidate answering a consent link and a referee replying have no account and never will, so a null actor on those actions IS them; they read as "The candidate"/"The referee" in coral, because the colour carries whose data it is. Rendering them "unknown" would misattribute the most consequential rows in the log. A teammate stays "A teammate" (the log doesn't need a colleague's name, and fetching one would put addresses on a screen opened for other reasons). Reads use the **user-scoped client** — the log's own RLS does the tenancy work and the service role would only widen blast radius; writing stays impossible for anyone (no insert/update/delete policy at all). Unknown filter → 400, because unfiltered results read as "nothing matched". **Delta fix found by seeding real data:** ingestion writes an evidence row for *every* requirement including untouched ones (`missing`, no quote) — counting those as a prior layer made ADDED unreachable; a layer now counts as prior only if it says something (quote, strength above missing, or a recruiter's override). **Web-guidelines pass** (owed since 7 Aug) across the ~10 screens shipped this session: close-out's three referee inputs were **placeholder-only — unnamed text boxes to a screen reader** (now labelled, `type="email"`, spellcheck off); `hiring.css` and `consent.css` honoured no `prefers-reduced-motion`; tabular numerals added where digits sit in columns. Verified clean on the rest (icon-only controls have aria-labels, aria-live on async, destructive actions confirm, ellipsis character throughout). tsc clean, build clean (78/78), **487/487 tests**. |

| The two hero screens: living dossier + round delta | Feature | — | `staging` 14 Aug (`9217c58`, `9cd92c5`). **Living dossier** (`/agencies/roles/[roleId]/candidates/[candidateId]/dossier`) built to the stratigraphy v2 frame: every layer is a real row — CV evidence with its quote, `review_overrides` carrying from→to and the recruiter's reason, and debrief answers **keyed by requirement ref** (which is what makes the strata non-empty before enrichment). Core sample, score waterfall, and the **still-unknown inverse counter**. **Round delta** on the same page: a **pure function** over the built dossier (no server imports), so its logic has 10 real unit tests rather than mocked-query assertions. **Two refusals worth keeping:** the frame's CONTRADICTION lane is built as **REVISITED** — deciding two statements conflict is a judgement about meaning, and judgements belong to people, so both layers show together with no verdict (a test asserts "contradict" appears nowhere on the item); and a **debrief answer is never dressed up as a strength change** — CHANGED fills only from a real transition where both sides carry a strength, so it stays empty today and fills itself when enrichment ships. Per-round score movement deliberately absent: `score_breakdowns` holds original + current, not a value per round, so any per-round number would be invented. **Both screens say on-screen that they are shallow today**, driven by whether any interview-origin evidence exists rather than by a flag — the banner disappears on its own when capture ships. **Built recruiter-side despite the frames being drawn client-side:** a dossier contains the parse, the overrides and the reasons — the recruiter's working. The client sees the submission snapshot, the disclosed subset. An HM-facing version needs a "was this candidate actually submitted to you" gate first. tsc clean, build clean (76/76), **474/474 tests**. |

| References, handover pack, close-out screen, referee page | Feature | — | `staging` 14 Aug (`69803e3`, `31a9f64`). The last loop tables that had schema and no code, plus the last signed-off frame. **References:** a referee is a third party whose details reach us from the candidate, so **the request and the fair-processing notice are the same email** — a separate "by the way, we hold your data" would arrive after the ask. `notice_sent_at` stamps in the same operation and a chase deliberately does not re-stamp it (a reminder is not a new notice). A refusal is a recorded state, not silence — those mean different things to a recruiter. Reply token is spent on use; words stored verbatim. **Handover pack:** frozen snapshot, never re-derived; **gaps stated plainly** and outstanding references left visibly outstanding (an employer inheriting this person is entitled to both); confidentiality footer carried and tested, since it was dropped once before on the client document. **Close-out screen** (`/agencies/roles/[roleId]/close-out`) built to the 13 Aug frame: pick the hire, collect references, freeze and hand over; outstanding references do not block — the pack says so instead of hiding it. **Referee page shipped WITH it, not after** — the reference email links to `/reference/[token]`, so shipping the sender without the destination would have pointed third parties at a dead link. "I'd prefer not to" is the same size and shape as the primary button, not a footnote. tsc clean, build clean (76/76), **464/464 tests**. |

| Consent flow, debrief fallback, deletion sweeps, and the last wiring | Feature | — | `staging` 14 Aug (`85c112a`, `f8dfbd4`, `cf289f5`). **Consent** (`lib/agency/consent.ts`, `/consent/[token]`): `recordDecision` takes a raw token and *nothing else* — no AgencyContext, no HiringContext — so there is no code path by which a recruiter could consent on someone's behalf; that is an absence in the type signature, not a rule to remember. Requesting is separate from booking and leaves the status untouched: asking is not answering. **Withdrawal is a cascade** — deletes the artifact, returns the recording path for blob deletion, deletes every evidence row sourced from that round, flags a rescore. Both consent options render with identical weight and no pre-selection (a default *is* an answer, and it would not be theirs); the email's buttons pre-select nothing either, because a click in an email client may be a prefetcher and must never become a consent record; withdrawal sits at equal prominence per Art 7(3). **Debrief fallback** (`lib/agency/artifacts.ts`): `kind='debrief'` is what makes declining free — the round still produces an artifact, so the process can require a record without requiring consent. Structured, keyed by requirement ref not array index; records who wrote it. **No function creates a `transcript`** — that needs capture, which needs copy a lawyer has not read. **Two deletion sweeps in the cron**: the `recording_paths` column migration 11 added to `purge_expired` finally has a consumer, and a verified-transcript sweep keeps "the audio is deleted as soon as the transcript is checked" true — **blob first, stamp only what storage confirmed**, since stamping first would leave audio on disk the product believes it destroyed. Recordings get their own bucket (`agency-recordings`, created when capture ships) — a CV is a document someone handed over, a recording is their voice. **Wiring**: consent request on the booking screen; write-up + decision on the HM dashboard, ordered so the decision buttons only appear after something is written (§5.5 "no artifact, no progression" made visible). **Copy fix:** the consent copy said "your recruiter writes up their own notes" — the person who ran the interview is usually the HM, so all three places now read "the people you meet write up their notes". tsc clean, build clean (76/76), **451/451 tests** (35 new). **NOT CLEARED FOR A REAL CANDIDATE** — lawyer review + DPIA outstanding; see [docs/CONSENT-COPY-DRAFT.md](CONSENT-COPY-DRAFT.md). |

| Recruiter booking screen | Feature | — | `staging` 14 Aug (`92ca867`). Figma frame designed and signed off first (page 02 → `Recruiter · Book an interview`), then built. `/agencies/roles/[roleId]/interviews` — two live pickers (who is on the role · the windows the client offered), joining link + duration, confirm bar naming the derived round number, and a "Booked" list with mark-done / cancel (cancelling frees the slot, since the open-slot query ignores cancelled rounds). **Deliberately NOT an eighth workflow step** — `lib/agency/steps.ts` stays the single source of truth for the seven; this is an adjunct reached from the role crumbbar, same shape as `/agencies/clients` and `/agencies/briefs`. **The amber note is load-bearing, and is a deliberate departure from the approved concept:** the concept promised Tailr generates the meeting link and *"joins, captures and transcribes"*. None of that is built and none of it can be until the candidate-facing consent copy clears the DPIA gate, so the screen states plainly that Tailr does not host or record the call, that transcripts and per-round enrichment do not exist, and that **no candidate has been asked to consent to any of it** — the recruiter pastes their own link. Rendering a Tailr-generated link would have been exactly the faked capability the project forbids. **Delete that note the day capture ships, and not before.** `listRoundsForRole` added to back the booked list. tsc clean, build clean (75/75), **426/426 tests**. |

| Availability + interview rounds (steps 4–6 of the loop) | Feature | — | `staging` 14 Aug (`bfac706`). The read side already existed (the HM dashboard has rendered these tables since the shell shipped); this is the write half. **Division of labour is a product decision:** the **HM** offers/withdraws availability (times belong to the person whose diary they are), the **recruiter** schedules a round (they own the process and hold both sides), the **HM** decides the outcome (append-only — a reversal is a new decision, not an edit). **⚠️ CAPTURE CONSENT IS DELIBERATELY NOT SET.** Rounds are created leaving `capture_consent_status` at `'pending'`: consent is the candidate's to give against copy they read, and that copy is still behind the DPIA/notice sign-off gate. **There is no function in the module that can assert it on a candidate's behalf**, and a test asserts the insert never carries those columns. **Round numbers are derived** from the candidate's existing rounds, never supplied — a caller cannot skip, duplicate or back-date one. **The partial unique index on `slot_id` is the booking mechanism**: a race surfaces as `23505` and is translated to "someone was booked into that time a moment ago" rather than two people in one slot. **Withdrawing a booked slot is refused** and points at cancelling the interview — somebody is expecting that call, and a round pointing at an unoffered time is worse than making the client choose. `'decline'` remains a state for the ROUND: it writes a decision row and touches nothing about the candidate (a test asserts `candidates` is only ever read). Routes: `/api/hiring/availability` (POST/DELETE), `/api/agency/roles/[roleId]/rounds` (GET open slots, POST book, PATCH complete/cancel), `/api/hiring/rounds` (POST decision). UI: the HM availability band is now interactive — offer a window, withdraw an unbooked one inline. tsc clean, build clean (75/75), **426/426 tests** (11 new). **Owed:** the recruiter-side booking UI (backend is live, no screen yet — needs a Figma frame), and `round_artifacts`/enrichment, which is the DPIA-gated half. |

| Recipient revocation — a leaked shortlist link can be killed | Feature | — | `staging` 14 Aug (`e1f8662`). **Closes the gap flagged 7 Aug as the highest-value one left.** `submission_recipients.revoked_at` has existed since migration 4 and `app/api/portal/[token]` has always refused a row carrying it (`if (data.revoked_at) return null`) — but **nothing in the product could set it**, so a shortlist forwarded to the wrong inbox could not be withdrawn from inside Tailr, while the submission screen told recruiters each link was *"revocable on its own"*. Enforcement already existed; this is the missing half. `lib/agency/recipients.ts`: `listRecipientsForRole` + `revokeRecipient`, audit-coupled (service role, audit row in the same operation, `action:'recipient_revoked'`, ids only — no email, and the raw token never existed anywhere loggable). The update is **conditional on `revoked_at is null`** so two clicks cannot log two revocations; re-revoking is a no-op, not an error. **Revocation is deliberately not deletion** — the row is the attribution trail for whatever that recipient already did (`client_actions` point at it, `contact_id` is RESTRICT), so killing the link must not erase who was sent what. The list's **`live` flag is computed from the same two conditions the portal enforces**, so the screen cannot tell a recruiter a link is dead while it still opens; tests assert that correspondence directly, plus cross-tenant refusal being indistinguishable from not-found, viewers refused before any DB call, and no email/token in the audit row. UI: a "Links you have sent" card in the submission rail (who holds it, opened or not, confirm-before-revoke). tsc clean, build clean (73/73), **415/415 tests** (10 new). **Not yet proven end-to-end:** raw tokens are stored hashed only, so the portal-refuses-a-revoked-token path has not been driven by hand — the 4 live fixture links in `rls-test-alpha` are the way to do it. |

| Agency identity in the chrome + switcher | Fix + Feature | — | `staging` 14 Aug (`acbe307`). Setting up the HM demo put one account in two agencies and exposed a real gap: `requireAgencyContext()` took the oldest active membership **silently**, so the second agency was unreachable — and **nothing in the recruiter chrome named the current agency either**, so every role, candidate and client on screen came from an agency the product never identified. Now: the resolver reads an optional `ag_agency` cookie and returns every active membership on the context; the sidebar names the current agency (a **label** with one membership, a select with two — a dropdown with a single option invites a choice that does not exist); `/api/agency/session` GET/POST switches. **The cookie is a preference, not a permission** — re-validated against the caller's own memberships on every request, so it can only select between agencies they already belong to; a forged or junk value falls back to the default, and POST refuses an unknown id outright rather than silently doing nothing (a switch that quietly fails is how someone edits the wrong agency's role). Additive on `AgencyContext`, so all 52 call sites are untouched. 7 new tests cover the cannot-widen-access property specifically. tsc clean, build clean (73/73), **405/405 tests**. |

| Brief flow UI + **the first real logged-in click-through** | Feature | — | `staging` 14 Aug (`efe888a`, `3d701dd`). Both signed-off screens built. **`/hiring/briefs/new`** (dark workspace): fields map 1:1 to `role_briefs`; the three product rules sit at the point of use — the subhead ("every line becomes a requirement they screen against"), the nice-to-haves hint ("Scored, but they never rule anyone out"), and the never-posted-publicly / company-not-named lines. **`/agencies/briefs`** (light workflow surface): Decline sits beside Accept at equal weight and always asks for a reason — a brief comes from a person the recruiter has a relationship with, and burying the decline would make saying no feel like a failure state; Accept confirms first because it mints a reference that cannot be un-minted, and the confirm *names* that consequence rather than hiding it in a tooltip; declined briefs stay in the list. The dashboard's disabled "Post a brief" control is now real, and **the empty-state copy claiming briefs weren't built yet was corrected — leaving it would have been the honesty rule pointing the wrong way.** Both pages reuse the existing `ag-*`/`agd-*` primitives; new CSS only where those genuinely lacked something, each rule documented with why. **Bug caught during browser verification, not by tests:** the recruiter page rendered "Nothing waiting on you" directly above an "Unauthorised" banner — a refused request reading identically to an empty inbox, the same shape as the `200 {enabled:false}` lesson in CLAUDE.md. On error the headline stays neutral and the empty card is suppressed (`3d701dd`). tsc clean, build clean (72/72), 398/398 tests. **⭐ THE STANDING GAP IS CLOSED:** the authenticated accept click was done by Ose on staging 13 Aug 22:29 — `client_contacts.user_id` bound for the first time through the real flow, audit row verified as `client_invite/accepted`, `entity_ref` = the company (not the email), actor attributed, `to_value` carrying uuids only (no raw token, no address). Every claim about the HM surface up to this point had been "builds, tests pass, rendered in a harness"; this one is a human session. **Demo state on staging:** agency `hm-smoke-halcyon` ("Halcyon Search") with Ose as owner (backdated so it wins the membership race) and a linked Meridian Health contact. **v1 gap this exposed:** `requireAgencyContext()` takes the first active membership by `created_at`, so a person in two agencies silently sees only their oldest — no switcher, no indication another exists. |

| Brief flow backend: HM submits, recruiter converts to a role | Feature | — | `staging` 14 Aug. Step 1 of the interview loop, server + API only (screens designed and signed off, UI not built yet). **`lib/agency/briefs.ts`** — `submitBrief` (agency_id derived from the caller's own link, never from input; unlinked contact → `AgencyAccessError` *before* title validation, so probing a foreign contact id can't be distinguished by error type), `listBriefsForHiringManager` (returns `[]` without querying when there are no links; filters on contact_id AND agency_id because the service role bypasses RLS, so both are load-bearing), `listBriefsForAgency`, `declineBrief`, `acceptBrief`. **The conversion is the interesting part.** No multi-statement transaction exists through supabase-js, so `acceptBrief` is: read agency-scoped → if already accepted *with* a role_id, return that role (the idempotent path — a double-click cannot mint two roles) → **claim** via conditional update on `status='submitted'` → only then request the ref from `next_role_ref` → insert the job_role as `draft` → stamp role_id → two audit rows. Losing the claim re-reads and answers with the winner's result. The one accepted failure mode is documented in-code: a brief can sit `accepted` with a null role_id if the process dies mid-flight, and the next call finishes it — the ref is only ever requested *after* the claim succeeds, so no duplicate is minted. A declined brief throws rather than converting, so an accept can never overturn a decline; declines never delete the row. Client-facing and recruiter-facing column projections are deliberately separate constants (`BRIEF_LIST_COLUMNS` is mirrored by `getHiringDashboard`, so widening it would widen client disclosure). Routes: `/api/hiring/briefs` (GET/POST) and `/api/agency/briefs` + `/[briefId]` (POST accept/decline, returns roleId+ref). tsc clean, build clean (70/70 pages), **398/398 tests** (31 new). **Process note:** the first workflow attempt failed outright (foundation agent stalled, zero agents completed); the rerun split the module across two sequential agents, constrained reading to three named files, and specified the claim-then-mint design up front instead of asking an agent to derive it. Three agents in the rerun still errored, but had written their files first — everything was verified by hand before this commit rather than trusted from the gate report. **Owed: the UI for both screens, and the `/hiring` dashboard's disabled "write a brief" control becomes real once it lands.** |

| Brief flow design: HM writes a brief, recruiter converts it | Design | — | Figma 14 Aug, [Tailr — Hiring Manager Concept](https://www.figma.com/design/AWRRbEOX6rLsltutFDL3zs) — **signed off by Ose; backend in progress, no UI code yet.** Two frames for step 1 of the loop. **`HM · Write a brief`** (dark workspace surface, page 01): fields map 1:1 to `role_briefs` columns so nothing on screen lacks a home in the schema; rail = what happens next (3 steps, ending "evidence attached to every name"), your recruiter, and **"What this form is not"**. The copy carries three product rules at the point of use rather than in a policy page — *"every line becomes a requirement they screen against, and you will see the scores trace back to it"*; *"One per line. Scored, but they never rule anyone out"* under nice-to-haves (no-auto-rejection at the input); and *"Tailr never posts your role publicly, and your company name is not shown to candidates unless your recruiter chooses to name it"* (the §5 don't-name-the-client rule, told to the client). **`Recruiter · Client briefs inbox`** (light workflow surface, page 02): one expanded brief in the client's own words, **Accept — create the role** (note spells out that it mints the next ref and drops into 01 · Intake pre-filled) beside an equal-weight **Decline with a reason**; collapsed rows show awaiting / accepted→ROL-2399 / declined; footer states the consequence — *a declined brief is kept, with its reason — the client sees what you told them*. **Two file hygiene fixes found while building:** (1) a DUPLICATE `HM · Write a brief` frame existed at identical coordinates from an interrupted turn — its microcopy was better in three places, so those lines were grafted into the approved frame and the orphan deleted; one frame per screen now. (2) A **systemic Figma authoring bug**: `textAutoResize` was being set BEFORE `resize()`, which silently resets sizing back to fixed — 15 nodes on the new frame and **12 on already-approved frames** (dashboard hero, three pre-round briefing cards) stored `height: 10` while rendering up to five lines, so text overflowed without reserving space and collided with whatever sat below. All re-flowed. Correct order is resize, then autoresize. |

| HM client-invite flow + `/hiring` shell (the first real HM code) | Feature | — | `staging` 13 Aug. §5.4 made real: the interview loop stops being data-only at the doorway. **Server layer** `lib/agency/client-auth.ts` — `requireHiringContext()` (hat detection: session `auth.uid()` → service-role lookup of `client_contacts.user_id`, because a user-scoped read returns nothing for an HM by design), `createClientInvite/revoke/unlink`, `listClientAccess`, `peekInvite`, `acceptInvite`, `getHiringDashboard`. **Security decisions worth keeping:** invites are looked up BY HASH in SQL (length-guarded first), never fetched-and-compared; `acceptInvite` **claims the invite via a conditional update (`.is('accepted_at', null)`) before binding `user_id`**, so two tabs cannot both bind; email match is trim+lowercase ONLY (no plus-address stripping or dot-folding — provider-specific guesses, and guessing wrong grants the wrong mailbox); a **failed claim is audited too** (`action:'rejected'`, `reason:'email_mismatch'`) because a wrong-account attempt on a live link is exactly what a recruiter should see; `unlinkClientContact` also revokes any live invite, or "remove access" could be undone by an old email in an inbox. **Disclosure:** every dashboard query is double-scoped (contact_id AND agency_id), columns are enumerated not `*`, `candidate_id` is read ONLY to resolve `candidate_ref` and never returned, `job_roles` gives up `title` alone (not `recruiter_notes`/`jd_raw`/`company_context`), and `capture_consent_*` is deliberately withheld — the candidate's recording consent is between them and the recruiter. **Routes:** `/api/agency/clients` (+`[contactId]/invite`, `/link`) recruiter-side; `/api/hiring/{me,accept,invite,dashboard}` HM-side, with `/api/hiring/invite` the only unauthenticated one (rate-limited, masked email, and invalid/expired/revoked/used all answer identically). **UI:** `/hiring` dark dashboard reusing the `agd-*` system + `/hiring/invite/[token]` accept page (light — a doorway, not the workspace) + `/agencies/clients` for granting and revoking. The loop behind it is still unbuilt, so **every band is an honest empty state and every unbacked control is disabled with a tooltip saying what to do instead** ("send the brief to your recruiter the way you do today"). **Post-login hat routing** (`lib/hat-routing.ts`, `/api/auth/landing`): explicit `next` always wins; otherwise a linked contact who is NOT a member lands on `/hiring` — recruiters and consumers keep `/tailor` untouched, so the only behaviour that changed belongs to people who could not use where they were landing. The PKCE callback rewrites the `Location` header rather than building a fresh response, because session cookies are written onto that object during the exchange. **Security fix, pre-existing and unrelated to the feature:** `safeNextPath` accepted `/\evil.com` — browsers normalise backslashes, so that resolved off-origin *immediately after a session was minted*. Now rejected, one shared implementation, and a source-scan test fails the build if any auth entry point re-derives the guard by hand (it had already drifted once). Built by a 23-agent workflow (3-lens review, every finding adversarially refuted before action). tsc clean, build clean, **367/367 tests** (48 on the invite logic alone). Local build needs placeholder Supabase env or `/_not-found` prerender fails — pre-existing, not a regression. **Owed: the authenticated accept click has not been done by a human yet** (it is the moment `client_contacts.user_id` binds for the first time), and the loop screens behind the shell. |

| HM concept revision: job board cut, quiet matching instead | Decision | — | 13 Aug, Ose's call. **Candidates never get a job board.** When a recruiter publishes a role, Tailr scans each consumer user's own evidence **consumer-side** and recommends the role **to candidates only** ("a role found you") — the agency sees nothing and nobody until an application lands (matched-but-didn't-apply ≡ never existed, same invariant as `recruiter_profile_snapshot`); recommended applicants then join the recruiter's pool alongside direct adds, badged by channel. This RESOLVES §5.3's parked thread B in the originally-agreed inverted direction, stronger than a board — recorded in [docs/AGENCIES_SCHEMA.md](AGENCIES_SCHEMA.md) §5.3 + §5.5 scope note. Figma reworked to match: concept map ("Publish for matching" / "Gets a match nudge", hero copy), recruiter publish rail (MATCHING OFF status, "you see nobody until someone applies"), applicant pool chips (VIA MATCH / DIRECT), and the consumer frame rebuilt from a board into a **match-recommendation surface** ("While you were working your path — a role found you": match card w/ why-you evidence lines, Not-interested that shares nothing, how-matching-works card; role detail gains "Only you can see this — a recommendation, not a listing"). During the rebuild the role-detail panel was accidentally deleted by a loose selector and rebuilt in full — screenshot-verified after. No DDL impact (matching was already excluded from migrations 10–11). |

## 📋 Backlog (suggested, not started)

| Item | Type | Priority | Notes |
|------|------|----------|-------|
| Activate Sentry: create project + set `NEXT_PUBLIC_SENTRY_DSN` in Vercel | Chore | High | Code merged and inert; needs external Sentry account + DSN env var |
| Sentry source map upload | Enhancement | Low | Readable stack traces; needs a Sentry auth token |
| Free-tier quota enforcement | Feature | Med | Plan-based caps → paywall; needs Stripe |
| Career-memory layer (outcome-aware profile) | Feature | Med | The "billion-dollar" bet: compounding personal profile |
| Emotional-investment features | Feature | Med | Win celebration, rejection reframing, negotiation, proactive nudges |
| Design pass: Tracker / History pages | Enhancement | Low | Still original styling, pre-enhanced-workspace |
| Design pass: results-content cards | Enhancement | Low | Tab bar redesigned; inner content not |
| Social proof / testimonials on landing | Enhancement | Low | Recommended by design audit; needs real users |
| Terms of Service page | Chore | Low | Companion to the privacy policy |
| Dedicated privacy@ contact address | Chore | Low | Swap into the privacy policy once set up |
| `tsconfig.tsbuildinfo` gitignore tidy | Chore | Low | Build artifact tracked in git |

---

## 🐛 Bug: AI endpoints timing out at 60s (`staging`, fixed 2 July 2026)

**Symptom:** `/api/tailor` and (by the same root cause) `/api/career-path` returned HTTP 504 with `X-Vercel-Error: FUNCTION_INVOCATION_TIMEOUT` on real requests, confirmed both in the browser DevTools Network tab and in Vercel runtime logs ("Vercel Runtime Timeout Error: Task timed out after 60 seconds"). Discovered while testing the career-memory feature end-to-end on staging.

**Root cause:** both routes had `export const maxDuration = 60`, and both do genuinely slow work:
- `/api/tailor` runs a sequential two-pass AI pipeline (Haiku extract → Sonnet rewrite, `max_tokens: 5000` on the rewrite) that can exceed 60s on larger CVs/job descriptions.
- `/api/career-path` runs a single Sonnet call with up to 8 web searches plus tool-use generation — arguably even more likely to exceed 60s.

Ruled out first: the database/auth/RLS layer. Generated a real Supabase session via the Admin API and performed the exact authenticated insert the app makes — it succeeded immediately, isolating the problem to function execution time, not data access.

**Fix:** raised `maxDuration` from `60` to `300` on both `app/api/tailor/route.ts` and `app/api/career-path/route.ts`, and raised the matching client-side `AbortController` timeout in `app/tailor/page.tsx` from `70_000`ms to `290_000`ms (kept slightly below the server-side budget so the server error surfaces before the client aborts). `300` was chosen as an empirical test of what the account's Vercel plan tier actually permits, since Vercel's docs didn't give a definitive per-tier ceiling — the original `60` exactly matching the observed timeout confirmed the plan does honor at least that value.

**Status:** pushed to `staging` only, verified via a local build (tarball of `staging` + these three files + `pnpm build`). Not yet merged to `main` per standing instruction not to merge career-memory work until the user has fully tested it. Still needs: a real (non-seeded) end-to-end test of career-path roadmap generation on staging to confirm 300s actually resolves the timeout.

---


---

## 🧭 Feature: Pace forecast + weekly digest (career path) — spec agreed 25 July 2026

**Principle (Ose's call): no deadlines, no shame ledger.** A user-set due date is a
commitment; missing it produces shame and app-avoidance. Instead the date is an
**output, not an input** — a forecast computed from pace that only ever *shifts*,
like a delivery estimate. No "overdue" state exists anywhere in the system.

**V1 scope (shipped to staging 25 Jul 2026):**
1. **Pace forecast** — `forecastReadyDate(openSkills, hoursPerWeek)` (pure fn,
   ~10h/skill heuristic v1): North Star pin shows "At ~N hrs/week · ready by
   {Month}". Pace editable inline (1/3/5/10 hrs) → `mode: set-pace`.
2. **Momentum, not deadlines** — items stamp `touchedAt` on every status change;
   pin shows "Last stitch: N days ago". The thread is continuity, not calendar.
3. **Weekly digest email** — Vercel cron (Mon 09:00 UTC) → `/api/path-digest`
   (Bearer CRON_SECRET). One email/week max: readiness now + forecast month +
   in-progress skills + one next action. Tone rules: always lead with the win;
   absence is never named; worst case is an offer to re-plan ("December drifted —
   re-plan at 1 hr/week?"). Unsubscribe = one click, HMAC-signed link, no login
   (`profiles.path_digest_opt_out`, migration 012).
4. **Real external dates only** (job-tracker interviews/deadlines) may appear as
   hard dates later — they're not self-judgment. Not in v1.

**Later:** per-skill effort estimates from set-target research (replaces 10h
heuristic); digest links that one-click start a skill; tracker-date integration.


---

## 💷 Feature: Live job market on the career path — v1 spec (26 July 2026)

**Idea:** readiness stops being an abstract number and starts pricing the path.
Three surfaces: (a) salary band + live role count on the locked North Star,
(b) "one skill away" counts — closing skill X opens N more live roles,
(c) later: clickable live postings with "Tailor for this".

**Data source decision.** Use a jobs **API, not scraping** (LinkedIn/Indeed ToS +
anti-bot make scraping both unlawful-ish and unreliable; Firecrawl's proper role
is enriching a single posting a user explicitly opens). Adzuna is the fit for UK:
`/jobs/gb/search` plus `/jobs/gb/histogram` for the salary distribution, and
responses carry `salary_min`/`salary_max` + `salary_is_predicted` (predicted
salaries MUST be labelled, never shown as fact).

**Licensing reality (blocking for GA, not for build):** Adzuna free tier is
~1,000 calls/month and commercial use beyond a 14-day evaluation needs written
consent. Action: email Adzuna for a commercial key (we send qualified traffic —
plausible mutual benefit). Until then the feature ships behind a flag and the
app degrades to exactly today's behaviour.

**Caching = the whole trick.** Snapshots are keyed on **(role, region), not user** —
every user aiming at "Product Operations Lead / GB" shares one snapshot,
refreshed weekly (migration 013 `market_snapshots`). A few hundred calls a month
serves thousands of users, and the page renders from cache instantly.

**Flag:** `MARKET_INSIGHTS_ENABLED=1` **and** `ADZUNA_APP_ID`/`ADZUNA_APP_KEY`
present. Any missing → API returns `{ enabled: false }` and the UI renders nothing.

**V1 scope (built 26 Jul 2026):** salary band (25th/median/75th from histogram),
live role count, top hiring companies, and per-open-skill "opens N more roles"
counts computed by honest keyword presence across fetched descriptions. Pure
functions unit-tested; no per-job AI calls.

**Later:** clickable postings + "Tailor for this" deep link; ready-today vs
at-100% salary comparison; tracker interview dates as real external dates.

_Last updated: 26 July 2026_

---

## ✏️ Feature: Editable output — tailored CV + cover letter (26 July 2026)

**Idea:** the model's output is a draft, not a verdict. Users know their own
history better than the pipeline does, so let them fix a wording, drop a bullet,
or reword a claim without leaving Tailr and without re-running a tailor.

**Scope shipped:** inline plain-text editing of (a) the Tailored CV and (b) the
Cover Letter, on both the tailor page and the History detail view. Edits persist
to `tailor_history`. Deliberately NOT editable: Key Changes / Gaps / ATS Notes —
those are analysis of the run, not the artefact the user sends out.

**Storage decision.** The edited CV is written back into the existing `result`
jsonb (`result.tailoredCV`) rather than a parallel column, so every existing
reader — history list, Word/.txt download, tracker sync — picks up the edit with
zero changes. The AI's untouched version is preserved once, on the first edit,
under `result.tailoredCVOriginal`, which powers "Revert to AI version".

The cover letter previously had **no persistence at all** (generated client-side,
lost on reload), so migration 014 gives it a `cover_letter` column. It's now
saved on generation as well as on edit, and rehydrates when you reopen a run.
`edited_at` records hand-edits only, not generations.

**Migration 014 (`014_editable_output.sql`) is required** — until it's applied,
saving an edit fails (both paths write `edited_at`). Idempotent, additive, no
backfill needed.

**Editor is a raw textarea, on purpose.** Everything downstream — Word/.txt
export, ATS keyword checking, tracker sync — consumes plain text, so a rich
editor would only be flattened back out again. ⌘↵ saves, Esc cancels.

**Save ordering:** persist first, then apply locally. A failed save leaves the
editor open with the user's draft intact, and what's on screen never disagrees
with what's stored. Runs with no `historyId` (unsaved) still edit fine —
session-only.

_Last updated: 26 July 2026_

---

## 🎨 Feature: CV templates — six styles, live preview (26 July 2026)

**Idea:** one house style doesn't fit a law CV and a design CV. Users pick a
template, see the real thing on screen, and download exactly that.

**Grounded in current guidance, not taste** (Microsoft Create, Indeed, ResuFit,
resume.io, Jan 2026):
- **Layout never varies.** Every template is single-column, no tables, no text
  boxes, no sidebars — multi-column is the single biggest cause of ATS parsing
  failures. Templates differ in typography and rules ONLY. A unit test enforces
  this: no `<table>`, no `column-count`, no flex/grid in any output.
- Only ATS-safe, near-universally installed faces: Calibri, Cambria, Garamond,
  Georgia, Helvetica/Arial. Every stack ends in a generic family because
  Helvetica ships on macOS but not Windows and the .doc usually opens on Windows.
- Body text never below 10pt (also unit-tested).

**The six:** Modern Clean (default, unchanged from before so nobody's existing
output shifts) · Classic Serif (Cambria, centred, law/government/education) ·
Executive Garamond (narrower face, fits a long career without shrinking type) ·
Editorial Georgia (screen-first serif, comms/marketing) · Minimal Sans
(Helvetica, no colour or rules, design/tech) · ATS Plain (Arial, deliberately
unstyled, for ruthless filters).

**One token set, two renderers.** `lib/cv-templates.ts` holds points-based tokens
consumed by BOTH the Word builder and the on-screen preview (px = pt × 4/3), so
the preview is the download rather than a lookalike — they cannot drift.

**Persistence:** `profiles.cv_template` (migration 015), free text not an enum —
template ids are a product concern that will churn faster than the schema should.
Unknown/NULL degrades to the default via `toTemplateId`, so retiring a template
can never break a user's results view. `useCvTemplate` is local-first:
localStorage paints instantly (a CV re-skinning itself a beat after render looks
broken), then the server value corrects it. Signed-out users get a working
picker that simply doesn't persist.

**Migration 015 required** before the preference persists; without it the picker
still works per-device via localStorage.

_Last updated: 26 July 2026_

---

## ⚡ Feature: Quick wins — Upskill merged into the career path (27 July 2026)

**Problem:** Upskill wrote a per-run plan to `tailor_history.upskill` that nothing
else read — closing a skill there ticked a box on one history row and changed
nothing (no evidence edge, no forecast, no digest). Two parallel skill lists, one
inert. Migration 009 never went to prod, so prod never saw the tab.

**Decision (per the Quick Wins plan + Phase 0 findings):** one store, two horizons.
Items normalised out of `career_roadmaps.items` (jsonb array, one row per user)
into `career_roadmap_items` (migration 016) — real rows with `horizon`
(`quick`/`core`), `source`, `source_run_id` FK, `role_family_at_capture`,
`surfaced_count`, `archived_at`. Dedupe on skill is a DB unique index, not app
code. `career_roadmaps` keeps its per-user fields; its `items` column is left in
place untouched for rollback, to be dropped in a later migration.

**Horizon rules by consumer** — the pollution-prevention core of the design:
path/readiness/forecast/market read `core` only; evidence review and the tailor
evidence edge read both. Quick wins can never move the North Star's numbers.

**Capture (Phase 3):** the generator now estimates `effortHours` per skill
(honest, CV-calibrated, "do not flatter"). `splitByEffort`: ≤5h auto-captures as
`quick`; anything bigger — or with NO usable estimate — comes back as a candidate
needing explicit "Add to my path". That rule keeps "learn Kubernetes" out of the
quick lane. `/api/upskill` rewritten as this endpoint; PATCH cycles status in the
shared store, so closing a skill anywhere closes it everywhere.

**Surfaces (Phase 4):** `components/quick-wins.tsx` — one card, two placements:
"Close these gaps" strip in the tailor Gaps tab (replaces the Upskill tab), and a
"Quick wins" section on the career path above the skill map. Same write path.
GET /api/career-path now returns `quickWins` alongside the roadmap.

**Sequencing constraint for prod:** the wired code reads `career_roadmap_items`
— prod MUST get migration 016 (table + backfill) before this code deploys, or
the career path 500s for all users. Staging had 016 applied first; backfill
verified exact (4/4 items, order + content match).

**The loop (Phase 5, 27 Jul):** the tailor evidence edge is now evidence-gated —
only skills closed with a PASSED evidence review are woven into future CVs
(loadProvenSkills). A self-ticked "done" shows done in the UI but never adds a
CV line and never lifts the match; without that gate the feature is keyword
stuffing with better fonts. Because the evidence block is part of the tailor
cache hash, an unverified close re-serves the cached run (score provably
unmoved) while a verified close forces a fresh run — the acceptance test holds
by construction. When a re-run of the same JD scores higher with proven skills
in play, the response carries scoreDelta and the tailor page shows the payoff
banner: "You closed X — this job went 61% → 68%." Quick-win cards gained
"Verify with evidence" (same reviewer route as the path, both horizons), so
verification is reachable at the moment of closing — addressing the Phase 0
finding that evidence uploads were ~never used.

**Promotion + expiry (Phase 6, 27 Jul):** a quick win OFFERS promotion to the
core path when surfaced by 3+ applications (a pattern, not a one-off job) or
closed with passed evidence (proven investment) — `promotionEligible`, unit
tested. Always an offer, never automatic; provenance survives promotion.
Untouched quick wins (not done, no activity in 30 days) auto-archive lazily on
the career-path read — no cron — and un-archive with surfaced_count++ if a
later run resurfaces the skill. Done items never expire. NOTE one deliberate
deviation from the plan: rule 2 was "on the North Star role family AND just
closed", but the North Star's role family isn't stored anywhere and deriving it
would cost an AI call, so the shipped rule is "closed with passed evidence" —
a stronger signal, and safe because it only gates an offer.

**Still open:** dropping `tailor_history.upskill` + migration 009 file, dropping
`career_roadmaps.items` once proven; prod port needs 016 (table+backfill at
cutover) before this code.

_Last updated: 27 July 2026_

---

## 🧹 Landing page: "How Tailr works" removed entirely (12 Aug 2026)

**What changed.** The scroll-pinned 3D card scene is gone, and so is the section
it belonged to. The landing page now runs Hero → Stats → Features.

Removed in four steps, because the ask sharpened as it went:
1. `scroll-story.tsx` → `how-it-works.tsx`: the animation deleted, the static
   four-step layout (already shipped to mobile + `prefers-reduced-motion`)
   promoted to everyone. 539 lines → 149.
2. Ose clarified: remove it **completely**, not just de-animate it. Section and
   component deleted.
3. Header and footer nav links removed (they had briefly been repointed at
   `/walkthrough` to avoid dead anchors).
4. `/walkthrough` itself deleted, with the hero's "See how it works" secondary
   CTA and the win-back email's "See how it works first" line.

**The redirect, and why.** `next.config.js` now permanently redirects
`/walkthrough → /`. Win-back emails already sitting in real inboxes link to that
URL and cannot be edited after sending; without the redirect every one of those
clicks would 404. The page is deleted either way — the redirect only decides
where an old email lands.

**Gotcha worth remembering:** the redirect had to go in `next.config.js`, NOT
`next.config.mjs`. Both files exist and **Next loads the `.js`** (that file's own
header comment says so). The first attempt put it in the `.mjs` and
`/walkthrough` kept returning 404 — caught only because the *behaviour* was
checked, not the diff. Verified after: 308 → `/` → 200.

**Also of note:** `winBackEmailHtml()` lost its now-unused `walkthroughUrl`
first parameter. Nothing calls it positionally (checked), so no silent argument
shift.

---

## 🚪 Product split, phase A: separate doors for consumer and B2B (14 Aug 2026)

**Why.** With real users, one shared front door has costs: a hiring manager who
is privately a job-seeker signs in through a consumer-branded page, B2B sales
sits on a consumer domain, and one careless post-auth redirect crosses products.
Decided 14 Aug: separate doors and separate domains, **one auth engine**
underneath (one `auth.users` pool, so every FK, the invite binding and the
consumer bridge are untouched), **one Vercel project** (one env-var set — the
28 Jul scoped-env burn stays un-repeated), **one Supabase project**.

This amends §5.4.1 (shared hat-routing) and §5.4.7 (single deployment).

**Shipped in this pass — staging only, and inert until `DOMAIN_SPLIT_ENABLED`:**

| Area | Change |
|---|---|
| `lib/site-url.ts` | Third origin: `getBusinessOrigin()` / `businessPath()` / `getBusinessHost()`, env-configured (`NEXT_PUBLIC_BUSINESS_URL`) so a bought domain is config + DNS, not code. `BUSINESS_PATH_PREFIXES` + `isBusinessPath()`. |
| `lib/site-url.ts` | The token doorways (`/portal`, `/rights`, `/consent`, `/reference`) added to `APP_PATH_PREFIXES` — they were in **neither** list, which is why `www` happily served them. They stay on the consumer app: a candidate exercising a right should not be sent to a domain branded for the agency they are answering. |
| `proxy.ts` | Host routing both ways, plus `/` on the business host → `/agencies`. |
| `lib/auth-paths.ts` (new) | `safeNextPath` + the landing constants, extracted into a module with **no server imports**. |
| `app/agencies/sign-in/` (new) | The business door. Same OTP engine, agency design system, light paper. |
| `lib/hat-routing.ts` | `resolveLandingPath` takes a **door**: from the business door a recruiter lands `/agencies` (was `/tailor`); the consumer door is unchanged. |
| Link minting | `/hiring/invite` → business origin; `/rights` and `/portal` → app origin. Four sites that bypassed `site-url.ts` now use it. |

**Two bugs found and fixed on the way, both live before this work:**

1. **Open redirect in the consumer door.** `app/login/page.tsx` carried a
   *fourth* copy of `safeNextPath` that checked the leading slash and the
   scheme but **not backslashes** — the identical bug the guardrail test was
   written for after `/auth/confirm` shipped it. It could not import the shared
   guard because that guard sat in a module importing `agencyAdmin`, so a
   client component pulling it in would drag `next/headers` + the service-role
   key into the browser bundle and fail the build. **Extracting the guard is
   what made "one guard, not four" actually available.** Both doors are now in
   the source-scan's `ENTRY_POINTS` (4 files, was 3).

2. **A 500 on the one path an auth error travels.** `getAppOrigin()` returned
   whatever was configured, unvalidated, and the proxy uses it as a `new URL()`
   base — a scheme-less value (`localhost:3000`) threw `ERR_INVALID_URL`, so a
   user whose magic link failed got a server error instead of the toast
   explaining why. Origins are now normalised and validated, falling through to
   the default when unusable. **Found by curling the route with a `Host`
   header, not by reading the diff** — the unit test stubbed a valid env and
   was perfectly happy.

**Verified:** 523 tests (was 495), build clean, `/agencies/sign-in` renders and
prerenders. Proxy rules exercised through the real `proxy()` with real
`NextRequest`s — including the rollback story, that with the flag off the
business rules are inert. Live: `Host: app.gettailr.com` redirects check out and
auth params survive.

**Not done:** DNS, the Vercel env vars, and Supabase's redirect allowlist —
`/auth/confirm` and `/auth/callback` must be registered for the business host
before the flag is flipped. Analytics still fires on both products (A6).
Production still has **zero** agency code.

---

## 🔒 Product split, phase A finished: session scope, and who gets measured (15 Aug 2026)

**A4 — the business host keeps its own session.** `authCookieOptions()` now
takes a host. The business domain is a `gettailr.com` subdomain today, so the
`.gettailr.com` parent-domain cookie would have handed the agency product the
consumer login through nothing but a DNS coincidence — the two products sharing
a session by accident, which is precisely what the split exists to stop.
Business hosts are host-only, always: one auth pool underneath, two sessions
above it. The check deliberately runs **before** the
`NEXT_PUBLIC_AUTH_COOKIE_DOMAIN` override, because that override exists to
*widen* the consumer session and widening it onto the business product is the
one thing it must never do. The host comes from `x-forwarded-host` first
(behind Vercel, `host` is the internal one) on the server, and
`window.location` in the browser. Unknown host → consumer default: an unknown
host must not silently widen scope onto the business product, but must also not
break the consumer session it is probably serving.

Consumer hosts are untouched — `app` / `www` / apex still share, and a test
pins that.

**A4 — `ag_agency` no longer outlives its owner.** The preference cookie is
httpOnly with a year on it and `supabase.auth.signOut()` does not touch it, so
one recruiter's working context sat in the next account's browser on a shared
machine. It granted nothing — `requireAgencyContext` re-validates against real
memberships, and the resolution tests prove a stale id is ignored — but the
selected agency's **name** shows in the switcher, and that is somebody else's
client list. `DELETE /api/agency/session` expires it and `signOut()` calls it.
The handler deliberately requires no session: clearing state when the session
is already gone is the whole point.

**A6 — the token doorways are no longer measured.** `<Analytics />` fired on
every route, including `/consent`, `/reference`, `/rights`, `/portal` and the
consumer `/arc` share. Two problems, and the second is the sharper one: the
people opening those pages are candidates, referees and clients exercising a
right or answering a request, not product users; and **every one of those paths
carries a live secret in the URL**, so measuring them risks writing a working
token into a record we cannot purge. `components/analytics.tsx` drops them at
render *and* inside `beforeSend` — render alone loses the race with a
client-side navigation, and "usually caught" is not a property worth having
when the thing not caught is a token.

Splitting consumer from business needed nothing extra: the products are on
different hosts and events carry the full URL, so the domain already separates
them. (The first draft of this passed two props — `beforeSendUrl` and
`data-product` — that do not exist on `AnalyticsProps`. Checked against the
installed types rather than shipped.)

**Verified by effect, not status code:** `DELETE` returns a real
`set-cookie: ag_agency=; Max-Age=0`. Analytics checked in a **production
build** (it renders only in production, so dev proves nothing) by reading the
live DOM: `/tailor` and `/agencies/sign-in` load `_vercel/insights/script.js`
with `window.va` defined; `/consent/faketoken` has neither. 535 tests (was
523), build clean.

**Phase A is done.** Still not done and still blocking the flag: DNS, the
Vercel env vars, and Supabase's redirect allowlist for the business host.
Production has zero agency code.

---

## 🔎 Migrations 12 + 13 applied to staging — and the guard that never fired (15 Aug 2026)

**Migration 12 (quiet matching) is applied to `tailr-staging`.** All eight
structural checks pass. Then the behavioural tests — run as a genuine
`authenticated` role, not as `postgres` — found a real hole.

**What passed.** With a live published role sitting in the table:

| | published roles visible | recommendations visible |
|---|---|---|
| user with **no** recommendation | **0** | **0** |
| user **with** a recommendation | 1 | 1 |

"There is no job board" is structural, not a rule anyone has to remember.
Rewriting your own `score` or `evidence`: blocked by the column grant.
Inserting your own opt-in directly: blocked, no write policy exists.

**What failed.** A client could set their own recommendation to `applied`.

`public.guard_recommendation_state()` shipped as `SECURITY DEFINER`, **which
rewrites `current_user` to the function's owner**. Proven on staging in one
query, same session, same JWT:

```
inside SECURITY DEFINER : current_user=postgres      auth.role=authenticated
inside a normal function: current_user=authenticated auth.role=authenticated
```

So `current_user not in ('service_role','postgres')` was permanently false and
the exception never fired. **That clause had been added for robustness**, after
noticing `auth.role()` returns null on a direct connection — the hardening is
what opened the hole. `auth.role()` alone had been correct.

Nothing could cross the wall (only the apply route sends anything to an agency,
and it does not exist yet), but `applied` is terminal by design, so a client
could permanently strand their own recommendation claiming a bundle was sent.

**Migration 13** drops `SECURITY DEFINER` — the trigger reads and writes only
`NEW`/`OLD` and never needed elevated rights. Applied. Re-verified in both
directions, which matters: a guard that blocks the client but also blocks the
service role would have "passed" a one-sided test while breaking the feature.

| as `authenticated` | as `service_role` |
|---|---|
| seen ✅ · dismissed ✅ · applied **refused** · score **refused** · evidence **refused** | applied **succeeds** · un-applying **refused** |

Migration 12 is left as it was applied rather than edited in place, with a
pointer at the top so nobody applies it to production without 13.

Test fixtures and probe functions removed; deleting the published role
cascaded its recommendations, which incidentally proved the cascade.

---

## 🎯 Quiet matching: the scan's decision layer (15 Aug 2026)

`lib/matching/scan-core.ts` — stage 2 as pure functions, with the I/O still to
come. Everything that decides anything lives here so its tests are worth
something.

**What the threshold means, settled and enforced.** Matching runs the SAME
`extractAssessment` and the SAME `computeScore` as candidates a recruiter
uploads by hand, with `overrides` and `softSignals` forced empty and
`reviewed` false — they are not parameters, because there is no recruiter here
to have formed a view. Precisely: *"would score at least N at the moment their
CV landed, before anyone looked at them."* A test asserts byte-equality with
the recruiter-side engine on the same inputs; if those ever diverge, the number
a recruiter sets stops describing what they think it does. **The
recruiter-facing copy must say so** — a reviewed candidate's score legitimately
drifts upward, and if the threshold silently meant the post-review number that
drift would read as a bug.

**What gets assessed.** There is no CV for a consumer user, so the assessor
reads their evidence bank rendered as text — their own claims, their own
rephrasing where they wrote one. Which is why every quote in a recommendation
is something the person themselves wrote. Hidden cards are excluded: hiding a
claim is the person saying "not this one", and honouring that only in the UI
would make it decorative.

**MISSING is enforced in code, not just constrained in the database.** A
strength arriving without a quote is demoted to `missing` rather than shown as
evidence that does not exist; a quote on a `missing` strength is dropped.

Verified against the deployed constraint rather than assumed — fed the exact
jsonb the code emits into `public.matching_evidence_is_well_formed()`:

| case | DB | code |
|---|---|---|
| `missing` with a quote | reject | cannot emit — drops the quote |
| real strength, no quote | reject | cannot emit — demotes to `missing` |
| quote over 1000 chars | reject | cannot emit — slices to 1000 |
| unknown strength | reject | cannot emit — only the four |
| exactly 1000 chars | accept | accepted |

Every rejection case is one the code structurally cannot produce, which is the
right relationship: database as backstop, code as enforcement point.

**Hashes are of rendered text, not row ids.** Reordering a bank or re-saving a
card without changing a word must not trigger a rescan; editing one claim must.

`selectMatches` is the one place the recruiter's number is applied, and it is
applied to a score, never to a person: everyone else is simply not
recommended — not rejected, not recorded as having failed, and told nothing,
because they were never told a scan was running.

572 tests, build clean. Still to come: the I/O layer, the publish control, and
the `/found` screen.

---

## 🎚 The consumer opt-in surface, and a correction about Figma (15 Aug 2026)

**Correction first: the Figma frames were always there.** `get_metadata` with no
node id returns only the FIRST page, so this session twice reported that the
file held one page and the consumer frames were unreachable. It has five, and
`use_figma` lists them all. Page `03 · Consumer job board` already held a
finished `Consumer · Match recommendation` frame — which was nearly redesigned
from scratch. **Use `use_figma` to enumerate pages; do not trust
`get_metadata` without a node id.**

Reading that frame changed the build. The opt-in was about to go on
`/career-arc` beside the evidence bank; the frame's own copy says *"Pause
recommendations any time in settings."* It also gave the real tokens —
consumer headlines are **Geist SemiBold 28, not Fraunces**, consistent with
Fraunces being agency-side only.

**New frame, signed off:** `Consumer · Settings — matching opt-in` (node
`109:2`, page 03), built to those tokens and placed beside the screen it leads
to.

**Built:** `/settings`, `GET|POST /api/matching/preferences`,
`lib/matching/preferences.ts`, and an `ns-switch` added to the design system
(a real `role="switch"` button — the state has to be announced, and this one
governs whether a person can be found by employers).

**Migration 14 — because the signed-off frame promised something the schema
could not keep.** The frame says *"Every time you change **either** switch we
keep the date and the exact wording you agreed to."* Two things broke that:
`matching_consent_events` could not say WHICH switch, and
`profiles.recruiter_visibility` was **directly writable** — `authenticated`
held UPDATE on every profiles column under an `auth.uid() = id` policy, so the
enrichment flag could be flipped with no record at all. That is the exact
weakness that justified giving matching its own opt-in, still live on the
older flag.

Migration 14 adds `subject` (`matching` | `enrichment`) and revokes column
UPDATE on the two enrichment columns. **Column-level revoke, not a policy
change** — name, country, cv_template and the digest preference stay
user-writable exactly as before. Nothing in the app ever wrote
`recruiter_visibility`, so this revokes a capability only reachable by hand.

**Order of writes is deliberate:** the consent event is written BEFORE the
flag. If the second write fails we hold a record of an intention that did not
take effect — recoverable and visible. The other order risks a changed flag
with no record of why, which is the failure the module exists to prevent.
`setConsent(userId, subject, granted)` takes no context object, the same shape
`recordDecision` uses on the agency side, so no code path lets one person
consent for another.

**Copy is load-bearing and tested.** "a rounded count, never who" is
`matched_bucket`; "does not un-send an application" is the terminal `applied`
state Postgres refuses to reverse; "shown only to you" is `published_roles`'
RLS policy. Tests assert each line stays, because if the schema changes the
copy becomes a lie.

**Deviation from the frame, stated not hidden:** Settings is in the account
menu rather than a nav tab. The real header's nav is already conditional
(Career Path, Career Arc, Admin) and a fifth item crowds mobile widths.

**Verified:** signed-out state renders on the `ns-` system, no console errors,
`GET` and `POST` both 401 unauthenticated — and auth is checked *before* body
validation, so a malformed body leaks nothing to an anonymous caller. 590
tests, build clean. **The signed-in screen cannot be verified locally** — it
needs a session and migration 14 on staging.

---

## 🔐 Migration 14's revoke was a silent no-op; 15 fixed it, verified (15 Aug 2026)

Migration 14's `revoke update (recruiter_visibility, …) on public.profiles`
ran without error and changed nothing. The grant it targeted is TABLE-level
(`authenticated=arwdDxtm/postgres`, zero column ACLs), and **in Postgres a
column-level REVOKE cannot subtract from a table-wide privilege**. Correct
syntax, real columns, no error, no effect — the worst kind of failure. Caught
only because the post-apply check reads the ACLs instead of trusting "applied
cleanly". Note `information_schema.column_privileges` misleads here: it
expands table grants into per-column rows, so it *listed* per-column UPDATE
that never existed as such. Read `pg_class.relacl` / `pg_attribute.attacl`.

**Migration 15** drops the table-wide UPDATE and re-grants an explicit column
list (everything but the two consent columns). Applied to staging. Verified
behaviourally, both directions, as real roles:

| as `authenticated` | as service role |
|---|---|
| `recruiter_visibility` direct update **refused** · `cv_template` still writable · forging a consent event **refused** · forging match_preferences **refused** · own history + own flag readable · another user sees zero events | setConsent's exact writes succeed, in its order (event first, then flag) |

Verification writes cleaned up (flag reset, probe event deleted, marked
`surface='verification'` so it could never be mistaken for a person's).

**Separate finding, deliberately not folded in:** `plan` and `tailors_used`
remain client-writable under `auth.uid() = id` — a signed-in user can
self-grant a paid tier or reset their usage counter with one PostgREST call.
Stripe writes via service role, so locking them should be safe, but that is a
billing decision for Ose, raised as its own task rather than smuggled into a
consent migration.

Staging now carries migrations 1–15. Production: still zero agency code.

---

## 📡 The scan runs: publish control, job pipeline, and an audit regression (15 Aug 2026)

**Migration 16** (`match_scan_support`, NOT yet applied) does two things:

1. **Repairs a live audit regression found in passing.** Migration 8 added
   `'member'` to `audit_log`'s entity-type constraint; migration 10 rebuilt
   the same constraint for the client-actor values — starting from migration
   1's list — and silently dropped it. Since 13 Aug, adding a recruiter to a
   team inserts the member row then **throws at the audit step**: the route
   500s, the invite email never sends, the member exists anyway. The rebuilt
   constraint carries the full list plus `'matching'`. A new test
   (`audit-entity-types.test.ts`) parses the union out of `types.ts` and
   requires every value in the newest constraint migration — the "keep the
   two in step" comment is now enforcement, not advice.
2. **`match_scan_marks`** — skip-on-unchanged bookkeeping. Records WHAT WAS
   ASSESSED, deliberately not what was concluded: no score column (a stored
   score for a non-match is a judgement kept where the person cannot see it),
   zero policies, zero grants.

**The scan** (`lib/matching/scan.ts`): pool → marks filter → prefilter cap →
shared assessment (with the role prefix prompt-cached — 200 assessments of
one role in a burst re-pay the role block otherwise) → shared scorer → write
recommendations → bucket. Dismissed and applied recommendations are never
rewritten: a dismissal stands, an application is terminal. People below the
prefilter cut get **no mark** — marking the un-assessed would convert a cost
cap into a rejection.

**The prompt-cache split is byte-identical.** `extractAssessment` now sends
two text blocks split exactly at the `<cv>` boundary; their concatenation is
the same string it has always sent, and only the role prefix carries
`cache_control` — a cached CV block would leak one candidate's CV into the
next call's context. A test pins both.

**Publish control** (`lib/agency/matching.ts` +
`POST /api/agency/roles/[roleId]/matching`): freezes the snapshot (re-publish
refreshes it in place, same row id so recommendations' FK holds), audit row in
the same operation (`matching_published` / `matching_updated` /
`matching_paused`), refuses a role with no requirements, and honours the
cooldown — a min-score change inside the window updates what the next scan
means, it does not buy an extra scan.

**A scan cannot be silently lost or doubly run.** Publish queues an
`ingestion_jobs` row BEFORE the response, hands execution to `after()`, and
the agency cron sweeps anything still queued. The runner claims the row with
`update … where status='queued'`, so when `after()` and the cron race, the
second finds nothing and stands down.

607 tests, build clean.

### Migration 16 applied and verified against real staging data (15 Aug)

Structure: `member` restored, `matching` added, client-actor values intact,
`match_scan_marks` present with RLS, no grants, and no score column.

**The audit regression is provably gone.** The exact insert that had been
throwing since 13 Aug — `entity_type = 'member'` — now succeeds; `'matching'`
succeeds; an invented value is still refused. Team invites work again.

**The full matching loop, walked on real data** — ROL-2403 (12 real parsed
requirements), the one staging user who actually has an evidence bank (16
visible cards), published at min score 70:

| scenario | published roles visible | recommendations |
|---|---|---|
| opted-in user, **live** role, no recommendation yet | **0** | 0 |
| after a role found them | 1 (ROL-2403, score + evidence map) | 1 |
| a **different** user, same live role | **0** | 0 |

The first row is the one that matters: the person is *in the pool* and the
role *is live*, and they still see nothing. "There is no job board" is not a
rule anyone maintains — it is a query that returns nothing.

`match_scan_marks` refused `authenticated` outright (`permission denied`),
which is the designed answer: scan bookkeeping belongs to the scan.

Closing the role expired the snapshot **and left the recommendation standing**
— a person's record of what they were shown is theirs, not the recruiter's to
revoke.

Staging restored exactly: role back to `open`, every verification row removed,
zero strays.

**Not yet exercised: the model call.** `extractAssessment` inside a real scan
needs the app running with credentials; everything either side of it is
verified. Recruiter publish UI and `/found` still to build (Figma first).

---

## 🎛 The publish control, built into step 01 (15 Aug 2026)

**The frame already existed.** `10:2 · Recruiter · Brief received → publish for
matching` had the whole card. Twice this session a finished design was nearly
reinvented because `get_metadata` without a node id returns only the first
page — **enumerate with `use_figma`**. What was genuinely missing were the
other states, now designed as `118:2 · Publish control — the missing states`.

**Built into `app/agencies/roles/[roleId]/page.tsx`**, third card in the
intake rail, exactly where the frame puts it. Four states:

| state | why |
|---|---|
| **Not yet** | A role has no requirements until step 02 and the scan refuses without them. The frame shows an enabled button at step 01, which could only ever error — this disables it and says why. |
| **Matching off** | Never published. "Or keep it direct-sourced." |
| **Matching live** | Minimum score, last scan, next scan, and the cooldown stated: changing the score applies to the next scan, it does not buy an extra one. |
| **Paused** | Stops new nudges; people already reached keep what they were shown and can still apply. |

**No count anywhere in the card**, per the 15 Aug decision. Scan liveness is
shown instead — without it, "found nobody", "found people who haven't applied"
and "the scan is broken" are indistinguishable.

The minimum-score field is labelled *"as scored on arrival — before review or
overrides"*, because that is literally what the threshold compares against
(`scoreForMatching` forces overrides and soft signals empty). Without that
line, a reviewed candidate's legitimate upward drift reads as a bug.

**Verified locally:** typecheck, 609 tests, build clean; every `ag-` class used
exists in agencies.css; `GET`/`POST` both 401 unauthenticated with auth checked
*before* body validation; the role page's new matching fetch fails safely —
only 401 network logs, no exceptions.

**Not verified: the card itself.** It needs an authenticated agency session,
so it must be looked at on staging. That walk-through is also the first time
the model call inside a real scan gets exercised.

---

## 🚪 "Clicking a role takes me to the recruiter screen" — you were never on the client side (15 Aug 2026)

Reported as a leak from `/hiring` into `/agencies`. It was not one. There is
**no link from the hiring surface into the recruiter product at all** — grepped,
zero. What actually happened:

1. Ose holds **both** hats: 2 recruiter memberships and 1 linked client contact.
2. `resolveLandingPath` checks membership **first**, so sign-in lands `/agencies`.
3. The recruiter dashboard and `/hiring` are **both dark and share the `agd-`
   chrome** — a deliberate decision ("the HM surface is the agencies product
   seen from the client's side, not a second product") that made them
   indistinguishable.
4. Clicking a role went to the recruiter workflow, correctly, because that is
   where he had been the whole time.
5. And nothing in the recruiter surface linked to `/hiring`, so the impression
   could never be corrected.

§5.4.1 had already decided the fix — *"switcher for multi-hat users"* — and it
was never built. Now it is:

- **`getHatsHeld()`** resolves both agency-side hats in one lookup. Never
  throws (chrome must not break a page), selects ids only (a name in chrome
  would be a leak), and excludes the consumer hat since everyone has one.
- **A persistent band on `/hiring`**: *"You are on the client side. This is
  what {agency} shows you — their working on candidates is not here."* Sticky
  under the topbar; goes static under 700px, because two stacked sticky bars
  eat a phone screen. Ready-screen only: over a signed-out screen it would
  assert a relationship the server has not confirmed.
- **A "Client view →" link** on the recruiter topbar, and **"Back to your
  agency →"** in the band — each shown **only** to someone who genuinely holds
  both hats. A recruiter who is not a client contact anywhere must not be
  offered a client view; a hiring manager must never see a door into the
  recruiter product.

Both flags default false, so the failure mode is a missing link rather than an
offered door. 618 tests, build clean.

---

## 🔎 /found — "a role found you" (16 Aug 2026)

Built to Figma `13:2` on the `ns-` system. The first real recommendation
(ROL-2403, 56.97, 6/6 must-haves, nine verbatim quotes) existed in the
database before the screen did, so it was built against real data.

**The RLS design is the data access.** Every read and write on this surface
runs on the USER-SCOPED client — SELECT-own recommendations, published roles
visible only-if-recommended, state transitions via column grant + trigger. If
a policy regresses, this page breaks visibly rather than a service-role read
papering over it.

**`'applied'` cannot pass through this surface, three layers deep:** the lib
type is `"seen" | "dismissed"`, the route whitelists the same two, and the DB
trigger refuses it from a client session anyway. A state string on a PATCH
must never be able to claim a bundle crossed the wall.

**Copy is the frame's, and tested line by line** — "a recommendation, not a
listing", "nothing is shared unless you apply", "dismissing shares nothing",
"same list the recruiter uses", MISSING rendered explicitly. Tailor/Apply
render DISABLED with the reason (the apply route does not exist yet), per the
"Fill from transcript" precedent. A closed role loses the apply path and says
"your record of it stays yours".

**Header pill** ("A role found you") renders only when an open recommendation
exists, fed by `/api/found/summary` which returns counts and never content.

Verified locally: signed-out state renders, no console errors, summary returns
zeros signed-out (a normal state, not an error), `/api/found` and PATCH 401,
no horizontal scroll at 375px. 662 tests, build clean. **The signed-in screen
needs Ose's staging session — the real recommendation is waiting on it.**

Next: the integration test (publish → scan → assert rows), then the apply
route.

---

## 🧪 The matching integration suite — and what its guard caught first (16 Aug 2026)

Six bugs shipped in quiet matching and every one was found by Ose clicking,
because every one lived where mocked tests cannot see: missing grants, a
stale schema cache, a SECURITY DEFINER guard that never fired, a no-op
column revoke, a one-way threshold, a half-publish across two schemas.

`lib/__tests__/matching-loop.integration.test.ts` runs the loop against the
REAL staging database — publish → snapshot/matching/audit/queued-job → scan →
recommendation + mark → skip-on-unchanged → cooldown → threshold-change
re-assessment (the migration-18 regression, permanently pinned) → pause. The
model call is the only mock; it was proven live and burning tokens per run
buys nothing. ZZ-prefixed fixtures, torn down in afterAll. Gated behind
`INTEGRATION=1`; the ordinary suite skips it offline.

**Its first act was refusing to run** — and the refusal was correct:

> **`.env.development.local` points local dev at PRODUCTION.**
> `NEXT_PUBLIC_SUPABASE_URL` there is `wgpaaafseibcqagiiavt` — "Cv-Tailor
> tool", the production project — with its service-role key beside it. So
> `npm run dev` on this machine reads and writes the production database.
> Possibly a leftover from the 30 Jul key-rotation lockout. Nothing in this
> session wrote through it (only signed-out pages and 401s locally), but it
> is a standing footgun and its own task chip. Repointing it is Ose's call —
> it changes his local sessions and needs keys only he can copy.

Consequently the suite takes **explicit** credentials
(`INTEGRATION_SUPABASE_URL` / `INTEGRATION_SUPABASE_SERVICE_ROLE_KEY`) and
refuses anything that is not the staging ref — it will never inherit the
app's env, because the app's env is exactly what was wrong. Both gates
verified by running them.

**Not yet run green**: it needs the staging service key, which only Ose can
supply. Run command is in the file header.

---

## 📮 Applying — the bundle crosses the wall, atomically (16 Aug 2026)

The last unbuilt piece of the matching loop. Migration 19 (applied to
staging, structurally verified, behaviourally proven with a rolled-back
probe): `public.apply_matched_recommendation()` — ONE transaction in the
spirit of `purge_candidate()`, the single path by which a matched person
becomes a candidate. Claim first (the concurrency lock: a double-click aborts
whole, and the rollback erases the consent event too — a consent record for
an application that did not happen would itself be wrong), then consent event
with the manifest, candidate (`source='matched'`), identities + duplicate
detection, evidence (`origin='matched'`), score breakdown with a
recomputed-by-construction inputs_hash, audit.

Deliberate absences and divergences, each pinned by a test:
- **No `candidate_notices` row.** Art 13 at the moment of applying — the
  manifest IS the notice. (Probe: notices=0.)
- **No model call.** What they confirmed is what crosses.
- **No candidate limit.** MAX_CANDIDATES_PER_ROLE on this path would be
  auto-rejection by arithmetic.
- **Suppression is an audited override, not a block** — the person who once
  objected is choosing to apply.
- **Stale requirements refuse.** Live requirements drifted from the snapshot
  → 409, nothing shared; the recruiter's republish (which rescans) is the fix.

The route: GET `/api/found/[id]/apply` returns the manifest; POST executes
with an EMPTY body — the server recomputes the payload, so the sheet and the
share cannot be two different things. `/found` gained the consent sheet
("Send this to {agency}", never "Apply"), the shown-once rights link on
success, and APPLIED state. The recruiter's candidate list badges
`Matched · applied themselves`. Tailor-first remains disabled with its
reason — its own integration, next.

RPC probe on staging (all fixtures rolled back): CAN-01 minted, candidate=1,
evidence=2 origin matched, notices=0, consent=1 with manifest, state=applied,
duplicate apply REFUSED. Integration suite extended with the apply chapter
(fixture fix: `agencies.slug` is NOT NULL). 679 tests, build clean.

## 🕳 The invisible-bytes 409 — caught by hexdump, not by the debug toast (16 Aug 2026)

The "stale requirements" 409 that blocked the first real apply is fixed, and
the cause explains why three independent SQL recomputations kept "confirming"
a hash the runtime refused: **the two copies of the requirements hash differed
only in invisible bytes.** `scan-core.requirementsHash` — the one apply calls —
separated ref/weight/text with literal NUL (0x00) and joined entries on literal
SOH (0x01), raw control characters sitting inside its template strings. The
publisher's copy (`hashRequirements` in `lib/agency/matching.ts`) used ordinary
spaces and an empty join. Every editor, every diff, every Read of the two
functions rendered them character-for-character identical; only a hexdump told
them apart. So publish stored the space-version hash, apply recomputed the
NUL-version, and the freshness gate could never pass — while every SQL
emulation, naturally typed with visible spaces, reproduced the *stored* value
and pointed the finger at the runtime.

Found by running the real imported function over the real staging rows in one
process next to the inline algorithm (`fn.toString()` betrayed the `\0`s after
esbuild re-printed them as escapes) — the deployed debug toast was never
needed, and it turned out its `debug` payload was dropped at the lib boundary
anyway. The person's click was replaced by a hexdump.

The fix (680bc51): scan-core rewritten with real spaces — the canonical form
is the one the database already holds, so no stored hash moves; the
publisher's duplicate deleted in favour of importing the shared function (one
canonicalisation, structurally); the temporary 409 diagnostic stripped from
lib and route. Two guardrails so this stays dead: a pinned-digest test on
`requirementsHash` (its output lives in `published_roles` and `role_matching`;
changing the canonical form silently strands every live snapshot), and a new
source-scan test that fails the build on any raw control byte in `app/`,
`components/`, `lib/` or `supabase/` — a control character in source is either
mangling or an invisible behaviour difference, and both deserve a red build.
682 tests, build clean. Verified against ROL-2403: the fixed function over the
live rows now equals the stored `39c22a22…`. Ose's real apply is next.

## 🎭 Behind the 409, a second bug: the sheet that could never open (16 Aug 2026)

With the hash fixed, Ose clicked apply and *nothing happened* — no sheet, no
toast. Supabase edge logs showed why that "nothing" was new information: at
13:51:42 the manifest GET ran its full query sequence (recommendation →
snapshot → requirements → **then profiles/career_evidence/agencies**, the
triple that only fires after the hash gate passes — proof the fix was live and
the server returned a manifest), and no RPC ever followed. The click died in
the browser after a successful response.

Cause (6f50371): the consent sheet and the sent-confirmation panel were
rendered **inside the `!user` early return** — the signed-out branch, the one
place `manifest` can never be set. A signed-in user's click fetched the
manifest and had nowhere to show it. Both overlays now live in an `overlays`
fragment rendered by the signed-in return. The stale-409 had been masking this
one all along: every prior click failed at the gate before reaching the sheet,
so the sheet's absence was unobservable until the first bug died.

## ✅ The first real apply crossed the wall (16 Aug 2026, 14:22 UTC)

Ose applied to ROL-2403 from /found — the first real quiet-matching
application end to end, on his own data. Verified by effect in SQL, every
write the RPC promises: rec `state='applied'`; ONE consent event
`subject='application'` carrying the full manifest (evidenceMap included);
candidate **CAN-04** `source='matched'`; 12 evidence rows `origin='matched'`
(9 backed with his own verbatim quotes, 3 explicit MISSING — exactly what the
consent sheet showed); one score_breakdowns row; **zero candidate_notices**
(Art 13 at apply — the manifest is the notice); audit row
`created/candidate/CAN-04`. Rights link issued and saved.

Both human checks passed: the recruiter side shows CAN-04 with the
"Matched · applied themselves" badge (RLS Test Alpha → ROL-2403 → step 03),
and the rights doorway opens from the issued link. **The quiet-matching loop
has now been walked end to end by a human on real data** — opt-in → scan →
recommendation → consent sheet → apply → recruiter pipeline → rights.
Known nit: the consent sheet shows "name and email" as the email twice when
the profile has no full_name.

## ✂️ Tailor-first apply — the promised CV finally crosses (16 Aug 2026)

The 13 Aug decision said "applying shares the tailored CV + evidence map";
the first build sent the evidence-bank render as a stand-in. Now built and on
staging (e959b03), designed in Figma first ("Tailor-first apply — the changed
surfaces", page 03, signed off by Ose):

- **/found's band makes tailoring primary** (as frame 13:2 always drew it) and
  opens `/tailor?rec=…` in **role mode**: the JD is rendered server-side from
  the frozen snapshot (`renderSnapshotJd`, deterministic so re-runs hit the
  tailor cache free) and the paste box locks read-only — "tailored against
  the role as it found you" is true by construction, not by trusting a
  textarea. The tailor route ignores the client JD when a recommendation id
  rides the request. Exit role mode = ordinary free tailoring.
- **Migration 20** (applied to tailr-staging): `tailor_history_id` +
  `tailored_against_hash` on `role_recommendations`, `on delete set null`,
  deliberately NOT in the authenticated UPDATE column grant — the link is
  service-role-written by the tailor route with the user in the predicate,
  because RLS checks the recommendation's owner, not the target row's.
- **Apply sends the tailored CV** — the person's last-saved version, edits
  included — instead of the bank render, ONLY while the hash it was tailored
  against equals the snapshot's current hash. A republish with changed
  requirements silently retires it and the band honestly reverts to "Tailor
  my CV to this role". Ownership of the history row is re-proven at apply.
  Replace, never both (signed off). No model call at apply, unchanged.
- **The sheet names what crosses** ("Your tailored CV for this role — exactly
  as you last saved it"), so CONSENT_COPY_VERSION bumped to
  matching-2026-08-16.

697 tests (new: matching-tailor-first — brief determinism, the tailored flag's
hash guard, and source scans pinning the frozen-brief override, the
double-owned link write, replace-not-both, and the read-only brief route),
build clean.

**Walked by Ose same day, verified by effect.** He minted ROL-2411 (same BA
JD), published for matching, the scan recommended him (64.72), and the full
tailor-first path ran: role mode → tailor → band flipped → apply. SQL proof:
manifest `cvSource: "tailored"`, manifest sha256 = sha of his tailored CV
(6,457 chars) = sha of the `cv_text` now sitting in the agency pipeline as
CAN-01. The agency received exactly the document he last saved. 10 evidence
rows origin matched, one score row, zero notices. Also proof-by-use of the
match floor: ROL-2402 (Backend Payments) scanned his BA-shaped bank and
correctly recommended nothing.

## 🧹 Task chips cleared, and the consent sheet that was a modal in name only (16 Aug 2026)

**Local dev is off production.** `.env.development.local` is a symlink to
`~/.config/tailr/tailr.env`; it pointed at `wgpaaafseibcqagiiavt` (prod) with a
live prod service-role key in it. Repointed to tailr-staging and the service
key replaced with a loud placeholder. Verified by effect, not by reading the
file: the running dev server's client bundle carries the staging ref and
**zero** production references. **Ose still needs to rotate the production
service-role key** — it sat in a local dev file, so treat it as exposed. There
is no MCP tool for rotation; it is a dashboard action.

**`String(error)` swept out** (f9d6bf0): 85 call sites across 51 files now use
`errorMessage()`. Supabase errors are plain objects, so the old idiom rendered
them as "[object Object]" — the exact failure that hid a stale schema cache
from a recruiter. `app/api/hiring/me/route.ts` is deliberately untouched (its
field-limited logger exists because Postgres messages can quote a row value,
which on this schema can be an email). A guardrail test now fails the build on
the banned fallback, and it earned its keep immediately by catching three
stragglers the sweep's regex missed.

**web-design-guidelines pass on the consumer surfaces** (52581e4), verified in
a real browser rather than by reading. The one that mattered: both `/found`
dialogs declared `role="dialog" aria-modal="true"` while the page behind them
stayed tabbable, Escape did nothing, focus never entered, and closing dropped
focus to the top of the document. One `useDialog` hook (`lib/use-dialog.ts`)
now carries focus trap, Escape, focus restore, scroll lock and overscroll
containment for both — except that the sent-panel deliberately does **not**
dismiss on scrim click, because its rights link is shown once.

Also fixed: every control in the tailor workspace has a real `<label>` (the JD
box's only accessible name was a placeholder, which role mode then hid);
focus rings replacing bare `focus:outline-none`; 16px inputs on mobile so iOS
stops zooming; 44px hit areas on the consent switch, Exit role mode and Fetch;
an `<h2>` lifted out of a card `<button>` where it folded into the button's
accessible name; long emails/agency names wrap; clipboard copy reports success
or failure instead of silently no-opping.

**Consent-record dates now render in UTC** via `lib/format-date.ts`. A consent
stamped at 23:40 UTC displayed a different day depending on where it was read
— from the same row, on the surface whose entire purpose is answering "when
did I agree, and to what?".

**Lesson (in the skill):** Turbopack served a stale `globals.css` through an
HMR reload, a `touch`, a server restart and `rm -rf .next/cache`. Only
`rm -rf .next` fixed it, and the chunk name and byte count were identical
throughout — verify CSS by curling the chunk, never by reading the file.

700 tests, build clean.

## 🌗 Light/dark on the agency surface — a mode, not a screen (17 Aug 2026)

Ose: the dashboard is too dark, and no cream dashboard either. We looked at
two re-themed variants in Figma (dim graphite at #2f2a26 and a stronger lift
at #3b352f, both on page 01 beside the original) plus a type pass moving 32
chrome labels off Geist Mono. He took neither — **"just implement a
light/dark mode"** — so the variants stay in Figma as a record and the mono
pass is dropped.

The mechanism was already half-built: the base `.ag-app` tokens ARE a light
theme, and the `:has(.agd-main)` block was a complete dark one. So this was a
scoping change, not a new palette. Dark is now driven by `data-ag-theme` on
`<html>` (next-themes, written pre-paint — no flash), with a light / system /
dark control fixed to the shell, defaulting to system.

**Scoped to `.ag-themed`, which /portal and /rights deliberately lack.** A
candidate opening a rights link has never touched the toggle and must not
inherit a recruiter's preference. Verified in the browser: with the attribute
set to dark, the doorway still resolves light tokens and the control does not
render there.

The control lives in the **layout**, not in the ten pages that each hand-roll
a sidebar — the same duplication that lost step 06 for four days.

**Widening dark from one screen to all of them exposed three latent bugs**,
every one invisible while the dashboard was the only dark surface:
`--ag-coral-text` and `--ag-warn-mark` had **no dark values at all** (both are
deliberately dark-on-light hues, so the dossier provenance ramp and the
round-delta lanes would have rendered muddy on the dark ground), and
`--ag-sage` **never existed**, so `var(--ag-sage, #5d6e50)` silently resolved
to its hardcoded fallback forever. Eight hardcoded hexes moved onto tokens.

Guardrail (`agency-theme-tokens.test.ts`) fails the build if a colour token
lacks a dark value, if an agency component hardcodes a hex, or if it names a
token the stylesheet does not define. `suppressHydrationWarning` added to
`<html>` per next-themes' documented requirement.

705 tests, build clean. **Not yet seen authenticated:** the workflow screens
in dark are token-correct and hardcode-free, but no signed-in human has looked
at them — that wants a pass through /agencies in dark.

## 🎙 Interview capture, part 1: the bucket and the way in (17 Aug 2026)

Built **behind the gate**, against synthetic audio. Nothing here may point at
a real candidate until the lawyer has read `CONSENT-COPY-DRAFT` §2/§3 and the
DPIA is done — the point is that the day the gate clears is a day something is
switched on, not started.

**Migration 21 — `agency-recordings`** (applied to tailr-staging): private,
audio only, 200MB, and with **no storage policies at all**. `storage.objects`
has RLS on, so `authenticated` can neither read, write nor list it. Every byte
moves through a service-role signed URL minted by a route that has already
checked membership, writer role and capture consent — the audit-coupling rule
applied to a blob: if the UI can reach it directly, the check can be skipped.

**Audio only, deliberately.** Conference tools export video, and video of a
candidate's face is a materially larger privacy footprint than their voice —
indefensible for a feature whose entire argument is verbatim quotes mapped to
requirements with no inference about the person. A recruiter with an mp4
extracts the audio; the friction is the point. *(Flagged for Ose: this is a
product decision, reversible by widening the bucket's mime list.)*

**Upload is two steps**, because tens of megabytes do not fit through a
serverless route body: `POST` mints a short-lived ticket and writes nothing,
the browser PUTs straight to storage, `PUT` confirms. The artifact row is
written **only after the blob is proven present** — a row pointing at nothing
would put a phantom in the deletion sweep's sights, and that sweep's silence
is a promise being kept.

**THE gate is `capture_consent_status = 'granted'`**, applied through one
shared function so mint and confirm cannot drift. A recruiter cannot grant it
on a candidate's behalf: `recordDecision` takes a raw token and nothing else.

**A latent bug this activated, now fixed:** `recordDebrief`'s update filtered
on `kind='debrief'`, so against a transcript artifact it matched no rows,
changed nothing, and still returned success. Unreachable until transcripts
could exist. A recorded round now refuses a debrief outright.

**Drilled on staging, rolled back:** unverified audio is invisible to the
sweep (0), verified audio is claimed by it (1), and
`artifact_recording_iff_transcript` holds. 721 tests, build clean.

**Next in this chain:** transcription (provider, async job, verify → the
existing sweep deletes the audio on its own), then per-round enrichment
(transcript → evidence, `origin='round'`, rescore) — the part that turns the
dossier from two layers into five. Still unbuilt, still gated. No UI for
upload yet either: the route exists, the control does not.

## 📝 Interview capture, part 2: transcription (17 Aug 2026)

Still behind the gate. **Migration 22** reuses `agency.ingestion_jobs` — the
queue already carrying jd_parse, cv_parse, score and match_scan — rather than
growing a second job system with its own retry semantics to get subtly wrong.
It gains `round_id`, because candidate_id + role_id cannot say *which*
interview when a candidate sits in several rounds. A partial unique index
allows one live transcribe job per round.

**NO REAL VENDOR IS WIRED IN, and that is the design.** Sending a candidate's
voice to a third party makes that party a **sub-processor** — a decision for
Ose and the lawyer, named in the DPA, not one this module gets to make. So
`TranscriptionProvider` is an interface with a synthetic implementation, and
an unrecognised `TRANSCRIPTION_PROVIDER` **throws** rather than falling back,
because the failure mode of guessing here is audio leaving the building
unannounced. The whole pipeline is built and drillable today; the day a vendor
is named it is one adapter.

**Diarization is not optional**, and it is a fairness property, not a feature:
only the CANDIDATE's words may become the candidate's evidence. Attributing an
interviewer's question ("so you led the migration?") to the candidate would be
a fairness bug wearing a data-modelling costume. Any vendor that cannot return
speaker-labelled segments is not a candidate vendor.

**Which speaker IS the candidate is a human's answer.** Diarization returns
numbers; picking one by longest-talker would be inference about a person by
the back door. So verification is not a rubber stamp — a recruiter confirms
the transcript reads correctly AND names the candidate's speaker, and that
single act stamps `verified_at`, which is exactly what releases the audio to
the deletion sweep. **"The recording is deleted once the transcript is
checked" and the act of checking it are deliberately the same event.**
Transcribing never stamps it, and a failed run leaves the audio alone —
deleting on failure would destroy the only copy of something the candidate
agreed to have transcribed once.

Drilled on staging, rolled back: a second live job per round is refused
(`unique_violation`); **0 sweepable after transcription, 1 after a human
verifies**. 738 tests, build clean.

**Left in this chain:** per-round enrichment (transcript → evidence rows,
`origin='round'`, rescore) — the part that turns the dossier from two layers
into five, and the one that has to honour `evidence_quote_iff_present` and the
withdrawal cascade. Plus: still no UI anywhere for upload, transcribe or
verify — three routes, no controls. And a vendor still has to be chosen.

## 🎛 Interview capture, part 3: the panel (17 Aug 2026)

Built to Figma **"Recruiter · Interview capture — the five states"** (page 02,
signed off). One panel per round on `/agencies/roles/[roleId]/interviews`,
except cancelled rounds. `GET .../capture` resolves which state a round is in
**server-side**, so one place decides "is this transcribed yet" instead of
every renderer inferring it from nullable columns — and it returns neither the
recording path nor the transcript text, because the path is not the UI's
business and the transcript is read through the dossier as quotes mapped to
requirements, never as a raw tape.

Two decisions from the frame, both kept:

1. **Without consent there is no upload control — absent, not disabled.** A
   greyed-out button beside "they have not agreed" invites the recruiter to
   wonder how to enable it; absence says the question is not theirs. A
   deliberate departure from the Fill-from-transcript precedent, which is
   about features *we* have not built rather than a decision someone else
   has made.
2. **Naming the speaker IS the verification, and verification is what deletes
   the audio.** One click, and the copy says so before it happens.

**Transcription now runs on the response** via `after()`, with cron as the
backstop — the same shape publish uses for match scans. The job row is written
before the response returns, and `runTranscription` only acts on a job still
`queued`, so the two runners cannot transcribe the same audio twice. Without
this the walk was unwalkable: a queued job would sit until 03:30.

**Test lesson, third time paid:** source-scan assertions must strip comments.
"never a path or a byte of content" contains the word `path`; the scan found
its own documentation and failed. Same trap hit the "no tone/sentiment" and
"verified_at" assertions. `codeOnly()` now strips comments before scanning.

738 tests, build clean.

### ⚠ The walk is blocked, and deliberately not shortcut

All three rounds on ROL-2401 are `completed`, hold a **debrief** artifact, and
sit at `capture_consent_status = 'pending'` — so every one renders state 01 and
cannot progress (a debriefed round cannot take audio: one artifact per round,
and a debrief means "this was not recorded"). There are also **no free
availability slots** left on that role.

So capture needs a **fresh round**, and consent must come from the candidate's
own click on `/consent/{token}`. Granting it by SQL would fake the single thing
this feature exists to protect, so it has not been done. The path is: offer
availability as the HM → book a round as the recruiter → "Ask about recording"
→ open the returned consent link and grant → the panel goes live. That is also
the recruiter-loop walk-through outstanding since 14 Aug.

## 📥 Intake simplified: the brief carries the JD (20 Aug 2026)

Ose's call, after two rounds of confirm-loop design: **too complex**. The
client-confirmation flow (HM re-weighting screen + recruiter four-state card,
designed 17 Aug) is **parked, not built** — both frames renamed PARKED in
Figma as a record. What shipped instead (3620985) is one hop:

**The hiring manager pastes the JD with the brief → accepting mints the role
with that JD already in intake → the recruiter parses.** Nobody retypes a
document that already exists.

- Migration 23: `role_briefs.jd_raw` (applied to tailr-staging).
- Brief form gains an optional JD box; hint says the fields below add what
  the JD leaves out. `composeJdRaw` leads with the pasted document,
  unlabelled — it IS the document — with the structured fields following as
  parser context.
- Inbox rows say "JD attached — accepting carries it into intake" (presence
  only; the text rides into the role, never the list).
- Intake shows provenance when the JD came from the brief, and a "Use the JD
  from the client's brief" button when the box has drifted — the way back to
  the client's exact text. RLS verified live (role_briefs SELECT + membership
  policy), not assumed.

**Fixed in passing:** `saveIntake` destructured stale state — a save fired in
the same tick as a `patchRole` stored one JD while showing another. The fix
grew the signature, and TypeScript then caught seven blur handlers that would
have fed FocusEvents in as overrides.

741 tests, build clean.

## 🧾 The brief states the process; the recruiter records the facts (20 Aug 2026)

Second half of the intake refinement (9ae8433, migration 24 applied):

**The brief now carries the client's process** — expected interview rounds
(1–6, toggleable pick) and "when do you want someone in seat", in their words.
Accept copies both onto the role, and the interviews screen shows them where
booking happens, framed as *their plan, not a gate*: round numbers stay
derived from real rounds, nothing enforces the plan, the recruiter owns the
process (§5.5). Role requirements were already on the brief (must-haves /
nice-to-haves) and ride the parse via composeJdRaw.

**Right-to-work capture** — `agency.candidate_compliance`, its own table
rather than columns on candidates, because candidates carries a table-level
authenticated UPDATE grant and "I verified this person's right to work" must
not be writable without its audit row. Zero authenticated write grants
(verified by query); the service-role route writes row + audit in one
operation. The card sits on candidate detail with the AUDIT LOGGED pill.

Three lines held, each pinned by a test:
- **Statuses are facts** — unverified / verified / needs_sponsorship, and
  deliberately no `not_eligible`: that is a conclusion about a person. A
  guardrail scans every agency source for `rtw_status` ever filtering a list.
- **A checked status requires a note saying how** (share code + date) — the
  note is the assertion, the status its summary. The audit row records
  `has_note`, never the note's content.
- **No document storage.** Identity documents are their own compliance
  surface with their own retention rules.

Test lesson, now four times paid: **source scans must strip comments** —
the migration documenting "deliberately no not_eligible" failed its own scan.
748 tests, build clean.

## 💷 Placements — the event the business is paid for (20 Aug 2026)

Built (785036c, migration 25 applied). The loop ended at decision →
references → handover with **no record of who got the job**, so fill rate,
time-to-fill, fee value and rebate exposure were all uncomputable from the
product's own data.

`agency.placements`, one row per (role, candidate) — a role may fill several
seats, a candidate is placed on it once, and the unique index is the whole
mechanism against a double-recorded fee. Fee lives on the placement rather
than the client, because it is agreed per placement even where terms are
standing.

- **Fall-off is first class** and refuses to save without a reason. The most
  expensive thing that happens to an agency should teach it something.
- **The rebate window is derived**, never stored — `start_date +
  rebate_weeks` — so a corrected start date cannot strand a stale window.
  Tested on values: 1 Sep + 12 weeks = 24 Nov, open before, closed after.
- **Timestamps stamp once on arrival.** Re-saving an accepted placement does
  not move the day it was accepted.
- **Status is an outcome, never a judgement.** A scan proves no source
  filters or ranks on `declined` — the same rule as `rtw_status` and client
  declines.
- **Recording a placement never closes the role.** Closing starts the
  retention clock and stays deliberate; a role can also place more than one
  person, so auto-closing would be wrong as often as right.

Audit-coupled like `candidate_compliance`: no authenticated write grants
(verified by query), service-role route, audit row in the same operation.
Money and dates ARE in the audit trail deliberately — a fee is the agency's
own commercial fact, unlike a compliance note which is the candidate's.

**Left open beside it:** terms of business still have no home, because there
is no clients table — only `client_contacts`, a person with a company string.
Fee defaults there would model a company on a person row. Needs a decision.

759 tests, build clean.

## 🔌 The interview tidy, client and candidate side (22 Aug 2026)

The recruiter half landed in 655ad76. This is the other two.

**The hiring manager's write-up gate did not survive a reload.** `RoundActions`
held `written` in component state and `HiringRound` carried no artifact field,
so a client who saved their write-up and came back later got an empty box —
and no route to their decision without writing a second one. The gate that
enforces "no artifact, no progression" only worked while the tab stayed open.

The fix adds `has_debrief` to the payload, and the interesting part is how
narrow it had to be. `round_artifacts.kind` is `('transcript','debrief')`, and
a transcript exists **only where the candidate consented to a recording** — so
a general `has_artifact` flag would have told the client what the candidate
chose, which is precisely what the consent copy promises never happens. It is
pinned to `kind = 'debrief'`, and a new guardrail scans `getHiringDashboard`
for that `eq()`. The scan was **mutation-tested**: remove the filter and it
fails. The cost is that a recorded round with no debrief still asks the client
to write one up — the right price.

Also on `/hiring`: decisions were rendering as raw machine values ("advance")
in the client's own pill; a decided round collapsed to that pill and the record
it rested on vanished; rounds rendered flat, giving a decision that is holding
up five people the same weight as finished history; and **"Offer times" posted
silently to `links[0]`**, so a person with two recruiters offered their diary to
whichever sorted first. Ranked now, named now, and it asks when there is a real
choice.

**The consent email's buttons did nothing.** The ask sends `?a=yes` / `?a=no`
and the page never read the parameter — while its own header comment claimed it
did. Same class of defect as the amber note 655ad76 just corrected: code
documenting behaviour it does not have. A candidate who pressed "Record it" in
their inbox landed on an untouched screen with no sign the click registered.

It is now acknowledged in words — *"You pressed record it. Nothing has been
saved yet."* — and the choice is scrolled into view. It sets an `intent`, never
the radio: a link in an email is followed by prefetchers, corporate scanners and
spam filters, so `?a=yes` reaching the consent record would let a link scanner
consent to recording someone's interview. `lib/agency/consent-intent.ts` keeps
`Intent` and the decision vocabulary in separate types.

**A guardrail that could not fail, caught.** The first version of that test
asserted no `setChoice` call mentioned "intent" or "search". A deliberate
mutation walked through it by naming the variable `i`. Rewritten structurally —
`setChoice` exists exactly twice, takes a string **literal**, and each call is
the whole body of a radio's `onChange` — and re-mutated twice to prove it fails.
**A guard that only catches the careless version of a mistake is decoration.**

**What was deliberately NOT done.** The plan called for moving the choice above
the explanation, on the grounds that the decision sits below five paragraphs.
`CONSENT-COPY-DRAFT.md` §3 fixes that order ("the four short paragraphs above,
verbatim"), §2/§3 are awaiting legal review, and reading before choosing is what
makes the consent informed. Dropped, and the reason is now in the file so the
next person does not re-tidy it.

Focus moves to the heading when an answer saves — across a full tree swap a live
region is announced only as reliably as the browser feels like.

768 tests, build clean. **Not browser-verified in its signed-in states**: the
local service-role key is a placeholder, so `/hiring` and a live `/consent`
token cannot be reached from this machine. Pages render, CSS confirmed in the
served chunk by curl rather than by reading the file.

---

---

---

---

---

---

---

---

---

## 🚶 The walk-through, and the seven things it found (22 Aug 2026, evening)

**The standing "human walk-through has never been done" gap had a MECHANICAL
cause, not a scheduling one.** `SUPABASE_SERVICE_ROLE_KEY` in
`~/.config/tailr/tailr.env` had been the literal string `SET_ME_…` since 25
Jul, so `generateLink` answered `Invalid API key`, no magic link was ever
minted, and **nobody could sign in to staging at all**. Four weeks of "we must
do the walk-through" was four weeks of an unfillable placeholder. Ose pasted
the real staging service_role key; `POST /api/auth/request-otp` now answers
200 and a real email arrives.

The lesson worth keeping: when a task sits on an open list for a month, check
whether it is *blocked* before assuming it is *unscheduled*.

**Found and fixed in the same session:**

1. **No sign out, anywhere.** `signOut()` existed and was correct — it clears
   the Supabase session AND the httpOnly agency cookie, with a comment
   explaining the shared-desk reason — but nothing in `/agencies` or
   `/hiring` ever called it. The only exit was clearing cookies by hand.
   One control on all 11 agency screens and the HM dashboard; guarded so a
   new screen with a rail fails until it has one.
2. **No candidates screen.** The sidebar counted candidates from the first
   build and the count was never a route, so a person was reachable only
   through the role they were on. New table at `/agencies/candidates`:
   rejected people are LISTED not hidden, decision is never a rank, and
   compliance columns are deliberately absent (a compliance column in a
   scannable list is one sort from being a filter on people).
3. **"Dashboard" and "Today" were one destination named twice.** The nav item
   routed to the dashboard; the section anchor scrolled to the top of the same
   page. Today is gone, and the rule is documented in the nav component.
4. **Add-a-client did not exist on the clients screen.** Contact creation
   lived only inside a role's submission step, so a new agency could not add
   its first client without opening a role. Added — and adding still does not
   grant access; the invite stays a separate audited act.
5. **No way to remove a candidate added in error.** Now a real erasure through
   `purge_candidate` with reason `added_in_error` — NOT `erasure_request`,
   which would also write a suppression and blacklist the person for the
   recruiter's mistake. Refused once a notice has been sent.
6. **The sign-in copy lied.** Both surfaces said "6-digit code" while the
   input took 8 and the mail sent 8 — flagged on 14 Aug, still wrong. Copy now
   names no number; a test fails if anyone reasserts one.
7. **Two defects the candidate cap of 10 was HIDING**, found while costing a
   raise to 50: closure mail had no batch, no spacing and no 429 handling
   (the notice cron already batches at 50 for exactly this reason), and
   `sendEmail` treated a rate-limit as a permanent failure. Both fixed —
   closure batches at 50, paces, never stamps the deferred, and the close
   screen says "N still to go" rather than quietly reporting a smaller number.

**Raising MAX_CANDIDATES_PER_ROLE to 50 is now safe from the mail side.** Not
yet done. The remaining risk is the submission route: a sequential rescore
loop with three queries per candidate against `maxDuration = 60`. Load-test a
full shortlist before raising it.

**Open bug, diagnosed not fixed — the apply path uses a stale CV.** Two
mechanisms, and Ose has not yet confirmed which he hit:
(a) `resizable-panels.tsx` restores the CV from localStorage in an effect with
empty deps, so its `!cvText` guard reads the first render's closure, while the
persist is debounced 800ms — a remount inside that window restores the OLD CV
under the NEW filename; and (b) applying uses
`role_recommendations.tailor_history_id`, a pointer to the last TAILOR RUN, so
swapping the CV without re-tailoring sends the old document while `/found`
still shows the role as tailored. The fix for (b) is to drop the pointer when
the CV in hand no longer matches what was tailored, so `/found` honestly
reverts to "Tailor my CV".

**Also:** `ose@lean-frame.com` added to staging `beta_access` — Career Path
and Career Arc are gated by `isCareerPathBeta()` and that address was simply
not on the list. Staging only; production has its own table.


---

## ✅ 22 Aug wrap: the local production build passes, and everything is review-ready

**`npm run build` succeeds on this machine for the first time** — 89/89 pages,
production mode. The fix was the diagnosis from this morning applied: a
`.env.production.local` symlink to `~/.config/tailr/tailr.env`, because
`next build` never loads `.env.development.local`. Gitignored, reversible,
and it means the whole day's work is verified to compile in production mode,
not just dev.

Housekeeping so nothing lies: every Figma frame built today now says BUILT in
its eyebrow or name (booking 201:3, right-to-represent 209:2, JD upload 204:2,
role owner 208:2, notification preferences 194:2, and RTW 181:2 marked signed
off). The `tailr-b2b` skill's START HERE — the authoritative handoff — is
rewritten from its stale 14 Aug state to today's, including the two standing
decisions: B2B gets its own separate domain, and there is NO port into
consumer production, ever.

**The review queue — resolved same day:** the two amber templates
(booking_answered, closure) and the non-compete were BOTH approved by Ose on
22 Aug. The templates page is all-green and is now the reference for what
sends; the draft became `docs/NON-COMPETE.md`, approved as written — where it
lives publicly (marketing page / onboarding) stays Ose's call and is new UI
when he wants it, and a lawyer pass before public web use remains advisable
at his discretion. What remains is only the standing gates — lawyer + DPIA on
capture, and the human walk-through that has still never happened. Signed-in browser states remain
the one unverified surface: magic-link auth, which an agent cannot complete.


---

## 🖊 Right-to-represent framed + the non-compete drafted (22 Aug 2026)

The last two 20 Aug gaps, both sign-off-gated deliverables rather than code.

**Right-to-represent** — frame drawn, no code, per the rule:
[`Candidate · Right to represent`](https://www.figma.com/design/AWRRbEOX6rLsltutFDL3zs/Tailr-%E2%80%94-Hiring-Manager-Concept?node-id=209-2)
on page `05 · Candidate doorways`. A candidate who APPLIED consented
explicitly (the manifest is the record); an UPLOADED candidate never agreed to
anything — the agency notices them (Art 14) and represents them anyway. When
two agencies claim one placement, the one holding the candidate's dated
agreement wins the contingent fee.

The shape it proposes, for argument at sign-off: the ask lives on the RIGHTS
doorway the notice email already links to (no new token, no new email);
agreement is per role, never blanket; **unanswered is not yes** — an
unanswered candidate is visible on the submission screen as not-yet-agreed,
and including them in a client submission carries a loud, audited,
per-submission override rather than a block. Decline is a dated fact, not a
deletion; a yes is withdrawable from the same page, and withdrawal stops
future submissions without unsending past ones. Never filters or ranks on
the answer.

**Non-compete commitment** — `docs/NON-COMPETE-DRAFT.md`, drafted under one
rule: every sentence checkable against the codebase today. Six claims, each
naming its mechanism (schema separation, candidate-side matching, the apply
transaction, host-only cookies) — and claim 5 states the unflattering truth
plainly: one database, schema-separated, and physically separate storage is a
thing to price rather than promise. NOT PUBLISHED; it is a public promise, so
it waits for Ose and ideally the same lawyer session as the consent copy.

**Right-to-represent: approved and BUILT (22 Aug, evening).** Migration 34 on
staging, verified by effect: 3 matched candidates backfilled `agreed` with
`apply-manifest` as the copy version — the manifest they confirmed IS their
agreement, dated at application — 16 uploaded candidates stay `unanswered`,
and the check constraint refuses anything off the list.

The ask lives on the rights doorway, per the frame: unanswered gets the
question, agreed shows the standing answer with withdrawal (which "stops
future submissions and does not unsend past ones" — the page says exactly
that), declined shows "that stands" with a change-my-mind. Only while the
role is open. The Art 14 notice now points at it. `'withdrawn'` is distinct
from `'declined'` in the schema on purpose: a revoked yes and a plain no are
different facts, and the audit trail says which happened.

**The submission gate** (`checkRepresentGate`, one place): declined/withdrawn
REFUSE outright — the candidate answered and a recruiter cannot answer over
them, there is no override. Unanswered returns a 409 naming refs; the screen
renders a loud confirm ("Send anyway — recorded against my name") and the
override is audited server-side with the refs. Answered-no wins over
unanswered when both are present.

**Two guardrails found wanting while building this.** The never-filters scan
copied from compliance uses `[^)]*` after `.filter(` — and an arrow
parameter's own closing paren (`.filter((r) => r.represent_status…)`) ends
that scan before the column name is ever reached. The probe mutant sailed
through. Fixed to `[^\n]*` in BOTH the new represent guardrail and the
existing compliance one, each verified by a probe file that now reddens it —
the compliance guardrail had been passing with the same blind spot since it
was written.

880 tests. Mutations caught: withdrawn collapsed into declined, override
extended over an answered no, override audit dropped, and the guardrail
probe.

**The 20 Aug gap list, final:** notifications ✅ · candidate booking ✅ ·
right-to-represent ✅ · closing the loop ✅ · role ownership ✅ · non-compete
(drafted, awaiting sign-off — the one remaining item, and it is copy).


---

## 🕊 Closing the loop: a closed role tells its candidates (22 Aug 2026)

The 20 Aug gap named as ghosting: "nothing tells the other four people a role
was filled — which a product arguing for candidate dignity should not
facilitate." Now closing a role emails the candidates who were in the process,
and the close response tells the recruiter how many were told.

**WHO is the decision that carries it: only people the loop was OPENED with.**
Their considered-notice was sent, or they were interviewed. A candidate whose
notice was suppressed has never heard from Tailr about this role, and a
closure email would be the FIRST contact — worse than none. The placed
candidate is excluded (their news arrived differently), as is anyone holding a
live offer; a declined or fallen-through placement puts the person back in the
set, because the role ended for them too.

**WHAT it says:** the role ended, no reasons, no winner, no
encouragement-shaped padding — and the one genuinely useful thing: their
deletion date. The considered-notice promised "if nothing comes of this role,
your data is deleted after N days"; this email is that promise being kept out
loud, with the rights link when a token exists.

**Mechanics.** Migration 33: one column, `candidates.closure_notified_at` —
not a table, because candidate_notices is the Art 14 machinery with its own
cron, and closure fires once at close. The stamp is the idempotency: close,
reopen, close again emails nobody twice, and a FAILED send is deliberately
not stamped so a re-close retries it. Suppression is re-checked at send time
(an objection recorded after the interview wins). Every skip is audited.
Hooked into the status→closed transition in the role PATCH, awaited so the
UI can report the count, guarded so a mail failure cannot make the close
look failed.

**Template needs sign-off** — added to the templates artifact with an amber
badge, alongside booking_answered which also postdates the original sign-off.

860 tests. Mutations caught: eligibility dropped (everyone emailed), failure
stamped anyway (burying the retry), live placements not excluded.


---

## 👤 Roles get an owner (22 Aug 2026)

The 20 Aug gap: "members exist, roles have no owner, and real desks are
commission-driven." Migration 32 adds `job_roles.owner_id`, backfilled from
`created_by` — the guess the product was already making, now explicit.
Verified on staging: 11 of 13 roles backfilled, the 2 with null `created_by`
correctly left to the owners fallback.

**Reassignment is audit-coupled** (`owner_changed`, with the before value):
moving a role between desks is a commission event someone will ask about
later. The new owner must be an active, non-viewer member — a viewer-owned
role is a desk nobody can work. `setRoleOwner` lives in its own module
(`role-owner.ts`), because a function inside db.ts calls the module's own
`agencyAdmin` binding and no test mock can reach it — the same reason consent
and briefs are their own files.

**Notifications now resolve to the owner first**, `created_by` dropping to the
fallback it always was. The role screen's Active-role block gains an OWNER
select (viewers see the name); Figma `AMENDMENT 22 Aug · Role owner` (208:2).

Two things the tests caught: reading the before-value off the row object
AFTER the update (a use-after-update the detached Supabase client happens to
mask), and a fixture that forgot the agency owner is also a member. One noted
follow-up: authenticated holds table-wide UPDATE on job_roles by design, so a
crafted client could write owner_id unaudited — narrowing that means dropping
the table-wide grant for an explicit column list (migration 15's lesson), not
a column-level REVOKE, which is a silent no-op.

851 tests. Mutations caught: membership check dropped, audit dropped.


---

## 📎 The brief takes a JD file — and a silent truncation bug it uncovered (22 Aug 2026)

Asked for by Ose: the hiring manager should be able to upload the job
description, not only paste it.

**It was an asymmetry, not a missing feature.** A recruiter has had three ways
to supply a JD since intake was built — paste, upload a file, or hand over a
link (`parse/route.ts`: "upload beats link beats stored paste"). The hiring
manager, who is the person actually holding the document, could only paste.
Most JDs live as a .docx in somebody's drive, so the one person with the file
was the one asked to retype it.

**The bug found on the way in, which is the more valuable half.** The server
caps `jd_raw` at 30,000 characters and says why in a comment — "a full job
description, not a form field". The FORM kept its own copy of the constants and
applied its 4,000 general field cap to every box except the title. So a pasted
JD was cut at 4,000 characters **in the browser**, before the server ever saw
it, with no warning and no visible boundary. Typical JDs run three to eight
thousand characters, so this was quietly losing the end of real briefs —
usually the requirements at the bottom, which is precisely what the recruiter
then parses.

**A test already guarded this and did not catch it**, because it asserted the
server constant only. That is the shape of the whole thing: the cap was correct
everywhere it was tested and wrong where it was not.

Both sides now import `lib/agency/brief-limits.ts` (no server imports, same
reason `settings-limits.ts` exists), and `brief-limits.test.ts` fails if either
end redeclares a cap or stops special-casing the JD.

**The upload itself.** `POST /api/hiring/briefs/extract` takes a PDF, DOCX or
TXT up to 10 MB, extracts the text with the extractor the recruiter side
already uses, and returns it. **The file is never stored** — read in memory,
converted, dropped — so there is no bucket, no retention question and nothing
extra to delete when the role closes. Only the text is kept, in the same
`jd_raw` column a paste already fills, so there is no schema change and no new
path through the product.

The extracted text **fills the textarea rather than submitting**, so what gets
sent is always something the hiring manager has seen and can correct. A scanned
PDF with no text layer says so specifically rather than "could not read the
file". The control is a real `<input type="file">` with its label styled as the
button, and `:focus-within` puts a visible ring on that label — without it a
keyboard user tabs onto a control they cannot see.

**Figma:** [`AMENDMENT 22 Aug · JD upload`](https://www.figma.com/design/AWRRbEOX6rLsltutFDL3zs/Tailr-%E2%80%94-Hiring-Manager-Concept?node-id=204-2)
on page `01 · Hiring manager`, following the format of the 20 Aug JD field
amendment rather than redrawing the brief screen.

823 tests. Not browser-verified in its signed-in state: `/hiring/briefs/new`
serves 200 and the extract route refuses unauthenticated callers with 401 (not
500), and the new CSS is in the served bundle, but the upload has not been
exercised through a real session.


---

## 📅 Candidate-side booking — frame drawn, awaiting sign-off (22 Aug 2026)

Next in the 20 Aug gap list after notifications. Today `scheduleRound()` writes
the round and its audit row and **tells the candidate nothing** — no `.ics`
exists anywhere in the codebase, and `sendEmail` has no attachment support. The
recruiter books a time off the client's diary and the candidate finds out by
phone, text, or not at all. Tailr holds the round and tells the one person
whose day it is least.

**Frame:** [`Candidate · Interview invitation — the booking doorway`](https://www.figma.com/design/AWRRbEOX6rLsltutFDL3zs/Tailr-%E2%80%94-Hiring-Manager-Concept?node-id=201-3)
on a **new page, `05 · Candidate doorways`** — because Tailr has four live
candidate- and referee-facing doorways (consent, rights, reference, portal) and
until now **not one of them had a frame**. They were built from the copy
outward, which is why they read well and look like nothing in particular.

**The design decision that shaped it.** The recruiter keeps picking the time.
The existing `Recruiter · Book an interview` frame promises that booking takes
the slot off the client's board and cancelling gives it back — so offering the
candidate a menu would mean holding three of the client's windows hostage while
somebody thinks about it. The candidate therefore gets **confirm or decline a
booked time**, and declining returns the slot, which is the mirror of the
promise already made to the client.

**Two departures worth arguing about at sign-off:**

- **It names the client company.** The data-protection notice deliberately does
  not (`noticeHtml` says so in its own comment). You cannot ask somebody to give
  up a morning without telling them who they are meeting, so this is a
  considered exception rather than an oversight — but it IS an exception.
- **The joining link is withheld until confirmation.** A live meeting URL
  sitting in an unconfirmed inbox is a call somebody can walk into unannounced.

**And one thing it refuses:** declining asks for no reason and offers no
free-text box. A candidate explaining a hospital appointment to their
recruiter's software is a worse product than one that simply asks when suits.

**Approved and built (22 Aug).** Migrations 30 and 31, both applied to
`tailr-staging`.

**Migration 30** adds `booking_token_hash` (SHA-256, never in the clear, beside
`consent_token_hash`), plus `candidate_response` and `candidate_responded_at`.
`candidate_response` is deliberately its OWN column rather than a `status`
value, so the trail can tell "they said no to Thursday" from "we called it
off" — and so nothing can read a decline as leaving the role. Verified by
effect: columns present, default `pending` (nobody agreed by omission), the
list closed, `withdrawn` refused, token index present.

**Declining releases the slot in the same write that cancels the round.**
`slot_id` is cleared because the index preventing double-booking is
`(slot_id) WHERE slot_id IS NOT NULL` and is status-agnostic — a cancelled
round keeping its `slot_id` holds that client window forever, which
`setRoundStatus()` documents because it has already happened once. The token is
spent at the same time so a declined link cannot be replayed.

**`lib/ics.ts`** is hand-rolled, and the tests are about the parts that break
clients rather than the happy path: CRLF everywhere (Outlook silently ignores
bare newlines rather than complaining), folding at 75 **octets** without
splitting a multi-byte character, TEXT escaping, and `METHOD:PUBLISH` rather
than `REQUEST` — an email client's Decline button cannot give the client's slot
back, and a candidate whose "no" went nowhere is worse than no button.
`sendEmail` gained attachment support for it.

**The recruiter is told** via a new `booking_answered` notification, because
otherwise this rebuilds the exact polling problem notifications were added to
fix two hours earlier. Adding that kind was a controlled operation, as designed:
TypeScript refused the union, the classification test refused an unclassified
kind, and the constraint test refused the missing migration. Migration 31
rebuilds the `event_kind` list from the complete deployed set.

**One flaw found in my own test while doing it.** The constraint test named
migration 29's file directly, so it would have kept asserting against a stale
list the moment the constraint moved — exactly the trap
`audit-entity-types.test.ts` was written to close. It now finds the NEWEST
migration defining the list.

Three behaviours mutation-tested: keeping the slot on decline, exposing the
joining link before confirmation, and dropping the recruiter notification each
redden a test.

844 tests. **Not verified through a real session** — `/booking/<token>` serves
200 and the API returns the generic 404 for an unknown token, but no invitation
has been sent or answered end to end.


---

## 🌐 The agencies host, documented and configured (22 Aug 2026)

**Decision: stay on a subdomain — `agencies.gettailr.com`** — which is what
`lib/site-url.ts` already defaulted to.

**The code was already done.** `proxy.ts` routes all three hosts,
`site-url.ts` has `getBusinessOrigin()` / `doorFromHost()` / the path-prefix
lists, business paths are subtracted from app paths so `/api/agency` cannot be
claimed by the `/api` rule, and `lib/__tests__/proxy-routing.test.ts` already
covered the business host in both directions AND asserted the rules are inert
while the split is off. Nothing in this change touched routing.

**Two gaps, both outside the code:**

1. `NEXT_PUBLIC_BUSINESS_URL` was missing from `.env.example` while the other
   two origins were there — so the one variable a cutover needs was the one
   nobody would find.
2. `docs/DOMAINS.md` documented only www + app. The agencies host appeared
   nowhere in it, **including in the Supabase auth section** — and its
   redirect URLs are not optional. `/auth` is host-neutral so a recruiter
   signing in at `agencies.gettailr.com` completes there; if that host is
   missing from Supabase's allow-list, B2B sign-in breaks while the consumer
   side looks perfectly fine. That is the kind of failure that gets diagnosed
   as "the agency product is broken" rather than "a URL is missing from a
   list".

Both fixed. DOMAINS.md now carries the agencies DNS step, the full redirect
map, the Supabase entries, and six added smoke-test lines including "one
sign-in works across app and agencies without a second magic link".

**Also recorded: `DOMAIN_SPLIT_ENABLED` is ONE flag for all three hosts.**
There is no way to stage the agencies host separately — flipping it cuts
marketing, app and agencies over together, so all three DNS records must be
valid first.

**Why a subdomain still separates the two sides properly:** the shared
`.gettailr.com` cookie means one sign-in covers both, but separation happens at
the product level, not the cookie level — `doorFromHost()` reads the Host
header, never a query parameter (which would be a claim the visitor makes about
themselves), and it grants nothing. Every hat is re-checked against the
database.

**And what a separate domain would cost, written down before it is needed.**
Moving B2B to its own brand answers the "your vendor also runs a candidate
platform" objection in a way a subdomain cannot, and is a config change in this
repo — but two things outside it break: a session cookie cannot span two
registrable domains, and the Magic Link template hardcodes `{{ .SiteURL }}`, a
single value per Supabase project, so a recruiter signing in on the B2B domain
would get a link pointing at the consumer domain. Neither blocks the subdomain
plan; both block that one.

**Nothing is live.** This is documentation and one env-example line. DNS,
Vercel domains, the Supabase allow-list and `DOMAIN_SPLIT_ENABLED` are all
Ose's to do, in that order.


---

## 📬 Notifications: the silent return leg of every doorway (22 Aug 2026)

**Status: on staging, migration 28 applied and verified there. Templates
signed off by Ose 22 Aug — notifications are cleared to send.** Branch
`staging`. Named as the top gap on 20 Aug: "every cross-wall
event requires the other side to poll the app — briefs sat invisible for days,
which is an adoption risk more than a bug."

**The shape of it, which was not what I assumed.** Briefs flow hiring manager →
recruiter, not the other way, so "briefs sat invisible" means the RECRUITER
never knew one arrived. Reading the routes turned a vague gap into a precise
one: Tailr already mails four ASKS (consent, reference request, client invite,
team invite) and mailed none of the ANSWERS. Every doorway had a mailed ask and
a silent return. That is the whole diagnosis, and the fix is one file.

`lib/agency/notify.ts` — seven events across six kinds:

| Event | Faces | Was |
|---|---|---|
| `brief_filed` | recruiter | silent (the named pain) |
| `brief_answered` accept/decline | hiring manager | silent |
| `invite_accepted` | recruiter | silent |
| `debrief_recorded` | recruiter | silent |
| `consent_answered` | recruiter | silent |
| `reference_submitted` | recruiter | silent |

**Three rules, each one a test.**

1. **A notification carries a pointer, never the payload.** No candidate names,
   no brief bodies, no write-up text, no consent answers — only the refs and
   titles the audit log already uses. Email is an insecure, un-revocable
   channel that gets forwarded to people who were never on the thread, and
   getting the reader into the app is the point of sending at all. This is the
   audit log's own rule (counts, not content) applied to the outbox.
2. **`facesClient()` is a whitelist of one.** Only `brief_answered` reaches a
   hiring manager. Everything else defaults to the agency side, so a new event
   cannot leak to the panel unless somebody edits that function deliberately.
   The consent promise depends on it: the people interviewing someone are never
   told what that person chose. `agency-notify.test.ts` parses the union out of
   the source and fails until every new kind is classified — the same mechanism
   as `audit-entity-types.test.ts`, for the same reason.
3. **The actor is never told about their own action**, and nothing throws: a
   failed notification must never fail the write it followed.

**Where the calls live.** Beside `writeAudit` inside `lib/agency/*`, never in
the route handlers — routes here are thin and the same lib function serves both
the recruiter and the hiring manager, so hooking the lib layer is what stops a
future caller silently skipping a notification.

**Recipients, given roles still have no owner.** Provenance is the proxy:
`job_roles.created_by`, or `client_contacts.created_by` for contact events.
Both are nullable by design (set null on account deletion), so it falls back to
the agency's owners — an unheard event is the bug this file exists to fix.
Viewers are never mailed; they cannot act on it.

**Migration 28** (`20260822110000_notification_audit.sql`) adds `notification`
to `audit_log`'s entity_type check. Copied from the DEPLOYED constraint read
out of staging, not from migration 1's list — which is exactly the slip
migration 10 made and `audit-entity-types.test.ts` now guards.

**Applied to `tailr-staging` 22 Aug, and verified by effect rather than by a
success code.** A rolled-back probe inserted as each case: a `notification` row
is accepted; a bogus entity_type is still REFUSED (which is what distinguishes
a widened constraint from a dropped one — both would accept the first row); and
`member` still validates, so the rebuild did not repeat migration 10's silent
drop. Zero probe rows left behind, confirmed by count.

**There is no "port to production" for B2B** (clarified by Ose, 22 Aug). Tailr
for Agencies is not going into the consumer production deployment at all — it
gets its own production domain when it is ready. So **staging is the home for
this product for now**, and every agency migration lands there and only there.
Earlier entries in this file that say "run it in both environments" or "prod
needs it at the port" were written on the wrong assumption; the rule for
agency-schema migrations is: staging now, the B2B production environment when
one exists.

**Two things the tests caught that are worth keeping.** The full suite went red
in eight places on files I had not touched logically — every one an audit-count
assertion shifting because notifications now file their own row. Rather than
loosening them, the trail assertions were scoped to a new `mutations()`
accessor while the PII scans deliberately kept covering ALL rows, so
`expect(log).not.toContain("@")` now proves the notification rows carry no
address either. And the first version of `agency-notify.test.ts` passed while
being wrong: the mocked `profiles` client ignored its own `.in(ids)` filter and
returned every member for any query, so "only the role's creator is mailed"
would have passed no matter what the code did. That is the third time on this
project a mock has agreed with wrong code.

**Not built, deliberately:** no in-app notification centre and no preferences
UI — both are new surfaces and would need a Figma frame first. There is
therefore no off switch yet, which is the obvious follow-up.

**Templates signed off 22 Aug.** All seven rendered for review before any
send; approved as written.

**The off switch — frame drawn 22 Aug, awaiting sign-off.**
[`Recruiter · Notification preferences`](https://www.figma.com/design/AWRRbEOX6rLsltutFDL3zs/Tailr-%E2%80%94-Hiring-Manager-Concept?node-id=194-2)
on page `02 · Recruiter`. Built to the existing screen shell (`Recruiter ·
Agency settings`, 94:2) and the existing toggle-row pattern from the consumer
settings frame (110:3), so it reuses rather than invents.

The design decision it encodes, and the reason it is NOT a row on the agency
settings screen: **notification preferences are personal, not agency-level.**
`Recruiter · Agency settings` is owners-only and is about candidate rights —
its own title is "How long you keep people, and when you tell them". Putting
notifications there would let an owner silence a colleague's inbox, and the
person who needs to know a brief arrived is the person holding that client.
Five switches, all defaulting to On, because an unheard event is the problem
this feature exists to solve.

Two things the frame deliberately refuses. The email telling a hiring manager
their brief was accepted or declined is not on the list — it is a message to a
client, not a notification to a recruiter, and not theirs to switch off. And
switching one off silences an inbox only: the event still happens, still writes
its audit row, and still reaches colleagues. Turning one off is itself audit
logged, because "nobody told me" and "I turned that off in March" are different
conversations and only one is answerable.

**Ose chose agency default + personal override (22 Aug), so both frames were
updated and the backend is built.** The personal frame gained a third switch
state — a dashed toggle labelled "Agency", meaning "following the default,
nobody has overridden it", because inheriting is a real state and not the same
as being off. `Recruiter · Agency settings` (94:2) gained a **Notification
defaults** card, and its title copy was corrected: it said "Two numbers with
real consequences" while showing three cards.

**Migration 29** (`20260822140000_notification_prefs.sql`) — ONE table, not
two. `user_id IS NULL` is the agency default; a row with a user_id is that
person's own choice. Two tables would have duplicated the event_kind check and
the audit shape for nothing. The cost is that NULL carries meaning, so two
PARTIAL unique indexes make it an enforced invariant instead of a convention:
exactly one default per (agency, event), exactly one override per (agency,
person, event).

Resolution lives in exactly one place, `resolvePreference()` in notify.ts:
your row, else the agency's, else ON. **Absent means on** — an unheard event is
the problem the feature exists to solve, so silence is chosen, never inherited
by omission. Defaults are deliberately not seeded, so a new event kind cannot
default to whatever a seeder last wrote.

`brief_answered` is **absent from the check constraint**, not merely unused. It
is a message to somebody's client about their own brief, so a recruiter must
not be able to mute it, and the database refuses to store it as a preference.
A test asserts the constraint and `facesClient()` agree, in both directions.

**Applied to `tailr-staging` and verified by effect**, seven checks: service_role
can write (the exact check missing from `candidate_compliance` and `placements`
this morning); a second agency default is refused; a personal override
coexists with the default; a second override for the same person is refused;
`brief_answered` is refused by the check constraint; `authenticated` holds no
write grants at all; service_role holds all four. Probe rows deleted, table
verified empty.

**The three preference rules were mutation-tested**, because passing tests mean
nothing until they can fail: ignoring the personal override reddened 4 tests,
flipping absent-means-on reddened 5, and letting client-facing events consult
the table reddened 1.

**The screens are built (22 Aug).** `/agencies/notifications` (personal, to
frame 194:2) and a **Notification defaults** card on `/agencies/settings` (to
94:2), behind one route — `GET/PATCH /api/agency/notifications` — so the two
screens cannot resolve preferences differently from each other or from the
mailer.

`lib/agency/notification-kinds.ts` holds the five kinds and their copy with NO
server imports. This is not tidiness: `notify.ts` imports `sendEmail` and
`createAdminClient`, so a client component taking a runtime value from it drags
the service-role key into the browser bundle and fails the build. It is the
same reason `settings-limits.ts` exists, and the settings page already carries
a comment saying so.

**The switch is a real `role="switch"` button**, built to the same standard as
the consumer `ns-switch`: `aria-checked` carries the EFFECTIVE value (what will
actually happen), the 26px track gets a 44px hit area, animation is
transform-only, and reduced-motion is honoured. The inherited state is dashed
with an "Agency" label, and `aria-label` spells out "following the agency
default, currently on/off" — the visual says whose decision it is, the label
says it out loud.

**"Follow the agency again" is a DELETE, not a write.** Storing the resolved
value would look identical on screen and be a different feature: the owner
later changes the default and this person, who explicitly asked to follow the
agency, silently would not. That is the single easiest bug to ship here, and it
is mutation-tested along with the owners-only check and the rule that setting a
default never touches anybody's own row — all three reddened a test when
broken.

**Not browser-verified.** The dev server runs and loads its env correctly
(`Environments: .env.development.local, .env.local` — which also confirms the
build diagnosis above), but a stale `accounts.google.com` popup in the browser
pane blocks all navigation, and an agent may not close a page-opened popup.
Typecheck and 815 tests are green; the rendered page has not been looked at.

**Build:** compiles clean. `npm run build` does fail locally at prerendering
`/auth/confirm`, but that is pre-existing and environmental, not this change —
proven by building the parent commit `b362904` in the same tree and getting the
identical failure. Cause: the Supabase keys live in `.env.development.local`
(a symlink to `~/.config/tailr/tailr.env`), and **`next build` runs in
production mode, where Next deliberately does not load
`.env.development.local`** — the build's own banner says `Environments:
.env.local`, and `.env.local` holds only `VERCEL_OIDC_TOKEN`. Vercel is
unaffected because it injects real env vars. To build locally, those keys need
to be in `.env.local` (or `.env.production.local`).


---

## 🛂 Right to work is two questions — and two tables nobody could write (22 Aug 2026)

Prompted by *Tailr-Right-to-Work-UX-Proposals.docx*. Most of that brief's
safeguards were already held (RTW renders on one screen, a guardrail fails the
build if it ever filters a list, `not_eligible` cannot exist, no documents are
stored), and its candidate journey presumes an application flow this product
does not have. Two things in it were worth taking, and looking for them turned
up something worse.

### 🚨 The service role could not write two tables (migration 26)

`agency.candidate_compliance` (24) and `agency.placements` (25) are
audit-coupled: no authenticated write grants, on purpose. **They had no
service-role grants either** — so `setCandidateCompliance` and `setPlacement`
failed `42501 permission denied` on deployed staging. Both features have been
shipped and non-functional since the day they landed. Of the **32 tables in
the agency schema, these two were the only ones** the service role could not
touch.

`20260805120000_agency_core.sql:425` says `grant all on all tables in schema
agency to service_role`. That reads like a rule for the schema. It is a
**point-in-time snapshot**, and `pg_default_acl` holds nothing for this schema,
so a table created later inherits nothing. Nine later migrations re-granted
explicitly. Two forgot.

**Why every test was green.** `agency-compliance.test.ts` asserted the table
grants `authenticated` SELECT and no authenticated writes. True, passing, and
*half the invariant* — nothing asserted that the role which does write it can.
The unit tests mock Supabase, so they agree with the code rather than with
Postgres. "RLS policies are meaningless without GRANTS" was already in
CLAUDE.md; this is the same mistake from the other direction.

A new guardrail walks every migration, finds every `create table ... agency.X`
postdating the blanket grant, and fails if it never got its own. Mutation-tested
by adding a fresh ungranted table — it fails.

### The model: two axes, not one (migration 27)

`rtw_status in ('unverified','verified','needs_sponsorship')` forced two
independent facts into one column, making them mutually exclusive. Someone on
time-limited permission who **needs sponsorship to continue** and **whose
current permission you checked this morning** could not be recorded truthfully.

    rtw_evidence     not_checked | seen
    rtw_expires_on   date, null = none recorded
    rtw_sponsorship  not_asked | not_required | required | unsure

**`verified` had to go, and that is the point, not cosmetics.** For permanent
placement the agency is not the employer: the statutory excuse and the civil
penalty belong to the client, and nothing recorded here confers it. The old
label invited a recruiter to tell a client the check was done. `EMPLOYER_CHECK_
NOTICE` now renders in the card — a test fails if it is moved into a `title=`.

`rtw_expires_on` exists because the note could not be asked questions. A DB
constraint refuses an expiry without evidence behind it; so does the writer.
The audit row records `has_expiry`, never the date — an expiry IS somebody's
immigration position, the same reasoning that keeps the note's text out.

**The deadline is derived, not configured.** The brief wanted a "trigger stage"
setting; we already have the event. A placement row is the offer and carries
`start_date`, so `requiredBy` derives from it the way the rebate window does.
Advisory only — a test asserts it cannot gate a save and never ranks anyone.

**No data-migration clause, deliberately** — 0 rows and 0 `compliance_recorded`
audit rows, both counted. A backfill would have passed vacuously anyway.

### The drift that caused the drift

The card re-declared `type RtwStatus` locally, because importing the real one
from `compliance.ts` would drag `agencyAdmin` into the browser bundle and fail
the build. So when the server vocabulary changed, the card kept sending the old
value **and TypeScript said nothing** — two copies have no relationship to
check. `lib/agency/compliance-vocab.ts` is now the single definition, server-
import-free (the `settings-limits.ts` pattern), and a test forbids re-declaring
either union anywhere.

### Verified by effect, in a rolled-back probe

Not by grant tables — by actually attempting the writes as each role, then
rolling back (table still 0 rows afterwards):

    [1 service_role INSERT = OK]                    ← the bug, fixed
    [2 expiry-without-evidence = REFUSED]
    [3 old word 'verified' = REFUSED]
    [4 'not_eligible' = REFUSED]
    [5 authenticated WRITE = DENIED]                ← audit coupling intact

779 tests, build clean. Migrations 26 and 27 applied to tailr-staging.
**Production still has zero agency code.**

### Open

No Figma frame existed for this card — or for the recruiter's candidate-detail
screen at all, which now carries three cards and has never been designed. Swept
every frame and text-layer name across all five pages for right-to-work,
compliance, sponsorship, visa, eligibility, share code: zero hits.

**Frame drawn 22 Aug** — [`Recruiter · Right to work — two questions`](https://www.figma.com/design/AWRRbEOX6rLsltutFDL3zs/Tailr-%E2%80%94-Hiring-Manager-Concept?node-id=181-2)
on page `02 · Recruiter`, five states, built to the `Interview capture` frame's
tokens exactly (Fraunces SemiBold 30 / Geist 12.5 / cards `#fffdfa` on
`#eee6da` r14, amber callout `#fdf8ee` on `#a5560b`). Status is in the frame
NAME, per this file's PARKED/ARCHIVE convention — `FRAME` has no `description`
property, that is components only. **Awaiting Ose's sign-off before further UI
work.** The candidate-detail screen underneath it still has no frame.

---

## 📥 Briefs were landing and nobody could see them (22 Aug 2026)

Reported as "when an HM posts a brief the recruiter should auto-see it in a
table and click into role intake". The data said the HM→database path was
never broken: **four briefs sat `submitted` in Halcyon Search — one posted
that day with a 5,108-char JD** — and one accepted brief had already minted
ROL-2401 with its JD carried into intake. Three stacked visibility failures:

1. **The recruiter dashboard never mentioned briefs.** `needs_you` carried
   client actions and rights requests but not the thing that starts the whole
   workflow.
2. **The inbox only shows the cookie's active agency.** A week of working RLS
   Test Alpha made Halcyon's briefs invisible everywhere.
3. **Accept threw away its own answer.** The route has always returned
   `roleId`; the page reloaded the list and left the recruiter in the inbox.

Fixes (commit 1bc303a), each pinned by `briefs-visibility.test.ts`: the
dashboard queries submitted briefs **without an agency filter** (`role_briefs`'
RLS already scopes to the caller's memberships, so one query yields the active
agency's briefs in full AND counts for the others — an `.eq("agency_id")`
there would silently reintroduce the blindness, so a test pins its absence);
`jd_raw` reduces to `has_jd` before the response; other agencies appear as
**name + count only** with a one-click switch through the validated session
endpoint; a new "**Briefs from your clients**" band renders one card per
waiting brief; and **accepting lands in the minted role** — intake, JD
prefilled. Declining stays put.

880 tests, build clean. Staging verification is Ose's walk: Halcyon shows
four brief cards; the Alpha view says "Halcyon Search has 4 briefs waiting →
Switch".

---

## 🕳 The brief carried a JD; the role it minted did not (22 Aug 2026)

Reported minutes after the visibility fix: "one of the briefs had a JD
attached, it's not showing up." It was showing up on the brief — and being
**silently destroyed on accept**.

`BRIEF_CONVERSION_COLUMNS` is the SELECT `readOwnBrief` uses, and it never
listed **`jd_raw`** (the column landed 20 Aug). So `composeJdRaw()` read
`undefined` off the row and composed the role's intake from the structured
fields alone. ROL-2403's brief carried **5,108 characters**; the role it
minted had an **empty intake box**, with no error anywhere. `interview_rounds`
and `start_target` were missing from the same list.

Why nothing caught it: the brief row is `Record<string, unknown>`, so an
absent key is `undefined` rather than a compile error — and a mocked test
returns whatever object the test author wrote, columns list ignored. The
class of bug is only visible against real data.

Fix: the three columns added, with the list documented as the conversion's
contract. `briefs-conversion.test.ts` **derives** the requirement from the
code — every `brief.X` that `acceptBrief` and `composeJdRaw` read must appear
in the SELECT — so the next inherited column fails the build until it is
added. Probe-mutated per the standing rule: removing `jd_raw` reddens two
tests; a guardrail that has never failed proves nothing. It also pins that
the pasted JD leads the composition, since flipping that order would make a
parsed role read the client's summary as the job description.

**ROL-2403 repaired on staging**: intake recomposed from its brief (JD first,
then Mission / Must-haves / Nice-to-haves), scoped to unparsed drafts with an
empty box so no recruiter edit could be overwritten. 5,108 chars restored.

884 tests, build clean.

---

## 🧭 One nav, and briefs stop belonging to a cookie (22 Aug 2026)

Ose, on seeing the briefs fix: *"we need a tab in the nav bar for the flow,
not linked to both."* Investigating it found the deeper cause of the whole
episode — **the sidebar nav was hand-rolled five times and had drifted**:

| screen | offered |
|---|---|
| **Dashboard** | **no route nav at all** — its "Navigate" list was in-page scroll anchors |
| Briefs | Roles · Client access · Audit log |
| Clients | Roles · Client briefs · Audit log · Settings · Notifications |
| Audit | Roles · Client access · Client briefs · Settings · Notifications |
| Settings | Roles · Client access · Client briefs · Audit log · Notifications |

So the screen you land on had no route to briefs, clients, audit or settings
whatsoever. Knowing the URL was the only way in.

**`components/agency/agency-nav.tsx`** is now the single definition, used by
all six screens, with a cross-agency count badge on Briefs. The current item
renders `aria-current` rather than being omitted, so the list is the same
length everywhere — the omission is half of why the drift went unnoticed. The
dashboard's anchor list is relabelled "On this page".

**Briefs are no longer scoped to the active agency.** `contextForAgency()`
re-scopes a context onto another agency the caller already belongs to
(membership re-proven, never a silent fallback), so the inbox lists every
membership's briefs in one view — foreign ones badged with the agency name —
and **acting on a brief resolves the tenant from the BRIEF, not the cookie**.
Accepting a Halcyon brief while standing in Alpha now works instead of
throwing "not found in your agency". The viewer check moved after the resolve,
because the role that matters is the one held in the brief's agency.

Both guards probe-mutated: hand-rolling a nav button back reddens two tests;
reverting accept to `auth.ctx` reddens the tenancy test.

900 tests, build clean.

---

## 🧭 …and then there were two navs (22 Aug 2026)

Immediately after the shared-nav commit: *"but now there's 2 navigation which
isn't good."* Correct, and worse than it looked — the dashboard rail carried
the new route list AND its old in-page anchor list, with **"Roles" and
"Clients" appearing in both, meaning different things in each**: one scrolled,
one navigated. Adding the missing nav beside the existing one, rather than
reconciling them, was a half-fix.

Now there is one list. A page's own sections **nest under its nav item**,
rendered only while you are on that page — the indent and rule say "part of
this screen", and there is exactly one place to look. `AgencyNav` takes
optional `sections` / `onSection`; the dashboard passes Today · Roles ·
Candidates · Clients · Reports and they appear beneath **Roles**.

Dropped on the way: the old list hardcoded `on` to "Today", so it claimed you
were at the top no matter how far you had scrolled. No highlight beats a
wrong one; real scroll-spy can come later if it earns itself.

Guard extended — **zero** `ag-rail-label` nav rails and **zero** stray
`agd-nav` lists on any of the six screens, since one list is now the
component's job. Probe-mutated: putting a second list back on the dashboard
reddens it.

901 tests, build clean.

## 🏷 The seven steps get a name: the shortlist workflow (22 Aug 2026)

The rename question that had been blocking the queue, closed. An 8-agent
survey (889k tokens, `docs/ROLE-RENAME-PLAN.md`) had recommended renaming the
**unit** the seven steps run on — "Assignments" — and that was ruled out when
Ose confirmed Tailr serves **contract** desks too: under AWR 2010 "assignment"
is the statutory word for the *worker's* engagement, so on a contract desk it
belongs to the candidate, not to the agency's piece of work. The next-best
unit nouns each carried their own tax: **Searches** collides with the universal
UI verb sitting directly above the list (the dashboard box is placeholder
"Search roles" on a `/` keybind, and agency names in this trade end in the word
— the staging fixture is literally "Halcyon Search"); **Vacancies** is a
synonym for the role rather than a different object, and leaves a permanent
`VAC`-in-nav / `ROL-`-on-card seam.

Ose's answer — *"what about shortlist flow"* — split into two readings, and
only one survived.

**Rejected: "shortlist" as the unit noun.** The word is already load-bearing
and precise here: it is one of the three values of the per-candidate decision
enum (`["shortlist","hold","reject"]`,
[decision/route.ts:39](../app/api/agency/candidates/[candidateId]/decision/route.ts))
and the client-facing name of the deliverable (`/portal` titles itself
"Shortlist"). The container and the verb you press on a person would be the
same word — worse than the Searches collision, because it is inside the domain
rather than in the chrome. It also fails the minute-one test: the unit is
created at step 01 with nobody on it. **The shortlist is the flow's output,
not its container.**

**Adopted: "the shortlist workflow" as the name of the flow.** The decisive
evidence is that the product had already named this exact span itself —
[dashboard/route.ts:445](../app/api/agency/dashboard/route.ts) measures
**`brief_to_shortlist`**: *"Brief to first shortlist: role created → first
submission."* That is the seven steps, end to end, already called
brief→shortlist in code. The rail now surfaces a name the system was using
rather than coining one.

**Naming the flow dissolved the problem instead of trading it.** The survey's
premise was that the unit needed a new noun because "Roles" was ambiguous in
the nav — but `815a91b` had already taken "Roles" out of the nav rail. What
was left ambiguous was the *process*: "Role workflow" reads as a workflow
about roles, not the work of filling one. So: no new noun coexisting with
"role" (the recruiter and the hiring manager never say two words for one
object across the wall), no `ROL-` seam to explain, no search-box collision —
and **6 strings instead of ~60**, with zero exposure to the three
silent-failure boundaries the plan's §6 names (the 56 ARIA `role="…"`
attributes, the frozen consent/notice/closure strings, and
`roleId`/`role_id`/`job_roles`, where `typescript.ignoreBuildErrors` means the
build would not have caught a break).

`Role workflow` → **`Shortlist workflow`** on the workflow rail and the
candidate-detail rail, plus the crumb fallback; the comment on
`lib/agency/steps.ts` and two on the clients screen. The workflow page's header
comment said **"all six steps" while listing six of seven** — fixed in the same
edit, since step 06 living on its own route is exactly how it went missing for
four days once before.

Deliberately not touched: `role.company || "Role"` on the same crumb line is a
**company-name** fallback, not the flow; and `steps.ts`'s `"Role intake"`
stays, because that step really is intake of the role.

**Also fixed here** — queued with the rename and independent of the name:
`"Could not reassign the role."` → **`"Could not change the owner."`** (×2).
"Reassign" already means changing the role owner (`lib/agency/role-owner.ts`,
`owner_changed` audit event), so the word was doing two jobs.

**Honest gap, recorded rather than papered over:** this does *not* fix "role"
meaning two things in body copy — "No candidates on this role yet", "Held
candidates stay in the role", "Close this role" still use the job's word for
the agency's work on it. §3 of the plan remains the inventory that would fix
it; the file is now headed with the decision and the rejected candidates so
the reasoning is not re-litigated or the survey re-run.

Verified per the plan's §6: **wall diff empty** (`/found`, `/settings`,
`/rights`, `/consent`, `/reference`, `/portal`, `/hiring`, `notices.ts`,
`closure.ts`, `notify.ts` all untouched); no changed line anywhere in
`app lib components` matches `roleId|role_id|job_roles|ROL-|StepKey|agd-roles|role="`;
ARIA counts still **33 / 23**. Rail fit measured, not eyeballed, against the
real stylesheet: `SHORTLIST WORKFLOW` is 18 chars at `--t-micro` 10px mono with
`--track-label` 0.08em ≈ **122px** inside the 232px sidebar's **184px** of
available label width — ~33% headroom, one line, confirmed rendered.

906 tests, build clean.

Worth keeping: **`git ls-remote` succeeds on this network where `git fetch`
hangs** — so the "re-read staging's head before committing" rule has a cheap
way to run after all.

---

## 🚨 23 Aug 2026 — the walk-through, and the 23 notices it found queued against real people

**Walked end to end as recruiter AND hiring manager on staging** (the walk that
had never happened). Every mechanism worked first time — brief→accept minted
ROL-2406 with its fields carried, the seven steps are coherent, HM availability
crossed hats instantly, a round-2 booking derived its number and consumed the
slot, close-out holds the no-auto-rejection line. **What is broken is the seams
between them**, which is exactly what Ose reported from his own walk.

### The urgent one: 23 candidate notices were queued against real addresses

Not 4, as first reported — **23**, and **16 already overdue** (scheduled 12–21
Aug). They had not fired only because the cron does not run on Preview. The
cron is real (`vercel.json`, 03:30 UTC, batch 50), so this was one production
promotion away from emailing two dozen friends and family a legal privacy
notice from an agency they never applied to.

Fixed in three layers, all verified by effect:

1. **The queue** — all 23 set to `suppressed` / `suppression_list`. The cron
   selects `status='scheduled'`, and `sendOneNotice` returns `not_sendable` for
   anything else, so both entry points now refuse them. `still_scheduled: 0`.
2. **The people** — every identity on staging (14 hashes, covering all 27
   candidates, none missed) written to `agency.notice_suppressions`. This is
   the durable half: the late-suppression check in `sendOneNotice` now kills
   notices queued by *future* walk-throughs, not just today's queue.
3. **The environment** — `lib/email.ts` gained `blockedByEnvironment()`. Outside
   `VERCEL_ENV=production`, mail may only reach `EMAIL_ALLOWLIST` (a leading
   `@` matches a domain), and the check runs **before** the fetch so a blocked
   send costs nothing and cannot be half-performed. Fails closed when the var
   is unset.

**Probe-mutated, per the standing rule that a guardrail counts only once it has
failed.** Two mutants: neutering the guard failed 4 of 7 tests; changing the
domain rule from suffix to substring match failed the lookalike-domain test
(`@tailr.com` must not match `nottailr.com`). Restored, 7/7 green.
Verified live: a stranger address returns 500 with no send, an allowlisted one
returns `{ok:true}`. `EMAIL_ALLOWLIST` is set in `~/.config/tailr/tailr.env`
— **it still needs setting in Vercel, Preview scope**, or staging mail goes
silent (which is the safe failure, but a surprising one).

### The dashboard could not see a single submission

`app/api/agency/dashboard/route.ts` selected `created_at` from
`agency.submissions`. **That column does not exist** — the table has
`generated_at`, which every other caller uses correctly. The query errored, all
17 reads are `?? []`, and the dashboard rendered a calm empty desk: "No
shortlist sent in the window yet" with five submissions in the database, and
chase rows that could not name their role. Fixed, and **all 17 queries now
surface their errors** rather than reading as empty — the `200 {enabled:false}`
lesson, at scale, in the file that most needed it.

Verified by effect: Desk Health went from "—" to **1.6 days brief-to-first-
shortlist**, and the three anonymous "has not opened the shortlist" rows now
name Senior Data Analyst and Business Analyst — Process Automation.

### Designed, awaiting sign-off: one role, three phases

Figma frame **`01 · Three phases`** (`AWRRbEOX6rLsltutFDL3zs`, node `222:2`),
built to the concept map's own tokens. Ose's proposal, reconciled with what is
already built:

- **The seven steps already ARE the shortlist flow and already end at
  submission.** Interviews and close-out are already adjuncts. The model is
  right; the product just never says so.
- **A phase is DERIVED, never stored** — no submission yet = Phase 1, a
  submission exists = Phase 2, a handover pack exists = Phase 3. Nothing new to
  write, nothing to drift.
- The rail mirrors the one **hiring managers already see** (`BRIEF · SHORTLIST ·
  R1 · R2 · DECIDE`), so this is porting a shipped pattern, not inventing one.
- **The client's expected round count is already built and displayed** ("the
  client expects 2 rounds · their plan, not a gate") — Ose had never seen it
  because the silent seams never led him to that screen.
- Four seams named: accept-a-brief, send-the-submission, last-round-decided,
  handover. Each completes correctly and then abandons you on the screen you
  were already on.

**Not designed in, deliberately:** capture and transcription stay behind the
DPIA gate, so Phase 2 ships notes-only and the amber "Tailr does not host or
record this call" note stays.

### Also found on the walk

- **No Tailr email has ever reached `o.oifoh@gmail.com`.** All 12 gettailr.com
  mails in that inbox went to `ose@lean-frame.com`; three sends to the gmail
  address were accepted by Resend and vanished (not in spam). Check Resend →
  Suppressions. This is why every cross-persona hand-off felt silent: the
  seams are glued by notification email.
- A booking invite has **no copy-the-link fallback**, so an undeliverable
  invite leaves the round `pending` forever with nothing the recruiter can do.
- The sign-in placeholder still renders six zeros for an 8-character code — the
  22 Aug copy fix missed the `placeholder` attribute.
- CAN-10 (applied-themselves consumer) renders as a raw email and "Unknown
  role" rather than a name.
- The Figma file now has **one page** (`00 · Concept map`); the ~12 frames the
  `tailr-b2b` skill documents are not in it. Worth reconciling before anyone
  trusts that list.

937 tests, typecheck clean.

**Left on staging by this session:** ROL-2406 (minted from the Meridian brief,
intake empty), one availability window offered then consumed, and CAN-10 round
2 booked for Fri 28 Aug with a pending invite. Cancel the round to free the
slot.

---

## 🧭 23 Aug 2026 — the three phases, built

Ose approved the frame, so `01 · Three phases` is now in the product. The
shortlist workflow ends out loud at submission, the interview loop is a place
you are handed to rather than a link you have to remember, and handover is
named as the end.

**`lib/agency/phases.ts` is the whole model, and it stores nothing.** A phase is
derived from two facts that already existed — does a submission exist, does a
handover pack exist. No column, no migration, nothing to drift out of sync, and
precedence is most-advanced-first so a role in handover never reads as mid-loop.
Server-import-free, like `settings-limits.ts` and `round-delta.ts`, because the
rail renders in client components and a runtime import reaching `agencyAdmin`
puts the service-role key in the browser bundle. **A test asserts the file has
no imports at all**, and that test fails when one is added.

**The rail** (`components/agency/phase-rail.tsx`) renders on the workflow,
interviews and close-out — all three already called `/api/agency/roles/[roleId]`,
so the phase ships from there and cannot disagree between screens. It renders
**nothing** while `phase` is null: telling a recruiter in handover that they are
at the start is worse than telling them nothing, and the API returns null rather
than a guess if either read errors. `aria-current="step"` on the live chip.

**The seams, and one that was never broken.** Accepting a brief already
navigated into intake — the code has been there since "accept lands in intake".
My walk-through report was wrong about it: I screenshotted before the client
navigation finished and never re-checked. Re-tested properly, it lands in 300ms.
**Three seams needed building, not four:**

- **Submission** — a hand-off card closes phase one in words and offers
  interviews. Shown from the derived phase as well as the current session's
  send, so it survives a reload; a recruiter returning tomorrow still sees that
  phase one closed rather than a bare "Send to client".
- **Interviews** — when rounds have happened and none is still booked, a card
  offers close-out. Deliberately **not** "the client has decided": that is their
  word to say, and a decision is a signal, not a state change. It only observes
  that nothing is outstanding. Verified both ways — hidden with a round booked,
  shown the moment the last one was marked done.
- **Handover** — named as the third phase, and the rail is the first header
  route close-out has ever had.

**The matching panel quiesces** past phase one rather than vanishing: sourcing
is a phase-one question, but a rejected pool or a fall-off needs candidate
eleven, so "Show sourcing controls" brings the full panel back in one click.

**Removed:** the standalone "Interviews" button in the role header. The rail's
own chip sat immediately beside it doing the same job.

**A layout bug the rail exposed, fixed:** `.ag-crumbbar` is a nowrap flex row,
so the long "Company — Title / 07. Client submission" crumb squeezed the rail
until its three chips stacked vertically and the page scrolled sideways. The
crumb now yields first and the bar wraps as whole blocks. Verified rendered at
desktop and at 375px, where the rail wraps to its own line and stays on one row.

**Measured, not eyeballed — with a caveat worth recording.** For a stretch the
browser pane reported `clientWidth: 0`, and every JS layout measurement taken
through it was garbage: it reported wrapping and horizontal overflow that were
artifacts of a zero-width viewport, not the page. **Screenshots kept rendering
correctly throughout, which is the tell.** If `document.documentElement.clientWidth`
is 0, stop measuring and look at a screenshot.

**Probe-mutated, both new guards.** Reversing phase precedence failed 2 tests;
adding a real `./db` import failed the browser-safety scan. 950 tests, production
build clean (89 pages).

**Left on staging by the build:** ROL-2407 minted from the Senior Data Engineer
brief while testing the accept seam (intake empty), and CAN-10's round 2 marked
done while testing the interviews hand-off.

**Still open, unchanged by this:** the `EMAIL_ALLOWLIST` Preview-scope variable
in Vercel, the Resend suppression on Ose's gmail, and the DPIA gate on capture.
Pre-existing and out of scope here: the recruiter workflow screens are
desktop-first and overlap badly at 375px (candidate rows collide, primary button
clips off-screen).

---

## 🔀 23 Aug 2026 (late) — the flows separated: shortlist / selection / handover, plus the HM workspace and the staging wipe

Ose's verdict on the deployed build: the pieces exist but the flows are not
separated — the interview screen felt embedded in the shortlist flow, "This
role" from interviews dumped you back into Add Candidates, the client did
everything on one long dashboard, and there was no visible transition from
round 1 to round 2 to completion. All of it built this session, from his notes,
without further questions. Deployed to staging for his test tomorrow.

**Recruiter side:**

- **Opening a role now lands where the work is.** `roleLandingPath()` in
  lib/agency/phases.ts: shortlist phase → the workflow, interviews → the
  selection screen, handover → close-out. The dashboard card's six-step rail is
  replaced by the phase strip once the shortlist flow is done (dashboard route
  now serves per-role `phase`, derived from the same two facts as everywhere
  else). The workflow stays one click away — `?flow=shortlist`, carried by the
  interviews sidebar's "✓ Shortlist flow" — so review is never locked out and
  the forward never loops.
- **The interviews screen is the selection process now.** "The loop · candidate
  by candidate": each candidate's rounds as lanes (R1 → R2 → outcome), the
  client's decision and note inline (recruiter-visible per §5.5 —
  `listRoundsForRole` now attaches latest decision + note + hasDebrief), a
  one-sentence next action per candidate ("Advancing after round 1 — round 2 of
  2 to book", "Client declined at round 1 — their signal, not a removal"), a
  per-candidate "Book round N" that preselects them, and "Take to close-out"
  when all planned rounds cleared. The plan count stays a plan, never a gate.
- **Recording demoted from blocker to attachment.** The per-round consent/
  capture material folds into a closed `<details>` ("Recording & capture — not
  asked yet"). A wall of BLOCKED panels read as a broken flow when the truth
  was only "nobody has agreed to a recording". Nothing consent-shaped changed:
  the ask still reaches only the candidate, the answer still never shows.

**Hiring-manager side:**

- **A nav** (Dashboard · Interviews · Post a brief) on every workspace screen,
  never on doorways.
- **/hiring/interviews** — the client's selection screen: what you owe
  (write-up/decision cards), the loop role by role (lanes per candidate ref),
  coming up, and the diary (Offer times + slot chips) — availability moved
  here off the dashboard.
- **/hiring/roles/[roleId]** — role rows are doors now: the brief's facts, per-
  candidate lanes, and the round cards inline. Brief-only rows (no accepted
  role yet) stay rows — a door to nowhere is worse than no door.
- **The dashboard slimmed to a dashboard:** needs-you, roles (clickable), an
  interviews summary linking out. Round forms and availability left it.
- All of it renders from the ONE disclosure-filtered payload
  (`getHiringDashboard`) — no new API surface, refs never names, decisions
  remove nobody. Shared components extracted to
  components/agency/hm-shared.tsx (RoundActions, OfferTimes, SlotChip,
  RoundProgress, HiringNav, EmptyBand) so the write-up-before-decision rule
  cannot fork between screens.

**Email guard hardened before it could hurt:** deploying it with
EMAIL_ALLOWLIST unset in Vercel would have silently killed staging sign-in
(the founder's own OTP is non-production mail). `lib/email.ts` now carries a
default non-production allowlist (the two founder addresses + @lean-frame.com)
that a populated variable REPLACES, and gmail plus-aliases fold
(founder+can01@gmail.com works for test candidates). 10 guard tests.

**Staging wiped for the fresh start, on Ose's order.** All roles, candidates,
rounds, briefs, submissions, published roles, recommendations, notices and
audit rows deleted (public.role_recommendations + published_roles included).
KEPT: the 3 agencies, 4 memberships, both client contacts, notification prefs,
and the 14-hash notice-suppression blacklist — so the restart is HM posts a
brief → recruiter accepts, and no future fixture can email a real person.
CV blobs in agency-cvs are orphaned (storage deletion is blocked from SQL and
the environment refused the API path) — one click in the Supabase dashboard
clears them, nothing references them.

953 tests, production build clean (92 pages). Verified in the browser on both
hats with the rich data before the wipe, and the empty states after it.

---

## 📦 23 Aug 2026 (night) — frozen was a dead end; the pack learns to be handed over

Found live during Ose's test: the handover pack froze and the screen stopped —
the PATCH deliver endpoint existed with **no UI calling it**. Built: the pack
card now carries "Frozen — now hand it over" (deliver to the deciding contact,
audited, idempotent), and once delivered offers the two finishing acts: record
the placement, close the role (which starts the retention clock). Delivery
state survives reload.

Also fixed underneath: `generateHandoverPack` re-derived and inserted on every
call, and close-out holds the pack only in component state — so reload +
generate was minting duplicate "frozen" packs (staging had 4 for one
candidate; pruned to the original). Generate now returns the existing pack,
never re-derives. The mocked test answered the existence check and the insert
identically — the never-trust-a-mock trap again — fixed, and idempotency
pinned with a test that throws if any other table is touched when a pack
exists.

References for Ose's test candidate were pushed to `received` on his
instruction (real doorway shape: content.answers Q1–Q4, token spent,
reference_received audit rows) so the pack could be seen. The referee request
emails to outside addresses had been correctly blocked by the
only-Ose-gets-mail rule.

954 tests. Pushed (`16f643e`).

---

## 📄 24 Aug 2026 (00:50) — the pack becomes the document it always was

The pack card summarised itself ("8 evidenced requirements…") while the
frozen snapshot held the entire dossier. Designed and built as the real
artifact (`.ag-doc` in agencies.css, close-out page):

- **Sealed header** — HANDOVER RECORD · role ref · candidate ref, the
  FROZEN · date seal in flow (absolute positioning collided with the eyebrow
  at column width; measured, fixed), name in Fraunces, prepared-by line.
- **01 Evidence dossier** — verbatim quotes with hanging marks and sources,
  weight + strength chips. **02 Interview history** — provenance per round
  ("written up by the interviewer" / "transcribed with the candidate's
  consent" / "no written record") + decision. **03 References** — the
  referee's own words, Q by Q. **04 Known gaps, stated plainly** — same size
  as evidence, the honesty thesis in print. Machine values never print raw.
- **Paper in every theme** — local token override pins the sheet to light
  paper inside the dark workspace; a document's colours are the sheet's.
- **Print is the delivery format** — @media print strips chrome, pickers and
  actions; "Print or save as PDF" button; sections avoid page breaks.
- Pack section takes the full close-out row (was cramped in a half column).

Also: Ose's delivered pack had frozen BEFORE his referee answers existed
(generated 22:31, references pushed later) — honest behaviour, wrong demo
artifact. Reset on his side of the walk; the re-freeze carries both
references in full (verified: 9 quotes, 8 Q&As rendered).

954 tests. Pushed (`191edc2`). Figma frame for the document still owed —
built under Ose's direct act-don't-ask order; mirror + sign-off when he's
back.

---

## 🗂 24 Aug 2026 — the candidate file: paperwork gets its own screen, and the pack carries RTW

Ose, mid-test: compliance and the other handover paperwork had no home outside
the shortlist workflow — completing RTW meant re-entering a flow whose work
was finished. Built `/agencies/candidates/[candidateId]`, **the candidate
file**: the operational record (compliance, references, placement) with a
cross-link to the evidence map, which stays the judgement side. New GET
`/api/agency/candidates/[candidateId]` serves identity + role + derived phase.

**References extracted to one shared component**
(`components/agency/candidate-references.tsx`) — the file and close-out render
the SAME control; close-out keeps its outstanding-count warning via
`onRefsChange`. Two drifting copies avoided (the safeNextPath lesson).

**Every surface routes to the file:** the agency-wide candidates list (rows
now open the file, which links onward to the evidence map), candidate names on
the selection screen's round rows, close-out, and step 06.

**The pack carries the paperwork.** `HandoverSnapshot.compliance` freezes RTW
AS WORDS — "Evidence seen" / "They say none needed", acts and reported
answers, never machine values and never a ruling on a person — plus note,
check date, expiry, notice period, and the employer-check notice, rendered as
section 02 of the document (packs frozen before this have no key and skip the
section; a frozen document renders what it froze). A test pins that machine
values cannot leak into the frozen words.

**Delivery is the real freeze line now.** A DELIVERED pack is immutable
forever. An undelivered pack is a draft: re-generating re-derives it and
UPDATES the same row (audit action `regenerated`), so RTW completed after the
first freeze can join the pack — "Re-freeze with the latest record" button on
the undelivered pack. Still exactly one pack per candidate per role.

955 tests, build clean (`cfeb73c`). Figma mirrors owed for: the pack document,
the candidate file, and the three-phase screens — all built under Ose's
act-don't-ask order; sign-off session when he's back.

---

## 🎨 24 Aug 2026 — design pass: the candidate file reads as a file

The file screen was four equal cards that never answered its one question —
what still needs doing before this person can be handed over. Designed
(`6e22118`):

- **The folder tab** — the header is the file's edge: a lip carrying
  CANDIDATE FILE · CAN-ref on tint, the body carrying the person. The one
  paper allusion on the screen, spent there only.
- **The readiness row** — TRAVELS INTO THE PACK: right to work / references /
  placement, each *recorded* or *not yet*. Dots and words, deliberately no
  bar and no percentage: paperwork has states, people do not have scores.
- **Live without reload** — compliance and placement gained an `onSaved`
  callback (fired after their audited writes), references already reported
  rows; the row re-reads on any of them. Verified against Ose's real walk
  state: references 2 of 2 in · placement recorded · RTW not yet.
- Chanel pass: the ref appeared twice (tab + sub line); the tab owns it now.

955 tests. On staging.

---

## 🔚 24 Aug 2026 — the loop ends, and the file appears where the work is

Three walk complaints from Ose, all confirmed real (`730e672`):

- **"Handover goes nowhere."** Close the role now happens ON close-out — one
  act, in place, closure mail counts reported back — and a closed role renders
  its terminal state: "{ref} is closed. This desk is done." with retention
  running and a door back to the dashboard. No more routing to buried step 07.
- **"Do I have to stare at it?"** No. Once delivered, the pack collapses to a
  record line — "on record, frozen {date}, immutable since delivery" — and
  opens on demand (View the pack / File the pack away). The hand-off cards
  stay visible outside the collapse.
- **"Does the candidate file appear somewhere?"** The dashboard queue now
  surfaces **FILE** rows: any placement in flight (offered counts — the
  employer's check precedes the start date regardless of the offer's
  paperwork) whose candidate has no RTW recorded → "Record {name}'s right to
  work — the employer's check comes before the start · starts {date} · open
  the file". Verified live against Ose's real state (CAN-01, starts 25 Aug).
  Candidates also joined the nav on the selection and close-out screens.

A parallel session is reworking the dashboard simultaneously (handoversRes,
roleLandingPath, phase chips on role cards) — anchors re-read before every
edit, `git ls-remote` before every push, no clobbers.

955 tests, build clean.

---

## 🌱 26 Aug 2026 — ROL-2409 seeded for the walk-through, and two blockers found

Seeded a fresh demo role at Ose's request: **ROL-2409 · Business Analyst —
Automation** (Meridian Health), 9 parsed requirements, 3 constraints, and
**8 candidates ingested through the real path** (POST /candidates → parse →
score), so evidence and scores are genuine, not fixtures. Deliberate fit
spread for the compare matrix: 97 · 70 · 62 · 48 · 33 · 23 · 18 · 10. All
eight use `@example.invalid` addresses.

**Matching now knows the lean-frame account.** It was opted in but had
**zero career_evidence rows**, so `runMatchScan` never saw it — the pool is
built from evidence cards, and a user with none contributes nothing. Built
its bank through the product's own path (`/api/career-profile`, mode=build,
against the CV already in that account's tailor_history): **14 cards**
(8 quant · 3 craft · 2 systems · 1 scope). ROL-2409 published for matching,
min score 50.

### Blocker 1: the Anthropic key on this machine is a placeholder

`~/.config/tailr/tailr.env` holds the literal string `[SENSITIVE]` for
`ANTHROPIC_API_KEY` (11 chars) — and so does `.env.development.local.bak`.
Verified live: 401 `invalid x-api-key`. **Local dev cannot parse, score,
tailor or scan.** Same failure class as the `SET_ME_…` service-role key that
blocked sign-in for four weeks (see START HERE). Seeding was routed through
deployed staging, which has a real key in Vercel.

### Blocker 2: the Anthropic account is out of credit

The match scan failed with `400 … "Your credit balance is too low to access
the Anthropic API."` The eight candidate ingests spent what was left. So:
role, candidates, evidence and publish are all in place, `role_matching` is
enabled at min 50, and the scan job is `failed` awaiting credit. **Once Ose
tops up, re-publishing (or the cron) re-queues it — no rebuild needed.**

**Notice safety re-run.** A later walk-through had re-queued a notice against
one REAL personal address, plus the eight new fixtures. Re-applied both
layers: every staging identity blacklisted (23 rows) and the queue emptied.
`still_scheduled: 0`, `candidates_not_covered: 0`.

## 🗺 3 Sep 2026 — the smooth-flow plan: adopt the prototype's projection, keep the app

Ose supplied a Claude prototype (`tailr-b2-b.zip`, one client-side store,
four personas) and a consolidated product/UX review of it (1 Sep). His
brief: do not rebuild; adopt how smoothly the prototype projects the flow,
keep the main app, strip the AI-flavoured copy, solidify the processes.

**Written:** `docs/B2B-SMOOTH-FLOW-PLAN.md`. Six patterns to port (role
header + ownership strip, next-action engine, handoff receipt, Today queue
grouped by who is blocking, HM home as "what needs you", sub-state vocabulary
on the phase chips), the copy that goes, the navigation faults, five process
seams to harden, and a consumer-side "your application" projection for quiet
matching plus a recruiter-authored brief. Seven waves, each browser-verifiable
on both hats.

**Found on the way, not fixed (Wave 0 of the plan):**
- The bare-role-URL bounce: `roleLandingPath` redirects `/agencies/roles/:id`
  unless `?flow=shortlist` is set, and only the interviews sidebar sets it.
  "This role" on close-out and the dossier, every crumb, the step-06 rail and
  the dashboard's `openRole` all link bare, so on any role past submission
  they bounce.
- Seven recruiter pages bypass `AgencyNav` with five hand-rolled "Navigate"
  lists; the two workflow pages have no route navigation at all.
- `PhaseRail` and `AgencySwitcher` are missing on step-06 and the dossier.
- `HiringNav` highlights nothing on `/hiring/roles/:id` and `/hiring/briefs/new`.
- The workflow page keeps a second six-item step array beside
  `WORKFLOW_STEPS`; `stepLabel()` is exported and unused.

**Corrected:** the `tailr-b2b` skill said quiet matching was "decided and
designed, not built". It is built (`lib/matching/**`, six migrations,
`/found`, tailor-first apply) and was walked on real data; the skill now says
so.

**Ose's clarification, same day, and Wave 5 rewritten to it:** the brief is
not a matching feature. It is the job description with all its details, and
it is now the recruiter's to create (step 01 intake becomes the brief; the HM
"Post a brief" becomes a secondary path that pre-fills it). And for consumer
matching, the recruiter should see the list of Tailr users who meet the
score. That reverses the settings screen's own promise ("the agency is told a
rounded count, never who"), so the plan builds it behind a NEW third consumer
opt-in, `discoverable`, off by default, audit-coupled through `setConsent()`,
list derived live, one action (Invite to apply), CV and contact details still
only on application. Needs its own DPIA line and a lawyer pass on the switch
copy before a real user sees it. Ose has confirmed the direction.

Nothing shipped. No code changed.

## 🧹 4 Sep 2026 — Wave 0 of the smooth-flow plan: one nav on every role screen, and links that stop bouncing

First wave of `docs/B2B-SMOOTH-FLOW-PLAN.md`, on Ose's "start wave 0".
Navigation hygiene only: no design, no schema, no copy beyond labels.

**The bounce, fixed at the source.** `roleLandingPath` forwards the bare
role URL past the workflow once a submission exists, and only the interviews
sidebar carried the `?flow=shortlist` way back. Every other link inside a
role — "This role" on close-out and the dossier, every crumb, the step-06
rail, the dashboard's "Open the submission" card — linked bare, so on any
role past submission it delivered you back to the screen you clicked from.
Now `workflowHref(roleId, step?)` in `lib/agency/phases.ts` is the only way
to link the workflow from inside a role (always carries the flag), the
shortlist chip on the phase rail uses it (it was inert on every role past
phase one), and a `?step=` deep link counts as asking for the workflow. A
test scans the five role screens and fails on any bare role link.

**One nav, every screen.** `AgencyNav` now renders on all six role screens
too, with no current item (nothing global is current inside a role), and a
new `RoleRail` (Shortlist flow ✓ · Interviews · Close-out, plus a leaf such
as Dossier) replaces the five hand-rolled "Navigate" lists. The workflow and
step-06 pages, which had no route navigation at all, gain the switcher, the
global nav and — on step-06 and the dossier — the phase rail they were
missing. Briefs, Clients, Audit and Settings are reachable from the screen
recruiters live on for the first time.

**Small things from the inventory.** `PANE_STEPS` in `lib/agency/steps.ts`
replaces the workflow page's own filtered copy of the steps; the eyebrow and
crumb use `stepLabel()` (exported and unused until now). `HiringNav` keeps
Dashboard lit on `/hiring/roles/:id`, marks "Post a brief" current on the
form, and the form renders the nav at all. "← Back to role" on interviews,
which forwarded to itself, is "← Shortlist flow" and goes there.

**Deferred to Wave 3, deliberately:** `/agencies/roles` (a new screen, so
Figma first) and the "Dashboard → Today" rename (the page is not a queue yet;
renaming it early would mislabel it).

**Verified:** typecheck clean, 982 tests (four new files/blocks: bare-link
scan, pane steps, hiring nav, workflowHref), production build clean. **Not
clicked by a person** — the role screens sit behind sign-in and this machine
has no session; Ose's walk on staging is the click-through, per the plan's
Wave 0 verify step (a role in each phase, every nav link, no bounce, reload
holds).

## 🧭 4 Sep 2026 — Wave 1, first half: the next-action ladder, the role facts, and the header frame for sign-off

Second wave of `docs/B2B-SMOOTH-FLOW-PLAN.md`, on "start wave 1". Split in
two because the header is UI and the Figma rule holds: the engine and the
routes are built and tested; the component waits on Ose's sign-off of the
frame.

**The frame.** `02 · Role header · owner, waiting on, since, next action`
(Figma `AWRRbEOX6rLsltutFDL3zs`, node `300:2`, beside `01 · Three phases`).
The header as it renders on a recruiter role screen with five callouts, six
worked moments across both hats, the full sub-state vocabulary (chip → the
fact that produces it → who is waiting), and the five lines it holds.
Corrected against the schema before anyone reads it: a round "happening" is
a status flip with no end timestamp, and a pack is generated then handed
over — there is no frozen state and no hire decision value.

**The ladder.** `lib/agency/next-action.ts`: `deriveSubState(facts)` and
`nextAction(facts, hat, roleId)`, pure, browser-safe (its only runtime
import is phases.ts, and a test pins that). Nineteen sub-states ordered so
the thing that unblocks the most wins: the recruiter's own acts, then the
client's, then the candidate's, then the waits nobody can shorten. Per-
candidate loop state from rounds alone; "take to close-out" is derived from
the closest fact there is (last completed round decided advance at or past
planned_rounds — a plan, never a gate). `since` is the timestamp of the fact
that opened the wait, `ageLabel` turns it into "3 days", never a deadline.
35 tests walk a role through every rung on both hats and pin the property
that matters: exactly one party waits, and a hat acts iff it is that party.

**The facts.** `lib/agency/role-facts.ts` assembles `RoleFacts` server-side
from reads that already exist (`listRoundsForRole`, `listOpenSlots`, the
dashboard's candidate/review/decision shape), plus a profiles lookup for the
owner's *name* (never email — the value reaches the client's header).
`listRoundsForRole` now carries `candidateResponse` and `createdAt`;
`listOpenSlots` carries `offeredAt`. Both additive.

**The routes.** `GET /api/agency/roles/:id/header` (recruiter) and
`GET /api/hiring/roles/:id/header` (client). The client route ties the role
to the caller's contact ids through four tables before reading anything,
answers "not found" rather than "forbidden", never serialises the facts,
and coarsens the shortlist phase to SHORTLIST IN PROGRESS so the recruiter's
counts stay the agency's working. Source-scan tests pin all four.

**Not built yet, by the rule:** `RoleHeader` itself, on the six recruiter
screens and the client's role page. Next session starts there the moment
the frame is approved.

**Verified:** typecheck clean, 1,017 tests, the two new routes exercised by
source scan only — a live call needs a session this machine does not have.

## 🚀 4 Sep 2026 — the refinement, built as one version: the header everywhere, the receipt, Today, and the client's home

Ose, on the sign-off ask: "Fuck the phases, build a version of what the
refinement should look like then come back to me." So the gates came off
and the visible refinement shipped as one build on staging. The Figma frame
`02 · Role header` (300:2) stands as the reference it was built to; it was
not signed off first, on his instruction.

**The role header** (`components/agency/role-header.tsx`) renders on all
five recruiter role screens and the client's role page, in place of the
crumb bar, the phase rail in it, and the sidebar's Active role box (the
owner select moved into the header — it is the one stored fact, and this
is now the one place it is set). Context line · phase rail carrying the
sub-state · title · owner · waiting on · since · next-action chip. It reads
`/api/agency/roles/:id/header` or `/api/hiring/roles/:id/header`, renders
nothing until loaded, and refreshes on focus and on the `ag:role-changed`
event the workflow (decisions, submission) and interviews (every reload)
pages dispatch.

**The handoff receipt** (`components/agency/handoff-receipt.tsx`) sits
under the header after a seam: Confirmed · Now owned by · Their next task ·
Then, from `handoffFor()` in next-action.ts — derived on render, so it
survives a reload and cannot say "sent" when nothing was. Dismissal is per
session and per event.

**Today** (`/api/agency/today` + the top of `/agencies`): one row per open
role from the same ladder, grouped by who is blocking — Needs my decision ·
Waiting on clients · candidates · a colleague · Booked · Done. The first
two always render so an empty group says so. The old "Needs you now" cards
stay as "Also needs you" for what the ladder does not see (rights requests,
client signals, parse failures); screening, calls and silent clients left
them because Today covers those. The nav item is **Today** now.

**The client's home** (`/api/hiring/today` + the top of `/hiring`): what
needs them, acts first, then waits, each row a door to their role page.
Headline from the acts. The nav item is **Home**. `lib/agency/client-header.ts`
carries the four-table tie check and the shortlist coarsening for both
client routes, so the header and Today cannot fork.

**Not in this build:** Wave 4 (decisions-complete action, handover
checklist, proxy-hire rule) and Wave 5 (recruiter-authored brief, the
discoverable list) — those are schema and product changes, not the look of
the refinement. `/agencies/roles` list also still to come.

**Verified:** typecheck clean, production build clean (all four routes
present), 1,041 tests green. **Not clicked by a person** — every
screen here sits behind sign-in and this machine has no session. Ose's
walk is the verification: open a role in each phase on both hats, watch the
header's sentence, dismiss a receipt, and read Today.

## 📅 5 Sep 2026 — submission starts the interview workflow: the client chooses who, and the calendar proposes when

Ose: after the recruiter submits, the role "sits somewhere"; submission
should trigger the interview workflow, the hiring manager should get one
clear task to offer times, and instead of picking times by hand it should
scan the calendar of their choice and propose a range sized to the
candidates chosen. Built as one piece.

**The seam.** The inventory found the hole precisely: decisions existed
only behind the portal token, one candidate at a time, and the client's
workspace could not see the shortlist at all — the ladder's CTA "Open the
shortlist" pointed at a page that could not render one. The recruiter's
submission to a contact is already their deliberate disclosure
(`submission_recipients.contact_id`, switches frozen into the snapshot), so
the workspace now reads that same snapshot for the recipient contact
(`lib/agency/client-shortlist.ts`). Nothing widened.

**The task.** `/hiring/roles/:id/interviews` — "Set up interviews", two
steps on one screen. 1 · Who: each shortlisted candidate is Interview or
Not for this role (a signal, never a removal; a decision already taken in
the portal is shown locked, never overwritten). 2 · When: interview length,
a date range, then either *Scan my calendar* (busy intervals only, nothing
stored) or *Propose windows across these days*; `proposeWindows()` in
`lib/calendar/windows.ts` returns one window per candidate plus half again,
never fewer than two, inside working hours, clear of busy time, spread
across at least two working days, capped per day, and says plainly when the
range cannot fit them. Untick, confirm. Decisions land in `client_actions`
against the recipient row as the portal writes them; windows land in
`availability_slots` through `offerSlot`, one audit row each. Receipt on
confirm; the recruiter's next action becomes "Book round 1".

**The ladder.** After submission the client's sentence is "Choose who to
interview from N candidates" with the CTA on the setup screen; the
recruiter's chip reads READY FOR INTERVIEWS · WITH THE CLIENT and their
sentence "<client> is choosing who to interview"; the receipt says the
interview workflow has started.

**Calendars.** Google Calendar and Microsoft 365 behind one interface
(`lib/calendar/providers.ts`): OAuth with a nonce cookie and the signed-in
user checked before the code is exchanged, busy time only (freeBusy;
calendarView selected to start/end/showAs), tokens sealed with
AES-256-GCM under `CALENDAR_TOKEN_KEY` and stored in
`public.calendar_connections` (migration `20260905090000`, service-role
only). A provider whose credentials are not in the environment shows
"not set up yet" rather than a button that does nothing; the manual range
works today with none of them.

**Ose has to do two things before the calendar scan works on staging:**
1. Run `supabase/migrations/20260905090000_calendar_connections.sql` in the
   tailr-staging SQL editor.
2. Set env in Vercel, **Preview scope**: `CALENDAR_TOKEN_KEY`
   (`openssl rand -base64 32`), and for each provider wanted
   `GOOGLE_CALENDAR_CLIENT_ID/SECRET` (Google Cloud → OAuth client, redirect
   `<business origin>/api/hiring/calendar/callback/google`, scope
   calendar.readonly) and/or `MICROSOFT_CALENDAR_CLIENT_ID/SECRET` (Entra
   app, redirect `.../callback/microsoft`, Calendars.Read + offline_access).

**Verified:** typecheck clean, 1,063 tests (window maths, the disclosure and
attribution lines, the callback's check order, the migration's grants),
production build clean with the eight new routes. Not clicked by a person;
no calendar has been connected anywhere yet — the OAuth exchange is
verified by reading, not by a live round trip.

## 🧱 5 Sep 2026 — the rest of the plan: the recruiter's brief, the roles list, the handover checklist, the discoverable list

Ose parked the calendar connections and said continue. Four pieces, one
build.

**The brief is the recruiter's (Wave 5a).** Intake names the hiring
manager (`job_roles.contact_id`, migration `20260905100000`, checked against
the caller's agency before it is written), the planned rounds (1–6, a plan
never a gate) and the start target. Naming the contact puts the role in
their workspace (`listClientRoles` ties on it) and their name on the header
(`getRoleFacts` reads the role's contact first, then a brief's).
`acceptBrief` copies a client-written brief's contact onto the minted role so
both paths converge. The client's nav demotes "Post a brief" to "Send a
brief" — still there, no longer the primary act.

**Roles (`/agencies/roles`).** The map to Today's queue: every role, where
it is, who holds it, who it waits on, what happens next, from the same
ladder (open rows from `/api/agency/today`, closed from the dashboard).
Open · Mine · Waiting on others · Closed, plus search. New nav item; the
dashboard's own section is "Open roles" so one rail never says Roles twice.

**The handover checklist (Wave 4).** `agency.handover_items` (migration
`20260905110000`): five items — references received, right to work seen,
placement recorded, start date agreed, terms confirmed. Four are DERIVED
from facts the record holds and cannot be ticked by hand; terms is the
recruiter's word. Anything the facts do not settle is resolved as done,
waived with a reason, or not applicable — the reason is mandatory in code
and in a check constraint, audited as `has_reason` not content.
**`deliverHandoverPack` refuses while any item is open** and names what is
outstanding; the close-out button is disabled with the same list as its
title. Nothing is auto-completed on delivery.

**The discoverable list (Wave 5b).** Migration `20260905120000`:
`match_preferences.discoverable` (off by default, written only by
`setConsent()` with its event; subject check and `CONSENT_COPY_VERSION`
moved — the settings promise "a rounded count, never who" is now "unless
you turn on the third switch", so anyone on the old wording is asked again),
`role_recommendations.state` gains `invited` (service-role only via the
guard trigger), and **`agency.matched_people(role_id)`** — the one read of
the list, joining the recommendation to the opt-in inside the database,
execute to service_role only. Step 03 gains a "Matched on Tailr" card:
the scan's liveness, then a row per person who chose to be seen — name,
headline, band (fit · strong · very strong, never a rank), the frozen
evidence map with MISSING as MISSING — and one action, **Invite to apply**,
which marks the recommendation and shows on their /found card. People who
match but did not opt in stay in the bucket, never listed. The settings
page has the third switch with the plain sentence about what it discloses.

**Ose has to run three migrations in tailr-staging, in this order:**
`20260905100000_role_contact.sql`, `20260905110000_handover_checklist.sql`,
`20260905120000_discoverable.sql`. (And `20260905090000_calendar_connections.sql`
is already run.)

**6 Sep: all of it verified on staging by effect** (a read of the catalogue,
not the SQL editor's "success"): the subject constraint holds four values,
the state constraint holds `invited`, `invited_at` and `discoverable` exist,
`agency.matched_people` exists, and `handover_items`, `job_roles.contact_id`
and `calendar_connections` are all present. The third migration had failed
part-way the first time — it re-declared the subject constraint without
`application`, which the apply RPC writes — and `20260906090000_consent_subject_repair.sql`
put it right; the original is corrected for fresh environments and a test
pins the set.

**Still standing:** a lawyer pass on the discoverable switch copy before a
real user sees it, the same gate as the capture consent.

**Verified:** typecheck clean, 1,090 tests green, production build
clean. Not clicked by a person.

## 🧽 10 Sep 2026 — Ose's review: the dashboard cut to live roles, the slowness fixed at its cause, and the scan shown where candidates arrive

Ose walked staging and dictated a review. Three of its items built here; the
rest recorded below, unbuilt.

**The dashboard is live roles and nothing else.** It carried seven bands —
Today, Also needs you, briefs, the queue, live roles, clients, desk health —
and a nav whose four sections expanded into more of them. His words: "it's
too busy… for MVP let's skim this down completely… just keep it to live
roles." Now one band, one row per live role, each carrying what the ladder
says it needs next, with the search narrowing those rows. The nav's
expanding sections are gone entirely. Briefs still surface through the nav's
own waiting count. The page went from 675 lines to 422; the attention-card
engine, the queue builder and the role filter went with the bands.

**The slowness had one cause, and it was mine.** `/api/agency/today` called
`getRoleFacts` once per role in a loop, and each call ran about a dozen
queries: twenty open roles was several hundred round trips before the
dashboard could paint. I flagged the risk in that route's own comment when I
wrote it, and it arrived. `lib/agency/role-facts.ts` is now
**`getRoleFactsBatch`** — each table read ONCE with an `in (…)` and grouped
in memory, a fixed query count whatever the role count — and `getRoleFacts`
is a one-role call into it, so there is still one assembler. The client's
side (`/api/hiring/today`) batches the same way, per agency, and the client
projection was extracted so the single read and the batch cannot drift.

**The scan is shown where candidates arrive.** His ask: "where we parse the
requirements first and we are scanning for candidates… create a window in
that add candidates part that shows either the process or the profiles or
the people who are being scanned. Let's add that first." Step 03 now carries
the whole process: needs-requirements → publish-and-scan (with the minimum
score, right there) → scan running → checked on a date, then the people. It
used to render only once matching was already live, so a fresh role said
nothing and the publish control sat far below at role level.

**Decided with him before building:** the window shows the process and the
people who matched *and* turned on the discoverable switch. Everyone else
the scan touched stays a rounded count, never named. His words: "process
plus matched people, no un-opted profiles." So the consent wall is exactly
where migration `20260905120000` put it.

**The rail bug he caught.** "The shortlist workflow navigation appears on the
bottom of the main navigation, which is just wrong." It was: the seven steps
and the global nav were stacked in one sidebar with identical styling, so the
role's rail read as more global nav. Both role rails are now a named group
with a rule above them (`.ag-rail-group`). If he wants the steps out of the
sidebar altogether that is a Figma frame, not a hygiene fix.

### Recorded from the same review, NOT built

1. **The brief becomes the recruiter's, and creating it creates the role.**
   His words: the client brief "should initiate the role, and that is the
   responsibility of the recruiter" — carrying the number of interview
   stages, the role information and the attached JD, which then goes to the
   hiring manager; the brief then identifies the role ("here's the brief,
   here's what this role is, this role is live, it's in shortlisting").
   Intake already carries those fields (5 Sep, `job_roles.contact_id`), so
   what is left is the direction — today a brief flows client → recruiter,
   and he wants recruiter → client — and what then happens to the briefs
   inbox. Needs a decision before code.
2. **Confirmed as already right:** shortlisting done → candidates get the
   link → the client is prompted for calendar availability → that starts the
   interview workflow. Built 5 Sep, and he described it back unprompted.

**Verified:** typecheck clean, full suite green, production build clean.
Not clicked by a person — Ose's walk is the verification.

## 🗓 10 Sep 2026 (later) — the interview phase spec, and its foundation

Ose specified the interview phase in full: a **batch** scheduling workflow,
not ten separate ones. Recorded verbatim in intent as
`docs/INTERVIEW-PHASE-PLAN.md`, with an honest map of what his MVP list
already has in the product (most of the calendar half shipped 5 Sep) and
what is genuinely new. The promise it is all serving: *choose who you want
to interview, approve your availability once, and Tailr coordinates the
rest.*

**Built now, the foundation everything downstream reads:**

- **Interview rules** (`agency.interview_settings`, migration
  `20260910090000`): interview type, duration, location kind and detail,
  date range, minimum notice, buffer, maximum per day, rescheduling policy.
  One row per role, audit-coupled, no authenticated writes. Plus
  `agency.interview_templates` for reuse across roles. Before this the
  numbers existed only as arguments to `proposeWindows()` in the browser —
  nothing stored, so nothing enforceable, reusable or visible to the
  recruiter.
- **Capacity validation** (`lib/calendar/capacity.ts`, pure): measures the
  ticked windows against the rules and the cohort, and reports usable slots,
  spare, and why any window was rejected — inside the notice period, over
  the daily cap, shorter than the interview. Ose's line: twelve candidates
  against seven slots must not proceed without a clear warning. It warns; it
  never blocks, because judgement belongs to people.
- **The client's set-up screen** now asks the rules once and shows the
  verdict live as they tick windows.

**Two traps hit and recorded.** The audit log's `entity_type` has both a
check constraint and a TS union, held together by a test after a rebuild
once silently dropped `member` — so `'interview'` was added to both, with
the new list built from the deployed one. And importing `DEFAULT_SETTINGS`
from a module that reaches `agencyAdmin` dragged `next/headers` into the
browser bundle and failed the build, exactly as CLAUDE.md's lesson says;
the shape and validator now live in `lib/agency/interview-rules.ts`, which
imports nothing, with a test pinning that.

**Two conflicts raised for Ose, not resolved:**

1. **Candidate self-booking reverses a settled decision.** §5.4/§5.5 (13–14
   Aug) says the recruiter books rounds. The spec has candidates pick from
   the open pool. Better for batch, but it is a reversal, and what goes is
   the recruiter's control over who is seated when. The mechanism already
   allows it: double-booking is prevented by the partial unique index on
   `interview_rounds.slot_id`, not by the recruiter being the only actor.
2. **"Recommended candidates" collides with `role_recommendations`**, which
   means a role recommended *to a person*. Same word, opposite direction,
   and the repo already has a scar from reusing "shortlist". "Interview
   cohort" is clean; alternatives for the other half are in the plan.

**Ose to run in tailr-staging:** `20260910090000_interview_settings.sql`.

**Verified:** typecheck clean, 1,106 tests, production build clean. Not
clicked by a person.

## 🎟 11 Sep 2026 — candidates self-book, and the cohort is the cohort

Ose settled both conflicts: **candidates self-book, the recruiter just has
visibility of what has been booked**, and the subset the client chooses is
the **interview cohort** ("recommended candidates" is dropped — it pointed
the same word the opposite way from `role_recommendations`).

This amends §5.4/§5.5, where the recruiter booked rounds. What did NOT
change is the mechanism: double-booking was always prevented by the partial
unique index on `interview_rounds (slot_id)`, never by the recruiter being
the only actor — so moving who claims a window weakens nothing.

**How it works now.** Confirming on the client's set-up screen records the
decisions, offers the windows, and then invites the cohort:
`inviteCohort` (lib/agency/cohort.ts) creates one round per chosen candidate
with **no slot and no time** — the round IS the invitation — mints a booking
token and sends a self-booking email with no calendar attachment, because an
.ics for an unchosen hour is a lie a phone will put in someone's week.

The candidate's doorway now has two shapes. A round with a time held keeps
the old confirm/decline. A round without one shows the windows still free,
in their own timezone, one tap each. Claiming writes `slot_id` with
`.is("slot_id", null)` and reads the constraint's answer: a `23505` is
somebody a second quicker, and the page re-renders honestly with that window
gone rather than pretending it failed. Windows offered are filtered by the
role's own rules — the notice period, already held, revoked, long enough for
the interview, and never a window offered against a different role.

Nobody is invited twice: a candidate with a live round is skipped, because
two links to one person is how somebody ends up holding two windows.

**Verified:** typecheck clean, 1,121 tests, production build clean. Not
clicked by a person — and note the email guard means invitations only
actually send to allowlisted addresses on staging, which is the safety net
working, not a failure.

**Still to build from the spec:** hold as a third decision and the
persistent action bar, the cohort scheduling dashboard for the client, the
recruiter's read-only view of the same board, reminders, rescheduling,
video links and waves.

## 📋 11 Sep 2026 (later) — the cohort scheduling board, one derivation and two hats

Ose: "build the cohort dashboard." Built for both sides at once, because
candidates book themselves now and the recruiter's half of that bargain is
seeing the board fill.

**One derivation.** `getCohortBoard` (lib/agency/cohort.ts) and the pure
`lib/agency/cohort-status.ts` are what both screens read, so the client and
the recruiter can never disagree about who is booked. Status is derived from
the round and never stored: no slot is awaiting a choice, a slot is booked, a
decline is "no suitable time", a round whose time has passed is a write-up
due until the write-up exists.

**Ose's status list, mapped honestly rather than faked.** He listed Selected
→ Invitation sent → Booked → Confirmed → Interview complete → Feedback due.
Two of those do not exist here and the module says so: *Selected* is a
decision on the shortlist before any round exists, so it belongs to that
board; *Booked* and *Confirmed* are the same event once candidates choose
their own time, and showing both would be two names for one fact.

**What each hat gets.** Identical rows; a different closing sentence. The
client is told they can offer more times and gets the link to do it; the
recruiter is told nothing here seats anyone. The recruiter's route has no
POST at all and never touches `slot_id` — visibility, as agreed.

**The capacity line, where it matters most.** The board compares windows left
against people still to book, and says plainly when there are fewer windows
than people — the same arithmetic as the set-up screen, at the moment it
actually bites.

**Sending a link again mints a fresh one, and the board says so.** The stored
token is a hash and cannot be reversed, so a reminder is necessarily a new
link and the old one stops working. Better to state that than to let someone
wonder why the first email died. Somebody who already holds a time cannot be
reminded of anything, and is not offered the button.

**Verified:** typecheck clean, 1,134 tests, production build clean. No
migration — the board reads rounds that already exist. Not clicked by a
person.

**Still to build from the spec:** hold as a third decision with the
persistent action bar, reminders on a schedule rather than on a click,
rescheduling, video links, and invitation waves.

## ✋ 11 Sep 2026 (evening) — hold, and the action bar

Step 1 of Ose's interview spec, finished.

**Hold** is the third decision (migration `20260911090000` widens
`client_actions.action`). It is the call a client who is unsure would
otherwise have had to make as a decline — the wrong signal entirely, and one
that reaches a candidate as a closed door. It is also the reserve that
invitation waves will run on when they are built.

Like every other client action it is a signal on a submission and never a
removal: same insert path, same audit row, nothing hidden from the
recruiter, nothing sent to the candidate. Only the interviewed become cohort
members, so a hold invites nobody.

The list of allowed decisions lives in ONE place (`CLIENT_DECISIONS`) and
both the library and the route validate against it, so a fourth cannot
arrive by being typed into a route. The constraint was rebuilt from the
deployed list, keeping the portal's own `approve` and `question` — the same
discipline as the audit entity-type rebuild that once dropped a value.

**The action bar** is sticky at the foot of the set-up screen, carrying the
count, what is still undecided, how many windows are about to be offered,
and the one act. The confirm used to sit at the bottom of a long screen, so
on a cohort of fifteen you made fifteen decisions and then went looking for
the button. It also saves when nobody is being interviewed, because "none of
these" is still an answer the recruiter needs.

**Verified:** typecheck clean, 1,142 tests, production build clean.

**Ose to run in tailr-staging:** `20260911090000_client_action_hold.sql`.

**Left from the spec:** reminders on a schedule rather than on a click,
rescheduling, video links, and invitation waves.

## 🌊 11 Sep 2026 (night) — waves, scheduled reminders, rescheduling and joining links

Ose: "build everything please with clean code." The rest of the interview
spec, in one migration (`20260911100000`) and four small modules.

**Waves** (`lib/agency/waves.ts`). A pure planner decides how many go out;
everything else asks it. Capacity is always the binding constraint, never
the wave size — inviting five into three windows recreates the exact race
waves exist to prevent — and the reason a release was the size it was is
shown rather than inferred. **Wave one is not a special case**: the first
invitation is simply the first release, so a rule that caps later waves can
never fail to apply to the first.

Two deliberate lines. **No ranking**: the reserve keeps the order the client
decided in, not a score Tailr invented. **Hold is not the reserve**: someone
marked hold stays held, because auto-releasing them would override the
judgement just recorded — the reserve is people the client said they want to
interview who have not gone out yet.

**Scheduled reminders** (`lib/agency/interview-reminders.ts`). A nudge to
somebody still choosing, and a reminder the day before an interview they
booked. Each stamps the round when it goes, and quiet is measured from the
LAST contact rather than the invitation — without both, this is a machine
for mailing people every hour. One unreachable address is counted, never
thrown, so it cannot stop everybody else's.

**Rescheduling** (`rescheduleBooking`). The candidate moves their own
interview inside the client's policy and allowance. The new window is taken
BEFORE the old is released, because the other order can leave somebody
holding nothing at all. Every refusal names the next step; "you cannot" with
no explanation is what makes a candidate email a recruiter.

**Joining links.** A standing link the client pasted into their rules is
carried through to the people they are meeting. Tailr does NOT mint Meet or
Teams links: its calendar consent is deliberately read-only, and widening it
to write events is a decision rather than a convenience. Anything that is
not a link stays a description.

All four hang off the cron, which now reports nudges, reminders and waves
released. `releaseDueWaves` is deliberately dumb — it asks the planner about
each live role and lets it answer zero, which is cheaper than keeping a
schedule in sync with reality.

**Verified:** typecheck clean, 1,165 tests, production build clean.

**Ose to run in tailr-staging:** `20260911100000_waves_reminders_reschedule.sql`
(and `20260911090000_client_action_hold.sql` if it has not gone yet).

## 🧭 11 Sep 2026 (late) — the consistency pass: one model, said the same way everywhere

Ose: finish the build, make the screens and flows logically sound, tidy both
navigation bars, fix the UI still wrong in the flow. An audit of every screen
and both navs found the build telling two stories. All of it fixed.

**The one that mattered: round one was self-booked and round two was not.**
`inviteCohort` skipped any candidate with a *live* round, and a completed
round counts as live — so after an advance the next round fell back to the
recruiter, and the ladder still said "Book round 2". Nothing was broken; the
product simply disagreed with itself. Now an invitation is blocked only by an
OPEN round, the reserve counts open rounds, and every round is self-booked.
The ladder says ROUND N GOING OUT and waits on the candidate on both hats.

**The recruiter's interviews screen was still a booking console** with the
read-only board bolted above it. Booking somebody in yourself survives —
the exception is real, a candidate with no email or one who rings — but it
is folded into a labelled `<details>` that says when it is for, and the
screen's copy no longer claims the recruiter seats anyone.

**Two screens were dead ends.** The workflow and step 06 rendered the seven
steps and no route to Interviews or Close-out at all. Both now carry
`RoleRail`. Step 06's rail also hard-coded a ✓ on every step but its own, so
it claimed progress the role may not have made; it shows numbers now,
because that page does not know.

**The hiring manager was being told they had interviews they did not have.**
A cohort round carries `scheduled_at: null` until somebody picks, and
"Coming up" counted those — rendering "No time set · Scheduled". It counts
booked interviews now and says how many are still choosing.

**Windows could be offered two ways**, one of them attached to no role and
obeying none of the interview rules — no duration, no notice, no daily cap.
That path is gone (`OfferTimes` deleted, 96 lines); `/hiring/interviews`
shows what is offered and points at the role.

**Both navs tidied.** The recruiter's eight flat items are two groups,
Navigate and Your desk. The key/label inversion is fixed (`roles` meant
Today). On the client's side, a role's own cohort screen lit "Home" while a
nav item named Interviews pointed elsewhere; it lights Interviews now.

**Copy swept** across both hats: fourteen places said the recruiter books,
arranges or confirms times, including two module headers that contradicted
the modules next to them.

**A new guard** (`self-booking-consistency.test.ts`) scans every screen for
"the recruiter books", pins the open-round rule, the honest counts and the
rails, so the product cannot drift back into two stories.

**Verified:** typecheck clean, 1,181 tests, production build clean. All four
migrations confirmed applied on staging by effect.

## 🪜 13 Sep 2026 — one level at a time: the recruiter sidebar shows the level you are working at

Signed off in Figma first (`03 · Navigation`, file `AWRRbEOX6rLsltutFDL3zs`),
beside `01 · Three phases` and `02 · Role header`.

**The sidebar showed four labelled lists and eighteen things to click** —
Navigate, Your desk, This role and Shortlist workflow — on the screen whose
one job is pasting a job description. Three individually-correct fixes made
it: role screens gained the global nav (3 Sep, because Briefs / Clients /
Audit / Settings were unreachable from it), the eight items became two groups
(11 Sep), and the role rail arrived because Interviews and Close-out were a
genuine dead end (11 Sep, later). **None of them is reverted.**

**`AgencyNav` has two scopes now.** Desk screens are unchanged: Navigate +
Your desk, eight items, current one marked. Inside a role the whole desk
collapses to one link — **← All roles** — and every global destination stays
one click from it, because it points at the level directly above a role.
Your desk does not render inside a role at all.

**The role's three phases are said once, in the header.** `RoleRail` and
`PhaseRail` built the same three hrefs from the same `phaseHref`; the header
also says which phase the role is IN, carries the sub-state, and is the only
one of the two that survives below 900px, where `.ag-sidebar` is
`display:none`. `RoleRail` is deleted (68 lines). The dossier's second role
fetch went with it — it existed only to feed that rail.

**The Client briefs count survives the collapse.** It is still the only thing
that surfaces a brief waiting in another of your agencies (four sat unseen
for a week). Inside a role it renders only when the count is above zero: the
guarantee, without a permanently-silent row beside a single link up. One
fetch, one component, both scopes.

**The way up needs no data, on purpose.** `RoleHeader` renders nothing until
its facts load and nothing at all if they fail — so the way ACROSS a role can
be absent, and the way OUT must therefore never sit behind the same fetch.
A test pins that.

**The workflow screen's chrome went from four bands to three.** The step
eyebrow and the Back / Next pair share one line (`.ag-stepbar`); they were
always about the same thing. Back / Next stays — below 900px the sidebar is
hidden, so on a phone those two buttons are the only way through the seven
steps.

**Counted, on the worst screen:** 4 labelled groups / 18 rail items → 1 group
/ 11, seven of them the steps. On Interviews, close-out and the dossier: 0
groups / 4.

**The hiring-manager nav was read beside it and deliberately left alone.** It
is desk-scope only, so it has no second level to collapse; both navs now say
exactly one level at a time.

**Guards re-pinned, then probe-mutated.** `agency-nav.test.ts` and
`self-booking-consistency.test.ts` now pin the new mechanism — role scope, at
most one labelled group per role screen, steps only where they are the work,
no desk item in the role scope, the unconditional way up, and the briefs
count. Six deliberate regressions were introduced one at a time and **all six
failed the suite**, so the pins are load-bearing rather than decorative.

**Verified:** typecheck clean, 1,191 tests, production build clean with
placeholder env. The new CSS was confirmed in the SERVED chunk, not just on
disk. The role sidebar was rendered from the real server HTML with the real
stylesheet at desktop and at 1440 / 1024 / 768 / 480 / 375 / 320 — the step
bar is one 52px line down to 480 and wraps to two below it, with nothing
overflowing at any width. Contrast measured: 4.86:1, 16.29:1, 5.59:1, all AA.

**Then Ose walked it on staging and the dossier read as stranded.** It hangs
off a candidate which hangs off a role, and it was the one role screen with
no crumb of its own — so with the desk collapsed it named neither parent.
It carries `ROL-0000 / CAN-00 / Dossier` now, built to the shipped
`.ag-crumb` pattern. The crumb comes from the ROUTE PARAMS, never the
payload: a dossier that fails to load is exactly when being stranded costs
something, so the labels degrade to "Role / Candidate" rather than the links
disappearing. Same rule as the link up, and pinned by two tests that were
probe-mutated.

**Not verified by me:** the signed-in walk-through on staging. Local
unauthenticated rendering reaches the role shell but not real role data.

## 📤 13 Sep 2026 (later) — step 07: a completed state that was still armed

Designed in Figma first (`04 · The submission screen, and the matched list`,
frame 347:2) and signed off. Three faults, found by reading the screen and
the route rather than by guessing.

**“Sent” was a live button.** After a successful send the primary still read
`✓ Submission sent` and was still ENABLED — disabled only while busy or on an
empty shortlist — so the instant a send finished it was clickable again, and
a second click minted a second snapshot, fresh portal links and another email
to the client. The route's only refusal is the right-to-represent gate;
nothing anywhere said "already sent". The primary stops existing once its job
is done: what replaces it is `.ag-sent-chip`, a fact with no pointer and no
hover, and the only primary left on the screen is the handoff card's "Go to
interviews". Re-sending survives as a secondary that opens an alertdialog
naming exactly what it will do.

**And it was worse after a reload.** `snap` is only populated by a send in
THIS session, so a role that had already gone to the client came back with
`snap === null` and offered a live "Send to client" as though nothing had
happened. `alreadySent` consults the derived phase as well.

**Typing the introduction was the slowest thing on the screen.** The pane's
derived lists were computed inside its render IIFE and `intro` is component
state, so every keystroke rebuilt every row: a Map lookup per candidate per
must-have, a requirements filter per candidate for gaps, and `resolveProbes`
per candidate. They are memoised at component level now, and `intro` is
deliberately not a dependency of any of them.

**The submission route rescored one candidate at a time** — roughly four
sequential round-trip waves each, so ten candidates meant forty waves in
series against `maxDuration = 60`, and `MAX_CANDIDATES_PER_ROLE` is meant to
go to fifty. It runs through a bounded pool of five now, writing results back
at their own index so the pre-sort ordering (and therefore ties) is identical
to the sequential version. Requirements are role-level and were re-read once
per candidate; the route already holds them and passes them in.

**One fix in the design was NOT built, and the frame says so.** The plan had
the route's second read of candidate / evidence / reviews collapsed into the
rescore's. Reading the two queries properly showed they fetch DIFFERENT
COLUMNS of the same rows, so collapsing them means widening a helper four
other callers share — they would all start pulling `call_answers` they never
use. Left alone, and recorded rather than quietly dropped.

**Also corrected:** `Candidate.source` omitted `"matched"` while the CHECK
constraint has allowed it since `20260815090000` and five rows on staging
carry it. The union is derived from the migration by a test now.

**Guards:** `submission-step.test.ts`, ten pins, all six probe mutations
caught — armed primary restored, `intro` re-added as a dependency, the
reload gate narrowed, the sequential loop restored, the purge-race guard
dropped, and requirements re-read per candidate.

**Verified:** typecheck clean, 1,204 tests, production build clean from a
fresh checkout of origin/staging with the changes overlaid. The send bar was
rendered in both states against the served stylesheet.

## 🃏 13 Sep 2026 (later still) — the matched list becomes cards

Ose, on seeing it: the UI is bland. Card view, signed off on frame 04.

**It was a stack of `.ag-check-row`** — the handover checklist's row — where
the band, the state and every piece of evidence were the same neutral
`.ag-pill`, no avatar, and the only thing separating evidence from its
absence was `opacity: 0.55` set inline. "Strong match" and "R3 · missing"
were the same object. This is the one screen where a person arrives from the
consumer app rather than from a CV someone uploaded, and it looked like a
debug view of one.

**One person, one card, one state.** Three parts saying three different
things: who they are and how well they matched; what they were matched
against; what you can do about it. The avatar, the tier weights and the
`.ag-dot` strength marks are the components the compare matrix and the client
preview already use, so a person from the consumer app is finally described
in the same language as a person from a CV.

**MISSING gets the mark the product built for it.** `.ag-dot.missing` — a
dashed empty ring — has existed all along; this screen was the one place not
using it. An absence is drawn as an absence now, in a dashed chip at full
opacity, and still says the word. A test fails if any evidence chip is dimmed
again.

**A band, never a number.** The design mock drew a score of 84; the payload
does not carry one. `matched_people` projects `band` only — fit / strong /
very strong — because "#1, #2, #3" implies a precision the score does not
have. The mock was wrong and the build follows the payload; a test pins that
`MatchedPerson` has no score field.

**The grid:** `auto-fit` with a 280px minimum, so it drops to two then one
with no breakpoint of its own; `flex: 1` on the body and `margin-top: auto`
on the footer, so cards in a row are equal height and their actions line up
however much evidence a person has. Measured against the served stylesheet:
heights 257/257/257, no sideways scroll, missing chip `border-style: dashed`
at `opacity: 1`.

**Guards:** `matched-list.test.ts`, nine pins, five probe mutations all
caught — missing faded again, the dashed border dropped, the footer
unpinned, the strength dot removed, and cards reverted to checklist rows.

**Verified:** typecheck clean, 1,213 tests, production build clean from a
fresh checkout with the changes overlaid.

**Next:** Wave 4's decisions-complete and proxy-hire. Proxy-hire is confirmed
in shape — a placement recorded without an advance decision needs a stated
reason, is audit-logged, and never auto-closes the role.

## ⚖️ 14 Sep 2026 — Wave 4: the two facts the loop was inferring

Designed in Figma first (`05 · Wave 4`, frame 354:2) and signed off. Both
items were the same mistake in different places: the product decided
something important by reading around the edge of it.

**The plan was being used as a gate.** `next-action.ts:179` fired "take to
close-out" when the last completed round decided advance at or beyond
`planned_rounds` — and the same file's header calls the plan "a plan, never
a gate". A client who decided early was told to keep going; one who wanted
an extra round was told to close out. The measure the plan asks for,
submission → all decisions, had no end timestamp to measure to.

There is a rung ABOVE the derived one now, never instead of it: when the
client has said they are finished, that fact answers and `since` is the
moment they said so. The derivation is untouched underneath, so a role whose
client never presses the button behaves exactly as before. The receipt knows
which of the two it came from and does not invent a name — the client said
they were finished, not who they picked.

`agency.role_decision_completions` is append-only, newest wins, the shape
`round_decisions` already uses. A withdrawal resolves to NULL rather than to
a timestamp, so a reopened role falls back to the derived rung on its own
with no second state to keep in sync. It closes nothing.

**A placement could be money recorded against a stranger.**
`lib/agency/placements.ts` read no decisions at all, so a fee, a rebate
window and a start date could be recorded for a candidate nobody ever
advanced. That happens legitimately — clients hire off-process — so the
route DERIVES whether an advance decision exists at write time and asks for
a reason only when it does not. The recruiter never ticks a box claiming it.
The audit log distinguishes the two. `outside_process` joins the compliance
columns under the existing never-filters scan: a fact about how a hire
happened, never a mark against a person.

### 🐛 The first migration applied cleanly and shipped two holes

Both found by probing the deployed schema, neither visible in the SQL.

**The CHECK passed on NULL, in the direction that mattered.**
`(outside_process = true and length(trim(outside_process_reason)) > 0)` is
NULL when the reason is NULL — and a CHECK refuses only on FALSE. So the
flag could be set with no reason at all, which is the single thing it
existed to prevent. The other direction refused correctly, which is exactly
why it looked like it worked. Probed both ways: refused-flag-without-reason
was `f`, refused-reason-without-flag was `t`. `coalesce` fixes it.

**service_role could not write the new table.** It was created with `grant
select to authenticated` and nothing else. `placements`, `round_decisions`
and `candidate_compliance` all carry an explicit service_role grant; the new
one carried none, so every write would have failed at runtime while the
mocked tests stayed green. **This project has now shipped that fault three
times** — the rule "verify grants by attempting the write AS THE ROLE" is
there for a reason and reading the SQL back is not the same thing.

Repair: `20260914090000_wave4_repair_grants_and_null_safety.sql`.

**A guard shipped with a blind spot too, and probing caught it.** The link
proof was pinned with "this string appears in the file" — which passed while
the WRITER's copy was replaced with `true`, because the READER's copy still
matched. It asserts both doors separately now. Nine probe mutations across
Wave 4; eight caught first time, the ninth is why there are nine.

**Verified:** typecheck clean, 1,231 tests, production build clean. Schema
objects confirmed against the deployed database, not the migration file.

**Both migrations applied to tailr-staging and verified BY EFFECT, not by
reading them back:**

- The repaired constraint refuses all three bad shapes — flag without a
  reason (which the first version accepted), reason without the flag, and a
  whitespace-only reason — and still ACCEPTS a valid pair, so it is refusing
  the right things rather than everything.
- `service_role` can insert into `role_decision_completions`, attempted AS
  service_role inside a rolled-back block rather than by reading the grant
  table. That is the check this project had skipped three times.
- Every probe ran inside a transaction that aborts; confirmed afterwards
  that no completion row and no flagged placement persisted.

## 📈 14 Sep 2026 (later) — MAX_CANDIDATES_PER_ROLE to 50

Held at 10 by exactly one thing, and it was not the mail side (closure mail
has batched at 50 and paced since August). It was the submission route
rescoring the shortlist one candidate at a time — roughly four sequential
round-trip waves each, so fifty would have been about two hundred waves in
series against that route's `maxDuration = 60`. The bounded pool shipped
earlier today makes fifty ~40 waves instead.

The cap governs what a RECRUITER may upload. It deliberately does not cap
people who apply to themselves through consumer matching: applying is the
candidate's own act, and a recruiter's upload budget must never silence it.
`lib/matching/apply.ts` still does not import it and a test keeps it so.

**The cap and the pool are pinned together**, because they are one decision:
if the pool ever goes back to sequential, fifty is unsafe again.

**A pin of mine was too loose, and probing caught it.** `CONCURRENCY = 1` is
the sequential loop wearing a pool's clothes, and a `\d+` scan waved it
through. The test reads the value now and asserts it is above one. Probed at
1 and at 0; both fail.

**Verified:** typecheck clean, 1,234 tests.

## 🧵 14 Sep 2026 — the stale tailored CV (mechanism B)

**The bug.** `role_recommendations.tailor_history_id` points at a tailor RUN,
and applying sent that run's document guarded only by

    rec.tailored_against_hash === snapshot.requirements_hash

which fingerprints **the role**. Republish with changed requirements and the
tailored CV retires correctly. Change **the person** and nothing happened: a
user who updated their evidence bank and then applied to a role they tailored
last week sent a document built from a bank that no longer existed — and
`/found` still called it tailored, because the card applied the same one-sided
check. The screen promised a document the send would not use.

One axis was guarded; there were always two.

**The fix.** `role_recommendations.tailored_source_hash` stores the person
side at link time, and both must match. `profileHash` already existed in
`scan-core.ts` for the scan's skip-on-unchanged, already tested, so it is
reused rather than reimplemented — a second copy is how ROL-2403's apply
409'd forever, on hashes that differed only in invisible separator bytes.

`/found` reads the bank once for the list and passes the hash into
`joinFound`, which keeps it a pure join. Its default is `""`, which fails the
comparison, so a caller that supplies nothing gets not-tailored rather than a
guess.

**What this deliberately cannot cover.** The CV a user pastes into the tailor
screen is never stored server-side — it lives in their browser and arrives
per run — so "they pasted a different CV and did not re-tailor" is not
knowable here and no column can make it so. That axis is handled by
disclosure, which already exists: `/found` names the day the tailored CV was
saved ("12 Sep, edits included"). **Mechanism A, the localStorage restore
race, is still open and is a different fix.**

**NULL means unprovable, and is not honoured.** Links made before the column
fall back to the evidence bank until the person tailors again. That is the
conservative direction on a document that goes to an employer, and
re-tailoring identical inputs is a free cache hit on `/api/tailor`'s
`input_hash`. It does mean every existing tailored link on staging reverts to
"Tailor my CV" once this ships.

**No grant work was needed and none was done:** the client UPDATE grant on
that table is column-scoped to `(state, seen_at, dismissed_at)`, so a new
column is unwritable by `authenticated` the moment it exists. A test pins
both halves of that.

**A scan of mine matched its own documentation.** The test asserting the
migration grants nothing failed on the migration's own comment explaining
why no grant is needed. It strips comments with `sqlCode` now — the trap
this repo has shipped once before.

**Guards:** five probe mutations, all caught — apply ignoring the person
side, the check short-circuited, NULL counting as provable, `/found`
disagreeing with apply, and `joinFound` defaulting to a guess.

**Verified:** typecheck clean, 1,242 tests.

**Open:** `20260914140000_tailored_source_hash.sql` is written and NOT yet
applied; the code is built and NOT yet pushed, because `/found` selects the
new column and would break without it.

## 🧲 14 Sep 2026 — the stale CV draft (mechanism A), and the pair is closed

The other half of the stale-CV report, and it was three faults in one effect
pair rather than the one "race" the note described.

**The filename led the text into storage.** `parseFile` wrote
`cvtailor:cv-filename` the instant an upload parsed; the text waited out an
800ms debounce. Upload a new CV over an old one and reload inside that window
and the editor came back showing the NEW file's name above the OLD file's
text — a document mislabelled as the one that replaced it, which you would
then tailor and send. The label led the content, so the lie was invisible.
One writer now, and it writes both keys or clears both.

**Nothing flushed.** A reload, a back-navigation or a closed tab inside those
800ms discarded everything typed since the last write, and the restore then
brought back the previous CV as though nothing had happened. Flushed on
`pagehide` (which fires where `unload` does not on mobile Safari), on
`visibilitychange` to hidden, and on unmount.

**The guard was dead code.** `if (saved && !cvText)` with empty deps can only
ever see the first render's `cvText`, which the parent always initialises to
`""`. It read like protection and never was. It reads a ref now.

**🐛 And the first version of this fix could delete the CV it was protecting.**
Making the exit flush write unconditionally meant an unmount BEFORE the
restore had committed — React StrictMode double-invokes effects on mount, and
a fast navigation does the same in production — would flush an empty editor
and remove the saved draft. `persistCvNow(allowClear)` is the asymmetry: the
debounce may clear, because 800ms of an empty field is someone meaning it;
the exit path may not. **A flush rescues work; it must never be able to
destroy it.** Caught by testing the fix in a browser rather than reasoning
about it.

**Verified in the running app, not only by scan:** `pagehide` at 120ms
rescued an edit storage did not yet hold; pasting a different CV removed the
stale filename; a fast exit with an empty editor left a seeded CV untouched;
a settled clear still cleared; text and filename restored together.

**Guards:** `cv-draft-persistence.test.ts`, six pins, six probe mutations,
all caught. No DOM test environment exists in this repo (vitest runs `node`),
so these are source scans — the browser run is the behavioural evidence.

**Verified:** typecheck clean, 1,248 tests.

**Both stale-CV mechanisms are now closed.** B retired the tailored CV when
the evidence bank moved; A stops the draft itself going stale or mislabelled.

## 🌱 14 Sep 2026 — staging seeded for the walk-through, and a due notice suppressed

**An Art 14 notice was sitting due, to a real third party.** CAN-01 on
ROL-2413, `scheduled_for` 12 Sep, recipient not one of Ose's aliases — the
August incident live again. Verified before touching it: nothing has ever
been sent from that table (`sent_at` null on every row), the row had not been
updated since it was created on 5 Sep, so the daily cron has not processed it
— consistent with Vercel crons running only on Production while staging is a
branch deploy. The `sendEmail` allowlist guard also sits before the network
call and would have refused the address. Two contingent facts, and the
established remedy is data: suppressed with `suppression_list`, matching the
other nine. **Zero notices are now scheduled.**

**Correction to a claim made in the same breath:** seeding candidates by SQL
does NOT schedule notices. `agency.candidates` carries only an updated_at
trigger; Art 14 notices are created in `ingestCandidate`, in application
code. The risk of seeding was lower than stated.

**ROL-2411 (AI & Automation Consultant, 10 requirements, previously empty)**
now carries four candidates spanning the range the screens need:

| | overall | musts | coverage | confidence |
|---|---|---|---|---|
| CAN-01 Priya Raman | 94 | 5/5 | 100% | 4 |
| CAN-02 Marcus Bell | 56 | 3/5 | 80% | 3 |
| CAN-03 Ada Okonkwo | 30 | 0/5 | 50% | 2 |
| CAN-04 Tom Vance | 18 | 1/5 | 30% | 1 |

**Every quote traces to its own candidate's CV, and the database proved it
before writing.** Each candidate has real `cv_text`; the seed built the
evidence in a temp table, then refused to insert unless
`position(quote in cv_text) > 0` for all forty rows. Nothing was invented
relative to source, which is the one shortcut this table cannot take. Scores
are DERIVED from that evidence rather than typed, so the numbers and the
cards cannot disagree; `inputs_hash` is deliberately `seed-14sep-not-a-real-
hash` and the first real action recomputes it.

**Two prerequisites were missing and are now fixed.** No role had a
`contact_id` at all, so Ose could not act as hiring manager anywhere and
"That's all my decisions" could never have rendered — ROL-2411 now points at
the linked Meridian Health contact. And the button is gated on a round
existing, so one completed round sits on CAN-01 with `slot_id` null: a round
that exists, not one anybody booked.

**Ready to walk:** the shortlist workflow (steps 02–07 render from real
evidence), proxy-hire (no candidate on the role has an advance decision, so
any placement demands a reason), decisions-complete (HM hat on ROL-2411), and
the matched cards — `agency.matched_people` returns a row already, now that
one account has `discoverable` on.

All seeded rows carry `source_detail = 'SEEDED FIXTURE 14 Sep 2026 — not a
real person'` and `o.oifoh+seed-*@gmail.com` addresses, so they are trivially
identifiable and reach nobody but Ose.

## 🔬 14 Sep 2026 (night) — the evidence card, and step 06 as a modal that keeps its address

Both from frame 06 and frame 07, signed off first.

### The evidence card

Step 04 is where a recruiter overrides the machine's read of a person. The
control for it was **four unlabelled coloured circles** whose meaning lived in
a legend above ten cards, gone by the second one — a WCAG 1.4.1 problem on
the most consequential control in the product. The quote that ties the
judgement to something the person said was `t-small`, italic, `ink-3`: the
palest text on the card.

**The legend is deleted, because every option now carries its own name and
its own weight** — STRONG 1.0 / TRANSFERABLE 0.7 / PARTIAL 0.4 / MISSING 0.0.
The information that used to scroll away lives where the decision is made.
The quote is body size, full ink, in real quotation marks with its source as
a label beneath. An override says *"Tailr read this as partial. You marked it
strong."* instead of `was partial · now strong` in 10px mono.

**The weights had three copies and now have one.** `STRENGTH_VALUE` was
private to `scoring.ts` and the legend hardcoded the numbers again in JSX, so
the UI could have told a recruiter a requirement was worth 0.7 while the
score used something else. `lib/agency/strengths.ts` is the single
definition, server-import-free because `scoring.ts` imports `crypto` — the
same rule as `phases.ts` and `settings-limits.ts`. The page's private copy of
the strength ORDER went with it.

Measured against the served stylesheet: one row at 600px, wrapping to two at
360px with the words intact, never falling back to colour. 44px targets under
`@media (pointer: coarse)` only — ten requirements × four options is a lot of
vertical rhythm to spend on a device that does not need it.

### Candidate detail, in two places

Opening somebody from compare should not cost you your place in compare. What
it must not cost is the URL: step 06 is one of the seven, it is the evidence
record for a named person, and it is the screen most likely to be sent to a
colleague. A state-only modal would have broken deep linking, back behaviour
(severity HIGH) and "modals must not be used for primary navigation flows" —
and this codebase has the scar, step 06 having once fallen out of a
pane-derived rail and gone missing for four days.

So: **one component, one URL, two entrances.** The evidence moved to
`components/agency/candidate-detail.tsx`; the page became a 75-line shell.
`@modal/(.)candidates/[candidateId]` intercepts navigation from inside the
flow and renders it over the pane, which stays mounted and scrolled. A cold
load, a refresh or somebody else's link misses the intercept and gets the
page. **The app's first parallel route** — `default.tsx` returns null,
without which the slot 404s the whole route on a hard load.

Escape, backdrop and Back all close it; Back works because this is a real
navigation. Focus moves into the panel and returns to the row that opened it.
Below 900px it becomes a bottom sheet, because the sidebar is already
`display:none` there and a centred dialog would be a full screen pretending
otherwise.

**Three guards broke and were right to.** They asserted the page file
contained `<RoleHeader>`, which had moved. The guarantee had not gone — the
file had. `screenSource()` in the scan helper now reads a screen as
everything that draws it, with one place naming the delegation.

**🐛 And `var(--ag-bg)` does not exist in this stylesheet.** The panel was
transparent and had no radius. Caught by measuring computed styles in a
browser rather than reading the CSS back; a test now fails if `var(--ag-bg)`
appears anywhere.

**Two harness artefacts, both nearly mistaken for bugs.** `.ag-app` is
`display: flex`, so a test wrapper with an explicit width shrinks to content;
and the design tokens are scoped to `.ag-app`, so anything rendered outside
it computes every `var()` to nothing. Both looked exactly like broken CSS.
The lesson is the harness must reproduce the real ancestor chain, not just
the element.

**Guards:** `candidate-detail-modal.test.ts` (14 pins) and the sourcing-step
pins; thirteen probe mutations across the two, all caught.

### 🐛 And a sticky column was crushing its cards

Reported mid-session as "the UI is broken": on step 07 the disclosure list
was sliced mid-row and the recipients form was cut off below Name.

`.ag-sub-side` and `.ag-det-side` are flex COLUMNS with a `max-height` and
`overflow-y: auto`. Flex items shrink before their container overflows, and
`.ag-card` is `overflow: hidden` — so every card was squeezed shorter than
its content and sliced it, while the column never scrolled. The scrollbar had
been there the whole time with nothing to do.

**Pre-existing since the staging root (11 Aug), not from this session's work**
— it only became visible once those columns held enough content to overflow,
which today's seeding did. `> * { flex: none; }` on both; measured after:
no card clips, and the column scrolls 1090px of content in a 573px box.
`.ag-det-side` matters twice now, since candidate detail also renders inside
the modal.

**Verified:** typecheck clean, 1,270 tests, production build clean — the
build output lists both `/agencies/roles/[roleId]/(.)candidates/[candidateId]`
and the real page, which is the intercept registering.

---

## 15 September 2026 — step 06 learned step 04's language

### The evidence record now says what it means

Step 04 and step 06 describe the same four strengths, and a recruiter moves
between them constantly — since 14 Sep step 06 also opens as a modal over
compare, so it is the surface they land on most. On 14 Sep the screening card
learned to print `STRONG 1.0` on the control itself and deleted the legend
whose numbers it had been duplicating. The evidence record was still saying
the same thing in a bare 8px circle.

**What the handoff got wrong, and worth recording:** `docs/NEXT-SESSION-EVIDENCE.md`
said step 06 had no legend anywhere. It had one, with all four strengths and
their weights. The real fault was narrower — the legend was a **fifth**
hardcoded copy of `STRENGTH_VALUE`, and the row itself still carried colour
alone. The fix is the same; the reasoning had to change, because deleting the
legend is a removal of working information, not the filling of a hole.

**Designed in Figma first** — frame `08 · The record, read as a map` (371:2)
in "Tailr — Hiring Manager Concept", signed off before any code.

**The row now carries:** its own strength in words and weight
(`strengthLabel()`), a requirement that WRAPS, and the quote on the row at one
clamped line with its source — openable to full body size. An override says
what happened in a sentence, as at step 04. The legend is gone.

**Two calls made deliberately, both flagged by the handoff as decisions:**
- The quote is on the row, clamped, rather than hidden. You can see that
  evidence EXISTS for all ten requirements without a click, which is the
  question a reading surface is actually asked.
- More than one row opens at once (`open` is a `Set`). A single-open
  accordion is a working-surface control; reading a record means holding two
  requirements side by side. An "Open every quote" control does the
  whole-record pass, and hides itself when nothing has a quote.

**The shape did NOT change.** Still a compact row — three lines, ~78px against
the card's ~150px — so ten still read as a map on one screen. Sharing the
vocabulary was the task; sharing the shape would have been the failure.

**One definition of the weights, finally.** `WEIGHT_MULTIPLIER` moved out of
`scoring.ts` (which imports `crypto`, so no client component could reach it —
that is *why* the screen kept its own copy) into `lib/agency/strengths.ts`.
`scoring.ts` and `lib/matching/prefilter.ts` both import it now. Three copies
became one; the legend's hardcoded `1.0 / 0.7 / 0.4 / 0.0` is deleted.

**Performance invariant restored.** `evidenceFor` was `evidence.find(...)`
running twice per requirement rendered. Evidence is indexed into a `Map` once
per data change. `.ag-evrow` gained `content-visibility: auto`, which
`.ag-mx-row` and `.ag-ev-card` already had and it did not.

**Kept:** the MISSING sentence verbatim and never clipped, `.ag-missing-chip`,
and the screen staying read-only — overrides belong to step 04 and this must
never grow a picker.

**Guards:** `lib/__tests__/evidence-row-language.test.ts`, 14 pins, all eleven
regressions probe-mutated and watched to fail. One probe initially did not
fail; the cause was a `sed` escaping error in the probe itself, not a blind
pin — re-probed properly and it failed. A second pin was caught mid-write
asserting `weightPoints` when `weightPointsLabel` contains that substring.

**Verified by rendering, not by reading.** The served CSS chunk was curled and
grepped (Turbopack has served a stale `globals.css` before); the harness
reproduced the real ancestor chain (`.ag-app` → `.ag-main` → `.ag-screen` →
`.ag-card`), because every token is scoped to `.ag-app`. Rendered at 1440 and
375, and inside `.ag-modal-body` as well as on the page. The one-line clamp
was proved with a 340-character quote, collapsed and open side by side.

**Design pass** (`web-design-guidelines`): two real findings, both fixed — the
"Open every quote" button was a dead control when no requirement had a quote,
and the disclosure had `aria-expanded` with no `aria-controls` naming what it
revealed.

### ⚠️ CORRECTED 15 Sep: that 375px finding was a measurement artifact

**This section originally reported that the agency shell overflows at 375px
because `.ag-main` keeps `padding: 32px` with no mobile override. That was
wrong, and the evidence for it looked strong** — the old row and the new row
were rendered side by side at the same width and clipped identically.

**headless Chrome on macOS clamps its window to a 500px minimum.**
`--window-size=375` is accepted silently, the page still lays out at 500, and
the PNG is then cropped to 375. So every "clipped at 375" screenshot was a
crop of a working layout, and the before and after cropped the same way.

The control that caught it: a `div` at `width: 100%` cannot overflow its
viewport. Rendered at `--window-size=375` its right edge was cut off anyway,
and the page reported `innerWidth = 500`.

**The harness that actually works is an iframe.** `<iframe width="375">` gives
its document a genuine 375px viewport — media queries resolve against it and
`scrollWidth` means what it says. Measured that way, **step 06 overflows by
exactly 0 at 375 and at 320.** The evidence row is fine on a phone; it always
was. The compare matrix reports `right=817` inside a 375 viewport but sits in
a `overflow-x: auto` wrapper and contributes nothing to the document's
scrollWidth — a wide table scrolling in its own container, which is correct.

Nothing shipped against the bad diagnosis; no CSS was written for it. It did
reach this file and a Notion card as a known defect, and both are corrected.

### ⚠️ Found for real: the primary action is off-screen at 375px

Measured in a true 375 viewport: `innerWidth 375`, `document scrollWidth 430`
— **55px of genuine horizontal overflow**, and the overflowing node is the
action group. The furthest-right thing in it is the primary button at
`right=430`. At 320 the primary button is off the page entirely.

`.ag-screen-head` is `display: flex; justify-content: space-between` with **no
`flex-wrap`**, so the action group can never drop below the headline. It is
used by `app/agencies/clients`, `roles`, `roles/[roleId]`, `briefs` and
`components/agency/candidate-detail` — so "Build submission", "Add to
submission" and the step's Next control are all unreachable on a phone.
`.ag-card-head` has the same shape and does not overflow today only because
every current title is short enough. `.ag-legend` already carries
`flex-wrap`, which is the proof the pattern was understood when written.

Designed as Figma frame `09 · The agency shell on a phone` (377:2). Not yet
implemented — awaiting sign-off.

**Verified:** typecheck clean, 1,284 tests, production build clean.

---

## 15 September 2026 — the hiring manager's dashboard answers one question

### What needs you, and nothing else

A hiring manager is not a user of this product. They are a busy person with a
role open and a recruiter doing the work, and they arrive with one question:
is anything mine? The old dashboard answered it with three bands of rows to
read. It now answers it once, in words, at the top.

Designed as Figma frame `10 · The hiring manager's dashboard` (384:2), against
a prototype Ose supplied (`components/hiring/` in tailr-b2-b.zip). Signed off
before implementation.

**The part that matters is the NO.** When the next action belongs to the
recruiter, the card keeps its shape, names who holds it and since when, and
renders **no button at all**. The old "needs you" row stayed a `<Link>` even
while waiting, so a hiring manager clicked through to discover there was
nothing there — the same judgement that removed the dead "Open every quote"
control on step 06 yesterday.

**What we took from the prototype:** the hierarchy (greeting → the one thing →
the ladder), the "no button when waiting" rule, and the line "You only ever
see what has been disclosed to you", which does real work — the HM's view is
disclosure-filtered, not row-filtered, and saying so is the difference between
a sparse screen reading as trust and reading as a bug.

**What we did NOT take.** The prototype assumes a single role and a single
hiring manager; ours cannot. The prototype hardcodes `Brief agreed &
clarified: done`; `lib/agency/next-action.ts` already derives all of it from
`RoleFacts` with nothing stored. The prototype is light; `/hiring` has been
dark since 13 Aug and flipping it would be a far larger change made by
accident. And the prototype shows "in 3 days · 72h" — next-action.ts refuses
to invent an SLA and says so in its docstring, so the card shows a date and an
honest age and never colours a wait as late.

`today === null` renders as its own dashed "Checking what needs you…" state,
never as the calm one: "nothing needs you" over a failed read is the same lie
as `200 {enabled:false}`.

### The brief doors are closed

Both, as agreed. Wave 5a had already decided the brief was the recruiter's job
description and no longer the primary act — but `hm-shared.tsx` carried that
decision in a comment while `app/hiring/page.tsx` still rendered "Post a
brief" as its PRIMARY button. **The two surfaces disagreed and the louder one
was winning.** Opening a role is the recruiter's act now.

The empty-state copy said "Post a brief to start one" — an instruction to
press something that no longer exists — and is rewritten.

**The ROUTE deliberately survives.** `/hiring/briefs/new` and
`POST /api/hiring/briefs` still answer; only the doors are gone. Deleting them
would leave the recruiter's briefs inbox unable to ever receive a new brief,
which is a separate decision. Checked before cutting: nothing in
`lib/email.ts` or the notification templates links to the brief form, so no
already-delivered mail 404s.

**Consequence to keep in view:** a hiring manager can no longer start a role.
If briefs are meant to be gone for good, the briefs inbox and the
accept-to-mint-a-role path are the next things to look at.

**Guards:** `hiring-nav.test.ts` — the pin that asserted the nav CARRIED a
brief CTA is inverted into one that keeps both doors shut, plus three new pins
(no dashboard door, no "Post a brief" instruction, and the route still
exists). All four probe-mutated and watched to fail.

One of those guards initially matched **its own explanatory comment** — the
trap `helpers/source-scan.ts` exists to prevent, and which its docstring says
has now bitten seven times. Fixed by scanning `tsCode()` rather than raw
source, which is what the helper is for.

**Verified by rendering.** The served CSS chunk was curled and grepped, and
the harness reproduces the real dark chain — `<html data-ag-theme="dark">` →
`.ag-app.ag-themed` → `.ag-main.agd-main.hm-main` → `.agd-page`. Measured in
the browser rather than eyeballed: `ctaCountAct: 1, ctaCountWait: 0` — the
button exists when the work is yours and genuinely does not when it is not.
An earlier harness omitted `.agd-page` and rendered flush to the left edge,
which looked exactly like a padding bug and was not one.

**Verified:** typecheck clean, 1,287 tests, production build clean —
`/api/hiring/briefs` still registers, which is the kept route.

---

## 15 September 2026 (later) — Desk health struck, and the dead payload with it

### Measuring a process nobody has run

Wave 6 asks for four success spans wired into the dashboard route. Two of them
**cannot be measured**: nobody has pressed "That's all my decisions", so
`submission → all decisions` and `decision → pack delivered` both have a
sample size of zero — by fact, not by bug.

The three missing spans were written and **verified before being thrown away**,
which is the part worth keeping. Against the DEPLOYED staging schema: all
fourteen columns present, RLS on, `authenticated` holding SELECT with a policy
on each. Then as real SQL against seeded data:

| span | result |
|---|---|
| slot offered → booked | **n=6**, 0.0 days — the mechanism works end to end |
| submission → all decisions | n=0 |
| decision → pack delivered | n=0 |

`slot → booked` returning six real samples is what proves the other two zeros
are honest rather than broken. The shape to rebuild from is recorded in
`docs/B2B-SMOOTH-FLOW-PLAN.md` Wave 6, including why
`submission → all decisions` is a different question from the existing
`shortlist_to_reply` (first reply ≠ finished) and why every measure needs its
own `n` beside it.

### The dead payload, and the five days nobody noticed

**The "Desk health" band was deleted on 10 Sep** (`e007e61`, from Ose's walk of
staging) along with the Reports nav item. The route went on computing six
measures for it — three averages, two breach sentences and a percentage, each
over its own pass across submissions, recipients and client actions — and
shipping them to a client that had stopped reading them.

Both halves are gone: 76 lines of computation out of the route, the `health`
key off the response, the dead interface off `app/agencies/page.tsx`, and two
docstrings that still advertised a band deleted five days earlier.

**No query was removed, and an earlier claim that some would be was wrong.**
`submissions`, `submission_recipients`, `client_actions` and `handover_packs`
are all read elsewhere in the route. What went is computation and payload
weight, not a round trip.

### The guard that should have existed

`lib/__tests__/dashboard-no-dead-payload.test.ts`. Not "health specifically" —
the CLASS: every top-level key the route returns must be read by
`app/agencies/page.tsx`. A key that leaves the route and is read by nobody is
latency the whole desk pays on every load, and it is invisible in review
because both halves look reasonable alone.

Nothing pinned `health`, which is precisely why it survived five days and why
removing it broke no test. Three probe mutations, all caught: shipping a key
nobody reads, reviving one struck measure, and restructuring the response so
the scan matches nothing (the way this kind of guard dies silently). The third
probe initially "passed" because the probe SCRIPT was broken — Python has
`rfind`, not `lastIndexOf` — which is the second time this week a probe's own
bug nearly read as a blind guard. A probe that does not visibly mutate the
file proves nothing.

### Also corrected in the plan

**Wave 5a is superseded.** It said the hiring manager's "Post a brief" *stays*
as a secondary path and that "nothing is deleted". Ose went further on 15 Sep:
both doors are gone. The paragraph is struck with the reason, and the open
consequence recorded — the briefs inbox can now only ever hold what already
exists.

**Verified:** typecheck clean, 1,305 tests, production build clean.

---

## 🐛 15 September 2026 — "nothing happens when I pick a time": the doorway was explaining an absence by guessing

**Reported:** selecting a proposed interview time does nothing.

**Reproduced,** against live staging rather than by reading code. Three
candidates hold a valid booking link in the choose-a-time state right now, and
all three see **no times at all** plus this sentence:

> "Every time has been taken. Your recruiter will be in touch with more."

Nothing had been taken. At 14:52 on 15 Sep there were nine windows: six in the
past, three in the future — and all three starting before 16 Sep 14:52, i.e.
inside the 24-hour minimum notice. They were excluded for being *too soon* and
the candidate was told a different, false reason.

**Cause, in one sentence:** the doorway had exactly one empty-state sentence
and it asserted the times were *taken*, but `listOpenWindows` drops a window
for three different reasons — already held, inside the minimum notice, or
shorter than the interview — so whenever the reason was anything but "held",
the candidate was told something untrue.

It is worse than saying nothing: it invents a race they lost.

### The fix

`listOpenWindows` now returns `{ windows, reason }` — `none_offered`,
`all_taken` or `unbookable` — narrowed from the widest fact to the narrowest
so the candidate is told the truest thing rather than the first thing. The
doorway renders a sentence per reason, and every branch keeps "nothing about
your application has changed", which was the one good thing about the original
copy. A reason is attached ONLY when the list was actually empty, since a
reason beside a full list reads as an error.

**Proof the original case passes:** the same three round ids that produced the
false message now derive `unbookable`.

### The divergence that allowed it

`listOpenSlots` (recruiter) and `listOpenWindows` (candidate) read the same
table through different filters:

| | recruiter | candidate |
|---|---|---|
| time | `ends_at > now` | `starts_at > now + minNoticeHours` |
| long enough | not checked | `>= durationMinutes` |

So a recruiter saw three bookable windows while the candidate saw none, and
could offer a time nobody could ever pick. `scheduleRound` validates only
"has it already passed", so booking one succeeds.

Each slot now carries `selfBookable` and a reason, and the recruiter's picker
marks the unbookable ones **You only**. They are **not hidden**: booking
somebody in by hand is the documented exception for the candidate who cannot
self-book, and filtering them out would delete that capability.

### Also fixed on the way

The doorway restated `BookingView` as a hand-written local type — ten fields —
which is precisely how it stayed ignorant of the reason the server had
learned. It imports the real type now; types are erased, so no server code
reaches the browser bundle (build confirms).

### The probe that mattered

Four probe mutations. The third **passed when it should have failed**: the
guard was `/filter\([^)]*selfBookable/`, and `[^)]*` cannot span the `)` in
`(s) => s.selfBookable`, so it matched nothing while the capability was
deleted. **That is the exact `[^)]*` trap the tailr-b2b skill documents**, hit
for the second time in this repo. Fixed to `/\.filter\([\s\S]{0,60}?selfBookable/`
plus a positive assertion that the list is still built from every free slot.

### Sibling found, NOT fixed

`getHiringDashboard` lists the hiring manager's own offered slots by
`ends_at > now` — the recruiter's rule, not the candidate's. So an HM can
believe they have offered three usable windows when no candidate can take any
of them. Same class, third surface. Left alone because the agreed scope was
the candidate's message plus the recruiter's label; worth deciding separately.

**Verified:** typecheck clean, 1,316 tests, production build clean, and the
three empty states rendered against the served CSS.

---

## 🌱 15 September 2026 (later) — windows re-seeded so the loop can be walked

Six availability windows on **ROL-2411 · Meridian Health**, the role all three
outstanding invitations sit on: 17 Sep 09:00 / 11:00 / 14:00, 18 Sep 10:00 /
15:00, 19 Sep 09:00 — all UTC, 60 minutes each. Enough for three candidates to
each take one and still leave spares.

Written with their `audit_log` rows in the same statement, because `offerSlot`
is audit-coupled and a bare insert would have produced windows that nobody
offered. Marked `SEEDED FIXTURE` in the audit `reason`, with a null actor —
attributing them to Ose would have been a lie in a compliance trail.

**Verified by effect, not by insert count.** Re-running the two list rules
against the deployed data afterwards:

| | before | after |
|---|---|---|
| candidate sees (`listOpenWindows`) | **0** | **6** |
| recruiter sees (`listOpenSlots`) | 3 | 9 |
| marked **You only** | — | 3 |

The three the candidate still cannot take are the stale ones from the original
bug; they now carry the label shipped in `06d24b4` rather than being silently
unbookable, and they pass out of both lists on their own within a day.

**The walk is unblocked.** All three rounds are `scheduled` / `pending` with
their booking tokens intact, and every candidate address clears the non-prod
email allowlist — so the invite actually sends rather than being refused.

To get the booking link: role → **Interviews** → the cohort board → **Send
again** on a candidate. That mints a fresh token and emails the self-booking
invite (`remindCohortMember` refuses only when a slot is already held). The
raw token is shown once and deliberately not recorded here.

No application code changed.

---

## 🚨 15 September 2026 — every doorway link staging sent pointed at production

**Reported as a 404 while sending interview invites.** It is not the invite.

`getAppOrigin()` falls through to `APEX = https://gettailr.com` when neither
`NEXT_PUBLIC_APP_URL` nor `NEXT_PUBLIC_SITE_URL` is set. That default is
correct for production and catastrophic anywhere else, because **the agency
surface does not exist on `main` at all** — `git ls-tree origin/main` returns
zero files under `app/booking`. Confirmed live: `gettailr.com/booking/test`
answers **404**, and so does `/consent/test`.

**It is not one link. It is every external door of the B2B product:**

| doorway | who it is emailed to |
|---|---|
| `/booking` | the candidate, to pick an interview time |
| `/portal` | **the client, to read the shortlist** |
| `/rights` | the candidate, on an Art 14 notice |
| `/consent` | the candidate, for capture consent |
| `/reference` | the referee |

All five build their URL from `getAppOrigin()`. Every one of them, emailed
from staging, went to a host where it has never existed.

**The shape of it is the nastiest part:** every screen INSIDE the product
worked perfectly. The failure was only ever visible to someone outside it,
holding a link — which is exactly the population that cannot report a bug to
us. It is very likely why the full walk-through has never been completed.

### The fix

A missing env var must not be able to send a candidate to the wrong
DEPLOYMENT. `getAppOrigin()` now falls back, on a non-production Vercel
environment only, to the deployment's own origin before reaching for the
apex. `VERCEL_BRANCH_URL` is preferred over `VERCEL_URL` because it is the
stable branch alias rather than a per-deployment hostname — **a link in an
email outlives the deployment that sent it.** Production is untouched: with
`VERCEL_ENV=production` the apex default still applies.

This is a safety net, not the whole answer. **`NEXT_PUBLIC_APP_URL` should
still be set explicitly on the staging environment** — the code fix means a
forgotten variable degrades to "links point at this deployment" instead of
"links point at a different product".

**Guards:** four new pins in `site-url.test.ts` — a preview uses itself, the
branch alias beats the per-deployment URL, production keeps the apex, and an
explicit setting still wins. Three probe mutations, all caught, including
reverting to the exact production fallback that caused this.

**Verified:** typecheck clean, 1,320 tests, production build clean.

---

## 🪜 15 September 2026 — the interview loop tells you where you are

Ose, walking staging: _"I'm sending out the interview invites and I don't know
where I am in the process."_ Figma frame `11 · The interview loop` (394:2),
signed off before code.

The setup was never the problem — it is numbered "1 · Who do you want to
interview?" and "2 · When can you interview?" and it works. **The numbering
stops at 2.** Everything after you press invite — they book, you meet, you
write up, it is decided — had no shape on screen, so the moment you finished
the guided part was the moment you stopped knowing where you were.

### Why this is not a stepper, which is the whole design

Every reference answers "multi-step process" with a stepper: *Step 2 of 4*,
one marker on one rung. It is wrong here in a way that would have looked right
in review. **A cohort is not at a stage** — four people sit on four rungs at
once, and any single marker has to pick one of them and be wrong about the
other three.

So the rail carries a DISTRIBUTION: how many people have reached each point.
"Which part is mine?" is a different question and gets its own answer rather
than a colour on a bar.

**Cumulative, because that is already this file's convention.** `cohortSummary`
has always counted booked as `booked + feedback_due + complete` — reached this
point, not sitting exactly here. A rail counting only current status would show
BOOKED falling to zero as people progress, which reads as going backwards.

**Five rungs, not the six in the frame.** In this product choosing IS inviting
— the action bar says "Invite N to interview" — so CHOSEN and INVITED would be
two names for one fact, the exact trap `cohort-status.ts` already calls out for
Booked/Confirmed. And "no suitable time" and "cancelled" are not progress:
they are exits, counted separately, because somebody who found no time did not
get less far — they left, and folding them into "invited" would quietly
inflate every number after it.

### Intuitive, specifically

Run through the `ui-ux-pro-max` rules, the ones that changed the build:

- **Colour is never the only cue.** The reader's own rung carries the word
  "yours" and a caret, not just a coral border — the same rule that put
  "STRONG 1.0" on the evidence row instead of a coloured dot.
- **It is a readout, so it must not look like a control.** No pointer, no
  hover, no press state. A rung that invites a click and does nothing is the
  dead-control failure again.
- **A row of numbers cannot be read aloud.** The rail is `aria-hidden` and
  carries one spoken sentence instead of announcing "4 3 2 1 0".
- **Tabular figures**, so the rail cannot twitch as counts change.
- **No SLA.** An age is not a breach; nothing turns red because time passed.

### From the get-go

With no cohort yet the band renders one sentence of the whole process —
"You choose who to meet, you offer times from your diary, they pick their own,
you meet, you write up what you thought, and then you decide" — with the
subject of each act explicit, because half of them are not the reader's. The
screen now answers "what am I about to start?" and not only "what did I just
do?"

### Also fixed on the way

`BoardMember` was a hand-written copy of `CohortMember`, so when the server
grew a `decided` flag this file had no way to know — the same drift that let
the booking doorway keep asserting a reason the server had stopped believing,
found this morning. It imports the type now.

**Guards:** `loop-rail.test.ts`, 14 pins. Six probe mutations, all caught:
counting current status only, folding exits into invited, turning it into a
stepper, making the rungs look clickable, marking the reader's rung by colour
alone, and dropping tabular figures.

**Verified:** typecheck clean, 1,334 tests, production build clean, rendered
against the served CSS in the real dark chain, and measured at a true 375px
viewport — `overflowing: 0`, the rail wrapping 3+2 with its order intact.

---

## 🧰 15 September 2026 (late) — a seeding script, and the guard that caught me pointing it at production

Two asks: a clean cohort to walk from the start, and a script so fixtures stop
rotting. Both are `scripts/seed-walkthrough.mjs`:

```
node scripts/seed-walkthrough.mjs state   ROL-2411
node scripts/seed-walkthrough.mjs windows ROL-2411 [--days 2,3,4] [--dry]
node scripts/seed-walkthrough.mjs clone   ROL-2411 [--title "..."] [--dry]
```

`windows` computes every time **relative to now** and generates only windows
that clear the role's own minimum notice AND the interview length — the two
rules `listOpenWindows` applies. It is idempotent: it skips a window that
already exists at that start. This is the third time aged fixtures have
blocked a walk, and absolute timestamps are why.

`clone` copies a role's SHORTLIST into a fresh one — requirements, candidates,
evidence, scores — and stops there. Rounds, decisions, references and the
submission are the walk itself; seeding them would be seeding the thing under
test. **Cloning rather than inventing is the safety property**: every source
row already satisfies constraints like `evidence_quote_iff_present`, so copies
do too. Hand-written fixtures are how you get rows that look like bugs.

**`ROL-2416` — "AI & Automation Consultant — walk-through"** now exists: 10
requirements, 4 candidates, 40 evidence rows, 4 scores, and nothing else.
Verified by effect rather than by the success message — 0 evidence rows
pointing at the source role's requirements, 0 score `effective` keys pointing
at them either, and 4 distinct rights tokens with 0 shared.

### The part worth keeping

**The first draft resolved to the production database.** It imported
`loadMailEnv` because that helper already parsed .env files — and that helper
reads `.env.mail.local` FIRST, by design, because (its own docstring)
"production credentials can live there for a send without repointing the local
dev server". On this machine that file holds the service-role key for
`wgpaaafseibcqagiiavt` — **"Cv-Tailor tool", the consumer production
database.** A fixture-seeding tool aimed at staging, pointed at production.

It was caught by the project guard. **And the guard only caught it because it
is an ALLOW-list.** The draft before that had a deny-list containing a
production ref that had been *guessed rather than looked up* — a guard that
reads as protection and protects nothing, since it would have waved through
the exact project it hit. An allow-list refuses an unknown project by default;
a deny-list permits one by default. The script now resolves its own env and
never reads the mailers' file.

Worth noting separately: **`.env.local` in this repo has no Supabase URL at
all; `.env.development.local` points at staging and `.env.mail.local` points
at production.** Any script that parses env files here needs to say which it
means.

### And a partial write, cleaned up

The clone failed mid-way on its first real run: `rights_token` is globally
unique and database-generated, and copying it fails the insert — after the
role and its ten requirements were already written. It left `ROL-2415`, a role
with requirements and nobody in it, which was deleted after confirming nothing
referenced it. The script now validates before it writes, rolls the role back
if candidates fail, and never clones a column the database generates. A rights
token is a candidate's private door to their own data; two people must never
share one.

**Guards:** `seed-script-safety.test.ts`, 7 pins — never reads the mailers'
env file, decides by allow-list and not deny-list, has a `--dry` that writes
nothing, stamps rows as fixtures with a null actor, never clones a
database-generated unique column, and contains exactly one delete (the
rollback of a role it made seconds earlier). Four probes, all caught,
including reverting to `loadMailEnv`.

**Verified:** typecheck clean, 1,341 tests, production build clean.

---

## 🗄️ 17 September 2026 — a finished role leaves the live table

Ose: _"on the live roles, it shouldn't be there once the handover is there."_
Figma frame 13, band A, approved. First of the three pieces.

**My first diagnosis was wrong and worth recording.** I claimed closed roles
were still listed, reasoning from `roleCards` mapping every role. They are
not: `/api/agency/today` has always carried `.neq("status", "closed")`, and
the live band renders `today`, not `roleCards`. Ose's actual words pointed at
the real thing — **the handover**, not the status.

**What was really happening.** Closing a role is a separate, deliberate act
because it starts the retention clock on every candidate attached to it. So a
role can be finished in practice and open in the data:

| role | pack delivered | status | was in the live queue |
|---|---|---|---|
| ROL-2410 | **24 Aug** | draft | **yes** |
| ROL-2408 | **24 Aug** | draft | **yes** |
| ROL-2409, ROL-2413 | never delivered | draft | yes, correctly |
| ROL-2411 | delivered | closed | already excluded |

Two roles handed over three weeks earlier were still sitting in the live
queue. And the same fact says something worse: **their retention clocks have
never started**, because nobody closed them.

### The fix, and the distinction it refuses to tidy away

`today` now also drops a role whose pack has actually been **delivered** —
keyed on `pack.deliveredAt`, which `RoleFacts` already carried, so no new
query. Delivery is the honest end: the employer becomes controller at that
moment.

The archive holds both endings and **says which is which**, because the
difference is a job somebody still owes. A closed role reads as history; a
delivered-but-open one reads a shade louder, says "close it to start
retention", and links through to do it.

**It never closes a role by itself**, and there is a guard for that:
auto-closing on delivery would start a retention clock nobody chose to start.
The archive offers the act; it does not perform it.

`phase` deliberately stays keyed on a pack EXISTING rather than being
delivered — generating a pack IS the handover phase, and conflating them
would have moved a role out of the live table the moment a draft was made.
ROL-2409 and ROL-2413 have exactly that shape and must stay live.

### A standing decision, reversed by the person who made it

`agency-nav.test.ts` pinned **"the dashboard renders one band, and it is the
roles"** — from Ose's 10 Sep walk, where the dashboard was cut to live roles
and nothing else. The archive breaks that pin, so the pin is rewritten to
encode the new rule (exactly two bands, Live roles and Archive) with the
reason and both dates. The original intent is kept intact: the four bands
removed on 10 Sep stay removed, and nothing expands into more.

**Guards:** `role-archive.test.ts`, 13 pins, six probes all caught —
including reverting the delivered filter, keying on a pack existing rather
than delivered, collapsing the two endings into one, dropping the "nothing is
deleted" promise, and auto-closing on delivery. Plus two more on the rewritten
band pin.

**Verified:** typecheck clean, 1,354 tests, production build clean, and the
band rendered against the served CSS.

**Left for Ose:** ROL-2408 and ROL-2410 are handed over and unclosed on
staging right now. Closing them is a real act with a real consequence — it
starts retention on their candidates — so it is his to press, not mine.

---

## 🚪 17 September 2026 — the interview room

Ose: _"a pop-up window for each candidate ... a distinct UI that helps the hire
manager perform those rounds and see the rounds."_ Figma frame 13 band B,
approved. Second of three pieces.

**It is a place, not a pop-up.** `/hiring/roles/[id]/rounds/[ref]` — a real
URL that answers a cold load, because a write-up is exactly the thing somebody
starts, gets called away from, and comes back to. Opened from the loop it is a
panel over the loop; opened from a link it is a page. That is the same
intercepting-route pattern candidate detail has used since 14 Sep, reused
deliberately: a second, subtly different modal is how a product ends up with
two answers to "how do I get out of this".

**The gate is the submission, not the role.** A hiring manager holds a role; a
recruiter may be interviewing somebody on that role they never submitted — a
bench candidate, a second wave, somebody met speculatively. Opening a room on
"there is a round on a role you hold" would disclose that person's existence.
The gate is `getClientShortlist`, and everything the room says about the
PERSON comes out of the frozen submission snapshot rather than the live
candidate row. The candidates table is read for `id` alone, to find the
rounds.

404 rather than 403 when there is no room: "never sent to you" and "does not
exist" must look identical from outside.

**The write-up still gates the decision**, and the gate reads from the server
falling back to this tab — component state alone meant a client who wrote one
up and reloaded got an empty box and no way through.

**The draft survives.** Kept per ROUND id, so two candidates' half-written
impressions cannot land on each other; written as they type; cleared once it
has become a record so it cannot resurface on the next round as if it were
about them. Every storage call is wrapped, because a private window is not a
reason to fail.

### The bug this uncovered: "round 2 of 2" was a guess

Both hiring-manager screens passed `planned={2}` as a **literal** while
`job_roles.planned_rounds` has been a real field set at intake. **A
three-round process was being told it was on its final round** — and "the last
round" is exactly what this piece had to get right. `planned_rounds` now
travels with every `HiringRound`, and no screen hardcodes it.

The plan is still never a gate: the room SAYS "this was the last planned
round" and offers close-out, but refuses nothing. A fourth round after three
planned stays allowed, as `next-action.ts` has always insisted.

### What the frame promised and the schema cannot say

Frame 13 showed "Priya has not written hers yet". **It is not buildable.**
`round_artifacts.round_id` is UNIQUE — one write-up per round, with no author
on it — so per-interviewer write-ups do not exist in this data model. Left out
rather than faked, and pinned so nobody adds the words without adding the
schema. If two interviewers each owing a write-up is real, that is a migration
and a decision, not a label.

**Guards:** `interview-room.test.ts`, 25 pins. Seven probes, all caught —
gating on the role instead of the submission, letting through a candidate who
was never sent, taking the person's name from the live row, dropping the
server-side write-up gate, leaving the draft behind after a decision, deleting
the slot's `default.tsx`, and turning the planned count into a gate.

**Verified:** typecheck clean, 1,379 tests, production build clean — the build
output lists `(.)rounds/[candidateRef]` alongside the real page, which is the
intercept registering. Rendered against the served CSS in the dark chain
across three states.

---

## 🪞 17 September 2026 (later) — the recruiter's loop table: one ladder, not two

Frame 13 band C, the last of the three pieces. **Most of it already existed**,
and saying so is the honest report: the role's Interviews screen already had
per-candidate rows, the round lanes, the client's note, "Book round N+1" and
"Take to close-out →".

What it also had was a **second implementation of the ladder**. An if/else
chain derived "what happens next" inline — declined, booked, write-up due,
decision due, cleared-all-rounds, advancing — while `deriveSubState` ran the
real one for the role header **on the same screen**. Two derivations of "where
is this person" do not stay equal; they disagree the first time either
changes, and these would have disagreed in front of the recruiter, about one
candidate, on one page.

So `loopState` is exported from `next-action.ts` and both read it. The WORDS
stay local on purpose — a recruiter and a hiring manager need different
sentences about the same fact — but the fact is computed once.

**And the list is ordered now**: what is yours, then what somebody else owes,
then what is settled. It was in candidate order, which buries the single row
that needs the recruiter.

### The button frame 13 drew that does not exist

The frame showed **"Nudge Owen"** beside a row waiting on the client's
write-up. There is no such endpoint: `remindCohortMember` re-sends a BOOKING
link and refuses outright once a slot is held. Nothing in the product chases a
client for a write-up or a decision.

So those rows carry the wait and no control — the same rule the hiring
manager's dashboard follows, and the same judgement that removed the dead
"Open every quote". A dead button is worse than none. **If chasing a client is
something a recruiter should be able to do, that is a feature with an email in
it, not a label.**

**Guards:** `recruiter-loop-table.test.ts`, 12 pins — and unusually for this
repo they are half BEHAVIOURAL rather than source scans, because exporting
`loopState` finally made the ladder callable from a test. One of them is the
`planned={2}` bug written as an assertion: advancing at round 2 of a
three-round plan must NOT reach close-out.

Five probes, all caught: reinstating the inline ladder, closing the loop a
round early, letting a decline stop settling it, letting the decision come
before the write-up, and dropping the ordering.

**Verified:** typecheck clean, 1,391 tests, production build clean.

### The three pieces are done

Archive (`a25f44a`), the interview room (`e9bcfd5`), and this. What is still
open from the design, and deliberately not built: **per-interviewer write-ups**
— `round_artifacts.round_id` is UNIQUE, so "both interviewers have written up"
is not a thing this schema can say, and frame 13 promised it. That is a
migration and a product decision, not a label.

---

_Last updated: 17 September 2026_

---

## 🚶 18 September 2026 — the first walk, and the two things it found

**The loop was walked by a person for the first time.** Ose opened ROL-2416 on
staging, got as far as the hiring manager's workspace, and found two faults that
no amount of structural verification had surfaced — because both are about what
a screen says when it has nothing to say.

Figma frame **14 · Interviews · the across-roles screen, and the recruiter's
read** (`424:2` on `AWRRbEOX6rLsltutFDL3zs`), drawn and signed off before any
code, as the rules require.

### 1. `/hiring/interviews` was a screen with nothing to do on it

His words: *"the screen just does nothing."* He was right, and nothing was
broken. All three of its bands — what you owe, the loop role by role, what is
coming up — fill only once a candidate has BOOKED. Before the first booking the
page is empty by construction, and it had no way to say so: four empty bands
and a sentence sending you back to the role you came from.

Meanwhile ROL-2416 was waiting on him at that exact moment, and the dashboard
knew.

**What it was missing was the across-roles question.** The dashboard answers
"what is the one thing now" for a single role. A role's own cohort screen
answers "where is this cohort". Nobody answered *"what do I owe, anywhere?"* —
which is the only reason to open a nav item called Interviews when you hold six
live roles.

So the screen gained one band above the three it already had: **Waiting on you ·
across every role**, reading `/api/hiring/today` — the same ladder the dashboard
and the role header read. No second derivation, no new endpoint, no new state.
The empty headline changed from "Nothing is waiting on you" to "Nothing owed
yet. Two roles are waiting on you."

- The ladder is fetched SECOND and never gates the page: if it fails the three
  reporting bands still render. A failed load must not read as an empty one —
  and must not take the screen with it either.
- Roles where nothing is yours still get a line. "Nothing for you" is the answer
  to the question being asked; filtering them out would leave a person who owes
  nothing staring at an empty band again.
- **No button where it is not yours.** A wait carries the party and no control.
  Frame 13 drew "Nudge Owen"; it still does not exist and is still not built.

### 2. The recruiter could see that a write-up existed, not what it said

`getRoundFacts` selected `round_id` from `round_artifacts` and nothing else, so
the loop table knew a write-up existed and could not show a syllable. The text
was two screens away on the dossier, while the decision it explains sat on the
interviews screen. A recruiter reading "advanced" with no reasoning has to go
hunting, or ring the client and ask them to say it again.

The write-up now renders in **Round detail**, under the decision, whole and
unedited. Nothing parses it, scores it, or derives a signal from it.
`written_by` decides whether it reads as "The client's write-up" or "Your
write-up", and no name is ever shown — `round_artifacts.round_id` is UNIQUE, so
there is one write-up per round and no author column to read. Per-interviewer
attribution remains the open migration + product decision, not something to
paper over in a card.

### 3. The duplication is gone

The dashboard was rendering up to four round rows that `/hiring/interviews`
renders in full — one dataset, two screens, two places to keep right. The
dashboard band is now a signpost: how much is over there, and the door. The
Interviews screen owns rounds; the dashboard owns the one thing that needs you
now.

### A guardrail fired, and was strengthened rather than loosened

Moving the write-up text into `lib/agency/rounds.ts` failed
`agency-transcription.test.ts` — **correctly**. That module is MIXED: hiring
managers call `offerSlot`, `withdrawSlot` and `decideRound` from it, so a
file-level scan forbids ANY read of `round_artifacts.content` there. §5.7 and
the consent copy both promise the client is never handed the tape, and a
file-level regex cannot tell a recruiter-scoped query from a client-scoped one
ten lines away.

The read moved to a new recruiter-only module, `lib/agency/round-debrief.ts`,
which takes an `AgencyContext` and never a `HiringContext`. `rounds.ts` now
contains **zero** references to `round_artifacts` — strictly stricter than
before. Two new assertions keep the move honest: the module may not mention
`HiringContext`, and its single query must carry `.eq("kind", "debrief")`
(filtered in the query, not after it — a transcript row's mere existence
discloses that a candidate consented).

**Both were probe-mutated before being believed.** Dropping the `kind` filter
failed the suite; widening the context to accept a `HiringContext` failed the
suite; the file was restored and the suite is green. The first draft of the
guard also matched the module's own documentation, which is the seventh time
that trap has been hit — it now scans `code(...)` like the rest of the file.

### Verified

- `tsc --noEmit` clean; **1392 tests pass**, 1 skipped.
- All three touched routes serve 200 from the dev server.
- The new CSS was confirmed in the **served chunk**, not read from disk.
- Measured at 375px inside an `<iframe width="375">` with a `width:100%`
  control div reporting a genuine 324px viewport: the row's primary action
  wraps to its own line and is **not clipped**, and the write-up card does not
  overflow, clip, or scroll the page sideways. Body copy computes as Geist, not
  mono.

**Not verified, and cannot be from here:** neither screen has been seen signed
in. Both need Ose's session on staging — which is the next step of the walk,
not a substitute for it.

---

## 🧬 18 September 2026 — the clone that lost its client

**ROL-2416 could never have been seen by a hiring manager.** Its `contact_id`
was NULL, and the whole `/hiring` surface is contact-scoped. The recruiter's
role header said *"the client is choosing who to interview"* while no client
was attached to the role at all.

### Root cause: a hand-maintained SELECT list

`scripts/seed-walkthrough.mjs` → `findRole` read six columns
(`id, ref, title, company, agency_id, status`) and `cloneRole` spreads that row
straight into the new role. So the clone copied six columns and silently
dropped the rest. Confirmed against ROL-2411, the role it was cloned from,
ROL-2416 lost:

`contact_id · jd_raw · location · salary_band · seniority · company_context · created_by`

Every OTHER read in that script — requirements, candidates, evidence, scores —
already used `select("*")`. This was the only one that did not.

**Second time this class has cost a day.** `BRIEF_CONVERSION_COLUMNS` omitted
`jd_raw`, and accepted briefs minted roles with an empty intake box, silently.
The rule in the skill is already written: never hand-maintain a SELECT list.

### The fix, and the guard

`findRole` now selects `*`. That fixes today; it does not stop tomorrow, so
`assertClonedFaithfully` reads the new role back **out of the database** and
compares it with the source column by column. Anything the source had filled
and the copy has not is named, and the role is rolled back before anything
hangs off it. Identity and bookkeeping are exempt (`id`, `ref`, `title`,
`status`, timestamps, `candidate_seq`, `closed_at`) — a clone must differ
there; everything else is content.

**Probed against the real failure**, read-only, with the ignore-list parsed out
of the shipping source rather than retyped: the guard reports all seven lost
columns including `contact_id`, and a self-compare returns empty — no false
positives.

### A safety test was strengthened rather than bumped

The new rollback paths broke `seed-script-safety.test.ts`, which asserted
`deletes.length === 1`. The rule was never broken — all three deletes are the
same "roll back the role this script minted seconds ago" — but a COUNT is a
proxy: it fails on safe additions and would pass a dangerous change that
REPLACED the existing delete instead of adding to it. It now asserts the real
constraint: every `.delete()` in the file is
`from("job_roles").delete().eq("id", roleId)`. Probe-mutated — a delete against
`candidates` fails it.

### Still open from this walk

- **ROL-2416's `contact_id` must be set by hand** before the walk can continue;
  the clone fix does not repair a role already minted. Ose has the SQL.
- **The recruiter's banner claims a delivery that did not happen.** ROL-2416's
  submission was generated as `document` format with **0 recipients** — a file
  the recruiter hands over themselves, naming no client — and the UI still says
  "Shortlist of 2 sent to the client." A submission row exists, so the screen
  asserts delivery. That is the `200 {enabled:false}` lesson wearing copy.
  **Not yet fixed; next.**
- Worth noting for the record: the role only appeared on the HM *dashboard* at
  all because seeded windows were pinned to it under Meridian Health's contact,
  and `client-header.ts` discovers a contact's roles via
  `availability_slots.role_id`. The dashboard found it through a slot; the role
  screen found nothing. A role can therefore reach a client through a side door
  its own `contact_id` never opened — which is arguably its own defect.

---

## 🧾 18 September 2026 (later) — "sent" has to be earned

**The recruiter's receipt claimed a delivery that never happened.** On ROL-2416
it read *"Shortlist of 2 sent to the client. The interview workflow has
started"* — over a submission generated as a **`document` with 0 recipients**,
on a role with **no client contact at all**. Nothing had been sent, there was
nobody to send it to, and the hiring manager's side was correctly empty the
whole time.

A submission ROW existing is not a delivery. That is the
`200 {enabled:false}` lesson from CLAUDE.md wearing copy: the thing that should
have changed is `recipients`, not the presence of a record.

`handoffFor`'s own docstring already promised it *"never says 'sent' when
nothing was"*. It does now.

### The fix

`RoleFacts.submission` gained `format` and `recipients`. The recipient count
comes from rows `role-facts.ts` already reads for the client's actions, so it
costs nothing. The `with-the-client` receipt now branches on **recipients, not
format** — a zero-recipient email has delivered exactly as much as a document
has:

- **Delivered** → "Shortlist of N sent to {client}." Unchanged, now earned.
- **Generated only** → "Shortlist of N generated as a document. Nothing has
  been sent from Tailr." A document submission is not a failure — it is the
  recruiter deliberately taking the shortlist away as a file — so it must not
  read as one. But the next task is completely different, and the receipt has
  to say which happened.
- **Generated, and no client contact on the role** → "No client contact is on
  this role, so nobody can act on it in Tailr. Add one, then send it to the
  portal." The blocking fact, named, rather than left to be discovered by
  opening an empty screen.

### Why nothing caught it

Two reasons, both fixed.

1. **`handoffFor` had no tests at all.** It has five now, covering both
   directions plus the no-contact case. Probe-mutated: forcing `delivered =
   true` (the old behaviour) fails four of them.
2. **The fixture was called `sent` and modelled no delivery** — no format, no
   recipients. A mock that does not implement the thing its name promises will
   agree with wrong code forever, which is the standing lesson about mocks in
   this repo. `sent()` is now portal + 1 recipient, and `generatedOnly()` is
   its honest sibling.

One of the new assertions failed on its own correct copy first — `not
.toMatch(/\bsent\b/)` against a sentence that legitimately says "Nothing has
been **sent** from Tailr". The claim under test is "sent **to**", and the
assertion says that now.

### Judgement call, stated

No Figma frame for this one. It is a copy-and-state correction inside an
existing component whose layout does not change — not a new screen, a new
section or a restyle. Frame 14 already covers the surfaces around it.

**1397 tests pass.** Still not seen signed in; needs Ose's session, as before.

---

## ⚙️ 19 September 2026 — the notice period becomes an agency default

**The field read as an agency default and was not one.** Interview rules lived
only on `interview_settings`, whose `role_id` was the PRIMARY KEY and NOT NULL
— so the 24-hour minimum notice, the setting that decides whether a candidate
can book a time today, could only be changed one role at a time, forever. A
desk that books same-day had to remember on every role it opened, and
forgetting produced a candidate doorway that offered no times at all while
working perfectly. That cost sessions on **15 and 18 September**.

### The shape is borrowed, not invented

`agency.notification_preferences` already solves this: a NULL in the scoping
column IS the agency default, a non-null row is the override, and
`resolvePreference()` is the single rule that reads them. This mirrors it
exactly — `role_id` NULL is the agency's default, `role_id` set is that role's
override — so the schema has one pattern for "a default somebody can override"
rather than two that drift apart.

`resolveSettingsRows` is pure, lives in the server-import-free module beside
`DEFAULT_SETTINGS`, and is the only place precedence is decided.

### Migration 20260918120000

- The primary key on `role_id` goes; `role_id` becomes nullable.
- **Two partial unique indexes** replace it: one override per role, and **one
  default per agency**. Without the second, an agency could accumulate several
  conflicting defaults and the resolver would pick whichever came back first.
- A **tenancy trigger** refuses a row whose `role_id` belongs to a different
  agency. Nothing enforced that before because `role_id` was the key and
  `agency_id` came along for the ride; with two layers it matters, because
  resolution filters on `agency_id`.
- `grant ... to service_role` stated explicitly. Three shipped tables have been
  found unwritable by the role that writes them because a grant to
  `authenticated` looked complete.

### The upsert had to go

`role_id`'s key became a PARTIAL unique index, and **a partial unique index
cannot be named as a PostgREST `onConflict` target** — the inference needs the
index predicate, which the query string cannot carry. Left alone it would have
failed at conflict-resolution time rather than at deploy time, which is the
worst place to find out. `writeSettingsRow` now reads, then updates or inserts,
and both layers go through that one writer.

Also corrected while in there: `setInterviewSettings` logged its audit action
from `saved`, which is now true for a role that has never had its own row
whenever an agency default exists — so a role's FIRST override would have been
recorded as an update to something that was not there. It reads `source` now,
and carries what it inherited from in the reason.

### Where it is set

`/agencies/settings` gains **"Notice a candidate gets"**, alongside retention
and the Art 14 delay. It says *"inherited — nobody has set this, so every role
uses 24 hours"* until somebody does, then *"your desk's default · a role can
still override it"*. Writers only, and audited: shortening it changes what
every candidate on every future role is owed.

### Verified, and one correction

- **1415 tests pass.** 14 new on the resolver, migration and write path; 4 more
  driving the real doorway path (`peekBooking → mayReschedule →
  getInterviewSettings`) so a default that resolves in a unit test but never
  reaches a person still fails.
- **Probed both directions.** Making the agency default beat the role's
  override fails 2; letting another role's override leak in fails 1; ignoring
  the agency layer entirely fails 1.
- **A claim in the first draft was false and is now a note in the file.** It
  said loosening the mock's `.or` would fail the role-override test. Probing
  showed all four still pass — the resolver picks the role row out of whatever
  comes back, so a sloppier query changes nothing there. The `.or` is
  implemented faithfully regardless, and the thing that actually protects
  precedence is the resolver's own tests.
- The mock gained working `.or`, `.gt`, `.neq`, `.not` and `.order` —
  implemented, not stubbed. It had none of them, and a chain method that
  ignores its arguments makes every query look correct.

### 🐛 The first attempt at applying it failed, and why

`ERROR: 42P16: column "role_id" is in a primary key`. The transition was two
separate statements — drop the constraint, then drop NOT NULL — and the second
ran with the key still in place. Because the SQL editor runs a whole script in
one transaction, **the entire migration rolled back and nothing was applied**:
PK still there, role_id still NOT NULL, no indexes, no trigger. Verified by
querying the live catalogue rather than trusting the error message.

Fixed by making the transition **one DO block**: the drop and the nullability
change in a single statement, in order, with no chance of being split or
reordered. The constraint is now found **by lookup** (`pg_constraint`,
`contype='p'`) instead of by assuming it is called `interview_settings_pkey` —
a table whose key was ever rebuilt by hand would carry another name, and
`drop constraint if exists <assumed name>` would have matched nothing,
succeeded, and left the next statement to fail exactly like this.

A test now asserts the drop precedes the nullability change *inside* that
block, and that the name is never assumed.

**Still to do: this migration has not been applied to tailr-staging.** It must
run BEFORE the deployed code reads it, per the standing rule.

---

## 🧷 19 September 2026 — a CV that survived its own deletion

Tracing the 22 orphaned files in the staging `agency-cvs` bucket. The headline:
**nothing in the app deletes a candidate outside the purge path.** All three
`purge_candidate` callers — remove-added-in-error, rights requests, and the
retention cron — correctly remove the blob afterwards. That part was sound.

The orphans come from deletion being **fire-and-forget**, by four routes:

1. **The purge path itself, when storage removal fails.** The RPC deletes the
   row first; if the storage call then fails the cron logs it and moves on.
   Its own comment says so: *"the next run will NOT retry these paths."*
2. **`ingest.ts` — the pointer write was unchecked.** The upload's error was
   handled and the `cv_storage_path` update's was discarded. **Fixed below.**
3. **Any cascade from deleting a role.** `job_roles → candidates` is ON DELETE
   CASCADE and nothing collects storage paths first. No app route deletes a
   role, so this is manual SQL — which is most of how staging got here,
   `reset-walkthrough.sql` included.
4. **Cloned candidates share a blob.** `seed-walkthrough.mjs` copies
   `cv_storage_path`, so two rows point at one file; purging either deletes it
   and leaves the other dangling.

**And nothing reconciles the bucket.** Recordings have a sweep in the cron;
CVs have none. So an orphan from any route is permanent *and* invisible, which
is why 22 sat there unnoticed.

### Why it matters past staging

`purge_candidate` finds a CV through `cv_storage_path` and nothing else. A blob
whose pointer was never written **cannot be reached by an erasure request**. An
Art 17 request would complete successfully and leave the file behind. That is
§8.2 of `LEGAL-REVIEW-PACK.md` moving from a residual risk we are carrying to a
demonstrated defect.

### Fixed now: the pointer write

The `cv_storage_path` update is checked. On failure the blob is **removed
immediately** — keeping it would mean keeping a file no erasure path can ever
reach, and losing the compliance copy is recoverable (the recruiter
re-uploads) where an unreachable CV is not. If both the write and the cleanup
fail, it logs `ORPHANED CV` by name, because the last line of defence is a
string somebody can search for.

Four assertions, scanning code rather than the prose the module now carries
(the source-scan trap, hit seven times here). **Probed: reverting to the
pre-fix two-liner fails all four.**

### Not fixed, deliberately

The **reconciliation sweep** — list the bucket, subtract referenced paths,
delete what is left past a grace period. It is the thing that would have found
all 22, and it is the same shape as the recordings sweep already in the cron.
Ose's call (19 Sep): do it **before the first real candidate**, not before the
walk. Zero members of the public have ever been through the B2B product, so
nothing is at risk today — but it must be a decision rather than something
that gets forgotten. Routes 1, 3 and 4 above stay open until it exists.

**1420 tests pass.**

---

## 🧭 19 September 2026 — five places for the hiring manager

Figma frame **15 · The hiring manager's five places, and a task-first
dashboard** (`435:2`), drawn and signed off before code, per the repo rule.

The nav was **Home** and **Interviews**. Two items meant everything else lived
on the dashboard, which was a roles list, a task list, a rounds list and a
diary on one screen. It is now five named places, each answering one question
and each reaching real data:

| place | question | route |
|---|---|---|
| My roles | what am I on, and where has each got to | `/hiring/roles` **(new)** |
| Tasks | what needs me now | `/hiring` |
| Shortlist | who was sent to me, and what did I say | `/hiring/shortlist` **(new)** |
| Interviews | rounds, write-ups, my diary | `/hiring/interviews` |
| Decisions | what have I already said | `/hiring/decisions` **(new)** |

**No stubs.** Every place reads an endpoint that already exists — `today` for
the ladder, `dashboard` for rounds, `roles/{id}/shortlist` for the snapshot. A
nav item opening an empty screen is the same broken promise as a button that
cannot do anything, which has bitten three times.

### The dashboard is Tasks now

- **The wait is titled after the person.** When the next act is somebody
  else's, `next.title` names THEIR task, which read as an instruction to the
  hiring manager. It says "Waiting on Mara Ellison" and drops the task to the
  detail line.
- **This role at a glance** — four rungs, all derived from facts the payload
  already carries. Deliberately coarser than the recruiter's seven steps,
  because a client sees none of the shortlisting work: the only honest signals
  are that the role exists, somebody was put in front of them, a round
  happened, and the loop ended. Plus the §5.4 rule said to the person it
  protects: *"You only ever see what has been disclosed to you."*
- **The roles list moved out.** Tasks answers "what needs me now"; My roles
  answers "what am I on". Rendering both is what made this a corridor — the
  same duplication the interviews list had on 18 Sep.

### Two corrections to what I told Ose

1. **The dark-theme concern was wrong.** I said `/hiring` was fixed dark,
   scoped by `.ag-app:has(.agd-main)` — which is what the skill says. The code
   has moved on: dark is a user TOGGLE (`data-ag-theme` on `<html>`, applied
   to `.ag-themed`). `/hiring` already follows Owen's own choice, so building
   to a light reference decided nothing. **The `tailr-b2b` skill is stale on
   this point.**
2. **Frame 03 is NOT reversed — I overstated that too.** Marking it on 19 Sep
   showed its own eyebrow reads *"RECRUITER NAVIGATION"*: it was scoped to the
   recruiter's sidebar from the start and never governed `/hiring`. Its
   argument — one step of one role stacking four labelled lists and eighteen
   things to click — stands unchanged. Five named places on the client's side
   is not in tension with it. The frame now carries a **scope band** saying
   so, and pointing at frame 15, rather than a "superseded" stamp it never
   earned. A frame that looks reversed when it is only out of scope is how a
   signed-off decision gets quietly discarded.

The brief door stays closed. "My roles" lists roles the RECRUITER opened.

### The nav guard was brittle, and is now behavioural

`hiring-nav.test.ts` asserted the literal string `["/hiring/roles"]` appeared
in the component. When `/hiring/roles` became its own place that string
changed and the test failed **while the behaviour was correct** — a proxy
breaking on a safe change, the same shape as counting deletes in the seed
script.

The active-state rules are now a pure `hiringNavFor(pathname)` and the suite
runs against real paths: exactly one place lit on every workspace path, Tasks
lit on a role page but NOT on My roles, Interviews lit on a cohort screen, and
no sibling-prefix matches. **Probed:** matching Tasks by prefix fails 3;
dropping the cohort exclusion fails 2.

### Verified

- `tsc` clean, **1426 tests pass**.
- All five routes serve 200.
- New CSS confirmed in the **served chunk**, not read from disk.
- Measured at 375px inside an `<iframe width="375">` (control div reports a
  genuine 339px): the five-item nav **wraps to two rows**, every item visible,
  no sideways scroll on the nav or the page, and a completed rung renders
  struck through.

**Not verified:** none of it has been seen signed in. That needs Ose's session.

---

## 🧱 19 September 2026 (later) — the rail, built properly this time

**The five places shipped as the wrong object.** Frame 15 draws a 272px column
of sentence-case places down the left; what went out was `.hm-nav` — a
horizontal strip of small uppercase mono pills inside each page's `<main>`.
Same five words, same routes, same data. Ose: *"nothing from the screenshot
was implemented."* He was right about the thing that matters.

**The deploy was fine.** Verified server-side before answering, per Play 2: the
three new routes 200 while a nonsense route 404s, and the shipped JS chunk
contains `"My roles"` and `"This role at a glance"`. Not a cache problem, not a
deploy problem — the layout was simply never built.

### How the verification passed while the design failed

The 375px check reported *"the five-item nav wraps to two rows"* and that was
written down as a pass. **A thing that wraps is not the thing that was
designed** — a rail cannot wrap. The measurement was true and the conclusion
was wrong, which is worse than a failed check because it carries the
authority of a number. The `.hm-nav { flex-wrap: wrap }` rule that produced it
has been deleted, with a comment recording what it disguised.

### What the rail is

- `components/agency/hiring-sidebar.tsx`, mounted **once in
  `app/hiring/layout.tsx`** rather than per-page. Five places rendered by eight
  pages is eight chances to disagree, and rendering it per-page is precisely
  why the strip happened: adding chrome to a page is easier than adding it to
  the shell, and nothing objected.
- `.ag-app` is `display:flex` and the recruiter's own `.ag-sidebar` already
  sits beside `.ag-main` in it — same shell shape, not a second layout.
- Sentence case at body size in the design system's face, tinted coral when
  active. Not the uppercase micro-mono of the chrome: these are names of
  places a person goes.
- Below 860px it rides along the top and scrolls **inside itself**, because a
  272px column on a 375px screen leaves 100px for the work.
- **`HiringNav` and `.hm-nav` are deleted**, not left beside the rail. Two
  navs with the same five words is how they drift.

### The guard was the wrong shape too

`hiring-nav.test.ts` asserted `<HiringNav />` appeared in seven page files —
the right rule protected the wrong way, and the way that let chrome-in-a-page
ship unchallenged. It now asserts the layout mounts the rail, that **no page
renders nav chrome of its own**, that the retired strip is gone from both the
component and the stylesheet, and that the invite doorway gets no rail
(`showsHiringRail`, pure and tested against paths).

That last assertion caught a real leftover: `.hm-nav { flex-wrap: wrap }` had
survived in the stylesheet.

### Verified, in a real viewport this time

Measured inside an `<iframe>` at **1280** and **375**, reproducing the ancestor
chain, because the Browser pane was hidden and reported `innerWidth: 0` —
which made the 860px query match and would have "confirmed" a row layout.

| | 1280 | 375 |
|---|---|---|
| column | **yes** | no (row, by design) |
| items stack vertically | **yes** | no |
| width | **272px** | full width |
| left of main | **yes** | n/a |
| full height | **yes** | n/a |
| sentence case, not mono | **yes** | yes |
| active tint | `#fff7f4` | `#fff7f4` |
| page scrolls sideways | **no** | **no** |

**1423 tests pass.** Still not seen signed in.

---

## 🔍 19 September 2026 — the matching window

Figma frame **16 · Matching insights** (`442:2`), approved before code.

Publishing a role produced a status pill and a cramped card. It now opens a
window: what the scan is matching against, how far it has got, and who
consented to be seen.

### The line it does not cross, and why

Ose asked for "an interactive insights pool of what candidates could be
considered". **The method is showable; the pool is not.**

`public.recruiter_profile_snapshot` returns null for a matched person who has
NOT opted in — from the same code path, with the same timing, as for somebody
who never matched at all. No flag, no distinct error, no channel a recruiter
could read as *"there is somebody here"*. A window that hinted at those people
would undo the one property that makes opting in safe, and it is a consent
commitment in `LEGAL-REVIEW-PACK.md` §3.2 rather than a preference.

So the window keeps three rules:

1. **Nobody is browsed.** Only people who matched AND chose to be seen are
   listed. No search, no filter over the pool.
2. **The others stay rounded.** "A handful", never 7. An exact number is a
   disclosure — watch it move as you change the threshold and you have learned
   about individuals.
3. **Bands, never a score.** The score never reaches the browser, so no
   ranking of people exists here and none can be reconstructed.

The progress bar is **indeterminate on purpose**. A percentage would be a
count of people wearing a progress bar, and the count is the thing that must
not be shown. Reduced motion gets a static bar.

### It also removed a duplication

The matched people were rendered on the workflow page AND in the role-level
card — one list, two places, two chances to disagree, the same shape as the
hiring manager's interviews list on 18 Sep. Step 03 is now a door into the
window; the list exists once.

### The guard caught a real feature loss, which is what it is for

`matched-list.test.ts` pins what is a product promise rather than a
preference: cards not checklist rows, an avatar, the strength mark, MISSING in
words, and a band rather than a number. **The first version of the window
dropped the avatar, the band class and the MISSING-in-words title** — exactly
the silent loss the suite exists to prevent. Restored verbatim from the
original markup.

The suite now scans the component rather than the page (the promises are
unchanged; only the file moved) and gained an assertion that the list **lives
in exactly one place**.

### Verified

- `tsc` clean, **1424 tests pass**.
- The workflow route serves 200; the five new CSS rules confirmed in the
  **served chunk**.
- Measured at 1280 against the real stylesheet: panel 1168px and fits, must-have
  chips tinted apart from the rest, the missing chip **dashed and at full
  opacity** (never dimmed — the original bug), the bucket dashed, the body
  scrolls while the bar does not, no sideways scroll.
- First measurement attempt read the CONSUMER stylesheet because the tab was
  on `/` — every check came back false. Navigated to an agency route and
  re-measured. Worth recording: a harness that loads the wrong stylesheet
  fails in the same direction as broken CSS.

**Not verified:** not seen signed in, and the scan itself has never run
against a real opted-in user.

### Later the same day — publishing moved into the window too

Ose: *"Put the publish for Tailr matching in the Tailr window."* Right, and it
exposed something the first pass had left standing: **the threshold and the
publish button existed TWICE** — on the role-level card and again inside step
03. Two ways to switch one thing on, and two number inputs that could disagree
about what the minimum was.

Both are now in the window, with the copy carried over verbatim (it was
written carefully and says precisely what the scan does and does not do). The
two cards became doors: they show the state and the way in, nothing else.

That is the point of the change rather than a side effect. The card was the
switch AND the status, so **the thing you turn on and the thing that shows you
what it did were never on screen together**. Now you set the minimum, press
publish, and watch the scan in the same window.

Three assertions pin it, probed: reintroducing a second threshold input on the
workflow screen fails the suite.

**1427 tests pass.**

### And then the card came off the screen — but not the door

Ose: *"Remove it from the screen if it is in the pop up window."* Right: the
card described what the window already describes, so it was a second surface
reporting on the first.

**Removing it outright recreated a bug this project has already paid for**,
and the guard caught it in the same run. `matching-scan-guards.test.ts`
asserts the publish control is not nested inside a single step's conditional,
because a role opens on its FURTHEST step — so a door living only in
`step === "candidates"` is unreachable the moment a role has candidates and
opens on screening. That is the original report, verbatim: *"there's no button
that lets me publish it."*

What is there now is **one row**, not a card: the title, the state pill, the
last scan, and the way in. It sits after every step block rather than inside
one, and still stops at step 04 because publishing is a sourcing decision.

**Probed:** moving that row back inside `step === "candidates"` fails the
suite. The guard is doing exactly the job it was written for, twice in one
day — it also caught the window dropping the avatar and the MISSING-in-words
title earlier.

**1427 tests pass.**

### 19 Sep, later — the row is gone, and why the score looked broken

**Nothing sits below the step content now.** The role-level card, then the row
that replaced it, are both removed. Publishing lives in the matching window,
reached from step 03. Two guards were repointed rather than deleted: the
"reachable outside a step conditional" rule no longer applies because there is
no control on the screen to place, and what remains asserted is that the
screen carries none and the window carries one.

**"Update score isn't working" — it was, and it wasn't.** `min_score` was
saved as 10 at 10:57, confirmed in the database. But the scan that would USE
it never ran: `next_scan_allowed_at` was 20 Sep 08:08, the 24-hour anti-probing
cooldown. The 08:08 scan had run at the old threshold of 70 and matched
nobody, so nothing reached the consumer account — which is the outcome that
actually matters and the one being asked about.

Saying "it worked" because the column changed was too narrow. The column
changing is not the effect.

Two things fixed:
- **The cooldown is now stated in the window**, next to the button that
  triggers it. The card that publishing replaced carried this copy and it was
  dropped in the move, which is what made a correct update indistinguishable
  from a broken one.
- **The cooldown on ROL-2417 was cleared** on staging so a scan can run at the
  new threshold.

**Also found: all 8 `role_recommendations` rows are orphans.** Every
`published_role_id` points at a role the reset deleted, and those rows are what
`/found` reads — so a real account is holding stale matches against roles that
no longer exist. Same class as the orphaned CVs: deletion cascades did not
reach them. Not yet fixed.

---

## 🌱 19 September 2026 (late) — ten candidates, two roles, and one thing scheduled

**ROL-2417 is seeded and parked at step 04.** Ten candidates, 100 evidence
rows, zero reviews — real output from the real ingest pipeline, so the scores
carry correct `inputs_hash` values and step 07 will not refuse them later.
Scores run 91 → 38 with must-have coverage from 5/5 to 3/5, which is the
variation the compare board needs to show anything.

**Two roles, on purpose.** The ten CVs are data engineers, so ROL-2417 went
back to being a data-engineering role — with business-analyst requirements
every score was noise. **ROL-2418** carries the BA requirements Ose's own
consumer profile matches and is published for matching. One role per purpose
rather than one role doing both badly.

### 🐛 I destroyed the first seeding run

Re-pointing the role's requirements meant deleting them — and
`candidate_evidence.requirement_id` CASCADEs from `requirements`. So every
evidence row went, every candidate then had zero evidence, and a cleanup step
meant to remove ONE empty row removed all eleven.

The cleanup was reasonable; the cascade was not foreseen. **Evidence hangs off
requirements, not only off candidates** — re-pointing a role's requirements is
destructive to everything scored against them, and anything doing it must
re-ingest rather than assume the candidates survive. Re-seeded from scratch;
refs now start at CAN-12 because the sequence does not rewind.

### Scheduled: recommendations on the compare board

Ose, on seeing the compare board populated: the AI should suggest who to
shortlist from the screening call and the final scores, in a second tab with
the insight behind it.

Written up in **`docs/NEXT-SESSION-SHORTLIST-RECOMMENDATIONS.md`** rather than
started, because it is the most dangerous feature in the product — the first
surface where software would offer an opinion about a person rather than a
fact about their evidence, against a product whose whole argument is *"we
structured what you told us, you decide"*.

The handoff carries the lines that cannot move (no automatic rejection, no
inference about a person, every claim traceable, `MISSING` never filled), the
`round-delta` precedent for exactly this problem (its lane is **REVISITED**,
not CONTRADICTION, because deciding two statements conflict is a judgement and
judgements belong to people), and the one framing question the feature turns
on: does the tab **suggest a shortlist** or **organise what is known**? Those
are different products and only one is defensible without a second legal look.


---

## 🔧 The recommendations tab — step 05 (19 September 2026)

**Built.** Staging only, on `staging`. Migration **`20260919120000_recommendation_audit.sql`**
must be run in `tailr-staging` BEFORE the code, or every generation 500s on
the audit insert.

### The framing question, answered — then re-answered by Ose

`docs/NEXT-SESSION-SHORTLIST-RECOMMENDATIONS.md` said to settle one thing
first: does the tab **suggest a shortlist** (naming people) or **organise what
is known** (naming gaps)?

Ose first chose *organise what is known*, requirement-first, and Figma frame 19
was built to it. On seeing it: **"it's not really giving any direct information
that's useful… it should be an AI recommendation based on the shortlisting
input. Maybe put a button there for AI recommendations. So when it becomes 50
candidates for a role it can be efficient."**

So the shipped feature **names people**. That is the decision, and the
efficiency case is the point of it: at ten candidates the matrix is readable,
at fifty it is not. Frame 19 was rebuilt as *"Recommend the shortlist. Show
every reason."* (`AWRRbEOX6rLsltutFDL3zs`, node `461:2`).

### What holds the line instead

Naming people made the guardrails load-bearing rather than decorative:

- **The model never sees a name.** Candidates go in as refs (`CAN-01`) and come
  back as refs; names are reattached server-side afterwards.
- **The model never sees the soft signals.** `candidate_reviews.communication`
  and `.motivation` are the only columns in the schema that rate a person, and
  they are not selected. Neither are the L01–L12 library probes — those are
  motivation, logistics and ways of working, i.e. a read of a person. Only the
  gap probes, keyed to a requirement ref, go in.
- **Every reason shows its working.** The model does not write citations in
  prose; it picks trace ids from a per-candidate allowlist computed from the
  real rows. Invented ids are dropped, and a reason left with no surviving
  trace is replaced by a fact line the server computes.
- **Nobody falls off.** `items.length` always equals the candidate count.
  A candidate the model forgot is appended to `not_yet` with a computed reason
  rather than vanishing. Grouping is not filtering.
- **No decision is written.** The route never touches `recruiter_reviews`;
  a test asserts it contains no insert/update/upsert/delete at all. Shortlist /
  hold / reject stay on the matrix.
- **"Not recommended yet" keeps its adverb**, and the panel never prints
  "rejected".

### Files

`lib/agency/recommendation.ts` (server-import-free — the page imports its
types) · `app/api/agency/roles/[roleId]/recommendation/route.ts` ·
`components/agency/recommendation-panel.tsx` · the tab bar and
`compareTab` state in the step 05 pane · `.ag-reco-*` in `agencies.css` ·
`lib/__tests__/agency-recommendation.test.ts` (36 tests).

Model is **`claude-opus-5`**, not the `claude-sonnet-4-6` the parse and
assessment routes use: this is the only output in the product that names
people. ~10s and ~1.8k input tokens on a two-candidate probe.

### 🐛 A runtime-only bug the build could not see

The route first used `zodOutputFormat` for structured output. It type-checked,
`next build` passed, and the whole test suite was green — and it throws
`Cannot read properties of undefined (reading 'def')` **at request time**,
because the helper in SDK 0.100.1 expects a zod **v4** schema (`schema._zod`)
and this repo's `zod` import is the v3 classic API.

The first person to press the button would have got a 500. Found by probing
the live Anthropic API with the route's real prompt, which is the whole
argument for probing it. Now a raw JSON schema via `jsonSchemaOutputFormat`,
which has no zod dependency and matches how the parse route already writes
schemas.

The same probe caught a second thing the build cannot: the model wrote
900-character paragraphs with trace ids inline in the prose. The prompt now
asks for one sentence under 300 characters and forbids ids in prose (output
came back 158–203 chars), and `trimToSentence` trims at a sentence boundary —
a plain `.slice(0, 400)` had produced `"...R07 was not as"` on screen.

### Verified, and not

- ✅ 1,472 tests pass; `next build` compiles; the route is registered.
- ✅ The live model call works — real API, real prompt, 10.2s, well-formed,
  and it obeyed the rules unprompted (no person language, kept the adverb,
  cited only allowed ids, flagged a CV/call discrepancy without resolving it).
- ✅ Unauthenticated `POST` to the route returns **401**.
- ✅ The new CSS is in the **served** chunk (33 `ag-reco` rules), not just on
  disk — the Turbopack stale-stylesheet trap.
- ❌ **Nobody has pressed the button signed in.** The local browser has no
  agency session and ROL-2417 still has **zero reviews**, so there are no real
  call answers to read yet. Ose is logging the screening calls.
- ❌ **`docs/LEGAL-REVIEW-PACK.md` §5 has NOT been updated.** It currently
  claims no automated decision-making as a clean fact, and a tab that names
  people is the closest thing to one that has ever existed here. It needs a
  paragraph before this goes anywhere near a real candidate.

---

## 🐛 The calendar dead end (20 September 2026)

**Symptom.** Ose, on the hiring-manager availability screen: a "GOOGLE CALENDAR
CONNECTED" pill above *Scan my Google Calendar*, and the scan returning
**"Token has been expired or revoked."** every time.

**Root cause, in two halves.** The message is Google's own `error_description`,
surfaced verbatim from the refresh call — so the OAuth flow and the in-place
refresh were both working correctly and Google had revoked the *refresh* token.
Not a code bug.

The code bug was what happened next. `busyBetween` threw and left the row in
place; `getConnection` reports connected whenever a row exists; and the
"Connect Google Calendar" link renders only when there is **no** row. So a dead
token produced a connected pill above a button that could only ever fail, with
**no way back through the UI at all** — the only escape was a `DELETE` on
`/api/hiring/calendar/status`, which has no button. Same family as the briefs
inbox reading "Nothing waiting on you" above an Unauthorised banner: a failed
state rendering as a healthy one.

**Fix.** `postForm` now throws a typed `TokenRequestError` carrying the
provider's error **code**, not just its prose. `busyBetween` deletes the stale
row and throws `CalendarReauthRequired` **only** on `invalid_grant` (or no
refresh token at all); the busy route answers **409 `{reconnect: true}`**; and
the screen re-reads calendar status on that flag, so it falls back to "Connect
Google Calendar" on its own.

**The sharp edge, and why it is tested.** Deleting the row on *any* refresh
failure would be a worse bug than the dead end — one Google 500 or network blip
would destroy a working connection. `isRevoked` keys on the code alone, and a
test asserts it does NOT decide from the human-readable message, because that
string varies by provider and locale. Probed: with the transient check removed,
three tests fail. 13 tests in `lib/__tests__/calendar-reauth.test.ts`.

**Still open, and it is not a code item.** The likely reason the refresh token
was revoked is the Google Cloud OAuth consent screen sitting in **Testing**
publishing status, where Google expires refresh tokens after **seven days**. If
that is it, every hiring manager loses their calendar weekly until the app is
published — and `calendar.readonly` is a sensitive scope, so verification has
lead time. Worth checking in the Cloud console before any real HM is onboarded.

---

## 🐛 One screen, three ladders, two of them stale (20 September 2026)

**Symptom.** Two ROL-2417 interviews were moved into the past on staging to
test the write-up surface. The cohort table said **WRITE-UP DUE**; six lines
below it the loop table said **"Round 1 booked — waiting on the interview"**,
and the role header said **"Nothing is needed until it happens"** about an
interview that already had.

**Root cause.** `loopState` classified on `status` alone. A round nobody has
pressed "mark done" on is still `'scheduled'`, so it read as *booked* for
ever, however long ago it happened. `cohortStatus` had always read the clock —
its comment says so: *"a booked round whose time has passed reads as complete
even before anyone marks it so, because pretending it is still upcoming is
worse."*

The header comment in `next-action.ts` is about exactly this risk — `loopState`
was exported so the recruiter's table and the role header could not disagree.
They didn't. The third ladder in a different module did.

**Fix.** `loopState` takes an optional `now` and, for a confirmed booking whose
`scheduledAt` has passed, returns `write-up-due` instead of `booked`. One
change fixes both stale views, because the role header's sub-state derives from
`loopState` too. The threshold is the round's START, matching `cohortStatus`
exactly — a second threshold would have moved the disagreement rather than
ended it. An unconfirmed invitation is untouched (nothing happened, so nothing
is owed), as are cancelled and declined rounds.

**A test was enshrining the bug.** `agency-next-action.test.ts` asserted
`booked` for a round scheduled `2026-09-04`, sixteen days in the past — it
passed only because the code never looked at the clock. It now passes an
explicit `now` on both sides of the moment. The new test in
`recruiter-loop-table.test.ts` is pinned against `cohortStatus` itself rather
than restating its rule, so if either threshold moves, it fails. Probed: with
the clock-read removed, three tests fail.

**Not changed, and worth a decision.** The threshold is the round's start, so a
round reads as *write-up due* while it is still notionally running — at most
`duration_minutes`. `endsAt` (scheduled_at + duration) already exists on
`RoundFacts` and would be the more literal trigger, but moving to it means
moving `cohortStatus` too, since `CohortRoundFacts` carries no `endsAt`.

---

## 🔧 The hiring manager's screens, part 1 (20 September 2026)

Frame 20 (`AWRRbEOX6rLsltutFDL3zs`, node `464:2`). Bands A and C built here;
band B (the shortlist's evidence) follows.

### "Happening now" — the state that did not exist

A round was booked or it was past, with nothing between, so at 09:01 the board
still said *Booked · 09:00* and the one question a hiring manager actually has
— who is in the room, and which round — had no answer anywhere.

`cohortStatus` and `loopState` both gain it, with the same threshold: started,
and not yet ended. This settles the open question from this morning's fix,
which used the round's START for everything because `CohortRoundFacts` carried
no end time. It carries one now (`scheduled_at + duration`), and **a missing
end time still falls through to the write-up** — an absent value must never
strand somebody "in the room" for ever. A test covers exactly that.

It outranks every other rung on the role header and the recruiter's loop
table, because it is the only state that stops being true on its own.

It is **mode `wait`, not `act`**: nothing is owed while a round runs, and
inventing a control would put a button on a screen with nothing to press.

### Tasks: liveness before age

`app/hiring/page.tsx` picked the headline from `acts[0] ?? the OLDEST wait`.
So a role nobody had touched for a fortnight ("your recruiter is building the
shortlist") outranked a role with three interviews booked for the next
morning — and because the glance ladder renders only the headline role, the
live role's phase was never shown. Ose: *"my tasks isn't reflecting the right
phase of where the role is at."*

Actions still beat waits — that part was right and has not moved. The tiebreak
among **waits** is now liveness (`liveRank`), with age kept as the second test.

Two more things on that screen:

- **The headline card now names people and rounds**, not just the role:
  `CAN-12 · Round 1 · Mon 21 Sep, 09:00`, live ones first and labelled
  *Happening now*. `live` is computed from the same two facts the ladders use,
  so it cannot drift from what the rest of the product says.
- **Quiet roles stop vanishing.** `rest` was `acts` only, so a role with
  nothing actionable disappeared from the screen entirely — which is how a
  role could be invisible here while sitting in the middle of its interview
  loop. They now render as "N other roles are open", lower contrast, no
  controls.

### Still open

Band B — the shortlist tab, which promises "the evidence behind each" and
shows a name, a title and the same sentence under every candidate.

---

## 🔧 The hiring manager's screens, part 2 — the shortlist (20 September 2026)

Frame 20 band B. **The evidence was never missing.** The submission snapshot
has carried `overall`, `must_have_hit/total`, `strengths` (requirement +
verbatim quote), `gaps`, `probe_areas` and the recruiter's screening
`narrative` since it was built — and the portal renders them from that same
snapshot. `lib/agency/client-shortlist.ts` simply dropped every one of them
while mapping, so the workspace screen promised "the evidence behind each"
and showed a name, a title and one sentence.

**Nothing here widens disclosure.** Each field is gated by the switch the
recruiter froze at generation, read back verbatim — applying today's switches
to yesterday's submission is exactly what an immutable snapshot exists to
prevent. `notes` defaults to OFF and the other four default on, matching the
submission builder, so a recruiter who never turned notes on does not have
their screening narrative appear on a client screen because a later release
decided it would be useful.

**Withheld is not absent.** When notes are off the screen says "your
recruiter's screening notes are not part of this submission" rather than
implying none were written. A test asserts the wording never blames the
recruiter for writing nothing.

Also on the row: the candidate's round and when it is, with `live` computed
from the same started-and-not-ended pair the ladders use, so the chip cannot
drift. And the recruiter's greeting is prose now — it rendered in `.agd-aside`,
the monospace face this product reserves for machine data, which made a
human message read like a system log.

8 tests in `lib/__tests__/client-shortlist-disclosure.test.ts`, probed: with
the notes gate removed, three fail — including one that serialises the whole
payload and greps it, so a leak through any other field is caught too.

### Outstanding on these screens

**Nobody has walked them signed in as a hiring manager, end to end.** Open
since 14 Aug. Tonight alone that gap hid a 571px layout bug, three
disagreeing status ladders, a calendar dead end, and a shortlist that dropped
every field it promised.

---

## 🔧 The write-up completes the round (20 September 2026)

Found on a walk-through: an interview that had ended 82 minutes earlier sat
under "Coming up" on the hiring manager's screen, above "Needs your write-up
or decision — **Nothing owed**."

**The dependency pointed the wrong way.** A round became `completed` only when
the RECRUITER pressed "Mark done", and the HM's owed list keyed off that
status. But the recruiter is not in the room — Tailr does not host or record
the call — so their knowledge that it happened is second-hand, learned from
the HM or the candidate. The person with first-hand knowledge was blocked by
the person without it, on every round, at fifty candidates.

**Rationalised before building** (product-brainstorming skill). Asking what
"Mark done" actually encodes: not "time has passed" — the clock knows that —
but *"it genuinely took place"*, as against a no-show, a call moved by text,
or one cut to ten minutes. The clock cannot know that, and a completed round
feeds the handover pack that goes to an employer, so **auto-completing on
elapsed time is wrong**: it would record interviews that never happened.

The resolution is to remove the gate rather than make it obvious: **the
write-up is first-hand testimony that the interview took place**, and better
evidence than the click it was waiting for.

### Built

1. **`owed` reads the clock** — ended, and no write-up — not `status ===
   "completed"`. `upcoming` means not yet started. Both now agree with
   cohortStatus and loopState.
2. **`recordDebrief` completes the round.** Only `scheduled → completed`; a
   cancelled round stays cancelled, because writing up a round somebody
   cancelled must not quietly resurrect it after its slot was given away.
3. **The recruiter can say it did not happen.** After the end time, "Cancel"
   becomes "It didn't happen" — same state change, same freed slot, but the
   label stops pointing at the future. Without it the only way to clear a
   no-show off the board was to mark it done, which puts an interview that
   never occurred into a document sent to an employer.
4. **A quiet line, not a wall**: "Your recruiter has not confirmed this took
   place yet. Write it up if it did — that confirms it." The write-up stays
   offered; a test asserts it is never disabled on that basis.

Both screens now tick every 30s, because these states expire on their own: a
hiring manager sitting on the page as an interview ends should not have to
reload to be asked for the write-up.

The authorship assumption checked out before building — `/api/hiring/debrief`
already accepts the recruiter as author too (`recordDebrief` takes either
context), so a recruiter who sat in on a round can write it up.

---

## 🐛 Two things a round decision has to change (20 September 2026)

Both found by Ose walking the loop: write up round 1, decline one candidate,
advance two.

### The declined candidate was offered the next wave

The hiring manager's interview setup read **"3 shortlisted · 3 chosen"**,
listed the declined candidate, sized the windows **"for 3"** and offered
**"Invite 3 to interview"** — while the header two inches above it correctly
said *"offer interview times for 2 candidates"*.

`choices` was seeded from the **shortlist action** — "interview", chosen
before round 1 existed — and never consulted what the rounds had since
decided. The next-action layer knew; the form underneath it did not.

Now reads the latest round decision per candidate from the HM's own dashboard
payload (they made those decisions; nothing is newly disclosed) and unselects
anyone declined at their last round. `CohortMember` carries only a `decided`
boolean by design — *"the rail counts people and never needs to know which way
anyone went"* — so it is deliberately not the source.

**It unselects; it does not hide.** They stay on the list with the reason on
the row: *"You declined this round · not in the next wave"*. Declining is a
signal, never a removal.

### Close-out opened after round 1 of 2

The card appeared whenever rounds existed and none was in the diary. After
round 1, everyone written up and decided, nothing is booked — so it offered
close-out while two advanced candidates were waiting on round 2.

"No round is in the diary" is not "the loop is finished". It now reads the
ladder already on that screen: if any candidate is `to-book`, `invited`,
`booked`, `happening-now`, `write-up-due` or `decision-due`, the loop is
mid-flight whatever the diary says. `close-out`, `declined` and `on-hold` are
the resting states, so the door still opens on a role where the client
declined everybody.

### 🐛 And the null underneath it

`job_roles.planned_rounds` is **null** on real roles, including ROL-2417.
`loopState` compares `last.roundNumber >= planned`, and in JavaScript
`1 >= null` is `1 >= 0` — **true**. An unset plan sent every advanced
candidate straight to close-out the moment round 1 was decided.

Both callers already default to 2, so this was not the live cause — but the
failure is silent and lands on the most consequential rung in the ladder, and
the same null-is-not-false family bit us on `placement_reason_iff_outside`
(14 Sep). `loopState` now defends itself; a test covers null, undefined, 0
and NaN.

A wave-4 source guard pinned that line by its literal text and broke on the
rename. Repointed at the SHAPE — the guarantee is that the derived rung still
exists, not what its local variable is called.

---

## 🐛 A declined candidate was invited to round 2 (20 September 2026)

**The worst bug of the walk-through, and it was not the one reported.** Ose
reported that the booking page showed no times. Checking the data first showed
something else: round 2 invitations existed for **CAN-12 and CAN-21** — and
CAN-21 is the candidate he had just **declined**. **CAN-17, whom he advanced,
had no round 2 at all.**

**Cause.** `getWaveState` builds the reserve from `client_actions` where
`action = 'interview'` — the SHORTLIST choice, made before any round existed —
minus anyone holding a live `scheduled` round. After round 1 every round is
`completed`, so nothing was filtered: the reserve became everyone originally
chosen, in shortlist order (CAN-12, CAN-21, CAN-17), and the two free windows
released the first two.

It is the same mistake as the setup form's, fixed an hour earlier — the
shortlist choice standing in for the round decision — except here it **creates
rows**: a real interview round, with a booking token, for somebody who had
been told "not for this role".

**Fix.** The reserve now reads the latest `round_decisions` row per candidate,
joined through `interview_rounds` so it is scoped to the role (a decision
belongs to a round, and a candidate may sit on two roles). Decline and hold
are both excluded — hold for the same reason this module's header already
gives about shortlist holds: a deliberate "not now" that must not be
auto-released. Only the LATEST decision counts, because decisions are
append-only and a client may change their mind. Someone with no decision stays
in the reserve, which is what makes wave one work.

Probed: removing the filter puts `['CAN-12','CAN-21','CAN-17']` back and the
test fails on the exact pair that shipped.

### Data left behind on staging

- CAN-21 holds a round-2 invitation created by this bug (id
  `a2ab59d8-769d-4c6d-a994-4ded2ef9286d`), with a booking token.
- CAN-17 is missing the round 2 they were advanced to.

Neither is repaired automatically: cancelling somebody's interview and minting
somebody else's are both acts with real-world consequences, and this is Ose's
data to decide about.

---

## 🐛 Windows offered inside the notice period (20 September 2026)

Reported as "I send times for round 2, click in as a candidate, and nothing
reflects".

**Both ends were behaving correctly.** `listOpenWindows` filters on
`starts_at > now + minNoticeHours` — the candidate's notice is a real rule —
and the windows offered were tomorrow 08:00 and 09:00 UTC under a **24-hour**
notice, so the earliest bookable moment was 19:41 UTC the following day. Every
window was correctly invisible.

What was broken is that **`proposeWindows` did not know the setting existed**,
so it suggested times that were unbookable the moment they were written, and
no screen said why. The capacity banner already counted them ("N inside your
24-hour notice") — it warned and offered them anyway.

**Ose's call: option A** — the proposal respects the rule rather than warning
about it.

- `proposeWindows` takes `minNoticeMinutes` and never proposes inside it.
  Omitted means no filtering, so no caller silently changes behaviour.
- `offerWindows` filters the batch, and refuses outright when EVERY window is
  too soon, naming the setting and the fix: *"Every window you picked is
  inside the 24-hour notice your candidates get… Pick later times, or lower
  the notice period above."*
- Refused in the client batch, **not** in `offerSlot`: that primitive is
  shared with the recruiter, who may legitimately seat somebody at short
  notice. A first version of the guarding test banned the whole of rounds.ts
  and failed on `listOpenSlots`, which reads the same setting to LABEL a slot
  rather than to forbid one — describing is not forbidding.

**For testing**, `min_notice_hours` on ROL-2417 is set to **0**, which is the
existing "No minimum" option. Windows can be offered and booked immediately.
Put it back to 24 before treating the role as realistic.

---

## 📋 Scheduled: the hiring manager's decisions reaching the recruiter

Ose, after walking the loop to a final decision: *"I went to the agent side and
it still has all the candidates from the shortlist. The hiring manager's
decisions should be reflected — and especially at close-out, this should be
automatic."*

Verified on staging and written up in
**`docs/NEXT-SESSION-DECISIONS-REACH-THE-RECRUITER.md`** rather than started,
because the framing question has to be settled first.

**The gap.** `agency.round_decisions` is read by `handover.ts` and — as of
this session — `waves.ts`. Nothing else. Every recruiter surface that asks
"who is on this shortlist" keys on `recruiter_reviews.decision`, which is a
shortlist-stage fact frozen before any interview happened. So on ROL-2417,
with CAN-12 declined at round 2, CAN-17 advanced twice and CAN-21 declined at
round 1, all three still read `shortlist`.

**Sharpest at close-out**, which offers a picker of every candidate on the
role for "who got the job" — when the system already knows that exactly one
has `advance` on the final round.

**The question to settle:** does a round decision write back to
`recruiter_reviews`, or does every surface learn to read the loop? Write-back
fixes every screen for free but collapses "the recruiter did not shortlist
them" into "the client interviewed them twice and passed", and there is
deliberately no machine path that writes `'reject'`. Deriving it is consistent
with the four ladders unified this session. Ose's call.

**The signal for "automatic" already exists**: `role_decision_completions`,
the client's "I'm done deciding", already outranking every derived rung in
`deriveSubState`. Close-out should open with the hire pre-selected and the
declined shown as not advanced — pre-selected, never decided, because
recording a placement starts the retention clock and stays a human act.

## ✅ The hiring manager's decisions reach the recruiter (21 September 2026)

**Decided by Ose:** nothing writes back to `recruiter_reviews`. The
recruiter's call and the client's decisions are two layers, side by side.
Figma frame 21 (v2, after a ui-ux-pro-max pass), signed off.

- **`lib/agency/stage.ts`** — `stageOf()`, the recruiter-side stage. Built ON
  `loopState` rather than beside it; adds the two facts it does not see (a
  placement outranks everything; "I'm done deciding" makes an advance final).
  `suggestedHire()` is exactly one taken forward, or nobody.
  **`lib/agency/stages.ts`** loads it per role through `getRoleFactsBatch`.
- **Close-out** — the hire is a real radio group with each candidate's round
  trail. One candidate taken forward is pre-selected and tagged Suggested,
  with where the suggestion came from. "Confirm … as the hire" is a separate
  act; references and the pack open only after it. An existing handover pack
  counts as the confirmed pick. Nothing records, closes or hides anyone.
- **Candidates table** — "Decision" renamed **Your call**; **What the client
  decided** beside it; a summary strip; card layout under 720px. Filters stay
  on the recruiter's call only.
- **`hasAdvanceDecision`** now reads the client's LATEST word (latest decision
  on the most recent decided round). CAN-12 — advanced R1, declined R2 — used
  to count as advanced, so a placement for them skipped the off-process reason.
- **Verified against staging ROL-2417** by running the real loader: CAN-17
  taken forward R2 (suggested), CAN-12 not advanced R2, CAN-21 not advanced R1
  with its cancelled R2 visible, `hasAdvanceDecision(CAN-12)` false.
  ROL-2417 test settings restored first: notice 24h, wave 48h, planned 2.
- **Not built (dropped from the v2 frame):** role-facts counts, the cohort
  board's "In reserve" still counting declined candidates.
- **Not yet clicked by a person** — the local preview was not signed in.

## ✅ Settings → Team: add a teammate from the product (21 September 2026)

`POST /api/agency/team` existed and no screen called it — adding a recruiter
meant SQL. Found while adding Yemi as a staging tester. Figma frame 22,
signed off.

- **`components/agency/team-section.tsx`**, first section of Settings: member
  list (role, suspended, "has not signed in yet"), owner-only role change and
  suspend/reactivate, and an add form (recruiter or viewer). Acts immediately.
  Suspend, never delete.
- **🐛 The invite answered `201 {added:true}` when staging refused the email.**
  Same shape as the `200 {enabled:false}` lesson. It now returns
  `email: { sent, skipped }`, and the screen says "on the team, but we could
  not email them" with the `EMAIL_ALLOWLIST` fix. Same-role re-invites change
  nothing and say so.
- **To add a staging tester:** their address must be on `EMAIL_ALLOWLIST`
  (Vercel, Preview scope) — setting it REPLACES the default list, so keep
  `o.oifoh@gmail.com,ose@lean-frame.com,@lean-frame.com` in it.

## 🐛 Demo-day fixes: waves, speed, interview loop, handover (21 September 2026)

Found live during Ose's demo, then two review passes over the interview loop
and handover. All staging; no migration.

**Speed — every button ~30s.** Supabase edge logs: ~4,700 of 4,800 queries
in 3h came from Vercel **IAD (Virginia)** to a database in **eu-west-1
(Ireland)** — 223ms average per call vs 72ms from London, 6s worst. One click
runs dozens of calls in sequence. `vercel.json` now pins `"regions":
["dub1"]`. Only this branch's deploys read it; production's `main` is
untouched.

**Interview loop**
- 🐛 **The wave invited nobody** on ROL-2418: `getWaveState` read
  `client_actions` agency-wide, and refs repeat across roles. Now scoped
  through the role's submissions → recipients.
- 🐛 `recordClientDecisions` looked candidates up by ref agency-wide →
  `maybeSingle` errored → `candidate_id` written NULL → declined candidates
  re-invited. Scoped to the role; a failed lookup throws.
- 🐛 The reserve read "written up, not decided" as an advance and ignored
  `planned_rounds`. Now: latest live round must be ADVANCED with rounds still
  planned (or no round yet). Also fixes "In reserve" counting declined people.
- 🐛 A cancelled round kept its number, so re-invites became "round 2" and
  close-out came one interview early. `round-number.ts` reuses the cancelled
  row's number (the unique key forces reuse — the 23505 hit by hand today).
- 🐛 Wave capacity counted windows inside the notice period / too short.
- 🐛 Booking and reschedule returned "claimed" when the guarded update
  matched zero rows (two tabs). Reschedule now resets the pre-reminder.
- 🐛 An old booking link could decline or move an interview already held.
- 🐛 Candidate emails showed UTC times unlabelled (an hour early in BST);
  a same-day reminder said "Tomorrow". Now UK time, labelled, Today/Tomorrow.
- 🐛 A hiring manager's cohort POST could invite anyone on the role, not just
  the shortlist sent to them.
- 🐛 One transcription error skipped the day's reminders and wave releases.
- A concurrent release colliding on a round number now skips that person
  instead of aborting the rest of the wave.

**Handover / close-out**
- 🐛 **The hire could be emailed "the role closed"** — exemption keyed on
  placements only. The delivered pack's candidate and the current pick are
  now exempt.
- 🐛 The pack could list a requirement as evidenced AND under Known gaps
  (evidence layers read raw). Uses `winningRows`, latest layer wins.
- 🐛 Delivery froze a stale draft; it now regenerates first.
- 🐛 A pack could be delivered to a contact at another client (and the
  dropdown defaulted to the first contact in the address book). Delivery now
  requires the role's contact, the brief's contact, or the same company; the
  dropdown defaults to the role's client.
- 🐛 Generation stored an unchecked `delivered_to_contact_id` from the body.
- 🐛 Changing the pick showed the old candidate "confirmed" on reload
  (earliest pack) — now the newest pack.
- 🐛 Closure result said "everyone was told" over failed or unknown sends.
- 🐛 A referee's notice was stamped sent before the email was attempted.
- 🐛 Failed reference / checklist loads read as empty or as the previous
  candidate's checklist.

**Open — needs Ose:** closing a role starts retention on the HIRE too, and
`placements.candidate_id` cascades, so the purge deletes the placement (fee,
rebate) with them. Needs a migration and a decision (exempt the hire from
retention, or make the placement survive with `set null`).

## ✂️ The client-brief flow is removed (22 September 2026)

Ose: the recruiter's "Client briefs" page "doesn't work — there's no button to
create the brief". By design it had none: it was an INBOX for briefs a hiring
manager filed at `/hiring/briefs/new`, and that form had already lost every
door from the workspace, so the inbox could never fill. Ose chose to remove
the whole flow rather than just the nav item.

- Deleted: `/agencies/briefs`, `/hiring/briefs/new`, `/api/agency/briefs/**`,
  `/api/hiring/briefs/**` (incl. JD extract), `lib/agency/briefs.ts`,
  `brief-limits.ts`, and their tests.
- Nav: "Client briefs" and its badge fetch are gone.
- Notifications: `brief_filed` / `brief_answered` removed; `facesClient()`
  now returns false for every kind (the wall stays for a future one).
- `next.config.js` redirects `/agencies/briefs` → `/agencies` and
  `/hiring/briefs/new` → `/hiring` (not permanent), so "New brief" emails
  already delivered do not 404.
- KEPT: the `role_briefs` table and its reads — roles already minted from a
  brief still show the brief's JD and contact. No migration.
- Roles are created by the recruiter only.
- **Follow-up (552978e):** the hiring manager's dashboard drops the Brief
  step too — the "Brief agreed & clarified" glance row, the Brief rung, and
  briefs that never became a role (no longer shown as roles or "with your
  recruiter" cards, since nothing can answer them).

## ✅ The hiring manager's three places (22 September 2026)

Ose: the HM side was "too busy" — rounds, shortlist, tasks vs roles did not
make sense or flow. Mapped all seven screens first: they sliced the same
things three ways (task, role, phase across all roles); Tasks and My roles
were one list drawn twice (Interviews drew it a third time); finished rounds
rendered as full cards beside live ones; nothing handed off. Figma frame 23
(+ band F, handover) signed off.

- **To do** (`/hiring`): one row per thing OWED, across roles, each opening
  the exact step (`buildTodo` in `lib/agency/hm-room.ts`). Fixes the old
  one-rung-per-role rule that hid an owed write-up behind "round to book".
- **Roles** (`/hiring/roles`): one row per role with its stage; opens the
  ROLE ROOM. Finished roles stay listed.
- **Role room**: Shortlist → Round 1…N → Decision → Handover, one page per
  stage (`/hiring/roles/[id]/{shortlist,round/[n],decision,handover}`), a
  stage bar, and a written hand-off at the foot of each. The bare role URL
  opens the current stage. Only the live round is open; earlier rounds are one
  line each ("Round 1 · 2 advanced"), write-ups one click away.
- **Diary** (`/hiring/diary`): upcoming interviews + offered times. Nothing
  finished.
- Shortlist tells the current truth: a later round outranks the shortlist
  choice; a re-sent shortlist no longer wipes earlier choices (actions read
  across every recipient row of this contact); email/document submissions say
  so instead of pointing at a page that 404s.
- **Handover reaches the client** for the first time: `handover_delivered`
  (client-facing notify kind) emails the contact it was delivered to, and
  `GET /api/hiring/roles/[id]/handover` serves the sealed pack only to that
  contact. Until now "delivered" reached nobody.
- Old `/hiring/shortlist|interviews|decisions` redirect. Client ladder CTAs
  point at the room. Verified against staging data for Ose's HM login.
- Earlier the same day (bb3af14): two HM payload name leaks closed.

## 🔓 The hiring manager sees the name, the evidence and the CV (22 September 2026)

**Ose's decision, against the rule that was written into the code.**
`lib/agency/client-auth.ts` said a client must never be returned a
candidate's name, any CV text or any evidence row, and that needing
otherwise was "a product decision with a DPIA attached". Ose: that is how
the process works today — a hiring manager reads the CV and the evidence and
decides from them. The rule changed; the DPIA is logged as OPEN rather than
waited for.

- **`lib/agency/cv-disclosure.ts`** — `redactContactDetails`, the only door.
  Strips emails, UK and international phone numbers, personal links and UK
  postcodes; keeps dates, salaries, headcounts, versions, the city and the
  name. 19 tests probe BOTH directions, because a redactor that deleted the
  document would pass a one-directional suite.
- **A sixth disclosure switch, `cv`**, frozen into the submission snapshot
  like the other five. **Defaults ON when generating** — this is the normal
  case — and **reads OFF for any snapshot that predates it**: a submission
  sent under the old promise is never retroactively widened. Four tests.
- **Served live, never frozen.** `purge_candidate()` nulls `cv_text`; a copy
  sealed inside a submissions row would survive the erasure it exists to
  honour. The frozen part is the decision, the live part is the document.
- **The CV file never travels** — text only. `cv_storage_path` stays on the
  never list, along with email, phone and any way to reach the candidate:
  a client who can ring them directly can cut the agency out of its fee.
  Ose's call, asked and answered.
- **`candidates.redacted` outranks the switch**, checked against the
  snapshot AND against the live row at serve time, so withdrawing after the
  submission was sent takes effect immediately.
- **Every view is audited** (`cv_viewed_by_client`, naming contact,
  submission and redaction version) in the same operation. A failed audit
  write means no CV.
- **`GET /api/hiring/roles/[roleId]/candidates/[candidateRef]/cv`** refuses
  in five ways before it opens, and is scoped to the SUBMISSION, never the
  ref — refs repeat across roles.
- **The evidence cap went from 3 to 24.** The mapper was quietly deciding
  which evidence the client was allowed to weigh.
- **`components/agency/hm-candidate.tsx`** — the candidate detail in the
  role room: score, recruiter's note, every quote, gaps, probe areas, and a
  "withheld in this submission" block so a switch that is off never reads as
  "nothing known". The CV has four outcomes — loading, the document, a
  refusal with its reason, a failure with a retry — and none of them renders
  as an empty one.
- **🐛 Fixed in passing:** `hiring.css` applied the dark-ground coral
  (`#ff8368`) in EVERY theme, so error text and `.agd-date` sat at about
  2.2:1 on cream in light mode. Dark is a user toggle now, not the surface.
- **Figma frame 24** (v2, after a ui-ux-pro-max pass), bands E and F.
  Awaiting Ose's review.
- **DPIA: `docs/DPIA-DECISIONS.md`**, new. Every disclosure decision, open
  or cleared, with what a reviewer has to decide. A scheduled task emails
  Ose the open items every Sunday. **The Art 14 notice at ingestion does not
  yet mention the CV — the largest open gap.**
- No migration. 1,588 tests green, build clean. **Not yet clicked by a
  person: staging sign-in is still outstanding.**

## 🗑 Six ways out, and the lines they do not cross (22 September 2026)

Ose: "go through the app and find where logically there needs to be a delete
function and add it." A survey found six objects a user could create and
never remove, plus one capability with no way to reach it.

**Migration `20260922120000_agency_soft_deletes.sql` — Ose runs it in
tailr-staging. The four soft deletes below do not work until he has.**

- **Discard a role** — `closed` is an OUTCOME: it starts the retention clock
  and tells candidates the role is filled, which is the wrong verb for a
  role added twice. Discarding leaves every list and count, and is REFUSED
  once the role has candidates or a submission, with "close it instead".
- **Archive a client contact** — a hard delete is refused by Postgres
  anyway: rounds and packs attribute actions to a contact with RESTRICT. The
  row and its attribution stay; the person leaves the address book and every
  picker. Access is NOT revoked with it, and the confirm says so — a client
  mid-shortlist should not lose their page because someone tidied up.
- **Remove a referee** — deleted outright while nothing has been sent,
  withdrawn (`declined`) once the request has gone, because an email cannot
  be unsent. The response says WHICH, so the screen never claims a deletion
  that did not happen. A reference already given stays: those are the
  referee's own words.
- **Void a placement** — `declined` and `fell_through` are outcomes about a
  person; using one to correct a clerical mistake writes a false fact about
  somebody's career into an audited table. A void takes the row out of fill
  rate, fee value and rebate exposure, with a reason in writing.
- **Void an UNDELIVERED handover pack** — generation returns the existing
  pack rather than minting twins, so a pack frozen against the wrong
  candidate WAS the record. A delivered pack is refused by the route and by
  a check constraint: the client has it.
- **Take back a matched-person invitation** — the state goes back to `seen`
  and the "a recruiter asked about you" card leaves their /found page. The
  match itself stays. Refused once they have applied.
- **🐛 Disconnect a calendar** — `DELETE /api/hiring/calendar/status` has
  existed since the calendar shipped and NO screen ever called it. A hiring
  manager could hand Tailr their diary and had no way to take it back.

**Left deliberately undeletable**, and the migration touches none of them:
candidates after a notice (a sent notice cannot be unsent), round decisions
and client actions (append-only), members (suspended), audit rows,
candidate erasure outside `purge_candidate()`, and frozen submissions.

- **Every reason column is wrapped in `coalesce`.** A CHECK refuses only on
  FALSE and NULL is not FALSE — the hole `placement_reason_iff_outside`
  shipped with on 14 Sep. Both directions and a whitespace-only value are
  covered.
- **24 guard tests** (`agency-soft-deletes.test.ts`), scans rather than
  mocks. **One was vacuous and was caught by probe-mutating it**: a
  1600-character slice ran past the function under test and read the NEXT
  function's guard, so deleting the real one left the suite green. Sliced by
  function body now, and the probe fails correctly.
- 1,612 tests green, build clean. **Not yet clicked by a person.**

## 📝 A reference is a character reference or an HR one (23 September 2026)

Ose: references need to be "either character reference or HR reference", the
recruiter picks which a candidate needs, and the character link should ask
"simple date when they worked together, and two questions that can reflect
the experience". Figma frame 24, bands C and H.

**Migration `20260923090000_reference_kind.sql` — Ose runs it in
tailr-staging BEFORE this code is used.**

- **`candidate_references.kind`** ('character' | 'hr', default 'character')
  decides which form the link opens and what the request email says. Every
  reference taken before today WAS asked the character questions, so that is
  what they are — 'unknown' would be more honest about our history and less
  honest about what the referee answered.
- **`candidates.references_wanted`** (text[]) is the recruiter's pick of
  which kinds THIS candidate needs. An array, not two booleans, so "neither"
  stays expressible instead of looking like an unanswered question.
- **The character form is now the dates plus two questions.** Was four open
  boxes, three of which overlapped. "How did you work with them, and for how
  long?" became the dates; what remains is "What were they like to work
  with?" and "Would you work with them again, and why?".
- **The HR form asks facts only** — dates, job title, and an optional
  factual note. No "what were they like": an HR team is usually not
  permitted to answer it, so asking invites a reply they have to refuse. The
  email says so before they click, and the subject differs.
- **The dates are free text, not a date picker.** A picker demands a
  precision nobody has about a job they left in 2021, and "spring 2021" is a
  more honest answer than a wrong day. Plus "we still work together", which
  clears the end date so the two cannot contradict each other.
- **Answer keys are stable and that is the point.** Q1 (now the dates) and
  Q3 (dropped) are NOT reused; the character form keeps Q2 and Q4, HR gets
  H1/H2, the dates get D1/D2/D3. Reusing a key would silently re-label
  something a referee already said about a real person.
- **🐛 Caught in my own test:** the scan for "no 'unknown' state" matched the
  migration's own COMMENT explaining why 'unknown' was not used — the same
  trap as the scan that matched its own documentation. Comments stripped
  before scanning.
- 19 new tests, 1,631 green, build clean. **Not yet clicked by a person.**

## 📜 The client brief, again — the terms of a search, signed by both sides (23 September 2026)

Ose: set the client brief up again, but as the thing that DRIVES the role —
rounds, basic rules the client reviews and can amend, approved on their
side; a role connects to an approved brief and inherits it. Figma frame 25,
signed off; band A redrawn to Ose's "as much dropdown as possible".

**Migration `20260923120000_search_briefs.sql` — Ose runs it in
tailr-staging BEFORE any of this is used.**

- **What it is.** The 13 Aug brief was a JD inbox and died because the client
  had no door to it. This one is a contract about HOW the search runs, in
  two tiers: the client AGREES rounds (purpose, format, who, length),
  decision turnaround, interview windows/notice/buffer/cap, what they are
  shown, and the feedback promise; the client ACKNOWLEDGES fee/rebate/
  invoice, ownership window, offer authority and ceiling, start target,
  shortlist size, references wanted. One optional note is the only typing.
- **The rule, once.** `search_brief_versions` carries the whole config per
  version with two signatures. **Approved = both signatures on the SAME
  version.** Amending, by either side, is a new row signed by its author —
  the other side's approval was on the old row, which is what "clears"
  means. Nothing is ever un-signed. The DB refuses a signature on an unsent
  draft. `briefState()` in `lib/agency/brief-options.ts` is the whole state
  machine (draft → sent → amended → approved → superseded), pure and tested.
- **`brief-options.ts` imports nothing** — option sets, defaults,
  `normaliseBrief` (every out-of-set value snaps to the default; references
  kept in canonical order for the candidates constraint), `diffBrief`,
  `applyClientAmendment` (tier-1 keys only), and `describe()` so both sides
  render one sentence per line and never a uuid.
- **`search-briefs.ts`** — create · save draft · send · amend · approve ·
  discard an unsent draft, for the recruiter; read (own contact ids only,
  never a draft) · amend tier-1 · approve, for the client;
  `connectRoleToBrief` and `roleBriefStatus`. Every write audits. Five
  notify kinds: three face the client (sent, changed, approved), two the
  agency (client amended, client approved); the prefs constraint widened
  for the agency two only — `agency-notify.test.ts` fails the build if a
  client-facing kind becomes a preference.
- **Connecting COPIES.** `job_roles.brief_config` + `brief_version`, plus
  planned_rounds, contact_id and the one-to-one interview rules (round-1
  duration, notice, buffer, max/day). The brief's time-of-day windows are
  NOT mapped onto the settings' date windows — different facts. A DB check
  refuses half a connection. **Divergence is computed on read**
  (`roleBriefStatus`), never stored; the brief moving on to v3 does not
  touch a running role, it reports it.
- **Screens.** `/agencies/briefs` (list, waiting-on-you first) and
  `/agencies/briefs/[id]` (band A form for a draft; band B review + amend
  once sent). `/hiring/briefs/[id]` (band B: four lines with Change, seven
  to read, "Approve v1" that becomes "Send v2 back" the moment a line
  differs). A brief awaiting the client's signature is a To-do row above
  everything — the door the first brief never had. Intake step 01 gains
  "Run this role on a brief?" offering approved briefs at that company,
  unsigned ones greyed with the reason. The same ON BRIEF Vn · N
  DIFFERENCES chip on the recruiter's header and the client's room; the
  room's stage bar reads round NAMES from the copied plan.
- **Tests:** 21 on the pure module, 12 scans on the server half (approved
  = both; current-version-only approval; amendment inserts and never
  nulls a signature; client reads scoped and tiered; copy-not-live; grants).
  Three removal-era tests (22 Sep) rewritten to the new object rather than
  deleted: the client still cannot write a brief or mint a role.
- 1,666 tests green, build clean. **Not yet clicked by a person.**

## 🧪 End-to-end test on staging, and what it found (23 September 2026)

Ose: "run a full end-to-end test, find bugs and performance issues, test it
through other scenarios/paths/routes logically, use real world to test it,
then document it and report back." Full report: **`docs/E2E-2026-09-23.md`**.
Five testers in parallel against the real staging schema and data (writes
rolled back, refs only). No browser session, so nothing was seen rendered.

- **The bug Ose hit — "can't remove client access even if they're in".**
  The Client access page loaded once and never again; a stale "Invited" row
  offered Revoke, which correctly failed ("already accepted — unlink the
  contact"), rolled back to the stale row, and "Remove access" never
  appeared. Supabase logs: no PATCH ever reached `client_contacts`; no
  `unlinked` audit row exists. **Fixed:** re-read on focus and after any
  failed action; rows say when the person is ALSO a recruiter here (both
  staging testers are), and the confirm names Settings → Team for that.
- **15 fixed this session**, the worst four: the client's interview room
  re-read the raw snapshot and leaked `full_name` for a redacted candidate
  and private notes when notes were frozen off; the CV redactor missed US
  numbers, left `+44 77` behind and passed scheme-less LinkedIn links (v2,
  10 new tests); the nudge cron killed the candidate's booking link BEFORE
  attempting the email (every non-founder nudge on staging); every
  submission froze `cv: true` with no switch and no preview line for the
  recruiter. Plus: partial brief payloads reset disclosure to defaults and
  cleared the client's signature; send dropped unsaved edits; a voided pack
  still named the hire; a voided placement could not be re-recorded;
  `references_wanted` had no writer or reader; a revoked recipient still
  tied a client to the role; viewers could run enrichment; GET /submission
  was not scoped to the acting agency; discarded roles leaked into Today,
  the dashboard and `getJobRole`; one throwing notice 500'd the daily cron;
  the brief chip hid a failed check and reported a phantom difference.
- **Needs Ose (migrations or decisions):** `candidates.rights_token` is
  stored in PLAINTEXT and readable by every member (HIGH, DPIA-logged);
  purge leaves the candidate's name in `submissions.snapshot` and
  `handover_packs.snapshot` (HIGH, DPIA-logged); `authenticated` still holds
  writes on five audit-coupled tables; nine missing indexes (SQL in the
  report); the doorway rate tier locks shared IPs.
- **Performance:** the per-call latency is fixed; the call COUNT is not.
  Submission POST ≈105 calls (~25 deep); an HM room click ≈80 (the index
  page loads everything to compute a redirect, then the stage page loads it
  again); close-out ≈74 across nine fetches; the brief chip ≈48 because
  `listBriefsForCompany` calls `loadBrief` in a loop; the candidates
  endpoint pulls every `score_breakdowns` and `candidate_evidence` row in
  the agency with no filter. Ranked table with fixes in the report.
- **Checked and fine** is a long list in the report — RLS, grants,
  constraints, the token doorways, the email guard, notify's wall, the
  brief's two-signature rule, all probed, not read.
- 1,679 tests green, build clean. **Still not clicked by a person.**

## 🧭 The brief screens had no sidebar (24 September 2026)

Ose: "This brief screen is rendering the nav bar weird." Both brief pages
(`/agencies/briefs` and `/agencies/briefs/[briefId]`) rendered `AgencyNav`
straight into the app frame with no `ag-sidebar` aside around it — so no
Tailr brand block, no agency switcher, no sign-out, no footer, and the nav
squeezed to its own width with the active pill clipped at the left edge.
Every other agency page wraps the nav in that aside. Now they both do, with
a footer that says what a brief is. Verified rendered on both pages in the
dev preview. Tests green.

## 🧷 Intake could not see the approved brief (24 September 2026)

Ose: "When I'm in role intake and I want to select the approved brief it
doesn't appear." The brief WAS approved (v2, both signatures, contact at
"Meridian Health"). The role was made at 07:15 that morning with a blank
company. The picker asks the server once, when the page opens, for briefs
at the role's company — blank → none — and never asked again after the
company was typed, so it sat on "No briefs with this client yet". Fixed:
every intake save re-asks; the empty option now says WHY it is empty
("Name the company above first" vs "No briefs with X yet"); and the
company match is trimmed and case-insensitive (wildcards escaped) so
"meridian health" finds "Meridian Health". 1,679 tests green.

## 🔗 Run this role on a brief — recognised, one press, reversible (24 September 2026)

Ose: "the run this role on a brief should automatically recognise the
brief, the brief should not be empty if the agent has approved briefs.
Also when the agent clicks connect and apply (remove the 'its
configuration') it should apply it and allow the agent to continue unless
they want to reverse."

- **Never empty.** The picker lists every live brief on the agency, each
  with its company, not only the role's company. The role's own client
  sorts first; approved first within that. A brief at another client is
  listed but greyed ("approved — but this role is for X") so nobody hunts.
- **Recognised.** The one approved brief at the role's company — or the
  only approved brief, for a role with no company yet — is picked for the
  recruiter when the list arrives. They still press Connect; nothing is
  copied by itself.
- **One press.** The button is "Connect and apply". No confirm dialog. On
  success the card says "On <brief> vN … carry on below."
- **Reversible.** "Reverse — take the role off this brief" (confirm, then
  DELETE /api/agency/roles/:id/brief → `disconnectRoleFromBrief`). It
  unlinks and puts back the planned rounds, contact and company the
  connect overwrote — connect now records those in its audit row's
  `from_value`. Interview settings stay (a candidate may hold a slot).
  Audit action `brief_disconnected`.
- The company guard on connect is trimmed and case-blind. "Follow vN" on a
  moved-on brief is a button now, not a hunt through the list.
1,679 tests green. Still not clicked by a person — no staging sign-in.

## 🏷 Connecting a brief names the role (24 September 2026)

Ose: "Shouldn't the role pull the role title from the brief?" Yes. A role
made from intake is "Untitled role" until someone types; the brief already
names the search. Connect now copies the brief's title onto a role whose
title is blank or "Untitled role" — a title the recruiter typed stays. The
old title rides in the connect audit row and the reverse puts it back.
Ose also asked for a JD attachment on the brief — needs a column, a
storage path and a Figma frame; parked pending his call (see chat).

## 🌱 Twenty candidates seeded into ROL-2419 for Ose's test (24 September 2026)

Ose: "seed 20 candidates into the role for me to test (do this quickly)."
New `scripts/seed-candidates.ts` runs the REAL ingest path (`ingestCandidate`,
source `paste`) against staging — same extraction, evidence rules and scoring
as the Add-candidates screen, so the `inputs_hash` is live and submission
generation will accept it. Staging-only by allow-list, `--dry` first, never
deletes, SEEDED FIXTURE audit row with a NULL actor. Content in
`scripts/seed-content/ba-role/`: twenty fictional Business Analysts written
to the role's ten requirements — six strong, seven middling, five weak, plus
can-19 (same person as can-01, older CV → duplicate banner) and can-20 (no
contact details → no-contact-details notice path). Result: 20/20 ingested,
overall scores 28–97, evidence quotes verbatim, hashes live. Four candidates
wear the duplicate banner, not one: ROL-2418 already had synthetic people on
the same first three plus-addresses, so agency-wide detection flagged them
too — checked against stored emails and identity hashes; working as designed.

## ✏️ "Up to 10 per role" said 10; the server allows 50 (24 September 2026)

Ose, reading the Add candidates step: "this is incorrect. change this as we
can add up to 50 candidates." The cap went to fifty on 14 Sep 2026
(`MAX_CANDIDATES_PER_ROLE`) and the screen kept saying ten. Copy fixed, and
a guardrail test (`candidate-cap-copy.test.ts`) now reads the number from
the route and fails if the screen quotes a different one.

## 🎯 The consumer bug: tailoring "reduced the score" and stranded the person (24 September 2026)

Ose: "when a role has found a candidate in the consumer app and they select
'Tailor my CV to this role' before applying, it looks like it reduces the
score, and there's no route back to the application with the new score."
Nine-agent workflow: four readers, one implementer, three adversarial
reviewers (all said fix-first), one fix round. 1,707 tests green, typecheck
clean.

**What was actually wrong.** Two engines on two scales, and no after-score
existed anywhere. /found shows the scan's number: the recruiter's own
assessor over the snapshot's fixed requirement list, scored by
`computeScore` (must ×3 / important ×2 / nice ×1, calibration held). /tailor
showed the free pipeline's `matchScore`: a different model re-extracting
6–12 requirements from the brief prose under a STRICT prompt, must=2/else=1,
strengths 1/0.6/0.25/0, no calibration — computed from the INPUT CV before
the rewrite even ran. Identical judgements: 62 on /found, 49 on /tailor.
Then: the role-mode banner (the only link back) unmounted on success, the
toast named "your recommendations" without a link, /found ignored any
deep link and never read a second number.

**What changed.**
- `lib/matching/role-match.ts` — role-mode-only Pass 3: the scan's own
  `extractAssessment` on the TAILORED CV against the snapshot's list, scored
  with the scan's own `strengthsForScoring` + `computeScore` holding the
  scan's stored baselines. Before and after now differ only in evidence
  strengths. Quote checks shape the displayed evidence, never the score
  (the first cut gated the score on a byte-exact quote and a wrapped bullet
  made "it went down" come back).
- Stored in `tailor_history.result.roleMatch` (jsonb, no migration),
  keyed by requirements hash + CV sha + engine version. Honoured on /found
  only while the tailored link holds, the rec's score and calibration have
  not moved (a rescan is detected), and the CV was not hand-edited since
  (`result.tailoredCVEditedAt`, stamped by the history PATCH via
  `lib/tailor-history-edit.ts`). Cache-hit recompute is rate-limited and
  stores conditionally (no wholesale overwrite of a concurrent hand-edit).
- /tailor role mode: a RoleResultStrip — "N% before → M% after" on one
  scale, primary "Back to this role — apply when you're ready →" to
  `/found?rec=<id>`, secondary "Open tailored CV"; a stale state after a
  hand-edit tells the person to run Tailor again (free cache hit); the
  toast gains a "Back to the role" action; the results tab opens on the
  role-scale number. Banner and strip wrapped in `.ns` so tokens resolve.
- /found: `?rec=` selects and scrolls to that card (never a dismissed one);
  the band shows "N% match before tailoring" beside "M% after tailoring ·
  scored the same way, on this CV", with a line saying the agency receives
  the on-arrival number and reads the CV itself. The consent sheet line is
  relabelled "Your match score on arrival (N%)…"; what crosses the wall is
  unchanged, so `CONSENT_COPY_VERSION` was NOT bumped — Ose to confirm.
- Cost: one extra Sonnet call per role-mode run, once per (row, snapshot,
  CV bytes).

**Owed.** (1) Figma: neither the after-number band nor the back-to-role
strip exists in frame 144:2 ("Tailor-first apply — changed surfaces");
built in the existing idiom, needs a frame and Ose's sign-off — the
CLAUDE.md gate. (2) Not clicked by a signed-in person with a live
recommendation; both pages render in the preview. (3) Follow-ups: send
`roleMatch` across on apply when the tailored CV crosses (needs a consent
bump); the Gaps tab still lists the free engine's requirements in role
mode; the strip's CTA wraps at 375px.

## 🎨 Step 05 redesign — the shortlist as a place (Figma board 26, awaiting Ose) (24 September 2026)

Ose: "I need a better UI (ui-ux-pro-max plus another skill) to enhance this
screen and process for the agent to select who is shortlisted — it feels a
little manual and not intuitive. In addition the recommendation should not
only be a recommendation but the ability to add to the agent's shortlist
before they confirm it." Per the working rules, designed in Figma FIRST:
**board 26 on the concept map page, node 528:2** —
https://www.figma.com/design/AWRRbEOX6rLsltutFDL3zs/?node-id=528-2 —
built with ui-ux-pro-max (bulk actions, one primary action per surface,
44px targets, feedback) and frontend-design (the signature element).
Nothing coded until Ose signs the board off.

**The diagnosis (section A).** Three verbs of equal weight on every card;
the shortlist was a number in the header; the recommendation was an essay on
another tab; no way to move in one go.

**The design.** (B) The shortlist becomes a right-hand rail — who is in, in
score order, an empty "next add lands here" slot, the hold/passed record,
and the only Confirm button. Every card gets ONE verb, "Add to shortlist",
which flips to "✓ Shortlisted · Remove"; Hold and Pass survive as quiet
text beneath; two "add in one go" chips (every must-have · 5, the four it
recommends). (C) The recommendation keeps its three groups and gains a
button per person and "Add the other N" per group; the rail sits beside it,
the same object. (D) On a phone the rail is a sticky bar — "SHORTLIST · 3 ·
Amara, Tomasz, Nadia · Confirm →" — that opens as a sheet. (E) The line it
keeps: every add is the human's click (same PATCH as today); the
recommendation never writes a decision by itself; Confirm opens step 06, it
sends nothing; S/H/R still work, S now toggles add.

Built by a 4-builder workflow, screenshot-reviewed (fix-first: a state
contradiction on the phone, C missing the rail, a wrong count) and fixed;
one leftover phone line fixed by hand. Only one test touches this tab's
wording (no "rejected"); the redesign says "Pass".

## 🖼 Board 27 — the consumer after-number and the way back, drawn after the fact (26 September 2026)

The 24 Sep consumer fix shipped two surfaces with no Figma frame: the
role-result strip on /tailor and the before · after band on /found. The
working rules want a frame for every UI change, so board 27 records both as
built — node 538:2, https://www.figma.com/design/AWRRbEOX6rLsltutFDL3zs/?node-id=538-2
— with the stale state, the apply-sheet line, and the four rules the
surfaces keep (one engine twice; display-only by construction; it stops
counting when it should; one extra call, once). For Ose to sign off or send
back. Also: Ose approved board 26 (step 05 redesign) on 24 Sep; the
implementation is running against staging.

## ✅ Step 05 rebuilt to board 26 — the shortlist is a place (26 September 2026)

Ose approved board 26 on 24 Sep ("approved"). Implemented on staging by a
six-agent workflow (server + UI implementers in parallel, three adversarial
reviewers, one fix round) plus a hand pass on the low findings. 1,780+
tests green, typecheck clean, production build run.

**Server.** `lib/agency/decisions.ts` is now the ONE writer of
`recruiter_reviews.decision` (a repo-wide test enforces it): `applyDecision`
returns the previous value and writes one audit row per person (entity
`decision`, action `decided`/`cleared`, reason `bulk` for the batch). The
single route is refactored onto it with identical responses (and four fewer
queries). New `PATCH /api/agency/roles/:id/decisions` takes up to 50
`{candidateId, decision}` changes, pre-checks role AND agency in one select,
reads the batch's previous values once, applies sequentially, returns
`{updated[{candidateId, decision, previous}], skipped[]}`. Human-only:
requireAgencyContext → assertWriter; viewers 403. **Exercised against
staging for real:** three passed candidates → shortlisted (audit rows
`decided/bulk`, from `reject` to `shortlist`) → undone with the returned
previous → back to `reject`. 26 + 16 new tests.

**UI.** `components/agency/shortlist-rail.tsx` (the rail, and the phone bar
that opens it as a focus-trapped, inert-backed sheet), `decision-slot.tsx`
(the one verb in its four states; "Pass" is the word for stored `reject`),
`use-recommendation.ts` (the recommendation state lifted so the Matrix chip
and the panel share it), `count-word.ts`. The page: header down to
title/sub/Back; `.ag-cmp-layout` grid with the rail outside the tab switch;
"ADD IN ONE GO" chips (must-have count, "The four it recommends" / "The ones
it recommends" which runs the recommendation on the click first, and says
so); bulk adds go through the new route with an 8-second "Added n · Undo"
built from the server's `previous` values (a decision placed inside the
window is dropped from the undo, never clobbered); 403 rolls back as
view-only; 404/405 fall back to per-person writes; any other failure rolls
back and reloads the board. Decisions bar keeps the tally and S/H/R hints.
Recommendation tab: per-row slot, "Add all N / Add the other N" per group,
third group collapsed behind "Show the thirteen ↓", board copy verbatim.
Step 07's internal record now says "passed", not "reject".

**Still owed.** Nobody signed in has clicked it (no recruiter session here):
the sticky rail beside a wide matrix, the phone sheet and the undo notice
above the bar should be eyeballed on staging at 1440 and 375. Copy
deviation: the reading-card eyebrow says "{n} calls", not "call answers"
(the route returns no answers total).

## 📎 The JD on the brief — board 28 drawn, backend in flight (28 September 2026)

Ose approved board 27 (26 Sep) and asked for the JD attachment on the brief,
client-visible. Per the working rules, designed first: **board 28, node
551:2** — https://www.figma.com/design/AWRRbEOX6rLsltutFDL3zs/?node-id=551-2.
The design: an un-numbered first section "The job description" on the
brief form (CLIENT AGREES tier) with attach / attached / replaced states;
one review line on both sides ("Job description · name · size · Download",
CHANGED pill with "was …", Change on the client's copy with a replace zone);
the role's intake receives the text with a "FROM THE BRIEF · name" chip when
a role connects (only if the box is empty; Extract requirements stays the
recruiter's press); four rules (two sides only; a new file is a new version;
the text goes one place; it dies with the brief). Awaiting Ose's sign-off
before the UI is coded. The non-UI half — migration
`supabase/migrations/20260926120000_brief_jd_files.sql` (private bucket
`agency-briefs`, table `agency.search_brief_files`, browser holds no grant),
`lib/agency/brief-files.ts`, `config.jdFileId` in the client-editable tier,
four routes, connect copying text into `jd_raw` — is being built and
reviewed by a workflow; migration to be run by hand, staging then prod.

**Backend half landed (28 Sep).** Migration file, `lib/agency/brief-files.ts`
(upload + pointer in one function, blob removed on a failed insert, 20 files
per brief, content type by real extension with a hasOwnProperty guard,
attachment headers), `config.jdFileId` (tier 1, client-editable, checked to
be a live file ON THIS BRIEF before any version is written), four routes
(recruiter/client upload with an `upload` rate-limit preset 10/min · 100/day;
recruiter/client download scoped to the brief), connect copies the text into
an empty `jd_raw` and names the file in the audit, discardDraft removes
files. Two reviewers, twelve findings, all fixed. 1,810 tests green, tsc
clean. Safe before the migration: reads touch the new table only when a
version carries a file id, which no UI can set yet. Real-data exercise
waits on the staging migration.

**Migration applied to staging and verified (28 Sep).** Ose ran
`20260926120000_brief_jd_files.sql` on staging. Checked: table present, row
security on, only `postgres`/`service_role` hold grants (the browser has
none), bucket `agency-briefs` private with no object policies, 10 MB and
PDF/DOCX/TXT only. Real-data exercise on staging, 13 checks: draft created;
upload wrote the pointer and an audit row (`brief_jd_attached`); a
`jd.constructor` name refused; uploading alone left the version untouched;
saving the draft with the id resolved `latest.jd` and the file name; a
random id refused ("not on this brief"); download bytes matched by sha256;
extracted text stored for the intake hand-off; the file unreadable through
another brief; discard removed the rows and the blob. The blob check failed
once in the same second as the delete (storage briefly served the old
bytes) and passed on re-check: "Object not found", folder empty, no objects
in the bucket. Leftover: one soft-discarded draft titled "EXERCISE · JD
attachment · safe to ignore" and its audit rows, attributed to the owner.
**Production** has none of the agency brief tables yet, so this file cannot
run there until the 23 Sep brief migrations do — that belongs to the
agencies production port, not now.

## 👀 Names reach the hiring manager at shortlist — server on staging, screen awaits board 29 (28 September 2026)

Ose: "On the hiring manager side the hiring manager should be able to see
the names of the candidates, as soon as they're shortlisted." Until now a
name reached the client only through a submission. New
`lib/agency/client-shortlisting.ts` + `GET /api/hiring/roles/:id/shortlisting`
return, for the contact tied to the role (the room's own tie check), each
live-shortlisted candidate not already in their latest submission as
`{ref, name|null, withheld, addedAt}` — nothing else. The candidate's
answers govern, read in ONE place (`representClientVisibility` in
`represent.ts`): declined/withdrawn never appear; asked-to-be-withheld →
ref; not yet answered → ref "awaiting permission" unless
`SHOW_NAMES_BEFORE_PERMISSION` is flipped (default false — the orchestrator's
assumption, Ose to decide); a pending erasure or objection request drops
them (the review found `erasure_requested_at` is never written). Verified on
staging: a shortlisted unanswered candidate appeared as their ref and
vanished when the decision was restored; an untied contact got nothing.
Every shortlisted candidate on staging today is unanswered, so under the
default the hiring manager sees refs only. DPIA entry logged (OPEN).
Board 29 (node 571:2) draws the screen, the "added since" list after a
submission, and the step 05 rail copy that must change with it.

## 📎 The JD on the brief — the screens, built to board 28 (28 September 2026)

Ose approved board 28. Built by a four-agent workflow (implementer, two
reviewers, fix) plus a hand pass: the brief form's first section "The job
description" (attach / attached / replaced, drop zone that is a real button,
upload announced and focus kept), the review's first line on both sides
with the CHANGED · WAS pill, and role intake's "From the brief" chip with a
named Download. One deliberate change from the board: the meta line reads
"TEXT READ" or "NO TEXT FOUND" (with a hint to paste the description)
instead of a word count nobody stores. Copy corrected where the new section
made old copy wrong ("the job description and the four numbered sections").
Two accuracy fixes by hand: the hiring side's role-brief route no longer
carries the file's name and id (the role's contact may not be the brief's
addressee), and intake no longer claims the text "came from" the brief —
it says the brief's job description is linked below. 1,871 tests green,
tsc clean, build green. Not clicked by a person yet.

**28 Sep, later.** Ose approved board 29 and decided "show names for
unanswered too": `SHOW_NAMES_BEFORE_PERMISSION = true`, with the DPIA entry
rewritten to say who decided, why (every shortlisted candidate on staging was
unanswered, so references-only was not the feature asked for), and the
asymmetry a reviewer must weigh — the submission still needs an audited
override for the same person. A test now refuses the switch unless the DPIA
log records it. Re-verified live on staging: the unanswered CAN-15 appeared
by name and vanished on restore. Board 29 updated to match. The screen and
the rail copy are being built.

## 👀 Names at shortlist — the screen, built to board 29 (28 September 2026)

The hiring manager's Shortlist stage now shows who is being shortlisted.
Before a submission: "Being shortlisted · n so far", each name with when it
was added, withheld people as their ref ("Asked to be withheld"), and a
reworded note when nobody is shortlisted yet. After a submission: the
submission as before, then "Added since · not sent yet". The list refreshes
on focus and every minute while the tab is visible; a refetch failure keeps
the last list; a 401/403/404 clears it (tie revoked). Built by a four-agent
workflow; the review found a real high bug — a submission landing while the
page was open read as "Nothing shortlisted yet" — fixed by reloading the
submission when the live list reports one. The agency name in the copy is
used only when the hiring manager is linked to one agency.

The recruiter's rail says "{Company} sees each name as you add it. The CV,
evidence and scores wait for the submission." with "Names visible to the
client", and the new Confirm caption; the old "nothing reaches the client"
caption is gone. It names the company, not one person (board 29 drew
"Owen"), because every client-side contact tied to the role sees the names
— linked contact, brief contacts, recipients, panellists, slot contacts;
the DPIA entry says so and board 29 was updated to match. 1,895 tests green,
tsc clean, build green. Not clicked by a person yet.

## 🔗 Interview links failed for the second person on a network (28 September 2026)

Ose: testing booking links, the first person chose a time and it worked; the
next person got "this link is invalid" or "this time did not save".
**Cause:** the booking route rate-limited every request per internet
address at the sign-in tier (3/min, 15/day) BEFORE looking at the link, so
a second person on the same Wi-Fi was refused with 429, and the page showed
any refusal as a dead link or a failed save. Evidence: staging
`rate_limits` had one caller at 6 requests in the 17:42:29 minute (3
refused), three seconds before CAN-04 booked. Reproduced through the real
route from a TEST-NET address: the fourth request from one network → 429.
**Second bug, same moment:** picking a time someone had just taken returned
`not_open` and the page showed nothing — the time silently vanished.
**Fix:** per-link limit (20/min, 200/day) plus a per-network flood ceiling
(120/min, 3000/day) in one helper, `checkDoorwayLimit`, used by the booking,
consent and reference doorways (192-bit tokens: the strict tier never
protected against guessing). Pages tell the truth: only 404 says "not
valid"; 429 is a busy card that retries itself; 5xx says try again;
`not_open` and `taken` both say the time was just taken. The security review
caught a side effect — a replayed consent link could have emailed the
agency's recruiters ~200 times a day — so a repeated consent answer is now a
no-op and consent saves carry a 5/min, 20/day per-link limit. Re-ran the
reproduction on staging: no refusal. 1,944 tests green (including the
scenario as a test that fails with the old limit), tsc and build clean.
Owed: a Figma frame for the new busy card (reuses the doorway classes);
`hiring/accept` has the same per-network shape and was left alone.

## 📅 Interviews moved to today; one time per candidate (28 September 2026)

Ose: "move all the interviews to today and also a user should only be able
to select one time."

**Moved (staging data, 19:57 London).** The three upcoming round-2
interviews on ROL-2419 moved from 30 Sep to today, each with its booked
window so the diary stays in step, spread so every state can be tested:
CAN-04 18:30 (finished), CAN-07 19:45 (in progress), CAN-21 21:00
(upcoming). Their original times (30 Sep 10:00 / 11:00 / 12:00) are in each
`fixture_rescheduled` audit row's from_value. Completed interviews were left
where they happened; the hiring manager's 09:00–12:00 windows today would
have clashed with the original hours.

**One time per candidate.** The database already guaranteed one person per
window (unique index on `interview_rounds.slot_id`) and one window per
interview — staging had zero windows held twice and zero candidates with two
open interviews. The second choice came from "Move": every role allowed one
move up to 24 h before. The code default is now `reschedulePolicy: "none"`
(`lib/agency/interview-rules.ts`), and ROL-2417/2418/2419 were switched to
"none", audit-logged. A booked candidate now reads "This interview cannot be
moved online — reply to your recruiter if you need to." The client's set-up
screen can still allow moves for a role, as their explicit choice. The
schema column default is still 'until_notice'; the code writes every column
explicitly, so it is not reached.

## 🤝 Colleagues in one office can accept their hiring invites (28 September 2026)

Ose: "fix the hiring invite acceptance limit too." Reproduced from a TEST-NET
address: the fourth colleague on one network was refused at acceptance
(per-IP "auth", 3/min) and the eleventh at the invite preview (per-IP
"share", 10/min). Both now use `checkDoorwayLimit` — per-link limit plus a
per-network flood ceiling — like booking, consent and reference. The
per-account "auth" limit on acceptance stays (stops a throwaway account
grinding links). The accept page shows the shared busy/retry card for a 429
or 5xx on the preview (only a 404 is a dead link; a dropped connection is no
longer shown as one), themed to the hiring shell after the review caught it
flashing cream in dark mode, and "Too many tries just now. Wait {n}, then
accept again." for a refused accept. Re-ran the preview reproduction: eleven
colleagues, none refused; the accept scenario runs as a test through the real
route (ten colleagues, none refused; it refused the fourth on the old code).
Accepted limitation, written into the route: a link holder can exhaust that
link's bucket; re-issuing the invite clears it. 1,961 tests green, tsc and
build clean. The sign-in code request (`request-otp`) still limits per network
at 3/min by design and was not touched.

## ✉️ Colleagues in one office can get sign-in codes (28 September 2026)

Ose: "fix the sign-in code limit too." Reproduced with the limiter exactly
as `request-otp` calls it (no email sent): colleagues 1–3 on one network got
codes for their own addresses, the fourth was refused. The per-ADDRESS limit
("auth", 3/min, 15/day — what stops an inbox being flooded) is unchanged and
still charged first. The per-NETWORK limit moved from "auth" to a new
`auth_net` preset, 20/min and 200/day per front door. Re-ran: ten colleagues
on one network, none refused. The sign-in surfaces already showed the
server's "please wait N…" sentence; the one gap (a 429 with no JSON body
fell through to "Error sending magic link email") is closed in
`auth-provider.tsx`. The email-abuse review cleared it: a refusal still
reveals nothing about whether an address has an account, because both
counters are charged before the account lookup. Written down in the preset:
one network can now send 400 sign-in emails a day across both doors (was
30), and nothing caps the total across networks. Follow-up, pre-existing and
not changed here: the route returns generateLink's own error text on a 400,
which can say whether an address has an account if sign-ups are disabled.
1,969 tests green (the new tests fail on the old limit), tsc and build clean.

## 🔒 Upstream error text no longer reaches strangers (28 September 2026)

Ose: "fix the generateLink error message too." `request-otp` returned
Supabase's `generateLink` error text on a 400 and Resend's on a 500.
Supabase's words are facts about the account ("Signups not allowed" = no
account, once sign-ups are off; "User is banned" = one exists) and can quote
the address; Resend's describe our mail setup. Checked first: sign-ups are ON
on staging and production today, so an unknown address gets an account, not
an error — the leak was latent, live the day sign-ups go off or an account
is banned. Reproduced with a test feeding the real route those refusals:
8 failures. Now every generateLink refusal reads "We couldn't start sign-in
for that address. Check it and try again."; Supabase's own per-account wait
("only request this after N seconds") becomes the app's usual 429 with
Retry-After; a failed send reads "We couldn't send the sign-in email just
now."; logs carry status and code only, never the message. Siblings found
and fixed: the rights and portal doorways returned the database's error text
to whoever held the link — now "Something went wrong" with a name/code-only
log, and a test covers all seven unauthenticated doorways. 1,984 tests green,
tsc and build clean.

## ⚖️ The hiring manager decides on evidence, and says who they want — board 31 (28 September 2026)

Ose, after writing up round 2 of ROL-2419 and advancing CAN-07 and CAN-21 at
the last planned round: "there's no more rounds. There should be an option to
select the final … I still can't see the evidence/dossier/cv/even the score in
the different rounds (how will the hiring manager justify their decision)".
Figma board 31 drawn and approved the same evening.

**Every round carries the case (band A).** Round cards and the interview
room now show fit, must-haves, the strongest evidence verbatim, known gaps,
what to ask, and the CV one click away — from the same submission-gated read
the Shortlist stage uses (`components/agency/hm-case.tsx`). A disclosure
switch that is off is named, never a silent gap. The interview room had the
evidence in its payload and never drew it; it also said "No interview to
write up yet" for an ended-but-still-scheduled round — now the same ended
rule as the round page — and gained "Go to your final choice" after a
last-round advance.

**The final choice, with a reason (bands B, C).** Decision shows everyone
taken forward side by side; the hiring manager chooses one (or neither) and
must say why in their own words. New append-only, audit-coupled table
`agency.client_final_choices` (migration `20260928120000_client_final_choice.sql`),
writer `lib/agency/final-choice.ts`, route `/api/hiring/roles/[roleId]/final-choice`.
The submission is the gate; only someone advanced can be chosen; choosing
turns nobody down. The recruiter's close-out opens on "{Company} chose X"
with the client's reason and tags them "Client's choice" — the recruiter
still confirms the hire.

**Not built, said plainly:** "ask for another round" is a sentence pointing
at the recruiter, not a feature — extending `planned_rounds` stays theirs.
The reason is not yet printed in the handover pack.

2,000 tests green, tsc and build clean. **Migration must run on STAGING
before this is pushed**; not on prod (the agencies prod port is Ose's call).

## ✨ Polish for the hiring manager — tooltips, one button hierarchy, the person first (board 32, 29 September 2026)

Ose, 29 Sep: "improve the design a little bit more, things like tooltips,
buttons — let's use a skill". Audited the real round, Decision and Shortlist
screens at 1440 and 375 with the frontend-design and accessibility-review
skills (loaded from their upstream repos; the plugins were enabled on the
account but had not attached to the running session). Board 32 drawn in
Noto Sans, approved, built.

**Performance first, measured, left alone.** Playwright against the local
production build with board-31-shaped mock data: zero layout shift, no
horizontal overflow, DOM ready 90–350ms on every page. Nothing to fix there;
what the audit found was hierarchy and explanation.

**Hints (band A).** `components/agency/hint.tsx`: a pill that carries a number
or a state is a button with an `aria-describedby` sentence, opening on hover,
focus and tap, closing on Esc or a tap elsewhere, flipping at the right edge.
`HINTS` holds the sentences in one place — Fit, must-haves, needs write-up /
decision, scheduled, happening now, hold, advance, taken forward, decline,
handover locked. Fit's says it is "not a prediction about the person".

**Buttons (band B).** `.agd-tbtn` is a pill hugging its label; `.primary` ink,
`.accent` coral for the one decisive send per page, default outline. A
disabled save keeps its shape at 40% with "Write what happened first — even a
line" beside it (`.agd-tbtn-why`), replacing the full-width grey slab.

**The round card (band C).** Name leads; title; then "Round 2 · time · 45 min
· CAN-07" as one quiet line; status pill (with its hint) top right and full
width at 375. "Your recruiter has not confirmed…" once per section.

**Smaller (band D).** 24px under the stage bar; the phone theme switch rides
the rail's top strip (`.hm-rail-theme`) instead of floating over the last
button — the first attempt kept the 44px hit pseudo inside a 32px box and
widened every phone page by 3px, caught by the measurer; "That's all my
decisions" waits until the final choice is sent; Sign out and link-buttons
carry a 32px hit area; the closed hint bubble is zero-width (a hidden
absolute bubble had widened 375 by 47px).

**Measured after:** overflow false on all six pages, small tap targets
10/6/3/8/4/2 → 0 at 375 and ≤1 at 1440 (the sidebar Sign out, fixed after the
run), CLS 0 throughout. 2,013 tests green (13 new in `hm-polish.test.ts`),
tsc and build clean. Still not clicked by a person.

## 🌐 tailrecruit.com — the B2B domain, on staging first (29 September 2026)

Ose bought **tailrecruit.com** in Vercel and chose "staging first": production
has no agency code or migrations, so the bare domain waits for the agencies
prod port. Set via the Vercel connector, all scoped to the `staging` branch
only: project domain `staging.tailrecruit.com` (verified), and Preview env
`NEXT_PUBLIC_BUSINESS_URL=https://staging.tailrecruit.com` +
`DOMAIN_SPLIT_ENABLED=true`. No code change — `getBusinessOrigin()` and the
proxy's business-host rules were built for exactly this (docs/DOMAINS.md,
which now carries a status table).

**Owed by Ose:** Supabase **staging** redirect URLs for the new host
(`/auth/confirm`, `/auth/callback`) — without them B2B sign-in there fails
while everything else looks fine; verify tailrecruit.com in Resend so agency
mail stops sending from @gettailr.com; turn **auto-renew on** (it was off at
purchase).

**29 Sep, later — agency mail is ready to move domains.** Every agency sender
now comes from `lib/email-senders.ts`: `b2bFrom()` ("Tailr for Agencies
<hello@…>") for sign-in on the business door, team and client invites and
notifications; `agencyNoticeFrom(name)` ("{Agency} via Tailr <notices@…>") for
notices, bookings, reminders, references, consent and closure. The domain is
`B2B_MAIL_DOMAIN`, defaulting to gettailr.com — Resend refuses an unverified
sender, so the default must stay the verified one. A guardrail test fails the
build on any hardcoded sender in the agency trees. Auto-renew on (Ose).
Resend verification of tailrecruit.com is Ose's: the connector cannot reach
Resend and can only replace the whole Vercel DNS zone, not add a record.
2,019 tests green, tsc clean.

## 🔒 The client portal honours the disclosure switches (29 September 2026)

Found by the board-31 code map: `/api/portal/[token]` returned the RAW
submission snapshot, while the hiring workspace applied the recruiter's
frozen switches. So on the portal a name-withheld candidate's name, and any
score, evidence, screening note or logistics the recruiter had switched off,
reached the browser — hidden or not by the page, the response was the leak.
It also always carried recruiter-internal fields (category sub-scores,
confidence, `not_submitted_count`) and the role's salary band.

**Fix: one rule for every door.** `lib/agency/snapshot-disclosure.ts` —
`readDisclosure` (the switches as frozen; old snapshots read the builder's
defaults, and a missing `cv` key means NO) and `discloseEntry` (null =
withheld, never 0 or []). The portal route now returns
`disclosePortalSnapshot()`, an allow-list: only named fields leave the
server. The workspace mapper (`getClientShortlist`) goes through the same
functions, so the next snapshot field is withheld by default at both doors.
The portal page reads the disclosed shape and says "Score not shared" /
"Withheld, not missing — ask them", and shows "Candidate CAN-xx · name
withheld at the candidate's request" instead of a name.

**Verified on staging data:** one live submission (2 active links) had
`notes` off — it carried no narrative, so no note had leaked — but its raw
payload did carry both candidates' sub-scores and the role's salary band to
link holders; the allow-list strips both. 2,029 tests green (10 new in
`snapshot-disclosure.test.ts`; the hiring-disclosure guardrail now points at
the shared module), tsc and build clean. No UI frame needed: withheld
states follow the existing "withheld, not absent" pattern (board 24).

## 🔁 Another round, asked for — and the client's reason in the pack (board 33, 29 September 2026)

Board 33 drawn and approved. Closes board 31's two loose ends.

**Asking (band A).** Decision stage: "Not ready to choose? Ask for another
round" opens a form in place — who with (everyone taken forward, ticked) and
what you still need to find out (required: it is the brief for the round).
Sent, the page reads "You asked for round 3 with Tomasz and Amara", the ask
quoted, with "Take the request back". Asking books nothing and tells no
candidate. `components/agency/hm-round-request.tsx`.

**Answering (band B).** A new ladder rung, `round-requested`, above both
"take to close-out" rungs — the newest thing the client said, so it outranks
even "that's all my decisions". Recruiter: act, "Meridian Health asked for
round 3"; client: wait. On close-out, `RoundRequestCard`: **Add round 3**
raises `job_roles.planned_rounds` by one in the same audited operation, so
the existing wave flow invites the people asked for; **Reply instead**
closes it without a round.

**The pack (band C).** `HandoverSnapshot.clientChoice` — frozen at
generation, only when this candidate is who the hiring manager chose:
"Chosen by {name}, {company}, on {date}:" + the reason verbatim + "In the
hiring manager's own words, as sent. Not edited by the agency." Inside the
Interview history section (no renumbering); in the hiring manager's pack view
as "Your choice". Older packs and hires with no stated choice skip it.

**Data.** New append-only, audit-coupled `agency.round_requests`
(migration `20260929120000_round_requests.sql`): an 'asked' row opens a
request; 'withdrawn' / 'added' / 'replied' rows close it via request_id.
Null-safe shape constraint; service_role granted explicitly. Only people the
manager took forward can be named; only one request open at a time. Writer
`lib/agency/round-requests.ts`; routes `/api/hiring/roles/[id]/round-request`
and `/api/agency/roles/[id]/round-request`.

2,043 tests green (14 new), tsc and build clean. **Migration must run on
STAGING before this is pushed.**

## 🧪 A standing test role — ROL-2421, Product Owner at Meridian Health (29 September 2026)

Created on staging in SQL on Ose's request, because the app's parse step needs
the Anthropic key, which the cloud session doesn't have. The role is
"Product Owner — Digital Patient Services", Halcyon Search, client contact
Meridian Health. It is a draft with 2 rounds and carries the full JD. R01–R10
are entered from the JD: 6 must, 4 nice, origin `recruiter` (honest: not
parsed). There are 11 SEEDED FIXTURE audit rows with a NULL actor.

**Seeded: 20 candidates, CAN-01 to CAN-20.** The cloud session has no
Anthropic key, so the assessments (profile, calibration and one quote per
requirement) were written in-session by four sub-agents. They were then run
through the app's real post-model steps: `sanitizeDeep`, the clamp, the
verbatim-quote downgrade rule, `computeScore`, `inputsHash` and
`identityHash`. The resulting rows went in through SQL, one transaction per
five candidates. Each candidate has its evidence, score breakdown, identity,
Art 14 notice (+7d), ingestion job and audit row, plus a `candidates_seeded`
SEEDED FIXTURE row on the role.

Verified:
- All 20 `md5(cv_text)` match the files.
- No quote falls outside its CV.
- CAN-19 is `duplicate_of` CAN-01.
- CAN-20 is redacted with no email.
- Scores: six strong at 88–97, seven middling at 69–82, five weak at 36–50.

Next: Ose publishes the role for matching in the app. The scan runs there with
the real model against both of Ose's opted-in accounts.

**Kept as a standing test fixture until Ose says otherwise.** This covers the
role, its candidates and Ose's two matching accounts. Retention can't erase
them while the role is open: the purge clock starts only at close. So the rule
is to never close or discard ROL-2421. It is written into CLAUDE.md and the
seed README so every agent sees it.


## 🐛 A document send gave the client nothing to interview from (29 September 2026)

Ose sent ROL-2421's shortlist and the client could see it but not interview.
Root cause: the hiring side opens the shortlist, the interview room and the
round set-up only through a `submission_recipients` row
(`getClientShortlist`). The submission route minted rows for `portal` only,
and step 07 defaults to the Document tab, so the ordinary send left the client
with a file and no workspace door.

Fix (`1a1a30b`): every send now creates recipient rows, for the named people
or, when nobody is named, for the role's own client contact. The format is how
the shortlist is also delivered, never the gate. A test pins it. ROL-2420 and
ROL-2421 were backfilled on staging to the Meridian contact, each with an
audit row.

**Figma board 34** (`625:2`), "Send to the client: the workspace first, files
as options", is up for sign-off. It redesigns step 07 around that rule.

## 📨 Step 07 rebuilt: the shortlist goes to their workspace, files are extras (board 34, 29 September 2026)

Built from Figma board 34 (`625:2`), which Ose approved.

**One send, to named people.**
- "Who gets it" comes first. The role's own client contact is ticked on arrival.
- Each person says whether they "have a workspace" or will get an invite.
- The Document/Email/Portal switch is gone.
- The preview is the hiring manager's real shortlist view: same cards, same
  words, same disclosure line. The fake portal mock with its inert "Accept for
  interview" buttons is gone.

**Sidebar.**
- A ready-to-send check. It warns when two shortlisted rows are the same
  person.
- The six "what they see" switches.
- Optional extras: an email summary (on by default), a PDF (print-to-save of
  the unchanged document, footer and known gaps included), and a personal link.
- Held and not-shortlisted people fold into "Stays with you".

**Server.**
- A contact with no workspace always gets an invite (`createClientInvite`)
  inside one email with the shortlist.
- Others get the summary email only when asked. The new template
  `lib/agency/shortlist-email.ts` is a pointer: names, one line each, and a
  button. No evidence, scores or CV.
- The response now reports delivery per person.
- `/api/agency/contacts` exposes `has_workspace` (a boolean, never the user
  id).

**After sending.**
- The screen becomes a receipt: delivered, opened, people chosen, times
  offered, first interview. The data comes from the new
  `/submission/progress`, which returns counts and timestamps only.
- Opening the shortlist in the workspace now stamps `first_opened_at` and
  `last_opened_at`, which only the portal link did before.
- After a reload the page reads back the frozen snapshot, so the note and the
  preview show what was actually sent.

**Moved.** Close role (it still asks first) and the audit trail moved to a new
⋯ menu on the role header.

**Fixed while measuring.** The phase rail was wider than a 375px phone (81px
of sideways page scroll). It now scrolls inside itself.

**Deviation from the board.** The preview follows the viewer's theme rather
than always drawing dark, because the client's workspace follows theirs.

**Verified.**
- 17 new tests; 2066 green; tsc and the production build are clean.
- Rendered locally with fixture data at 1440 and 375, before and after the
  send: 0px overflow and no page errors.
- Not yet clicked on staging: the container cannot reach it.

## 🧹 Backlog sweep: 5 confirmed fixed, 7–12 done or on board 35 (30 September 2026)

- **5, stale CV on apply: already fixed.** The restore reads through a ref,
  and apply checks the tailored CV's source hash (14 Sep). No change needed.
- **7a, /tailor Gaps in role mode:** now lists the role's frozen requirements,
  with the role engine's strength and quote, once the role has scored the CV.
  It no longer lists the free engine's parse. The brief already carried the
  requirements.
- **7b, /tailor role strip at 375:** a short label and stacked, full-width
  buttons on phones.
- **8a, recommendation eyebrow:** "N candidates' call answers", not "calls".
- **8b, booking "not_open":** the claim now says why a window is gone.
  Taken → "just been taken". Inside the notice cutoff → "now too close to
  book". Otherwise not_open.
- **9, busy card:** a wait over 60s is a new "later" state. It has no
  countdown and no retry every minute, and states the real wait in words.
  Frame on board 35 (A).
- **11:** deleted the unused `RoundProgress`.
- **12:** the "Stays with you" title keeps its line; the counts drop under it.
- **10, recruiter hints:** drawn on **board 35 (B)** for sign-off. Not built.
  The board also proposes three confidence bars, because the engine gives
  1–3 but the UI says "of 4".
- **4, B2B_MAIL_DOMAIN:** not set. The Vercel connector now lists no projects
  in the team, so Ose has to set it.

## ⚡ Speed, round one: stop paying for Auth on every request (30 September 2026)

Ose: "screens loading or submitting on buttons is too slow."

**What the database said.** Staging is in eu-west-1 and Vercel in dub1, so
they share a region. pg_stat_statements shows no slow app queries; the slow
ones are Supabase's own dashboard queries. The advisors flag 38
`auth_rls_initplan` policies (all consumer tables) and 85 unindexed foreign
keys. Both are minor at this data size and were not the cause.

**What the code said.** Every request paid for network calls before doing any
work:
- `getUser()` in `proxy.ts` on every page and API request.
- `getUser()` again in `requireAgencyContext` / `requireHiringContext`.
- Then two lookups in series: memberships, then agency names.
- The dashboard added a third `getUser()` just to show an email.

**Fix.**
- `getClaims()` everywhere on that path. It verifies the token locally with
  the project's cached public keys, and falls back to `getUser` by itself if
  the project signs with a shared secret, so it is never slower. It does not
  see a session revoked in the last hour; the token's own expiry bounds that.
- Memberships and contacts now arrive with their agency names in one query.
- The dashboard starts `getHatsHeld` alongside its main queries.
- The role page asks for the role and its candidates together.
- Guard tests: `lib/__tests__/request-speed.test.ts`.

**Not yet done.**
- 51 consumer API routes still call `getUser()` themselves.
- Per-button timing: nothing measured on staging, because the container cannot
  reach it. Next, add Server-Timing headers so the slow buttons show
  themselves in DevTools.

## 💡 Hints on the recruiter's numbers (board 35, approved 30 September 2026)

- **One shared block.** Screening, compare and candidate detail each had
  their own hand-drawn copy of the score block. All three now use
  `components/agency/score-parts.tsx`: `ScoreBreakdown`, `ConfidenceBars`,
  `AdjustedPill` and `StrengthKey`.
- **Hints.** Every label in the block carries a board-35 hint:
  - overall fit, with the real weights 45/25/10/10/10;
  - each of the five categories;
  - must-have coverage;
  - confidence;
  - the adjusted-score pill ("You changed this from 82…").
  The compare legend explains each strength, and the step 03 list hints its
  fit and must-have values.
- **Wording.** All the sentences live in `RECRUITER_HINTS` next to board 32's
  `HINTS`. They cover mechanics only and never describe the person.
- **Confidence is three bars.** The engine only gives levels 1–3, but the UI
  had four bars and "of 4".
- **`Hint` variants.**
  - New `bare` variant: the value keeps its own look via an inner span, with
    board 32's dot and bubble.
  - While open, the bubble is now positioned in viewport coordinates, and
    closes on scroll or resize. Before, a scrolling ancestor clipped it: the
    sticky Live score column cut it in half. This fixes it for board 32's
    hiring-manager hints too.
- **Verified.**
  - Rendered compare and screening at 1440 and compare at 375: 0 overflow and
    no errors. On compare, 164 hints render (20 candidates); the opened
    bubbles show the approved wording and sit fully on screen.
  - `lib/__tests__/recruiter-hints.test.ts` (7). 2078 tests green and the
    build is clean.

## ⏱ Speed, round two: timing on every request, and the consumer routes (30 September 2026)

**Timing.** `lib/server-timing.ts` wraps all 211 handlers in 132 API routes
(`export const GET = withTiming(route, "GET", GET_handler)`).
- Every Supabase client (user, admin, agency, hiring session) and the
  Anthropic client is handed `timedFetch`. Each response therefore reports its
  round trips with no per-route code:
  `Server-Timing: db;desc="9 calls, summed";dur=212, auth;…, ai;…, total;dur=318`.
- Any request over 1000ms also logs one line to the Vercel runtime logs:
  `[slow] PATCH /api/agency/roles/[roleId] 1250ms · …`.
- Only counts and durations are reported, never URLs, bodies or ids.

**Where to look.**
- Browser: DevTools → Network → click the request → Timing. Server-Timing is
  at the bottom.
- Vercel: Logs, search `[slow]`.

**Consumer routes.** 47 `getUser()` calls across 34 route files now use
`sessionUser()` (`lib/supabase/session-user.ts`, via getClaims). They only
ever read id and email. Three sign-in routes keep `getUser()` on purpose:
post-login, landing and invite accept.

**Verified.**
- Header present on a live dev server (e.g. `total;dur=11.3` on a 401), and
  the `[slow]` line fires.
- `lib/__tests__/server-timing.test.ts` (7): the header, the slow log, and
  guards that every route stays wrapped, every client stays counted, and only
  the three sign-in routes call `getUser()`.
- 15 older tests re-anchored from `export async function X` to
  `async function X` / `X_handler`.
- 2085 tests green; the build is clean.

### Database security + speed pass (30 Sep 2026)

From the Supabase advisors on tailr-staging. Two migrations, **applied to
staging and verified by effect**. **Production: do NOT run until Ose says so (30 Sep).**

- `supabase/migrations/20260930120000_harden_public.sql`
- `supabase/migrations/20260930120100_harden_agency.sql` (run after the
  agency schema is on prod)

**Holes closed:**
- **Users could edit their own `plan`, `tailors_used` and `email`** through
  the REST API. This was flagged on 15 Aug and never fixed. The only
  user-scoped profile write in the app is `cv_template`. The grant is now
  `full_name, country, cv_template, updated_at`.
- **`increment_tailors_used(user_id)` took any id**, so anyone could run up
  anyone's counter. It now counts only the caller, and anon can't call it.
- **`consume_rate_limit` was callable by anon**, so anyone could burn another
  user's limit and lock them out of tailoring and sign-in codes. It is now
  service-role only, which is how the app calls it.
- Trigger functions and the agency policy helpers are no longer RPC
  endpoints for anon.
- `search_path` is pinned on 4 functions.

**Speed:**
- 38 consumer row policies now evaluate `auth.uid()` once per query instead
  of once per row.
- 85 foreign keys are now indexed.

**Verified on staging**, as a real user and as anon, inside a transaction
that was rolled back:
- plan, usage and email writes are denied.
- A cv_template write succeeds.
- Counting your own usage adds 1; counting another user's adds 0.
- anon is denied on the rate limiter, the counter and `has_role`.
- The service role can still use the rate limiter.
- A recruiter still sees their roles (5) and candidates (57).
- Advisors: 0 per-row policies left, 0 unindexed foreign keys left.

**Left as-is, deliberately:**
- 3 `SECURITY DEFINER` functions stay callable by signed-in users, because
  the policies need them and the counter is self-only.
- 12 "RLS on, no policy" tables are server-only by design.
- 17 "unused index" findings: staging traffic is too low to judge.
- Leaked-password check: the app has no password sign-in.

Guard: `lib/__tests__/db-hardening.test.ts`. 2092 tests pass.

### API access audit (30 Sep 2026)

All 132 API routes were reviewed for one user or agency reaching another's
data. Every finding below was checked in the code before it was fixed. Code
only, pushed to staging, no migration. **Not on production.**

**Fixed:**
- **HIGH: account takeover through the sign-in email.**
  - `/api/auth/request-otp` built the emailed link from the request's
    `Origin` header.
  - A forged `Origin` made Tailr send a real sign-in link to a victim that
    carried their token to the attacker's site. That works for admin
    accounts too.
  - Fix: only this deployment's own origins are allowed
    (`trustedOrigin`, `lib/site-url.ts`).
- **HIGH: a client could claim another client's role.** This was possible
  within the same agency.
  - Offering an interview window with any `roleId` wrote a slot, and the
    slot counted as a tie to that role.
  - That tie opened the role's live shortlist with names, its wave release,
    its booking re-mints and its interview settings.
  - Fix: slots no longer count as ties. `offerSlot` requires a tie the
    agency made. `offerWindows` offers as the contact that is actually tied,
    never `links[0]`.
  - Staging check: no existing client relied on a slot-only tie.
- **HIGH: another agency's matched people.**
  - `listMatchedPeople` passed any role id to the service-role RPC, so a
    recruiter could read another agency's matches and invite or withdraw
    them.
  - Fix: the role is checked against the caller's agency first.
- **MEDIUM: open redirect after sign-in.**
  - `safeNextPath` let `/\t/evil.com` through, because browsers drop tabs
    and newlines when parsing URLs.
  - Fix: control characters are rejected, and the path must resolve to the
    same origin.
- **MEDIUM: SSRF in the recruiter's "parse JD from link".**
  - Only the hostname text was checked, and redirects were followed before
    being checked.
  - Fix: new `lib/net/public-fetch.ts` resolves every hop and refuses
    private, loopback, link-local and metadata addresses.
- **LOW, three fixes:**
  - Viewers were refused only after the model call was paid for; they are
    now refused before it.
  - The tracker routes let the request body set `id`, `user_id` and the
    timestamps. Those fields are now stripped.
  - `/api/debug` now returns 404 on production.

**Open, not fixed:**
- **Needs a product call:** a revoked shortlist recipient who still sits on
  a round keeps role access through that round. Should revoking the
  recipient end that?
- **Low hardening:**
  - Rights tokens are stored in plain text, with no expiry and no rate
    limit. This needs a migration.
  - `scrape-job` and `parse-cv` need no sign-in.
  - The owner's team invite creates confirmed accounts.
  - Recruiters can write `client_contacts.user_id` through RLS, which only
    matters inside their own agency.
  - Hiring invite accept doesn't check `email_confirmed_at`.
- **Functional bugs found in passing:**
  - Recruiters can't save interview defaults, because the owner-only
    setting is saved first.
  - `consumer-pool.ts:149` filters by the wrong id.

Guard: `lib/__tests__/access-audit.test.ts` (32 tests). One older test
pinned the vulnerable slot tie and was updated. 2124 tests pass; the build
is clean.

### API access audit, round two (30 Sep 2026)

Ose: "yes revoking should cut access, fix the rest too". Staging only.
**Not on production.** One migration, applied to staging and verified by
effect: `20260930130000_client_contact_link_guard.sql`.

- **Revoking a shortlist now removes the role on every path**
  (`lib/agency/revocation.ts`).
  - A contact whose every recipient row for a role is revoked loses:
    - the header, today, cohort, interview settings and live shortlist;
    - round decisions and debriefs;
    - the brief, final choice, round requests and decision completion;
    - that role's entries on their dashboard.
  - Their other roles are untouched.
  - Sending the shortlist again restores access.
- **Rights links now have the same rate limits as the consent and reference
  links.**
  - They stay stored in plain text on purpose. The same link is re-sent in
    the Art 14 notice and the closure notice, so a hash would mean rotating
    it and breaking links people already hold.
  - Expiry is the data itself: the link dies when the candidate row is
    purged, which is the correct lifetime for GDPR rights.
- **`parse-cv` and `scrape-job` are now rate limited.**
  - They still work before sign-in, because the tailor page takes a CV and a
    job link before it asks you to sign in.
  - The limit is per user when signed in, per network otherwise
    (`lib/public-tool-limit.ts`).
- **Accepting a hiring invite now requires a confirmed email address.**
- **`client_contacts.user_id` can no longer be set through the API** by any
  signed-in role. A trigger blocks it; the invite flow (service role) is
  unaffected.
  - Verified on staging: a recruiter linking a contact is refused, a
    recruiter editing other fields still works, and the service path still
    works.
- **Team invites are rate limited** (10 a minute, 50 a day). Re-inviting an
  existing member is logged as "changed", with the before value.
- **Interview settings only accept a real UUID as the role id** in their
  filter.
- **Bug: recruiters can now save interview defaults.** The owner-only save
  now runs only when owner fields are sent.
- **Bug: the consumer pool now reads recommendations by the published
  role's id.** Before, every recommendation and state came back null.
- **Left as-is:** the viewer "recommendation" call is a legitimate read and
  is already rate limited per user.

Tests: new `revocation.test.ts` (behaviour) and 15 more checks in
`access-audit.test.ts`. Three fixtures were updated because they used a
non-UUID role id, an unconfirmed session user, or had no revocation table.
2143 tests pass; the build is clean.

### Seeded ROL-2422 PMO Analyst with 20 candidates (30 Sep 2026)

At Ose's request, CAN-01 to CAN-20 were seeded into Yemi's role ROL-2422
(PMO Analyst, undergraduate placement, Halcyon Search) for shortlisting. The
CVs are in `scripts/seed-content/pmo-role/` and are fictional.

**The mix:**
- 6 strong, scoring 82–97.
- 7 middling, scoring 58–68.
- 5 weak, scoring 25–37.
- CAN-19 is a duplicate of CAN-01; the duplicate banner is set.
- CAN-20 has no contact details.

**How they were scored:** in-session, with the app's real `computeScore`,
`inputsHash` and `identityHash`, using the same sanitising and
"quote must be in the CV" rules as `ingestCandidate`.

**Verified on staging:**
- 20 candidates, each with:
  - 10 evidence rows, with 0 quotes missing from the CV;
  - a score with a hash;
  - one Art 14 notice scheduled;
  - one audit row.

Verified by use: within minutes Yemi had generated a recommendation, made
decisions and generated a submission on CAN-01 to CAN-04. Submission
generation refuses stale hashes, so it would not have run if the hashes
were bad.

### UAT round one: five changes from the Tailr for Agency UAT doc (1 Oct 2026)

From Ose's UAT doc and notes; items numbered as in the review table.

- **#2 "Parse review" renamed to "Check requirements"**: the step label, the
  "Continue to …" button and the extraction banner.
- **#7 Roles list**: the "Mine" and "Waiting on others" tabs are removed.
  Open and Closed remain.
- **#8 Matching window**: "Who chose to be seen" and "The pool" render only
  when they have somebody in them. When both are empty, one short line says
  so. Nothing new is disclosed; the old copy already said the same.
- **#10 Contract terms out of the brief**: fee basis, fee %, rebate, rebate
  shape, invoice point and candidate ownership are gone from the brief form,
  the brief review (both sides) and the brief picker summary. The placement
  form is removed from every screen (step 06, the candidate file, and the
  readiness line). **Data kept**: the BriefConfig keys still parse, and the
  `agency.placements` table and its API are untouched. No migration.
- **#13 Candidate detail is no longer a step**: the workflow is six steps.
  The candidate opens as the existing pop-up (frame 07's intercepting
  modal), and the full-page route stays for links. "Open full profile" is
  now "View candidate".

All five are removals or copy changes against existing frames, so no new
Figma frame was needed. **#1** (merge the client brief and role intake into
one step) is a new layout and goes to Figma for sign-off before any code.

Verified: tsc clean, 2143 tests pass.

### UAT #1: step 01 is "Role & brief", one brief per role (frame 36, approved 2 Oct 2026)

Ose approved frame 36 with three answers: the step is called "Role & brief",
each role has one brief, and the client sees the job description on it.

- **Step 01** has two columns. The job is on the left: JD, Role & client,
  recruiter notes. **Terms with the client** is on the right: the role's own
  brief, rendered by the new shared `components/agency/brief-editor.tsx`.
  The "Run this role on a brief?" connect card is gone, and so is the
  planned-rounds dropdown (the brief's rounds set it).
- **Start the terms** (`POST /api/agency/roles/[roleId]/brief {action:"start"}`
  → `startRoleBrief`): addressed to the role's hiring manager, who must be
  named first. It starts from the last brief agreed with the same client,
  or the defaults. The role is linked straight away, with a guarded write so
  two clicks can't create two briefs.
- **The role follows its brief** (`followBrief`) after every recruiter save,
  send and amend, and after any approval. A client's amendment is followed
  only once the recruiter approves it. Only interview terms that changed are
  mapped onto interview settings, so a manual tweak survives. Approval is
  not a gate.
- **The JD on the brief**: when the version being sent has no file, the
  role's JD text is attached as `job-description.txt`.
- **One brief per role**: connecting a brief that already runs another role
  is refused. Briefs shared by several roles before today keep the old
  "brief has moved on" behaviour.
- **Briefs screen**: now a list of every brief and whose move it is. "Start
  a brief" is removed; briefs are written on the role.

No migration. The writes were verified on staging as `service_role` in a
rolled-back DO block (`linked rows=1`). tsc clean, 2150 tests pass.

### UAT #14, #17, #20: screening questions, compare dropdowns, in-person interviews (frame 37, approved 2 Oct 2026)

Ose approved frame 37 and said yes to all three proposals: role questions go
on every call automatically, the call record is recruiter-only, and the
candidate sees the address before confirming (floor and arrival notes after).

**Migration `20261002120000_screening_questions_and_venue`: applied to
STAGING ONLY** (pwonuqkpumgejqmotkwh). Production waits for Ose. The MCP
`apply_migration` tool kept timing out, so the same statements were run as
plain SQL in small pieces and recorded in `schema_migrations`. Verified by
effect in a rolled-back DO block:
- `service_role` can insert;
- `authenticated` insert is refused;
- a malformed key is refused;
- a non-array `call_trail` is refused;
- the venue columns are writable.

What the migration adds:
- `agency.screening_questions`: 7 indexes, RLS on, select-only for the
  browser.
- `candidate_reviews.call_trail`: jsonb array.
- `interview_settings.location_room` and `arrival_notes`.

- **#17 Compare**: one bar of three labelled dropdowns. Sort by (score /
  must-haves met / name), Requirements (all / must-haves / must + important),
  Candidates (everyone / not decided / shortlisted / on hold / passed / call
  logged), plus Restore hidden. View only; remembered per role in this
  browser.
- **#14 Screening**:
  - Each question carries a tag: for every candidate / added on this call /
    from a CV gap / standard.
  - A write-a-question box with a "Just this call / Every candidate on this
    role" choice. The role's own list has Remove.
  - The **call record** is written by the review route
    (`lib/agency/call-trail.ts`): append-only, the question text frozen at
    the time, and a removed question keeps its answer.
  - Written questions resolve everywhere answers are read: the pop-up, and
    the submission focus line (questions only).
  - Writes go through `lib/agency/screening-questions.ts` with audit rows.
- **#20 In person**:
  - The hiring manager's set-up form has Address, Floor or room, and On
    arrival.
  - The booking page shows the address before confirming, and floor and
    arrival after. It no longer says "Video call" for every kind.
  - The invite email and the .ics carry the address.
  - The recruiter's interviews screen shows all three lines.

tsc clean, 2168 tests pass, `next build` clean. Not yet clicked through by a
person: the recruiter and HM screens need a signed-in session.

### Staging: Yemi's interviews can be same-day; why Oje cannot get in (5 Oct 2026)

- **ROL-2422 minimum notice set from 24h to 0h** (staging data only, audit
  row `settings_updated` with the reason). Yemi had no windows or rounds yet.
  Her 1 Oct set-up had a 24h notice, which hid any window offered for today
  from candidates ("inside the notice"). She can now offer today's times for
  her next round and candidates can book them. Nothing else on the role was
  touched. She can set it back on her interview set-up screen.
- **Oje: diagnosed, not fixed (needs Ose in Vercel).**
  - Oje's account exists (24 Sep) and is an active owner of Halcyon Search.
  - The 2 Oct hiring-manager invite to "Oje Test Company" is unaccepted.
  - The account has **never signed in**.
  - A sign-in link was generated on 2 Oct at 20:42, but the account is still
    unused.
  - Oje's gmail address is not on the staging `EMAIL_ALLOWLIST`. Yemi's
    hotmail is, so the variable is set and Oje simply isn't in it. That means
    the team email, the invite email and the sign-in email were all refused by
    the non-production guard.
  - Fix: add Oje's address to `EMAIL_ALLOWLIST` (Vercel → Preview), keeping
    every existing entry, redeploy staging, then have Oje request a sign-in
    link again. The Vercel connector shows no projects, so this could not be
    checked or set from the session.
- **5 Oct, later:** Ose added Oje to `EMAIL_ALLOWLIST` (Vercel Preview). The
  Vercel connector cannot list or create deployments for `cvtailor-saas`
  (403: the token's role lacks deploy rights), so staging was rebuilt by
  pushing this commit to `staging`, which runs the Git deploy and picks up
  the new variable. Next: Oje requests a sign-in link and the 2 Oct
  hiring-manager invite is re-sent from Clients. The first one was refused
  by the guard and never delivered.

### 🐛 The pool showed every Career Arc blank (5 Oct 2026)

Ose asked why career arc and career path were missing from the profiles of
Yemi, ose@lean-frame and Oje.

- **The bug:** `lib/agency/consumer-pool.ts` read `career_profiles.sections`
  as an array of `{body}` or a plain string. Every stored arc is an
  **object** (CareerProfileSections), so every person's arc reached
  recruiters as `""`, and the "may be switching" signal leaned on that same
  text. Fixed with `lib/agency/arc-text.ts`, which reads the identity lines,
  the story in the person's own words, and the chapters (not the name).
  Verified against ose@lean-frame's stored arc: role line, supporting line
  and 3 chapters now come through. 4 new tests.
- **Career path is not a bug:** recruiters are deliberately never shown it.
  It's the person's private plan; the snapshot and the pool both refuse
  `career_roadmaps`.
- **Yemi and Oje** have never tailored a CV on staging (0 runs), so there
  is no CV to build an arc or path from. All three are in `beta_access`
  (exact match), so the beta gate is not the cause.

### The Briefs tab is retired: brief events go to Today and the role (5 Oct 2026)

Decided with the tailr-b2b skill after frame 36 made each brief the role's
own. The tab's only remaining job was as an inbox for "the client changed
the brief". Ose approved all three steps.

1. **New next-action rung `brief-to-sign`** (`lib/agency/next-action.ts`):
   the brief's current version was written by the client and the recruiter
   hasn't signed it.
   - The recruiter sees "{client} changed the brief — review vN", with Open
     the brief → the role's step 01. The client sees a wait.
   - It ranks below the handover rungs and above the workflow rungs.
   - `role-facts.ts` supplies it in one batched query, so the role header
     and Today both show it.
2. **Every link goes to step 01.** The "client changed the brief" and
   "client approved" emails carry `roleId` and open
   `/agencies/roles/{id}?step=intake`. The role header's brief chip does the
   same. `/agencies/briefs/[id]` redirects to its role when the brief
   belongs to exactly one. Stale copy fixed: "Roles can connect to it now" /
   "Roles can now run on it" are gone.
3. **"Briefs" is removed from the sidebar.** `/agencies/briefs` stays
   reachable by URL as the archive for briefs with no role: the 2 drafts
   from before frame 36 on staging.

No migration. Staging check: `search_brief_versions.agency_id` exists, and
no role has a client change waiting today (both live briefs are signed by
both sides). tsc clean, 2176 tests pass (4 new rung tests, nav test updated
to the decision).

### Today, made professional — frame 38 (5 Oct 2026)

Ose asked for the Today screen to look more professional. Drawn first as
Figma frame `38 · Today, made professional` (656:2), revised once at Ose's
instruction ("there's no such thing as waiting on others"), approved, then
built in `app/agencies/page.tsx` + a `.agt` block in `agencies.css`.

- **One typeface.** The date, role meta line, status chip, age column, band
  heads, archive rows and footnote leave monospace for Noto Sans. Scoped by
  `.agt` on `<main>` because the hiring manager's dashboard shares the
  `agd-` classes.
- **One list, "Live roles".** Roles that need the recruiter first, then the
  longest-standing. No "waiting on" group, label or column anywhere; the
  blocked-row tint is gone.
- **Two counts** under the headline: Needs you, Live roles.
- **Status as a sentence-case pill** ("Brief v2 to sign"), coral only when it
  is the recruiter's to act on. A dark button carries the next step's label;
  other rows get a quiet "View". The button is a span — the row is the link.
- **Step bar:** six thin segments and one caption in the workflow's own words
  ("Step 4 of 6 · Screening calls"), replacing six capitalised labels that
  outweighed the title and still said Intake / Parse / Add / Calls / Send.
- **Copy:** "2 roles need your attention · Roles that need you come first,
  then oldest first." The time-of-day tail, "Worst first…" and "A rare
  sight" are gone. "+ New role" is a plain coral "New role" (N still works);
  the search box hides below 560px.

Checked in the browser against the frame at 1440 and 390 wide with mocked
payloads (no staging login from this container). Tests: `today-frame-38`
(6 new), the nav band test updated to the new heads. tsc clean, 2182 pass.
The Roles list shares the old `agd-today` classes and is unchanged.

### Staging: three ended interviews for Yemi to write up (6 Oct 2026)

Data only, staging (`pwonuqkpumgejqmotkwh`), at Ose's request. ROL-2422 had
no rounds and no offered times, so there was nothing to move into the past.
Created instead, with Yemi (the role's linked hiring-manager contact) as the
interviewer: three offered times and three round-1 interviews for CAN-01,
CAN-02 and CAN-03 at 11:00, 12:00 and 13:00 UTC on 6 Oct, 45 minutes each,
candidate response "confirmed", status "scheduled". Each has a `scheduled`
audit row with no actor and a note saying it was created for UAT. Read back:
all three have ended and have no decision, which is what opens the write-up.
No candidate was changed; no email was sent.

### Explain on demand — board 39 (7 Oct 2026)

From the 7 Oct UAT document (items 3A, 4, 6). Figma frame `39 · Explain on
demand` (669:2), approved by Ose, then built.

- **`Hint` gains an `info` variant** (`components/agency/hint.tsx`): an ⓘ
  link that opens the board-32 dark bubble, wider (400px) and able to carry
  structured `content`. Same mechanics: hover, keyboard focus or tap; Esc or
  a tap elsewhere closes it; the bubble is the button's aria-describedby.
- **Step 03 (item 4):** the "What happens on add" card is gone; "How this
  works" sits in the Candidates card head beside Upload CV, word for word.
- **Step 05 recommendation (item 6):** the three cards ("What it reads /
  never reads / comes back") fold into one "How it works" beside "Recommend a
  shortlist". The calls-logged count moves with them.
- **The pool (item 3A, kept):** headings "Chose to be seen" and "Open to
  recruiters" in sentence case with a "What is this?" hint each (the notes
  moved in word for word); "Not matched by the last scan" becomes "Not in the
  latest match · You can invite them after the next one". Scans run on a
  schedule, so there is deliberately no re-run button.

Item 8 (calendar) is configuration, not code: Google redirect URI, publish
and verify the consent screen; Microsoft app registration — steps given to
Ose on 7 Oct, awaiting his console changes. Items 1, 2, 5, 7 were already
done on 1–2 Oct (the UAT screenshots predate them).

Checked in the browser at 1280 and 390 on a throwaway page rendering the
real components (no horizontal scroll, bubbles open). Tests: 4 new, one
pinned regex widened for the new branch. tsc clean, 2186 pass.

### The shortlist in three stages, and a gap answer that moves the score — board 40 (8 Oct 2026)

UAT review items 19 and 16. Figma frame `40` (675:2), approved by Ose.

- **Item 19, three stages.** `components/agency/shortlist-stages.tsx`: one
  strip, "1 Add people → 2 Confirm → 3 Send to client", on the shortlist rail
  (stage 1) and the submission step (stage 3; ticks once sent). The buttons
  carry their numbers: "2 · Confirm shortlist →" (and "2 · Confirm →" on the
  phone bar), "3 · Send to … →". Below 560px the strip is one line, "Stage N
  of 3 · …". It shows where you are; it moves nothing.
- **Item 16, calls that count.** Audit first: the score already moves on the
  call through strength changes, the motivation/communication stars and
  marking reviewed; the written answers never did, and still do not — Tailr
  does not score words. New: under an answered **gap** question (one tied to a
  requirement), "Does this evidence R04? Strong / Transferable / Partial /
  Still missing". A click writes the existing attributed override with the
  answer as its reason ("From the screening call: …") and rescores; clicking
  the chosen level clears it. Nothing is pre-selected. An answered gap now
  stays on the call's list after the answer closes it.

No migration (overrides and `override_reason` already exist). Browser check
at 1280 and 390 on a throwaway page rendering the real rail and stage strip.
Tests: `board-40` (9 new); two pinned captions updated to the approved line.
tsc clean, 2194 pass.

### Staging: Yemi's round 2 moved into the past for write-ups (8 Oct 2026)

Data only, staging, at Ose's request. ROL-2422 round 2 existed for CAN-01 and
CAN-02 (CAN-03 was not advanced) but neither had a time — both were waiting
for the candidate to pick one. Each got an offered time from Yemi's contact
(10:00 and 11:00 UTC on 8 Oct, 45 minutes), the slot, candidate response
"confirmed", and a `scheduled` audit row with no actor and a UAT note. Read
back: both have ended and have no decision, so the write-ups are open. No
email was sent; round 1 is untouched.

### Static guidance inventory and the declutter plan (9 Oct 2026)

Ose asked for the app to be intuitive end to end rather than explained step by
step. `docs/GUIDANCE-INVENTORY.md` lists every always-visible explanation on
the recruiter, hiring-manager and doorway screens: 352 items, ~7,800 words
(recruiter 229 / ~5,100; hiring manager 74 / ~1,460; doorways 49 / ~1,240).
Plan sent to Ose for sign-off: a guidance rule set (frame 42), then four
phases — workflow steps, the other recruiter screens, the hiring-manager
surface with a persistent "Viewing as" switch, and the doorways (consent and
rights untouched pending the lawyer). Nothing built yet.

### Requirement levels you choose — frame 41 (9 Oct 2026, built 13 Oct)

UAT review item 3; frame `41` (682:2), approved by Ose. Step 02's
click-to-cycle chips are gone: each requirement is a row with a labelled
radio group (Must have · Important · Nice to have; arrow keys move it). The
group lines now match the scoring code — 3×, 2×, 1× toward requirement
coverage; a must-have with no evidence is flagged, never rejected — replacing
"zero here is a hard fail" and "never subtracts", both untrue.

**Bug fixed on the way:** changing a requirement's weight, or removing one,
never rescored the candidates already on the role, so their fit went stale
until something else touched each of them. New `rescoreRole()` in
`lib/agency/rescore.ts` (requirements loaded once, candidates five at a
time); the requirement PATCH and DELETE routes call it (maxDuration 60), and
the page re-reads the scores. A failed level save now rolls back with a
message instead of silently showing the new level.

Browser check at 1280 and 390 on a throwaway page with the real classes,
including the keyboard. Tests: `frame-41-levels` (5 new). tsc clean.

### Declutter phase 1 — the workflow, explained by itself (frame 43, 13 Oct 2026)

Frames 42 (the rules) and 43 (phase 1) approved by Ose, with both of his
calls: the client document's footer keeps "No candidate was rejected
automatically", and MISSING keeps a visible, shorter line ("No evidence in
the CV. Confirm on the call.").

Steps 01–06 and the candidate pop-up: ~1,910 always-visible words → ~680.
One subtitle per step (≤15 words); one "How this works" on steps 01, 02, 03
and 04 (step 05's stays in the recommendation); explanations of values moved
into hints (scan status, legend, recommendation groups, workspace row, PDF
option, tier-2 terms, brief-form labels); narrating lines deleted. The
"never rejects" promise now appears once in the recruiter UI, as the same
sidebar-foot line on Today, the role page and the candidate page. The
Weighting model card and the Evidence-first card are now "How this works"
content. One accuracy fix: the pop-up said the narrative always reaches the
client; it does only when notes are shared.

Browser check of the REAL role page (all six steps) at 1280 and 390 with
mocked API data: no page errors, no sideways scroll. It found and fixed three
layout defects: the screen-head action row did not wrap (steps 01, 02, 04
scrolled sideways), step 02's two columns were set inline and beat the
phone rule (requirement rows squeezed to a sliver), and the screen head
squeezed its title on phones instead of stacking. A duplicate "From the
brief" marker was also removed. Tests updated where they pinned changed copy
(none weakened; the MISSING guard is as strict). tsc clean, 2199 pass.

### Declutter phase 3 — one switch between your two sides, and a quieter client workspace (frame 44, 13 Oct 2026)

Frame `44` (689:2) approved by Ose: bands A, B and C with his five wording
calls; D ("Preview as client") left out for now.

- **A · Viewing as.** `components/agency/hat-switch.tsx` +
  `GET /api/me/hats` (two booleans, nothing else). Renders only for someone
  who holds both sides: in the recruiter sidebar (both nav branches), as a
  bar above the page on a recruiter phone (the sidebar hides below 900px),
  and in the client top bar of every client screen (HmFrame, interview
  setup, the interview-room page). The client top bar gains a thin coral
  line. The "You are on the client side" band, "Client view →" and "Back to
  your agency →" are gone.
- **C · One promise.** `HmPromise` at the foot of every client screen: "Nothing
  you do here closes the role or removes anyone. You can change a decision
  while the role is open with you, and Tailr never tells candidates you held
  or declined them. Your recruiter's working notes are not shown here."
  Checked in code: decisions are append-only with no lock after close-out;
  only a revoked link stops them.
- **B · Client workspace.** ~1,455 → ~450 visible words across roles, diary,
  role room, interview setup, rounds and the interview room, decision,
  handover, brief and invite: one subtitle and at most one "How this works"
  per screen, status explanations in hints, per-screen copies of the promise
  deleted. Disclosure, redaction, withheld-material, calendar-retention and
  signing notices kept visible, shorter. **Not done, needs Ose:** the
  shortlist's "screening notes are not part of this submission" line is
  pinned verbatim by the withheld-material guard
  (`client-shortlist-disclosure.test.ts`), so it is unchanged.

Browser check at 1280 and 390 with mocked data as a dual-role user: Today,
the client home, Roles and Diary, plus all six recruiter workflow steps — no
page errors, no sideways scroll. It found and fixed: the switch invisible on
a recruiter phone; the phone bar showing on client pages; a 240px-tall bar;
and two layout overflows. tsc clean, 2199 pass.

### Compare, said in fewer words (frame 45, 19 Oct 2026)

Frame `45` (700:2) approved by Ose. Step 05 measured with 4 candidates:
**435 → 210** visible words at 1440, 367 → 162 at 390. How scoring and
decisions work is unchanged; only what is printed and where.

- **Card.** Name, title, `Fit 84` (the five weighted categories and the
  confidence word behind it: `FitHint` in `score-parts.tsx`), `Must-haves
  2/2` (coral when not all met), `Call done`, one `Gap:` line, the same
  `DecisionSlot`, `View →`. Rank, initials and the capitalised labels gone.
- **Screen.** Title `Compare` only (sub and second Back gone — the top nav
  keeps Back). `Add in bulk ▾` menu replaces the label and two chips; same
  two adds, same one-decision-per-person path with undo. Filters `Sort ·
  Show · Who` (options unchanged). Legend row gone; the levels sit behind
  the matrix header's hint. Cards | Matrix | Recommendation are three tabs —
  cards and matrix no longer stack the same numbers; the choice is
  remembered per browser, matrix first from six candidates.
- **Rail.** `Shortlist · N`; hold and pass as counts, their notes behind the
  counts' hints; `Fit 84 · Must 2/2` in sentence case. The client-sees-names
  disclosure kept verbatim.
- **Decisions bar.** No longer sticky (it covered the cards at 1440); keys
  behind an ⓘ. The bulk-add undo now floats on its own, so it is still
  reachable after an add at the top of the page.
- **Rules C** (label ≤ 2 words, no capitalised eyebrows, a number printed
  once, weights behind ⓘ, no heading restating the screen) apply next to
  steps 01–07 and phase 2.

Browser check at 1440 and 390 with mocked data: no sideways scroll, the bulk
menu, Fit and Keys hints open, matrix tab renders. Pinned-copy tests updated
to the frame (none weakened); new `frame-45-compare.test.ts`. tsc clean,
2203 pass.

**Follow-up, 19 Oct — frame 45's label rules on the Recommendation tab.**
`FIT 84` / `MUST 2/2` chips → `Fit 84` / `Must-haves 2/2`; the 25-word
"Recommendation · Generated … · From N CVs…" eyebrow → "Generated 19 Oct
2026, 14:02 ⓘ" with the sources in the ⓘ; group labels and "What would
change it" in sentence case, not mono eyebrows. Nothing about grouping,
reasons or traces changed. Browser check 1440/390 with a mocked result: no
errors, no sideways scroll. 2203 pass. Ose, 19 Oct: Interviews/close-out
(frame 46) not needed for now — Compare is the focus.

### Fix: the "Viewing as" switch hid itself after sign-in (19 Oct 2026)

Ose could not see the Recruiter / Hiring manager switch on staging, though his
login holds both (checked on tailr-staging: active member + linked client
contact). Cause: the agency shell mounts the switch on `/agencies/sign-in`
too, so its first `/api/me/hats` ask is made signed out (401) and that
"neither" was cached in module state for the session. Signing in with a code
moves on client-side (`router.replace`), so nothing asked again and the switch
stayed hidden until a hard refresh. Now only a signed-in answer is cached, a
failed ask is retried on the next navigation, and the shell's copy re-asks on
route change. `hat-switch-cache.test.ts` (3 new) fails on the old code;
browser repro (401 on sign-in → client-side nav) showed 1 ask and no switch
before, 2 asks and the switch after. 2206 pass.

### What stands between staging and production — the list (19 Oct 2026)

Ose asked for the list. `docs/B2B-PROD-READINESS.md`: the deployment
decision first (staging is 454 commits ahead of main, 106 of the changed
files are consumer-side), then the migration port (57 files never run on
prod; the staging ledger records only 44 and is not a record of what was
applied), Vercel env, the tailrecruit.com domain/Resend/redirect-URL work,
the 30 Sep hardening leftovers, the legal gates, known bugs, housekeeping.

**19 Oct, Option A decided (Ose):** one codebase, one deployment, two hosts.
Trial merge of `main` into `staging` conflicts in 28 files (admin, courses,
career-path, email, config); the consumer catch-up is planned as nine PRs in
`docs/B2B-PROD-READINESS.md` §0, the agency product as one port after. The
tailr-b2b skill's standing decision updated. No merge to main yet.

### `main` merged back into `staging` (19 Oct 2026) — step 1 of Option A

Trial merge conflicted in 28 files. Resolution, file by file: **main's version
taken** where main had the newer behaviour — the course-relevance rule in
`lib/course-catalog.ts` (+ its tests; a record must be ABOUT the skill),
"nothing reaches users unreviewed" in `lib/course-sync.ts` (known-set split,
paged key read, 250-row verify sweep in waves), the whole-provider approve /
reject queue (`course-candidates` route + `app/admin/courses`), the admin
volume + activity sections with emails for admin viewers (`lib/admin-metrics`,
`app/admin/page.tsx`, `admin/stats`, tests), Microsoft Learn's 5k cap.
**Staging's version kept** where staging was the superset — the
Server-Timing / `sessionUser` / `errorMessage` wrappers on every route, the
plan review in `career-path`, role mode on `/tailor`, `lib/email.ts` (guard,
retries, attachments), `lib/anthropic.ts`, the agency redirects in
`next.config.js`, `vercel.json` (agency daily + weekly dispatcher; Hobby
allows two crons), the shared `scripts/lib/mail-env.mjs`, the typography
allowlist, `/login?next=` redirects. Three routes are hybrids: main's body
re-wrapped with staging's session and timing helpers. **Known loss:** main
ran course-sync daily; on staging it runs Sundays via the weekly dispatcher
because the daily slot is the agency cron — fold course-sync into the daily
agency cron if daily matters. `main`'s 28 Jul–12 Aug PROJECT.md rows stay
in `main`'s history; the three admin rows are summarised above.

### Port 1/9 to main — platform (20 Oct 2026)

[osedman/cvtailor-saas#63](https://github.com/osedman/cvtailor-saas/pull/63),
branch `port/1-platform` off `main`. `ProductAnalytics` (drops events on
token-bearing paths), `suppressHydrationWarning`, the rate-limit tiers and
`limitedResponse()`, `lib/server-timing`, `lib/net/public-fetch`,
`lib/error-message`, `lib/format-date`, `lib/use-dialog`, two test files.
Left for later chunks: `app/fonts.ts`, the `/hiring/*` redirects,
`lib/public-tool-limit.ts` (needs session-user), the `.ns-switch` CSS. tsc
clean, 266 pass, build clean (50 pages). Nothing needed on prod. Awaiting
Ose's approval to merge.

### Port 2/9 to main — auth (20 Oct 2026)

[osedman/cvtailor-saas#64](https://github.com/osedman/cvtailor-saas/pull/64),
branch `port/2-auth`, stacked on `port/1-platform` (#63). request-otp with
the per-network ceiling and honest errors, routing by hat (`hat-routing`,
`auth-paths`, the `/auth/landing` route), `sessionUser()` verifying the
token locally, host-only cookies on business hosts, `site-url` + `proxy.ts`
split rules, `/login`, `lib/email` with the allowlist guard / retries /
attachments, the B2B sender and face helpers. `lib/agency/db.ts` +
`types.ts` ride along as hat-routing's dependency (inert without the agency
schema). Tests: cookie-options, site-url, signin-code-limit,
email-environment-guard, the source-scan helper. tsc clean, 292 pass, build
clean (52 pages). Nothing needed on prod. Awaiting Ose.

### Ports 1 and 2 merged to main; port 3/9 opened (20 Oct 2026)

Ose: "merge both and start chunk 3". #63 (platform) merged as `2079a07`,
#64 (auth) retargeted to `main` and merged as `20c4f00`; CI green on both
pushes to `main` (the previous `main` push, 12 Aug, had been red).
[osedman/cvtailor-saas#65](https://github.com/osedman/cvtailor-saas/pull/65),
branch `port/3-crons`: `withTiming` on the course-sync cron, path-digest
and its unsubscribe; the weekly dispatcher route deployed but NOT scheduled
— `vercel.json` on main keeps path-digest Monday + course-sync daily until
the agency cron needs the slot (move 2). `regions: dub1` left out as its
own decision. tsc clean, 292 pass, build clean (53 pages). Nothing needed on
prod. **Check before the Career Arc port (chunk 5):** #61's message said
migration 019 had to be on prod before it merged; the prod ledger does not
list 019 or 020 (hand-run migrations are not recorded), so confirm by
querying the tables before chunk 5 deploys.

### Port 3/9 merged; port 4/9 (CV tailor) opened (20 Oct 2026)

#65 merged as `44016b8`. [osedman/cvtailor-saas#66](https://github.com/osedman/cvtailor-saas/pull/66),
branch `port/4-cv-tailor`: the resizable-panels draft fix (14 Sep —
**mechanism A of the stale-CV pair, so the skill's "ask Ose which repro"
is settled: A ships here, B (apply sending the last tailored run) was
fixed on staging 16–24 Sep and ports with matching**), its source-scan
test, `tailor-history-edit`, public-tool limits on parse-cv/scrape-job,
and wrappers on tailor/history/cover-letter/company-analysis/
interview-prep/pitches. Role mode and `header.tsx` deferred. tsc clean,
298 pass, build clean (53 pages). Nothing needed on prod. Awaiting Ose.

### Port 4/9 merged; port 5/9 (Career Arc) opened (20 Oct 2026)

#66 merged as `d0091b1`. [osedman/cvtailor-saas#67](https://github.com/osedman/cvtailor-saas/pull/67),
branch `port/5-career-arc`: the ledger rebuild (`ledger-view`,
`reveal-card`, concept previews), share links (`lib/career-arc-share`,
`/api/career-arc-share`, share modal + cards), the public `/arc/[token]`
page, `sessionUser`/`withTiming` on `/api/career-evidence`, and migration
files 019 + 020 (neither was in `main`). **Prod check done:** the
`career_evidence` table is live on production with all 14 columns, so 019
needs nothing; `career_arc_shares` does NOT exist on production, so **020
must be run on prod before #67 merges** (also fixes `/api/admin/stats`,
which already counts that table on `main`). tsc clean, 352 pass (36
files), build clean (54 pages). Awaiting Ose + the 020 run.

### Migration 020 run on production (29 Oct 2026)

Ose asked for it to be run. `020_career_arc_shares` applied to the
production project (`wgpaaafseibcqagiiavt`) via the Supabase connector:
`career_arc_shares` + 4 own-row policies + `increment_arc_share_views`.
Before: table absent, function absent. Verified by effect in a rolled-back
block: as `service_role` a share row inserts and the bump takes
`view_count` 0 → 1; `anon` and `authenticated` cannot execute the function;
4 policies present; 0 rows left afterwards. This unblocks
[osedman/cvtailor-saas#67](https://github.com/osedman/cvtailor-saas/pull/67)
(port 5/9, Career Arc) and the `/api/admin/stats` count on `main`.

### Port 5 merged; ports 6–8 opened; port 6 migration run on prod (30 Oct 2026)

Ose: "merge 67 and keep going with the ports".
- **#67 (Career Arc) merged** into `main` as `8a4ae4e` (CI green; migration
  020 was applied to prod on 29 Oct).
- **Port 6/9, career path and courses:**
  [osedman/cvtailor-saas#68](https://github.com/osedman/cvtailor-saas/pull/68).
  Plan review, effort estimates kept and rounded to whole hours, timing on
  the career-path, first-cv, upskill and admin course routes. Its migration
  `20260807120000_plan_review` (adds `career_roadmaps.plan_started_at`,
  backfills existing plans as reviewed) was **applied to production** first
  and verified: column present, all 4 existing plans with a target marked
  reviewed, 0 left unreviewed. The course-sync cron stays daily on `main`.
- **Port 7/9, admin and debug:**
  [osedman/cvtailor-saas#69](https://github.com/osedman/cvtailor-saas/pull/69).
  Signed-out admin visitors go to `/login?next=…`; session check and timing
  on stats, insights and market-check; `/api/debug` 404s on production.
- **Port 8/9, billing, Stripe, preferences, tracker:**
  [osedman/cvtailor-saas#70](https://github.com/osedman/cvtailor-saas/pull/70).
  `lib/tracker-body.ts` stops a request body setting a tracker row's id,
  owner or timestamps (30 Sep access audit); timing on the rest.
- **Moved to move 2 (the agency product):** port 9 (calendar connections,
  `.ics`), `app/settings/page.tsx` (reads `/api/matching/preferences`),
  role mode on the tailor, and staging's `access-audit.test.ts`.
- Each of #68–#70: tsc clean, tests pass, build clean (54 pages); they
  touch no common files. Merges await Ose.

### Ports 6–8 merged — consumer catch-up complete (30 Oct 2026)

Ose: "merge 68, 69, 70". All three were green with no conflicts.
- [osedman/cvtailor-saas#68](https://github.com/osedman/cvtailor-saas/pull/68) → `3f08249`
- [osedman/cvtailor-saas#69](https://github.com/osedman/cvtailor-saas/pull/69) → `78a6f11`
- [osedman/cvtailor-saas#70](https://github.com/osedman/cvtailor-saas/pull/70) → `213be6d`

Merged `main` checked locally after the third merge: tsc clean, 365 pass
(38 files), build clean. Move 1 (the consumer catch-up) is done. What
remains for production is move 2, the agency product, carrying port 9
(calendar, `.ics`), the settings page, the tailor's role mode and the
access-audit test. It needs the 57 agency migrations rehearsed and run on
prod, and the Vercel production variables set, first
(`docs/B2B-PROD-READINESS.md` §1–3).

### Agency migrations rehearsed on production — all 56 pass (30 Oct 2026)

Ose: "start the migration rehearsal", then "carry on". No other session or
branch was working on it (checked: repo branches, prod ledger, Notion,
other Claude sessions — "Tailr B2B screen text cleanup" is idle and stale:
its last message offers "start chunk 6", which is already merged).

- **Run list:** the 58 migration files on `staging` not on `main`, in
  filename order, minus `20260930120000_harden_public` and
  `20260930120100_harden_agency` (staging-only until Ose decides) = **56**.
- **Method:** production itself, inside one transaction that always rolls
  back (a probe proved the connector's rollback first). Comment-only lines
  stripped (129 KB); loaded in five pieces into a private
  `rehearsal_tmp` schema (no anon/authenticated access), each checked by
  md5 against the local file; a runner executes them file by file and
  names the first failure.
- **Result:** all 56 apply cleanly — 43 agency tables, 11 agency
  functions, 6 new public tables (matching + calendar), buckets
  `agency-briefs`, `agency-cvs`, `agency-recordings`. Then, still inside
  the transaction, writes **as `service_role`** succeeded on the 17 tables
  the routes write (the 22 Aug "grant table looked complete" trap).
- **Consumer table touched:** `public.profiles` gains
  `recruiter_visibility(+_updated_at)` and an email index; the update
  grant is narrowed to a column list that matches production's current 10
  columns exactly, so users keep the same edit rights.
- **After:** production verified unchanged (no agency schema, 0 buckets, no
  new tables, `profiles` grant as before). `rehearsal_tmp` kept for the
  real apply; drop it afterwards.
- **Real apply:** awaits Ose's go. Then the Vercel production variables,
  Resend verification and the agency code port (move 2).

### Agency migrations applied to production (30 Oct 2026)

Ose: "apply the migrations". The same 56 files that passed the rehearsal,
from the same md5-checked text, run in ONE transaction with a history row
per file in `supabase_migrations.schema_migrations` (version = filename
timestamp, `created_by` = "claude-code (rehearsed 30 Oct 2026)"). The two
hardening migrations are still held back.

Verified by effect afterwards:
- 43 agency tables, 11 agency functions, 6 new public tables; buckets
  `agency-briefs`, `agency-cvs`, `agency-recordings`, all private; every new
  table has RLS on; ledger 11 → 67 rows (20260805120000..20261002120000).
- Rolled-back write test: `service_role` writes on all 17 route-written
  tables; a signed-in user can still update their own `profiles` row;
  `anon` has no read on `agency.candidates` or `role_recommendations`.
- No test rows left (0 agencies, 0 calendar connections); `rehearsal_tmp`
  dropped.
- Supabase security advisor after the apply: the new tables with RLS and no
  policy are server-only by design (candidate_identities,
  notice_suppressions, notification_prefs, search_brief_files,
  calendar_connections, match_scan_marks). New WARNs from these files:
  mutable search_path on `matching_evidence_is_well_formed` and
  `interview_settings_role_matches_agency`, and `guard_recommendation_state`
  executable by anon/authenticated (a trigger function, so an RPC call
  cannot run it). The other WARNs (`consume_rate_limit`,
  `increment_tailors_used`, `get_monthly_usage`, `handle_new_user`,
  `handle_new_subscription` callable by anon; leaked-password protection
  off) were already on production — the held-back hardening migrations are
  where those get decided.

Nothing reads these tables on production yet: the agency code port (move 2)
comes after the Vercel production variables and Resend.

### Agency code port opened — move 2 (30 Oct 2026)

Ose: "open the agency code port PR".
[osedman/cvtailor-saas#71](https://github.com/osedman/cvtailor-saas/pull/71),
branch `port/agency` (one commit, 589 files): everything on staging that
move 1 did not carry. That is the recruiter and hiring-manager apps, the
candidate doorways, matching (incl. the tailor's role mode and the settings
page), calendar (port 9), the agency cron in `vercel.json`, the 58 migration
files (56 applied to prod 30 Oct; the two hardening files are files only,
not applied), the product docs the tests read, and all staging tests.
Left on staging: mockups, email/marketing drafts, rescued files, agent
notes, build cache; `docs/PROJECT.md` keeps main's copy (main has rows
staging lacks).

tsc clean, 2,223 pass, build clean (98 pages). Carried files scanned: no
secrets; the seed CVs' addresses are plus-tags of one mailbox already on
`staging`. **Must not merge before** the PR's production checklist: domain
on Vercel + auto-renew, Supabase prod redirect URLs and magic-link template,
Production variables (`NEXT_PUBLIC_BUSINESS_URL`, `CRON_SECRET`, then
`DOMAIN_SPLIT_ENABLED`), Resend verification, and the hardening decision.

### Hardening migrations rehearsed on production; 50-candidate submission measured (30 Oct 2026)

Ose: "start the hardening rehearsal and load test".

**Hardening rehearsal (prod, rolled back).** `20260930120000_harden_public`
in full and `20260930120100_harden_agency` (grants + search_path) applied
cleanly in one rolled-back transaction, then checked by behaviour as a real
signed-in user and as anon:
- own name / CV template edit still works (1 row); own `plan` edit now
  refused (it was allowed);
- `increment_tailors_used`: own counter 0→1, someone else's 0→0 (before,
  anyone could raise anyone's count);
- anon loses `consume_rate_limit`, `agency.has_role`, `handle_new_user`;
  signed-in users keep `agency.has_role` (the policies need it).
The 79 `harden_agency` index statements were checked separately: every
table.column they name exists on prod (79/79). Code on `main` and #71 is
unaffected: the only browser-scoped `profiles` write is `cv_template`;
`path_digest_opt_out` and `recruiter_visibility` are written by the admin
client; the tailor route calls the counter with the user's own id.
Rollback verified. **Applying it awaits Ose.**

**Submission load (50 candidates).** The route already pools the rebuild 5
at a time (13 Sep fix), ~5 sequential DB round trips per candidate, so 50
candidates ≈ 10 batches × 5 ≈ 50 sequential round trips + ~10 fixed.
Database time measured on staging (ROL-2421, read-only, 50 iterations of
the route's per-candidate reads): **76 ms total**, avg 1.5 ms, max 49 ms
(cold). So wall-clock is network: staging (Vercel `dub1` ↔ Supabase
eu-west-1) ≈ 0.7 s; production after #71 (`dub1` ↔ eu-central-1, ~25 ms
RTT) ≈ 2 s; production on main today (no `regions` → `iad1` ↔ Frankfurt,
~90 ms) ≈ 6 s. All far under `maxDuration` 60. Estimated from measured DB
time and published region latencies, not an end-to-end request (no
recruiter session from the cloud session; Vercel logs return 403 to the
connector).

**Finding:** production's Supabase is in Frankfurt but `main` runs
functions in Washington (no `regions` key). #71 sets `dub1` (staging's DB
is in Ireland). `fra1` would be closest for prod; it is one setting for both
environments, so it is Ose's call.

### 30 Oct 2026 — hardening applied to production; functions moved to `fra1`

**Hardening applied** (Ose: "apply the hardening"). `20260930120000_harden_public`
and `20260930120100_harden_agency` ran on prod (`wgpaaafseibcqagiiavt`) as one
DO block: source md5-checked against `origin/staging`, both files executed,
two ledger rows written (ledger 67 → 69). Verified by effect afterwards:
- 79 agency + 6 public `_fk_idx` indexes present; 0 public policies left
  calling `auth.uid()` per row;
- `consume_rate_limit`: anon no, signed-in no, service role yes;
  `agency.has_role`: anon no, signed-in yes; `increment_tailors_used`: anon no;
  `handle_new_user`: signed-in no;
- `profiles`: signed-in has column update on `cv_template`, none on `plan`,
  no table-wide update;
- behaviour, in a transaction that rolled back: own CV-template edit works,
  own `plan` edit refused, own counter +1, someone else's +0.

**Advisors after**: the hardening's WARNs are gone. What remains is prod-only
legacy that staging never had: `public.get_monthly_usage(p_user_id)` (SECURITY
DEFINER, callable by anon with any id, no search_path), `handle_new_subscription()`
exposed as RPC, duplicate `profiles` policies ("Users can view/update own
profile"), per-row `auth.uid()` on `subscriptions`/`usage_logs`, two
unindexed FKs on those tables, and leaked-password protection off. Not
touched — needs Ose's go and a check of what still reads those tables.

**Region → `fra1`** (Ose: "use fra1"). `vercel.json` `regions` `dub1` → `fra1`
on staging and in #71. Prod DB is Frankfurt, so prod requests drop from
~25 ms RTT (`dub1`) to a few ms; the 50-candidate submission estimate goes
from ~2 s to ~1 s. Staging's DB is in Ireland, so staging gets ~25 ms per
round trip slower (50-candidate submission ≈ 0.7 s → ~2 s); still far under
`maxDuration` 60.

### 30 Oct 2026 — the three open items from the 30 Sep access audit, fixed on staging

1. **Rights links hashed and expiring.** The rights link was the one doorway
   stored raw (`agency.candidates.rights_token`, readable by every recruiter
   in the agency, so anyone with row access could file erasure or objection
   requests as the candidate), and it never expired. Now each email mints a
   fresh link and only its sha256 is stored (`agency.rights_links`, server
   only). A link works for a year, and never past 30 days after the
   candidate's retention date. Links die with the candidate at purge. The 78
   existing tokens were copied in as hashes, so emails already sent keep
   working. `lib/agency/rights-link.ts`; migration
   `20261030120000_rights_links_hashed.sql` (applied to staging). The raw
   column is dropped by `20261030120100_drop_raw_rights_token.sql` once this
   code is live.
2. **Team invites no longer create confirmed accounts.** A new address now
   gets an unconfirmed account and a Supabase invite link in the email;
   clicking it is what confirms the address. Existing accounts are unchanged.
3. **Column-level grants on `agencies` and `job_roles`.** Signed-in users
   lose all direct writes to `agencies` and keep only the `job_roles` columns
   the app writes with their session. `owner_id`, `discarded_at`, brief links
   and closure fields now move only through the audited server paths.
   Migration `20261030120200_agency_column_grants.sql` (applied to staging).

Verified on staging by effect (rolled back): owner edits a role title, yes;
writes `owner_id`, `discarded_at` or agency retention directly, refused;
`rights_links` unreadable to signed-in users; 78/78 hashes match.
Production: all three migrations wait for Ose, and for #71.

**Raw rights token dropped on staging (30 Oct, 11:51 UTC).** Ran
`20261030120100_drop_raw_rights_token.sql` after 5e9ce11 reached staging.
`agency.candidates.rights_token` is gone. 78 hashed links remain, one per
candidate, none expired. Production still runs all three migrations in one go
with #71, on Ose's say-so.

### 2 Nov 2026 — the three security migrations applied to production

On Ose's go. `20261030120000_rights_links_hashed`, `20261030120100_drop_raw_rights_token`
and `20261030120200_agency_column_grants` ran on prod (`wgpaaafseibcqagiiavt`)
as one block: each file md5-checked against `origin/staging`, executed in
order, ledger 69 → 72. Prod had no agency data yet (0 agencies, roles,
candidates), so there was nothing to migrate and the raw column could go in
the same step.

Verified by effect, in a throwaway agency that rolled back (0 agencies, roles
and members after): an owner can create a role and edit its title; writing
`owner_id`, `discarded_at` or agency retention directly is refused;
`rights_links` is unreadable to signed-in users; `rights_token` is gone.
Security advisor: no new warnings (`rights_links` shows as server-only, by
design). #71 carries the code that reads the new table.

### 2 Nov 2026 — `get_monthly_usage` locked to the server on production

The advisor's last real finding on prod. `public.get_monthly_usage(p_user_id)`
(from `001_initial.sql`) was SECURITY DEFINER, callable by anyone with the
public key, anon included, with no pinned search_path. So anyone could read
any user's monthly usage count. Nothing in the app calls it (usage moved to
`profiles.tailors_used`), `usage_logs` is empty, and staging never had it.

`20261102120000_lock_get_monthly_usage.sql` pins its search_path and makes it
server-only; it does nothing where the function doesn't exist. Applied to prod
(md5-checked, ledger 72 → 73). Verified by effect (rolled back): anon refused,
signed-in refused, service role still gets a count. The advisor no longer
flags it.

Still on the prod advisor, untouched: `handle_new_subscription()` exposed as
an RPC endpoint (a trigger function; revoking EXECUTE is safe, the same fix
the hardening made for `handle_new_user`), `increment_tailors_used` callable
by signed-in users (intended: own counter only), and leaked-password
protection off (a dashboard switch).

### 2 Nov 2026 — `handle_new_subscription` closed as an endpoint on production

The trigger on `public.profiles` that gives each new profile its
`subscriptions` row was also callable by anyone, signed out included, as
`/rest/v1/rpc/handle_new_subscription`. `20261102130000_lock_handle_new_subscription.sql`
revokes EXECUTE (triggers don't check it) and pins its search_path to nothing;
it does nothing where the function is absent (staging never had it).

Rehearsed first and rolled back: a simulated sign-up still created the profile
and its subscription row; signed-out and signed-in calls were refused. Then
applied to prod (md5-checked, ledger 73 → 74).

### 11 Nov 2026 — #71 merged: the agency product is on production

On Ose's go ("merge 71"). Before the merge, via a team-scoped Vercel token:
production `NEXT_PUBLIC_BUSINESS_URL=https://tailrecruit.com` added (the deploy
bakes it in). Found already in place: `tailrecruit.com` bought through Vercel,
DNS on Vercel, auto-renew ON; production `CRON_SECRET` and `DOMAIN_SPLIT_ENABLED`.

Merge commit 61fe685 → production deploy `dpl_BJCdBWuAqjw8WJ68gdpGoMfxKn9V`
READY: functions in **fra1**, aliases app./www./gettailr.com, crons
`/api/agency/cron` 03:30 and `/api/cron/weekly`. Not yet checked end to end:
the session's network can't reach the site and the log stream didn't return.

**Still open:** attach `tailrecruit.com` to the project (the session's safety
check refused domain changes; one click in Vercel → Domains); Supabase prod
redirect URLs + magic-link template; Resend domain + `B2B_MAIL_DOMAIN`;
production calendar keys; DPIA before the first real CV; post-launch checks.

### 12 Nov 2026 — agency mail moves to tailrecruit.com (staging)

Ose confirmed `tailrecruit.com` is **Verified** in Resend. Its records were
already in Vercel DNS: DKIM `resend._domainkey`, SPF and bounce MX on `send`
(eu-west-1), DMARC `p=none`, inbound MX on the apex. Set
`B2B_MAIL_DOMAIN=tailrecruit.com` on **Preview, branch `staging` only**, so
staging agency mail now sends from `hello@` / `notices@tailrecruit.com`
(`lib/email-senders.ts`). This commit redeploys staging so the variable is
picked up. **Production is not set.** It waits for Ose's go, then needs a
redeploy.

Same day, frame 47 (interview recording, consent emails) went up for sign-off.
Ose approved adding two consent gaps to it as section E:
1. A CV can reach an employer before the candidate has had their Art 14
   notice. The notice goes out on day 7, and the unanswered-represent override
   allows an earlier submit. Art 14(3)(c) says no later than first disclosure.
2. "May we put you forward?" only reaches an uploaded candidate inside the
   day-7 notice. It needs its own email at shortlist, plus a reminder and a
   receipt.

Section E is not drawn yet: Figma's Starter-plan MCP call limit was hit.
Nothing is built until the frame is signed off.

### 13 Nov 2026 — first agency on production: Meridian Health (Ose's test)

Done on Ose's go ("for prod set up meridian health with my email"). Inserted
`agency.agencies` (name and notice sender "Meridian Health", slug
`meridian-health`, defaults of 180-day retention and 7-day notice) and an
`agency.members` row: Ose's existing, confirmed prod account, role
`owner`, status `active`. Checked as Ose's own session (role
`authenticated`, rolled back): row security shows the agency and the owner
role. Mail on prod still sends from gettailr.com until `B2B_MAIL_DOMAIN` is
set on Production.

### 13 Nov 2026 — agency mail from tailrecruit.com on production

On Ose's go ("prod too"). Set `B2B_MAIL_DOMAIN=tailrecruit.com` on Production
and redeployed the same build (61fe685) as `dpl_7nVaDMXc4cWWsaBJTr41czM6BSyN`.
It is READY and holds every production alias, tailrecruit.com and gettailr.com
included. Agency mail on prod now sends from `hello@` / `notices@tailrecruit.com`.
Consumer mail is unchanged. Still to check by effect: the From line on a real
prod agency email (Ose).

### 14 Nov 2026 — consent gaps 3 and 4 (staging)

Gap 3, fixed on staging: the CV assessment prompt (`lib/agency/assessment.ts`)
had no rule against protected characteristics. It now forbids using, quoting
or inferring age, sex, race, ethnicity, nationality, religion, health,
pregnancy, family status, sexual orientation or appearance. Right-to-work is
allowed only when a requirement asks for it. A requirement that only such a
characteristic could meet returns missing. `ENGINE_VERSION` is not bumped: the
maths is unchanged, and a bump would invalidate every stored score hash.
Evidence extracted before today was not re-read. Guarded by
`agency-assessment-shared.test.ts`. Full suite: 2228 passed, tsc clean.

Gap 4, found: the Art 14 notice lacks most of the items Article 14 requires
(lawful basis, source, recipients including Anthropic, the US transfer, the
right to object, ICO). Proposed wording is in `docs/CONSENT-COPY-DRAFT.md`
§8. Not shipped: it is candidate copy and needs sign-off.

Gap 5, downgraded: the weekly path digest already has a one-click unsubscribe.
Only the welcome and match-preview emails say "reply UNSUBSCRIBE".

Frame 47 §E is still not drawn: Figma's Starter limit blocked the write again
on 14 Nov.

### 14 Nov 2026 — consent copy cleared by the lawyer; §E drawn as HTML

Ose reports the lawyer has approved the consent draft (`docs/CONSENT-COPY-DRAFT.md`,
including the §8 Art 14 notice wording). Frame 47 §E was drawn as an HTML page
for review, because Figma's Starter limit still blocks writes. It goes into
Figma when the limit lifts. The build waits for Ose's sign-off on frame 47 and
§E.

### 14 Nov 2026 — frame 47 + §E built on staging (interview recording, consent emails, told-first)

Signed off by Ose; consent copy cleared by the lawyer. Migration
`20261114120000_consent_asks.sql` was applied to **staging** before the code
and checked: `consent_links` is unreadable by anon and authenticated, and the 5
new columns exist. **Production still needs this migration, before any merge
that carries this code.**

- **Recording (frame 47 §A/§B).** The panel shows not asked, asked
  (reminder, copy link), agreed, declined and withdrawn. Asking again adds a
  link (`consent_links`) instead of killing the first. The transcript is
  readable at the speaker check. Naming the voice verifies it, then reads the
  candidate's own lines into quotes (`enrich` now accepts a checked
  transcript; `source_cite` "… · transcript").
- **Emails** (`lib/agency/candidate-mail.ts`): request, receipt (yes/no),
  reminder within 48h of an unanswered round, and confirmation after
  withdrawal. Each is from the agency, names the employer, uses reply-to and
  carries the rights link.
- **Withdrawal.** Audio is removed via Storage before its rows, the candidate
  is rescored, then the email is sent. A storage failure stops it, and a
  retry finishes it.
- **§E.** "May we put you forward?" is its own email at shortlist
  (`agencies.ask_at_shortlist`, on by default). The cleared Art 14 notice is
  inline on first contact and closes the day-7 notice. One reminder after 2
  days, plus receipts. "Before it goes" card on the submission step.
  **Submission refuses anyone not yet told, with no override.**
- **Day-7 notice** now carries the cleared Art 14 items (`notice-v2-art14`).
- Not built: the hiring-manager recording notice (waits on legal 8.7); the
  agency settings toggle for `ask_at_shortlist` (DB default on); a real
  transcription vendor.

**Staging side effect:** ROL-2421's seeded candidates are uploads whose
notices are still scheduled, so submission now asks to tell them first. With
`EMAIL_ALLOWLIST` on Preview, mail to their seeded addresses is skipped, so
"Tell them and ask now" reports a send failure for them.

Tests: 2248 passed. tsc clean. Not yet checked in a browser: the session
cannot sign in to staging.

### 19 Nov 2026 — frame 47 + §E shipped to production (#73)

On Ose's go ("ship it"). Order kept: the migration first, then the code.
- `20261114120000_consent_asks.sql` applied to **prod** and checked:
  `consent_links` is unreadable by anon and authenticated, and all 5 columns
  exist.
- Port PR #73: the three code commits cherry-picked onto main. Staging's
  docs, mockups and marketing were left out, as with #71. main's
  `tracker-body.test.ts` is kept. CI green (vitest 2251, tsc clean).
- Merged as fb905c3 → prod deploy `dpl_HzYxiroEnJPHY7bu22iYdt4sj53e` READY,
  serving gettailr.com, app./www.gettailr.com and tailrecruit.com
  (+www).

Still to verify by effect, by Ose on Meridian Health: the shortlist ask
arrives from notices@tailrecruit.com.

### 17 Dec 2026 — Apply Pack PRD drafted (consumer, step 1 of 3)

Ose asked for an in-depth PRD for the "apply pack". The user pastes a job
link; Tailr builds a tailored CV, answers to the screening questions, copy
fields and a tracker entry. The candidate applies on the employer's site;
Tailr never submits. The PRD covers 28 functional requirements, two new
tables (`apply_profiles`, `apply_packs`), the ToS and privacy guardrails,
5 Figma frames needed before any build, and a 4-phase rollout.

The PRD lives in a Claude doc: https://claude.ai/artifact/WCWMo8vNK63eLSXFsNvdm9

Found while writing it: `app/api/scrape-job` fetches LinkedIn's guest job
endpoint. LinkedIn's terms forbid this, and CLAUDE.md rules it out. The PRD
recommends removing it now (open question 1). Nothing has been built.

### 18 Dec 2026 — Apply Pack phase 0 started (staging)

Ose: "let's start the apply pack in test and staging".
- **Figma frame 48** (Hiring Manager Concept file, page 03 · Consumer job
  board) holds five screens for sign-off: start, building, the pack, Apply
  profile, tracker card. Geist and `ns-` tokens, annotated with PRD
  requirement numbers. **No UI is built until Ose signs off** (CLAUDE.md).
- **Job reader** `lib/apply/job-reader.ts` (no UI). It reads Greenhouse
  (with application questions), Lever, Ashby, SmartRecruiters and Workable
  through their public APIs. For any other page it uses the published
  JobPosting data, only where robots.txt allows and only from public
  addresses. LinkedIn, Indeed and Glassdoor are never fetched. 16 tests.
  `hasOnlyPublicAddresses` in `lib/course-validation.ts` is now exported to
  share the SSRF guard.
- **Migration** `20261218120000_apply_pack.sql` (`apply_profiles`,
  `apply_packs`, `job_tracker.pack_id` / `applied_at`) is applied on
  **staging** and checked as a signed-in user: own pack visible, another
  user's not, anon has no access. **Not on prod.**

Found: 6 tests in `email-environment-guard.test.ts` fail on staging head
without this change. They came in with the admin-area work (#79, a separate
session). Left for that work to fix; flagged to Ose.

### 18 Dec 2026 — Apply Pack: long forms (Workday etc.) added to the PRD and frame 48

Ose: yes to covering Workday-style forms. The PRD gains requirement group G
(FR-G1–G3):
- a "Workday-ready" set in the Apply profile, shown in Workday's page order;
- a "Paste the form's questions" box, drafted under the same truthfulness
  rules;
- recognising Workday, iCIMS, Taleo and SuccessFactors from the apply link.

Frame 48 screen 3 shows both, the Workday card labelled as the variant for
Workday links. The extension (to-do 6) remains the full answer for those
forms. Still awaiting sign-off.

### 18 Dec 2026 — Apply Pack: frame 48 approved; answers module and long-form fields (staging)

Ose approved frame 48. Added on staging:
- `lib/apply/answers.ts`:
  - facts come from the profile only;
  - equal-opportunity questions are never answered;
  - free text is drafted with cited CV lines, which are checked against the CV;
  - no tests yet.
- Migration `20261218130000_apply_profile_long_forms.sql`, applied on
  staging: the Workday-ready fields.

Hand-off for the next session: `docs/NEXT-SESSION-APPLY-PACK.md`. It covers
the routes, UI to frame 48, tests and the open decisions.

### 18 Dec 2026 — Apply Pack: answers tested; a citation bug fixed (staging)

`lib/__tests__/apply-answers.test.ts`, 62 tests, fake drafter, no network:
- classification, and that equal-opportunity questions, facts, contact fields
  and file uploads never reach the model;
- facts come from the profile only; a missing fact is `need`, never a guess;
- an answer whose citations are not in the CV is dropped;
- word limits, de-duplication, the standard set, pasted extra questions.

Found and fixed: `draftWithClaude` ran the dash sanitiser over the cited
lines as well as the prose. A CV line with a dash in it ("2021–2025",
"Manager - Lumen Pay") no longer matched the CV, so the true answer it
supported was dropped. Only the prose is tidied now.

Known, not changed: an answer over its word limit is still shown as ready;
the note gives the count ("180 of 150 words"). The pack UI should flag it.

### 18 Dec 2026 — Apply Pack: pipeline and routes (staging, no UI yet)

Client-orchestrated, like `/tailor`. A pack counts as one tailor because the
page calls the existing `POST /api/tailor`; nothing here duplicates it.
- `POST /api/apply-pack` `{url}` / `{text}` / `{url, text}`: reads the job,
  opens a pack in `building`. The same link within 30 days reopens its pack
  (tracking parameters ignored). An unreadable or blocked link answers 422
  with the reader's message and `fallback: "paste"`.
- `GET /api/apply-pack`: recent packs. `GET /api/apply-pack/[id]`: one pack
  with its tailored CV.
- `POST /api/apply-pack/[id]/answers` `{cv}`: `buildAnswers` with the user's
  profile; the candidate's own edits survive a rebuild.
- `PATCH /api/apply-pack/[id]`: `{tailorHistoryId}` marks the pack `ready`
  and adds one tracker card (`saved`, `pack_id` set); `{answer:{id,text}}`
  marks an answer edited and names the profile field it could be saved to;
  `{failed:true}`.
- `POST /api/apply-pack/[id]/questions` `{text}`: pasted form questions
  (FR-G2), drafted without re-drafting the standard set.
- `POST /api/apply-pack/[id]/applied`: pack and card move to `applied` with
  the date. A card already moved on to interview or offer stays put.
- `GET` / `PUT /api/apply-profile`: only real columns, only the fields sent;
  each fact is stamped when typed or changed.
- Rules live in `lib/apply/pack.ts` (31 tests): link hash, long-form
  detection (Workday, iCIMS, Taleo, SuccessFactors), the CV file name, pasted
  questions, merging, edits, profile cleaning, the tracker card.
- Equal-opportunity answers cannot be stored: the edit route refuses them and
  the profile has no column for them.

Checked against the deployed staging schema (columns, checks, policies), not
mocks. **Not yet exercised signed-in end to end**: that comes with the UI.

Blocked: the Figma connector hit its plan's tool-call limit, so frame 48
could not be read. No UI was built (CLAUDE.md). The shapes of
`education` / `languages` in the profile are provisional until the frame is
readable.

### 18 Dec 2026 — Apply Pack: the page-side build pipeline (staging, still no UI)

Ose: "continue build". Frame 48 is still unreadable (Figma connector over
its plan limit; Claude in Chrome not connected; the in-app browser is not
signed in to Figma), so only design-independent work was done.
- `lib/apply/run.ts` `buildPack`: the four real steps the building screen
  shows (read, tailor, answers, assemble). The tailor and the answers run
  side by side through the existing `/api/tailor`. 12 tests, fake fetcher.
  - A link that can't be read returns the reader's message for the paste box.
  - A finished pack for the same link reopens with no second tailor.
  - Failed answers still give a pack; a failed tailor fails the build and
    marks the pack `failed`.
- `GET /api/apply-pack/base-cv`: the CV last tailored from, for "Change".

### 19 Dec 2026 — Apply Pack: the screens, built to frame 48 (staging)

Ose: "continue with the build". Frame 48 read through the Figma desktop app
(the connector is still over its plan limit).
- `/apply`: paste a link or the description, recent packs, the building
  screen with its four real steps. `/apply/[id]`: the pack, three columns on
  desktop, one on mobile with the CV first.
- Pack: CV preview in the chosen template, PDF (browser print) and Word under
  `Firstname-Lastname-Company-Role`, the "Reads cleanly" parse check (FR-B3),
  answers with their CV lines, needs-you answers counted at the top, paste
  more questions, copy fields and work history read off the CV, the long-form
  card when the apply link is Workday / iCIMS / Taleo / SuccessFactors.
- Apply profile card in Settings; `DELETE /api/apply-profile` (immediate).
- Tracker card: "Ready to apply" and "Applied" states with Open pack.
- An "Apply" link in the header (not drawn in the frame; needed to reach it).
- `lib/apply/cv-facts.ts` (9 tests): roles, copy fields, parse check.

Found by rendering it: the pack screen pulled the Anthropic SDK and node
`crypto` into the browser bundle and the page returned 500. `urlHash` moved to
`lib/apply/url-hash.ts`; the screen no longer imports `answers.ts` values.

Two places differ from the frame, on purpose, for Ose to rule on:
- Building screen says "Keep this page open while it builds", not "You can
  leave this page". The build runs from the page; leaving stops it.
- "Open in editor" and "Prep for interview" go to History; there is no
  per-pack editor or prep page yet.

Measured in a browser with fixture data at 1440 and 375 wide: no horizontal
overflow, Geist throughout, no mono, one column on mobile with the CV first.
**Not verified:** signed-in, against real data, on staging. The PDF button
was not exercised (it opens the print dialog).

### 22 Dec 2026 — Apply Pack: first real pack on staging checked; "Add to profile" saves (staging)

Ose: "continue". One real pack was built on staging on 19 Dec (rows read, no
content): pasted description with its link kept, built in 60 seconds, status
`ready`, tailored CV linked, tracker card `saved` with a match score, two
free answers each citing 3 CV lines, five facts waiting on the empty profile.
So the staging build deployed and the pipeline works end to end with real data.

What that pack showed, fixed:
- "Add to profile" on a missing fact only saved the answer to the pack, then
  asked again. It now saves to the Apply profile in the same step, as the
  frame says. Changing a fact that was already answered still only offers.
- Saving a typed salary to the profile would have cleared the stored salary
  (text sent where min/max is stored). `profilePatch` reads the yearly figures
  as typed; with none ("Negotiable", a day rate) nothing is saved. 3 tests.

Still not verified by me: the screens signed-in (no test credentials in this
checkout), the PDF button.

### 22 Dec 2026 — Results: every tab back in the row, "More" removed (staging)

Ose, while testing the Apply link: "restore the initial layout and display all
the tabs, remove the more and show everything."
- `components/cv-tailor/results-tabs.tsx`: the tab bar shows every tab in its
  original order (Tailored CV, Compare, Cover Letter, Interview Prep, Company,
  Key Changes, Gaps, Follow-ups, ATS Notes). The "More" menu and its code are
  gone. On a narrow screen the row scrolls sideways instead of wrapping, so the
  underline stays under the active tab.
- Measured with fixture data: 1440 wide, 8 tabs on one row, no scrolling,
  underline exactly under the active tab; 375 wide, row scrolls, page does not.

### 23 Dec 2026 — Apply Pack: a job page with no JobPosting data is read from its own text (staging)

Ose: "build the plain-text fallback for other links". `lib/apply/job-reader.ts`:
a page that publishes no usable JobPosting is now read from its own text
(scripts, navigation, header, footer and forms removed; main/article region
preferred), under the same rules as before — public address, robots.txt, never
LinkedIn/Indeed/Glassdoor. Redirects are followed by hand, at most three, each
hop held to those rules. Title and company are not guessed from the page; the
tailor fills them, as for a pasted advert. A page that draws itself in the
browser, a login wall or a PDF still asks for a paste.

**Migration (staging, then prod with the Apply Pack):**
`supabase/migrations/20261222120000_apply_pack_page_text.sql` adds `page_text`
to the `read_source` check. Until it runs the pack is still made and the column
records `jobposting`.
### 23 Dec 2026 — LinkedIn fetch removed; Apply Pack is free

- Ose's calls on open decisions 1 and 2.
- `app/api/scrape-job/route.ts`: the LinkedIn guest-API fetch is gone. LinkedIn
  and lnkd.in links now get a 422 asking for a paste, and are not passed to
  the Jina reader either (that would still be fetching LinkedIn). The Apply
  Pack reader's block list gains lnkd.in.
- Apply Pack is free: no code change needed. Tailoring has no paywall, only
  the shared abuse rate limits; `tailors_used` is a metric, not a quota.
- Test: `lib/__tests__/scrape-job-linkedin.test.ts` (no fetch made for any
  LinkedIn shape; other pages still read). Staging only.

### 27 Dec 2026 — Apply Pack: stated pay, profile-backed copy fields, CV prefill (staging)

Ose: "continue with the build". Frame 48 was re-read against the build: every
drawn screen is built. Three requirements the frame already covers were not:
- **FR-A5 pay.** A job read from JobPosting data carries the pay the advert
  states ("£65–75k", "£450–500 a day") and the pack header shows it. Never an
  estimate; absent when the advert states none. Board APIs and pasted text
  carry none.
- **FR-D1 copy fields.** Phone and LinkedIn use the Apply profile first, then
  the CV. Portfolio is a copy row when the profile has one.
- **FR-F1 prefill.** In the Apply profile, an empty phone or LinkedIn field
  opens prefilled from the CV last tailored; nothing is stored until saved.

Not checked in a browser. Still unbuilt because no frame exists: the
Workday-ready fields in the profile (FR-G1), the profile ask in the first
pack, the 3-day nudge (FR-E3), cover letter on request (FR-C6), the "this
isn't true" flag and the responsibility line, deleting a pack (FR-F5), and
the privacy-policy paragraph.

### 27 Dec 2026 — Apply Pack: frame 49 drawn for the pieces with no design (Figma, for sign-off)

Figma file `AWRRbEOX6rLsltutFDL3zs`, page `2:4`, node `796:2`, to the right of
frame 48. Five screens in frame 48's own styles: the long-form profile fields
(FR-G1), the profile asked once in the first pack (FR-F1), the pack's
responsibility line / "This isn't true" / cover letter / delete (FR-C6, F5),
the tracker's 3-day nudge (FR-E3), and the privacy-policy paragraph.
**Not built; waiting for Ose's sign-off.** The frame was not checked visually:
the Figma connector hit its call limit straight after drawing it.

### 27 Dec 2026 — Apply Pack: frame 49 built (staging)

Frame 49 (Figma node `796:2`) signed off by Ose on 27 Dec and built. No
migration: every column and rule it needs was already on staging (checked).

- **Long-form profile fields (FR-G1):** legal name, address, education,
  languages, skills, sponsorship, 18 or over in the Apply profile; on a
  Workday-style pack they are copy rows.
- **First pack asks the profile once (FR-F1):** phone (from the CV), right to
  work, notice period, salary. Saving fills that pack's waiting facts.
- **On the pack:** "You send this, not Tailr" line; "This isn't true" removes a
  drafted answer and marks it `flagged` on the pack (target zero); cover letter
  on request, saved to the tailoring run (FR-C6); "Delete this pack" (FR-F5).
- **Tracker (FR-E3):** from day 3 a ready pack's card asks once; "Not applying"
  archives the pack and leaves a plain saved card.
- **Privacy policy:** Apply profile and Apply Packs paragraph, in section 3.

Checked: type check clean; 2627 tests pass (6 known `email-environment-guard`
failures); new screens rendered locally with made-up data at desktop and 375px
(Geist, no mono, no sideways scroll). **Not checked signed in on staging.**
