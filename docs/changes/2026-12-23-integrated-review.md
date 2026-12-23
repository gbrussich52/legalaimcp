# Integrated review of PRs 56, 64, 66, 67, 72, 75 and the SEO branch (2026-12-23)

Claude Opus 5.5, 2026-12-23. Branch `blitz/2026-12-23-integrated`, off origin/main 855b75e.

## Fixes on top of the merged PRs

- **PR 66, `lib/submit-spam.ts`**: a timing fault (bad token or a fill under 4 s) used to mark a submission spam even
  with strong legal words. Spam is stored as `rejected`, raises no alert, and the sender sees success, so a real tool was
  lost with no trace while the site promises a reply in 48 hours. A bad token can be our fault (key rotation, skew). Now
  a timing fault is spam only when no legal use is named; otherwise `suspect` (pending, with a note).
- **PR 66, `app/submit/actions.ts`**: if the classifier throws, the row is saved as pending with a note (it used to throw
  out of the action). The insert uses the service key when set, so the anon policy can be narrowed.
- **PR 66, anon insert gap**: live policy `"Public can submit"` is `FOR INSERT TO public WITH CHECK (true)`. Proposed
  fix, not applied: `supabase/proposed/20261223_submissions_anon_insert_pending_only.sql`. `scripts/curate.mjs` now
  prefers the service key so it keeps working after that migration.
- **PR 72, `scripts/weekly/run.sh`**: `SOURCES_PUBLISH` defaulted to `pr`, so the weekly launchd job would push a
  branch and open a draft PR once main was checked out. Default is now `report` (dry run). The worktree-failure
  fallback also went to `off`, which wrote to the live checkout; it now goes to `report`. Test: `scripts/weekly/run-gate.test.mjs`.
- **PR 67, `lib/blog.ts`**: "(separate subscription)" read as if Batch Analysis cost extra; no Gavel page says so.
  Now: Gavel sells Gavel Exec as a separate subscription from its document automation (per `/exec-pricing`).
- **SEO branch**: `/workflow-assessment` Service named LegalAIMCP as provider; the page says "Delivered by NYClaw".
  `areaServed: 'US'` was on no page; removed. `/servers` CollectionPage description now reuses the page's meta description.
