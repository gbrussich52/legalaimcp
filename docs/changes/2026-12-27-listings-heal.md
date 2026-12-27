# Listings heal, 2026-12-27

Claude Sonnet 5.5, 2026-12-27. Prepared by `scripts/loops/legalaimcp-listings/heal.py` (branch `strict/heal-2026-12-27-4`). Not pushed, not merged, not applied to the database.

Why: a vendor changed its own page, so the quote that backs the listing is no longer on it. The listing text was edited to say only what the page says today. A script checked each edit (verbatim quotes, numbers, names, length, banned words) and a second model read the page and the new text.

Prior behavior: the audit flagged the listing every day until someone fixed it by hand.


## virtis (rewrite)

- Field: `description`
- Old text: Virtis searches in more than 3.3 million Argentine rulings. Each citation takes you to the highlighted passage in the original ruling. The Service consists of a search and research tool assisted by artificial intelligence, designed for legal professionals and law students in the Argentine Republic. We did not test the product.
- New text: Virtis searches in more than 3.3 million Argentine rulings and le entrega cada uno con su enlace, para que lo abras y lo verifiques. The Service consists of a search and research tool assisted by artificial intelligence, designed for legal professionals and law students in the Argentine Republic. We did not test the product.
- URL: https://virtis.app/
  - Old quote: Virtis busca en más de 3,3 millones de fallos argentinos y cada cita te lleva al pasaje resaltado en el fallo original.
  - New quote: Virtis busca entre más de 3,3 millones de fallos argentinos y le entrega cada uno con su enlace, para que lo abras y lo verifiques.
- Fingerprint: b62aa27bd475 to 7765f139054f

## Order of operations (owner)

1. Read `guards_read.sql` (every guard 1). 2. Dry run `apply.rollback.sql`, then `apply.sql`, then `readback.sql` (ok = true). 3. Merge and deploy this branch. 4. On any failure after apply, run `rollback.sql`.
