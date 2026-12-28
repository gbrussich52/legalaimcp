# Jurisprudencias.ai pricing line in English

Claude Fable 5.2, 2026-12-28.

## What changed

- `lib/catalog-reviews.json`, record `jurisprudnciasai`, field `pricing_details`: "Free plan: R$ 0, 3 buscas por dia." is now "Free plan: R$ 0, 3 searches a day." The record's `listing_sha256` is recomputed with the gate's own function. Sources and quotes are unchanged.
- `lib/supabase.ts`: `CATALOG_CACHE_REVISION` stepped to `2026-12-28-fix-1` so cached catalog reads pick up the changed row.
- The same change was applied to the live row in `legalaimcp.listings` and to the ledger row in `legalaimcp.catalog_reviews` before this build.

## What the prior text was doing

The pricing line copied three Portuguese words from the vendor's quote ("3 buscas por dia.") into an English page. The description on the same listing already said "a free plan with 3 searches a day".

## Why

Listing text is English. The vendor's home page still shows the free plan at R$ 0 with "3 buscas por dia", the monthly plan at R$ 59,90 and the yearly plan at R$ 599,00 (read 2026-12-28), so only the language changed, not a fact. The owner's standing rule of 2026-12-27 covers a wrong-language fix without a separate yes.

## Checks

- A scan of all 86 approved listings on 2026-12-28 for foreign words and for words outside the system word list found this one line and no other.
- Gate helper `--check` on the changed record: ok, no problems.
- Undo: `rollback.sql` in the fixer's `out/sql/legalaimcp-heal-2026-12-28-jurisprudencias-pricing-english/` folder restores the old text and fingerprint.
