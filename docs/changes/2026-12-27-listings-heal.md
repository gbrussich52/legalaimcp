# Listings heal, 2026-12-27

Claude Sonnet 5.5, 2026-12-27. Prepared by `scripts/loops/legalaimcp-listings/heal.py` (branch `strict/heal-2026-12-27`). Not pushed, not merged, not applied to the database.

Why: a vendor changed its own page, so the quote that backs the listing is no longer on it. The listing text was edited to say only what the page says today. A script checked each edit (verbatim quotes, numbers, names, length, banned words) and a second model read the page and the new text.

Prior behavior: the audit flagged the listing every day until someone fixed it by hand.


## motyv (rewrite)

- Field: `pricing_details`
- Old text: The vendor offers a 14-day free trial without a card, then paid plans listed on its price page.
- New text: The vendor offers a 7-day free trial without a card, then paid plans listed on its price page.
- URL: https://motyv.ai/mcp-dlya-yurystiv/
  - Old quote: 14 днів безкоштовно · без картки · підключення за 3 хвилини
  - New quote: 7 днів безкоштовно, без картки.
- URL: https://motyv.ai/oferta/
  - Old quote: Новий Користувач отримує безкоштовний доступ на 14 днів без введення даних картки
  - New quote: Новий Користувач отримує безкоштовний доступ на 7 днів (Користувачі, чий пробний період почався до 15 грудня 2026 року, — на 14 днів) без введення даних картки
- Fingerprint: 4a03832958ca to dc9547a4acb0

## Order of operations (owner)

1. Read `guards_read.sql` (every guard 1). 2. Dry run `apply.rollback.sql`, then `apply.sql`, then `readback.sql` (ok = true). 3. Merge and deploy this branch. 4. On any failure after apply, run `rollback.sql`.
