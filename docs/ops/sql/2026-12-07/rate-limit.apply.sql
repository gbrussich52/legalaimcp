-- classification: PUBLIC
-- Claude Sonnet 5.5, 2026-12-07 (audit item 4): shared hourly limit for /submit. UNAPPLIED. Additive only: one new table and one
-- new function in schema legalaimcp; nothing existing is changed. RLS on, no policies: anon and authenticated cannot read or
-- write. Only service_role may call the function, the same way as legalaimcp.submit_pilot_request.
-- The key is the keyed daily hash the app already builds (pilotSourceKey); no address is stored.
-- APPLY: ends in commit. Run the dry run first. Then set SUBMIT_RATE_LIMIT_SHARED=on in the Vercel project and redeploy.
begin;

create table if not exists legalaimcp.submit_rate_hits (
  id bigint generated always as identity primary key,
  source_hash char(64) not null check (source_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);
create index if not exists submit_rate_hits_source_created_idx on legalaimcp.submit_rate_hits (source_hash, created_at);
create index if not exists submit_rate_hits_created_idx on legalaimcp.submit_rate_hits (created_at);

-- Existing schema default grants are broad; remove them explicitly, as the pilot table did.
revoke all on table legalaimcp.submit_rate_hits from public, anon, authenticated, service_role;
grant select, insert, delete on table legalaimcp.submit_rate_hits to service_role;
alter table legalaimcp.submit_rate_hits enable row level security;
-- No policies: no public access.

create or replace function legalaimcp.allow_submission(p_source_hash text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security invoker
set search_path = pg_catalog
as $$
declare
  used integer;
begin
  if p_source_hash is null or p_source_hash !~ '^[a-f0-9]{64}$'
     or p_limit is null or p_limit not between 1 and 100
     or p_window_seconds is null or p_window_seconds not between 1 and 86400 then
    return false;
  end if;
  -- One lock per key, so two requests from one source cannot both read "4 of 5" and both insert.
  perform pg_advisory_xact_lock(hashtextextended('submit-rate:' || p_source_hash, 0));
  -- Keep the table small: rows older than a day are never read.
  delete from legalaimcp.submit_rate_hits where created_at < now() - interval '1 day';
  select count(*) into used from legalaimcp.submit_rate_hits
    where source_hash = p_source_hash and created_at >= now() - make_interval(secs => p_window_seconds);
  if used >= p_limit then
    return false;
  end if;
  insert into legalaimcp.submit_rate_hits (source_hash) values (p_source_hash);
  return true;
end;
$$;
revoke all on function legalaimcp.allow_submission(text, integer, integer) from public, anon, authenticated, service_role;
grant execute on function legalaimcp.allow_submission(text, integer, integer) to service_role;

commit;
