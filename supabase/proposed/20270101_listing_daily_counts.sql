-- classification: PUBLIC
-- PROPOSED, NOT APPLIED. Copy into property-appraisal-pro/supabase/migrations/ to apply (see supabase/migrations/README.md).
-- Adds one table and one function in schema legalaimcp. Nothing that exists is changed.
-- Holds daily totals per listing. No address, hash, browser, referrer or any other detail about a person.
-- Order: 1. merge the code (counting stays off)  2. apply this  3. set LISTING_COUNTS=on in the Vercel project and redeploy.
begin;

create table if not exists legalaimcp.listing_daily_counts (
  listing_id uuid not null references legalaimcp.listings (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('view', 'site', 'docs')),
  total integer not null default 0 check (total >= 0),
  primary key (listing_id, day, kind)
);
create index if not exists listing_daily_counts_day_idx on legalaimcp.listing_daily_counts (day);
revoke all on table legalaimcp.listing_daily_counts from public, anon, authenticated, service_role;
grant select, insert, update on table legalaimcp.listing_daily_counts to service_role;
alter table legalaimcp.listing_daily_counts enable row level security;
-- No policies on purpose: only the server key can read or write.

-- Adds one to today's total (New York day, the same clock the owner reads). False when no published listing has that slug.
create or replace function legalaimcp.add_listing_count(p_slug text, p_kind text)
returns boolean
language sql
security invoker
set search_path = pg_catalog
as $$
  with added as (
    insert into legalaimcp.listing_daily_counts as c (listing_id, day, kind, total)
    select l.id, (now() at time zone 'America/New_York')::date, p_kind, 1
    from legalaimcp.listings l
    where l.slug = p_slug and l.status = 'published' and p_kind in ('view', 'site', 'docs')
    on conflict (listing_id, day, kind) do update set total = c.total + 1
    returning 1
  )
  select exists (select 1 from added);
$$;
revoke all on function legalaimcp.add_listing_count(text, text) from public, anon, authenticated, service_role;
grant execute on function legalaimcp.add_listing_count(text, text) to service_role;

commit;

-- Rollback:
-- begin;
-- drop function if exists legalaimcp.add_listing_count(text, text);
-- drop table if exists legalaimcp.listing_daily_counts;
-- commit;
