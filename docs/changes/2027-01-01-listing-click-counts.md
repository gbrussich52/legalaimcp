# 2027-01-01: clicks and views per listing

A vendor could not be told how many people a listing sent. Now the site can count it.

- Counts: a listing page opened (`view`), the main button clicked (`site`), the repository link clicked (`docs`).
- Stored: one daily total per listing. Nothing about a person. The privacy page says so.
- Links still go straight to the company. There is no redirect.
- On for the live site only, never for previews or a laptop. To stop it: set `LISTING_COUNTS=off` in Vercel and redeploy.
- The table was applied on 2027-01-02 (UTC) as migration `20270102014225_legalaimcp_listing_daily_counts`.
- The live Monday job calls `curate.mjs discover`, and that now also writes `scripts/weekly/logs/vendors-report.md` (from `vendors.mjs`) in the checkout it runs from. It sends nothing. Until the table exists it prints a warning and the job carries on.
- The older `scripts/weekly/run.sh` is not changed: it is no longer scheduled.
- A listing with an unpaid Sponsored spot counts as ready at 100 clicks. Only a spot with a paid end date in the future is left out.
- "Once per visitor per day" is kept in the visitor's browser and again in server memory. The live check on 2027-01-02 (UTC) found that server memory alone was not enough: a reload reached a second server and counted again. Clearing the browser or using two devices can still count twice, so call it a count of visits, not an audited figure.
