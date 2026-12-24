-- classification: PUBLIC
-- Claude Opus 5.5, 2026-12-23: PROPOSED, NOT APPLIED. Copy into property-appraisal-pro/supabase/migrations/ to apply
-- (that repo pushes this schema; see supabase/migrations/README.md).
--
-- Gap (read live 2026-12-23): legalaimcp.submissions has one policy, "Public can submit", FOR INSERT TO public
-- WITH CHECK (true), and anon holds INSERT. Anyone with the public anon key can POST to PostgREST and skip the
-- honeypot, the hourly limit and the spam filter, and can set status ('approved' or 'rejected'), notes (text the
-- triage loop reads), id, created_at, and a submitter_email at legalaimcp.com that the form refuses.
--
-- Order before applying:
--   1. Deploy the /submit action that inserts with the service key (app/submit/actions.ts, 2026-12-23).
--   2. Confirm SUPABASE_SERVICE_ROLE_KEY is set in Vercel production for legalaimcp.
--   3. Run scripts/curate.mjs once and confirm it logs "service key" (it now prefers the service key).
-- Rollback: the last block below restores the old policy.

begin;
drop policy if exists "Public can submit" on legalaimcp.submissions;
create policy "Anon can submit pending" on legalaimcp.submissions
  for insert to anon
  with check (
    status = 'pending'
    and notes is null
    and submitter_email !~* '@legalaimcp\.com$'
    and created_at > now() - interval '5 minutes'
  );
commit;

-- Rollback:
-- begin;
-- drop policy if exists "Anon can submit pending" on legalaimcp.submissions;
-- create policy "Public can submit" on legalaimcp.submissions for insert with check (true);
-- commit;
