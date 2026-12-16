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

## Cost

No model calls. A run makes one or two requests per listing (about 150 for 75 listings) and takes about a minute.
