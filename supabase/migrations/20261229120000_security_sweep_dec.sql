-- Security sweep, 29 Dec 2026 — two holes found live in BOTH projects.
--
-- 1. agency.candidates was writable by any signed-in recruiter straight
--    through PostgREST. The table-wide INSERT/UPDATE grant plus the
--    owner/recruiter policies let a recruiter set represent_status /
--    represent_answered_at (the candidate's own "yes, put me forward"),
--    email, retention_expires_at and erasure fields with their own login, and
--    no audit row was written. Every candidate write in the app already goes
--    through the service role after an ownership check (ingest.ts was the last
--    user-scoped insert and moves in the same change), so the browser role
--    keeps SELECT only.
--
-- 2. public.guard_recommendation_state() regressed to SECURITY DEFINER.
--    Migration 20260815140000 fixed exactly this; 20260905120000 and
--    20260906090000 re-created the function from the older text and put the
--    hole back. Inside a definer function current_user is the OWNER, so
--    "current_user not in ('service_role','postgres')" is always false and the
--    exception never fires: a consumer could mark their own recommendation
--    'invited' or 'applied'. As an INVOKER function current_user is the real
--    caller: authenticated is refused, the service role and definer RPCs
--    (apply_matched_recommendation) still pass.
--
-- ORDER MATTERS, and it is the reverse of the usual rule. Idempotent.
--
--   Part 2 (the guard) is safe at any time. It was run by hand in
--   tailr-staging and in production on 29 Dec 2026.
--
--   Part 1 (candidates) must run AFTER the code in this commit is deployed
--   to that environment. The code before it inserts candidates with the
--   recruiter's own login, so revoking first breaks adding a CV. The new
--   code works with or without the revoke.

-- ── 1. candidates: read-only for the browser role ─────────────────────────
revoke insert, update, delete on agency.candidates from authenticated;
revoke insert, update, delete on agency.candidates from anon;
drop policy if exists "candidates_insert" on agency.candidates;
drop policy if exists "candidates_update" on agency.candidates;

-- ── 2. the state guard runs as its caller ─────────────────────────────────
alter function public.guard_recommendation_state() security invoker;

-- ── verify (each row must read as stated) ─────────────────────────────────
--   select has_table_privilege('authenticated','agency.candidates','INSERT') as ins,   -- false
--          has_table_privilege('authenticated','agency.candidates','UPDATE') as upd,   -- false
--          has_table_privilege('authenticated','agency.candidates','SELECT') as sel,   -- true
--          has_table_privilege('service_role','agency.candidates','UPDATE')  as svc,   -- true
--          (select prosecdef from pg_proc
--            where oid = 'public.guard_recommendation_state()'::regprocedure) as definer; -- false
