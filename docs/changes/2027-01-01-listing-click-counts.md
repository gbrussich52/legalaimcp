# 2027-01-01: clicks and views per listing

A vendor could not be told how many people a listing sent. Now the site can count it.

- Counts: a listing page opened (`view`), the main button clicked (`site`), the repository link clicked (`docs`).
- Stored: one daily total per listing. Nothing about a person. The privacy page says so.
- Links still go straight to the company. There is no redirect.
- Off by default. To turn on: merge, apply `supabase/proposed/20270101_listing_daily_counts.sql` from the repo that owns the schema, set `LISTING_COUNTS=on` in Vercel, redeploy.
- The weekly Mac job has one new step, `scripts/weekly/vendors.mjs`. It writes `scripts/weekly/logs/vendors-report.md` and sends nothing. Until the table exists it prints a warning and the job carries on.
- Limit: "once per visitor per day" is kept in server memory, so a second server can count the same person again. Call it a count of visits, not an audited figure.
