# Listing refresh A, 2026-12-28

Claude Sonnet 5.5, 2026-12-28. Hand-prepared with the listings fixer's own helpers. Not pushed, not applied to the database.

Why: the vendors' own pages changed, so the quotes recorded for six listings are no longer on them and the daily source audit fails. The loop's fixer did not ship a fix. Every new sentence is backed by a verbatim quote from a page fetched on 2026-12-28. Where a page is not in English the quote stays in its language and the sentence says only what the quote says.

Prior behavior: `lib/catalog-reviews.json` held the old quotes; the listing text repeated facts the pages no longer state (prices, counts, plan names, an operator form).

## abstria (description, sources, operator note)
- Terms of service no longer say "doing business as Abstria". Now: "Abstria is a product of CAMARC LLC." Description now says "made by CAMARC LLC, an Illinois company." Operator note reworded to match. `creator_name` still reads "CAMARC LLC (dba Abstria)"; it is not an editable field here and is left for the owner.

## ailex-v2 (sources only, no text change)
- The pricing quote was reworded. The listing line (JPY 13,200 per seat per month including tax; free for 30 days) is unchanged and now backed by two quotes: 「1席 月額13,200円 （税込）」 and 「登録から30日間は無料で、自動課金はありません。」

## cortex-ius (description, sources)
- MCP sentence, sources sentence and Cassation sentence follow the new wording on the vendor page. The sentence that gave the connector address is cut: the address now sits only in a hidden tab panel on the page, which the audit does not read. `mcp_repo_url` is unchanged.
- Added two price quotes so the price sentence is backed.

## leela (description, pricing_details, sources)
- The about page now redirects to the home page, so "US corporation with founders based in India" is cut; the New York mailing address stays, backed by the terms page.
- "A desktop app" becomes "you can also work with her in the app" (the page no longer says desktop).
- Price changed: the per-seat figures are gone. Now one fixed fee a month for up to 5 users, with a quote by booking a call; 14 day trial, no card.
- `creator_url` still points at /about, which now redirects to the home page. Left for the owner.

## merit-ukrainian-law-registers (description, pricing_details, sources)
- Counts: 55 sources and 134 tools became 69 and 188. The list of source kinds is cut to what the new quotes back. The read-only sentence follows the new FAQ wording; the sign-in clause is dropped (no row left under the 8-row cap).
- Pricing: 7 day trial for 1 UAH, then 790 UAH every 4 weeks on the Individual plan; launch price wording and the 990 UAH price from 1 January 2027 follow the new tariff text.

## postalform (pricing_details, sources)
- Colour price ($3.80) is gone from the page. Now: $3.40 by First-Class Mail or $11.40 by USPS Certified Mail, printing, envelope and postage included, and the exact total before payment. The final demand letter quote was reworded.

## Order of operations (owner)
1. Read `guards_read.sql` (every guard 1). 2. Dry run `apply.rollback.sql`, then `apply.sql`, then `readback.sql` (ok = true). 3. Merge and deploy. 4. On failure after apply, run `rollback.sql`.
The SQL pack is in scripts/loops/legalaimcp-listings/out/sql/legalaimcp-heal-2026-12-28-refresh-a/ in the main checkout, not in this branch.
Abstria: the live ledger fingerprint (c3fa37ce...) differs from the one in the file before this change (266822e0...). The SQL guards on the live value.
`CATALOG_CACHE_REVISION` in `lib/supabase.ts` is not changed here; step it when this ships.
