-- Tailr — admin Overview: integration status and integration settings
-- (4 Dec 2026).
--
-- 1. public.admin_settings accepts three more keys. They hold NON-SECRET
--    settings for an integration, editable from the Integrations tab. An API
--    key is never stored here: keys stay in the environment.
--      config.youtube          {"queries": [...], "channelIds": [...]}
--      config.microsoft_learn  {"maxRecords": 5000}
--      config.course_region    {"region": "GB"}
--    A missing row means "use the environment / the built-in default", exactly
--    as before this migration. Still written only by admin_set_setting(),
--    which logs the change.
--
-- 2. public.integration_status — one row per integration, holding when it
--    last worked and when it last failed. Written by the server at the moment
--    an integration is really used (an email sent, a job-market lookup) and
--    by the "Test now" button. This is what lets the admin area say "working"
--    from evidence rather than from "a key is present".
--    Short error words only. Never an address, a name or any content.
--
-- RLS on, no policies, browser roles revoked. Requires
-- 20261119120000_admin_config.sql. Idempotent. Run on tailr-staging, then
-- production, BEFORE deploying the code. The code tolerates both being
-- absent: settings fall back to the environment and status reads "no record".

alter table public.admin_settings drop constraint if exists admin_settings_key_check;
alter table public.admin_settings add constraint admin_settings_key_check
  check (key in ('kill.market_insights', 'kill.course_sources',
                 'kill.course_youtube', 'kill.course_microsoft_learn',
                 'email.staging_allowlist',
                 'config.youtube', 'config.microsoft_learn', 'config.course_region'));

create table if not exists public.integration_status (
  key           text primary key
                  check (key in ('database', 'ai', 'email', 'job_market',
                                 'youtube', 'microsoft_learn',
                                 'google_calendar', 'microsoft_calendar')),
  last_ok_at    timestamptz,
  last_fail_at  timestamptz,
  -- A short reason for the last failure, e.g. "quota used up", "key refused".
  last_error    text check (last_error is null or length(last_error) <= 160),
  -- 'use' = a real request the product made; 'test' = the Test now button.
  last_source   text not null default 'use' check (last_source in ('use', 'test')),
  updated_at    timestamptz not null default now()
);

alter table public.integration_status enable row level security;
revoke all on public.integration_status from anon, authenticated, service_role;
grant select, insert, update on public.integration_status to service_role;
