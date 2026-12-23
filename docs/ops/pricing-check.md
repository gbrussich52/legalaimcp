# Pricing recheck (SOP)

Every reviewed listing shows one pricing line:

- **Pricing as of <date>: <price>, per <page>.** The price is the reviewed `pricing_details` claim in `lib/catalog-reviews.json`. The date starts as the review date.
- **Pricing not published. Contact the vendor for a quote.** For a listing priced "contact" whose notes give no amount. The date shows as "Checked <date>".

The recheck moves the date forward. It never writes a new price. A new price reaches a listing only through a primary-source review.

## Run it (on the Mac, weekly)

The cloud workspace cannot reach vendor sites, so this runs on the Mac, in the legalaimcp folder.

```
git pull
node scripts/pricing-check.mjs --write
```

It prints one line per problem and exits 1 when any listing needs attention:

| Line | What it means | What to do |
|---|---|---|
| `CHANGED` | The reviewed price quote is no longer on the page. The listing falls back to the review date. | Review the price again (same steps as an approval), then rerun. |
| `NOT LOADED` | The page did not load. The listing keeps the last date the quote matched. | Nothing, unless it repeats for three weeks. Then review the listing. |
| `MAY PUBLISH` | A listing marked "not published" now shows an amount on `/pricing`. | Review the price before it goes on the listing. |

Then commit `lib/catalog-pricing.json` and open one PR for the week's rechecks.

## Weekly, without anyone running it

`scripts/weekly/run.sh` (the Mac's weekly launchd job, same one that runs the link check) now calls
`node scripts/weekly/sources.mjs` between the link check and discovery. One pass:

1. Rechecks every reviewed price quote on its vendor page, and every listing's public checks (site, domain, mail,
   MCP endpoint, repo, registry) with `scripts/realness.mjs`.
2. Moves a "Pricing as of" date only where the quote was still on the page.
3. Writes `scripts/weekly/logs/sources-report.md` with only what changed or broke: a quote gone, a page that did not
   load, a check that went from pass to fail, a listing that may now publish a price. A quiet week says "Nothing
   changed or broke."
4. With `SOURCES_PUBLISH=pr` only (not the default), works on a separate worktree of `origin/main`, so the branch you have checked out and any unsaved edits are never
   read or touched. If `lib/catalog-pricing.json` or `lib/catalog-realness.json` changed, it pushes just those two files
   to a branch `weekly/sources-DATE` and opens a draft PR with the report as its body. Merging it puts the new dates on
   the site.

Guards:

- A check that could not run (DNS blocked, GitHub's hourly limit) keeps its last real answer, marked "last checked
  DATE; could not recheck". The listing's other checks still take this week's answers, so a break is never hidden.
- A failure is reported the week it starts, not every week after.
- Last week's report is deleted before the run, so a crash can never send an old report as new.
- If more than half the pricing pages fail to load, or more than half the listings could not be checked, the run calls
  it a network outage, writes nothing and exits 2.
- A listing whose site is a shared host (GitHub, PyPI and the like) is never matched against that host's own
  `/pricing` page.

Settings (environment of the launchd job, never in the repo):

| Variable | Default | Effect |
|---|---|---|
| `SOURCES_PUBLISH` | `report` | `report` checks and writes the report only. `off` writes the data to this checkout and opens no PR. `pr` pushes a branch and opens a draft PR; set it only after the loop registry entry names the push (Claude Opus 5.5, 2026-12-23). |
| `SOURCES_DISCORD_WEBHOOK` | unset | When set, a week with something to report posts the report there. |

Exit codes: 0 nothing changed, 1 something changed or broke (a normal week with news), 2 error or outage. Run it by
hand with `node scripts/weekly/sources.mjs --dry-run` to see the report without writing anything. Tests:
`node --test scripts/weekly/*.test.mjs`.

## Cost

No model calls. A run makes one or two requests per listing (about 150 for 75 listings) and takes about a minute.
