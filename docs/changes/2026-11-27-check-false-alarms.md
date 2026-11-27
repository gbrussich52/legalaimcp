# Check false alarms: 2026-11-27

Claude Sonnet 5.5, 2026-11-27. Why: the daily listings run raised three false alarms. No publish gate was loosened outside these three.

## A. Link check: live MCP servers called unreachable

- Changed: `probe()` and `classify()` moved from `scripts/curate.mjs` to `scripts/link-probe.mjs`, so tests can import them. `classify` now returns "alive" for HTTP 400 and 405. A timeout is retried once. `curate.mjs verify` logs each such link as "reachable, refuses a plain GET" with its status.
- Before: 400 and 405 were "dead". A timeout counted at once. 401, 403 and 429 were "bot-blocked" and still are.
- Why: an MCP address answers a plain GET with 400 or 405 because it wants a POST. Three failed weekly runs unpublish a listing, so a wrong "dead" is costly.
- Still dead: 404, 410, 5xx, DNS or connection errors, and a timeout that repeats.
- Note: the rule applies to every probed link (site and MCP address), not only MCP paths.
- Tests: `lib/link-probe.test.ts`.

## B. Source audit: page changed but quote still there

- Changed: `assertCatalogReview` in `lib/catalog-review.ts` takes an optional `onSourceDrift` callback. Only the audit passes it. When the whole-page hash differs, it checks the recorded quote with the same `normalize()` as before. Quote present: the source passes and the callback records slug and URL. Quote gone: it fails with the old message plus `Missing quote: "..."`.
- Before: any hash difference failed with "primary source changed; review it again."
- Why: the hash covers the whole page, so any vendor edit tripped it (28 of 31 in three weeks).
- Unchanged: with no callback (admission, publication) the rule is the old strict one. A source with `show: false` stays strict. A source with no usable quote still fails.
- The audit report gains `drift` (list of slug and URL) and prints one plain line, "Page changed, quotes intact". It does not fail.
- Tests: `lib/catalog-review.test.ts` (source drift block), `lib/catalog-sensor.test.ts`.

## C. Source audit: request budget

- Changed: `auditPublishedCatalog` in `scripts/import-reviewed-catalog.mjs`. Budget is 5 requests per listing, hard ceiling 400. The quote check reuses the page already fetched, so it adds no request. When the ceiling is hit, the affected listings go to `notChecked`, not `findings`. The run prints "NOT CHECKED (not failed)", sets `ok: false` and `errorCode: AUDIT_INCOMPLETE`. `checked` counts only listings actually checked.
- Before: a fixed cap of 100 distinct URLs. The 101st threw, and the listing was reported as failing.
- Real counts on 2026-11-27: 71 listings, 191 recorded sources, 165 distinct URLs. Budget 355, ceiling 400.
- Not changed: the 100-listing read guard and the 4-way concurrency. There is no per-host limit in this code to keep.
- Tests: `lib/catalog-sensor.test.ts` (request budget block).
