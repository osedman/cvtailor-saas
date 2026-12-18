-- Apply Pack, step 1 of 3 (PRD 17 Dec 2026, claude.ai/artifact/WCWMo8vNK63eLSXFsNvdm9).
--
-- apply_profiles — the facts employers ask for, exactly as the candidate typed
--   them (FR-C2, FR-F1–F4). One row per user. Nothing here is inferred; a pack
--   that needs a fact the profile lacks shows "Add to profile", never a guess.
--   Diversity / equal-opportunity answers are never stored (FR-C4).
--
-- apply_packs — one pack per job link per user (FR-A6: the same link within
--   30 days reopens it; enforced in code, url_hash indexed here). The job as
--   read, the questions, the drafted answers with their sources, and links to
--   the tailored CV and the tracker card.
--
-- job_tracker gains pack_id and applied_at, so "I've applied" stamps a date.
--
-- Row security as job_tracker: each user reads and writes only their own rows.
-- Deleting the user deletes both (FR-F5). Idempotent: safe to re-run.

create table if not exists public.apply_profiles (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  phone          text not null default '',
  links          jsonb not null default '{}'::jsonb,
  right_to_work  jsonb not null default '{}'::jsonb,
  notice_period  text not null default '',
  salary         jsonb not null default '{}'::jsonb,
  relocate       text not null default '',
  confirmed_at   jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.apply_packs (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  job_url            text,
  url_hash           text,
  read_source        text not null check (read_source in ('board_api', 'jobposting', 'pasted')),
  job                jsonb not null default '{}'::jsonb,
  questions          jsonb not null default '[]'::jsonb,
  answers            jsonb not null default '[]'::jsonb,
  tailor_history_id  uuid references public.tailor_history(id) on delete set null,
  tracker_id         uuid references public.job_tracker(id) on delete set null,
  status             text not null default 'building'
                       check (status in ('building', 'ready', 'failed', 'applied', 'archived')),
  error              text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  applied_at         timestamptz
);
create index if not exists apply_packs_user_url_idx on public.apply_packs (user_id, url_hash, created_at desc);

alter table public.job_tracker
  add column if not exists pack_id    uuid references public.apply_packs(id) on delete set null,
  add column if not exists applied_at timestamptz;

alter table public.apply_profiles enable row level security;
alter table public.apply_packs enable row level security;
revoke all on public.apply_profiles from anon;
revoke all on public.apply_packs from anon;

drop policy if exists "Users manage own apply profile" on public.apply_profiles;
create policy "Users manage own apply profile" on public.apply_profiles
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own apply packs" on public.apply_packs;
create policy "Users manage own apply packs" on public.apply_packs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
