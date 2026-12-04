# Concord link without www, 2026-12-03

Claude Sonnet 5.5, 2026-12-03. Prepared, not shipped: nothing is pushed, merged, deployed or applied to the database. The owner approved the change. The director runs the production SQL.

Slug: `concord-contract-intelligence`. Row id `547967bf-febc-404e-bb3d-75507c772488`, schema `legalaimcp`, table `listings`.

## What changed

| Field | Before | After |
| --- | --- | --- |
| external_url | https://www.concord.app/ | https://concord.app/ |
| creator_url | https://www.concord.app/ | https://concord.app/ |

Why: `https://www.concord.app/` answers a 301 to `https://concord.app/` (checked 2026-12-03: 301, then 200). Ahrefs flags the redirect. No other word of the listing changes.

## Review record (`lib/catalog-reviews.json`)

- `claims.external_url` and `claims.creator_url` are now `https://concord.app/`.
- `listing_sha256`: `6fde1ef08ee4...` to `b299aa77f2b4...`. Full values: old `6fde1ef08ee4ff097eda6a05a20ca3806bf9ddb6295bbaba88ad0ccd96aee1e6`, new `b299aa77f2b408a7285f4c5b72ce0ccc6fbeddb2855dfca552a24429f6132d91`. Computed with the real `catalogFingerprint`, loaded the way `scripts/import-reviewed-catalog.mjs` loads it.
- `reviewed_at` stays 2026-12-02 and the reviewer and sources stay as they were. The five sources already use `concord.app`. The strict gate (`assertCatalogReview`, no drift tolerance) passed on the new claims against the live pages on 2026-12-03, so nothing in the evidence moved.

## Realness record (`lib/catalog-realness.json`)

The scripts take the host for the site and resolver checks from `external_url`, so two checks named the old host. Both now name `concord.app`, with what was seen on 2026-12-03:

- `site`: only `how_to_repeat` changed, to `curl ... https://concord.app/`. Seen: `200 https://concord.app/`. The observed text ("answered HTTP 200 at concord.app") was already true.
- `security_resolver`: the plain and security resolvers (Cloudflare DNS over HTTPS) each returned four A records for `concord.app`, Status 0. The text and the repeat commands now name `concord.app`.
- `domain_age`, `mail`, `mcp_endpoint`, `registry`, `level` and `reasons` are untouched. `checked_at` and `generated_at` stay 2026-12-02 because those checks were not run again.

## Code

- `lib/supabase.ts`: `CATALOG_CACHE_REVISION` from `2026-12-02-concord-1` to `2026-12-03-concord-url-1`, with an attribution comment, so cached catalog reads refresh once the row is changed (public reads cache for 300 seconds).

## Database step

See the report from the director's session. Order: ledger row in `legalaimcp.catalog_reviews` first (the publication trigger `catalog_publication_guard` compares the listing claims with the ledger claims), then the listing row. One transaction, each UPDATE guarded to exactly one row.
