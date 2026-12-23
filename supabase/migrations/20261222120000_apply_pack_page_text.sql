-- Apply Pack: a job page with no JobPosting data can be read from its own
-- text (22 Dec 2026). Record that honestly in read_source.
alter table public.apply_packs drop constraint if exists apply_packs_read_source_check;
alter table public.apply_packs add constraint apply_packs_read_source_check
  check (read_source in ('board_api', 'jobposting', 'page_text', 'pasted'));
