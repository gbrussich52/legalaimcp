# Virtis description back to English, 2026-12-27

Claude Fable 5.2, 2026-12-27.

What changed: one clause of the Virtis description in `lib/catalog-reviews.json`, the listing fingerprint that goes with it, and the catalog cache revision in `lib/supabase.ts`.

- Old text: "Virtis searches in more than 3.3 million Argentine rulings and le entrega cada uno con su enlace, para que lo abras y lo verifiques."
- New text: "Virtis searches in more than 3.3 million Argentine rulings and gives you each one with its link, so you can open it and verify it."
- Fingerprint: 7765f139054f to a92c175afded.

What the prior code was doing: the listings fixer (pull request 90) rewrote the sentence after the vendor changed its home page. It copied the second half of the vendor's Spanish sentence into the English description, and no check looked at language.

Why: the listing is in English. The vendor quote behind the sentence is unchanged and is still on the vendor's page: "Virtis busca entre más de 3,3 millones de fallos argentinos y le entrega cada uno con su enlace, para que lo abras y lo verifiques." The new clause is a plain translation of it.

Guard: the fixer now refuses text that is not English and the daily audit flags it (project-claude, `docs/changes/2026-12-27-legalaimcp-fixer-english-gate.md`).

Database: the same change is applied to `legalaimcp.listings` and `legalaimcp.catalog_reviews` from the SQL pack `out/sql/legalaimcp-heal-2026-12-27-virtis-english/` in project-claude (guards, dry run, apply, read-back, undo).
