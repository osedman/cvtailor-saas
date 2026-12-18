-- Apply Pack: the "Workday-ready" fields (PRD FR-G1, 18 Dec 2026).
--
-- Long forms behind a sign-in (Workday, iCIMS, Taleo, SuccessFactors) ask the
-- same core questions every time. These hold the candidate's own answers,
-- typed once, so the pack can show them in the form's page order. Facts only:
-- nothing here is inferred, and voluntary disclosures are never stored.
--
-- Idempotent: safe to re-run.

alter table public.apply_profiles
  add column if not exists legal_name          text  not null default '',
  add column if not exists address             text  not null default '',
  add column if not exists education           jsonb not null default '[]'::jsonb,
  add column if not exists languages           jsonb not null default '[]'::jsonb,
  add column if not exists skills              jsonb not null default '[]'::jsonb,
  add column if not exists sponsorship         text  not null default '',
  add column if not exists over_18             text  not null default '',
  add column if not exists previously_employed text  not null default '',
  add column if not exists heard_from          text  not null default '';
