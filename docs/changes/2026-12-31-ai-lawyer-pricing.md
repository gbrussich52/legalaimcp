# AI Lawyer: price text and fresh quotes

Claude Fable 5.2, 2026-12-31.

## What changed

- `lib/catalog-reviews.json`, record `ai-lawyer`, field `pricing_details`. New text: "Free plan with a limited number of requests. Pro costs $27 a week, $79 a month or $379 a year in US dollars, or the same figures in euros in Europe. The 7-day Pro trial needs a credit card. The connector needs Pro. Prices read on the vendor's site on December 31, 2026."
- Same record, `sources`: the quote "Prices are shown in the app before you subscribe." is replaced by four quotes from the vendor's plans page (below). The three other quotes stay. All three source pages were read again and their fingerprints recomputed with the gate's own function. `reviewed_at` is now 2026-12-31. `listing_sha256` is recomputed.
- `lib/supabase.ts`: `CATALOG_CACHE_REVISION` stepped to `2026-12-31-heal-1` so cached catalog reads pick up the changed row.
- The same text was applied to the live row in `legalaimcp.listings` and to the ledger row in `legalaimcp.catalog_reviews` before this build.

## What the prior text was doing

It said "Free plan with a limited number of requests. Pro plan billed weekly, monthly or yearly; the connector needs Pro. The vendor says prices are shown in the app before you subscribe." That was true on 2026-12-21, when the vendor's plans page gave no figures.

## Why

The vendor now publishes its prices. The old quote is no longer on the plans page, so the listing rested on a sentence the vendor had removed, and the daily fixer had the listing on its waiting list. The owner asked for the fix on 2026-12-31.

## Quotes (vendor pages read 2026-12-31)

`https://ailawyer.pro/docs/plans`:
- "A limited number of requests after you sign up"
- "AI Lawyer Pro costs $27/week, $79/month or $379/year."
- "In Europe the prices are €27/week, €79/month or €379/year."
- "Start a 7-day free trial of Pro with a credit card."

`https://ailawyer.pro/pricing` (read, not recorded as a source) shows the same figures and says "Web prices are in euros in Europe and US dollars elsewhere."

Unchanged: `https://ailawyer.pro/about` "a software company registered in Poland"; `https://ailawyer.pro/docs/use-ai-lawyer-in-claude-and-chatgpt` "https://mcp.ailawyer.pro/mcp" and "Every other action needs the plan."

## Checks

- The description was read again against the three pages. Every sentence still holds. No other field changed.
- Gate helper `--check` on the changed record: ok, no problems. A second read of the three pages with Node's fetch gave the same fingerprints and found all seven quotes.
- We did not test the connector, start a trial or check a price at checkout.
- Undo: `rollback.sql` in the fixer's `out/sql/legalaimcp-heal-2026-12-31-ai-lawyer-pricing/` folder restores the old text and fingerprint.
