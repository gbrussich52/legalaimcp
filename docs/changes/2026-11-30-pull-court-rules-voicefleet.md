# Court Rules and VoiceFleet pulled (2026-11-30)

Claude Sonnet 5.5, 2026-11-30: prepared in the repo; the database change waits on the owner's yes.

## What changed

- `lib/catalog-reviews.json`: the review records for `court-rules` and `voicefleet` are removed. Both slugs are added to `blocked_slugs`, in sorted order.
- `lib/catalog-realness.json`: the realness records for both slugs are removed.
- `lib/supabase.ts`: `CATALOG_CACHE_REVISION` was `2026-11-27-intake-3`; now `2026-11-30-pull-1`, so cached catalog reads refresh on deploy.
- The database rows are kept. They are set to `status = 'rejected'`, the same change `scripts/curate.mjs` makes for a pulled listing. That step is separate from this change.

## Prior state

Both listings were published after the 2026-11-22 intake, each with an approved review record and a realness record.

## Why

We could not find the operator of either listing in any company register. For "Court Rules Inc." we searched Delaware, New York and Florida. For "VoiceFleet" we searched the Ireland CRO and UK Companies House. We asked each vendor on 2026-11-23 which company runs it. Neither answered by 2026-11-30. A last check of the vendors' own pages on 2026-11-30 still named no registered entity. Without a named operator we cannot confirm who stands behind the listing, so we do not list it.

## Precedent

This follows the BAILII pull in `docs/changes/2026-11-24-followup.md` ("BAILII MCP Server pulled" and "BAILII record moved to the quarantine list"). BAILII's review and realness records were first kept, which made `npm run build` fail, because the post-build check expects a page for every review record. They were then removed and the slug was quarantined. We did the second step at once.

## Other references

No other page, guide, comparison, sitemap list or internal link in `app/`, `lib/`, `content/`, `scripts/` or `public/` names these slugs. `lib/mcp-endpoint.test.ts` holds two vendor URLs as plain parser fixtures. It does not read the catalog, so it is unchanged.

## Order of work

1. Merge this change.
2. Set both rows to `status = 'rejected'` in the database.
3. Build and deploy. The post-build check passes only after step 2.

## How to undo

1. Remove both slugs from `blocked_slugs` and restore the review and realness records from git history (the commit before this one).
2. Set the rows back to `status = 'published'`. This needs a fresh ledger row. A copy of both ledger rows is kept in the ops folder.
3. Bump `CATALOG_CACHE_REVISION` again.
