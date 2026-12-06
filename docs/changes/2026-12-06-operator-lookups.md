# 2026-12-06 operator lookups

Claude Sonnet 5.5, 2026-12-06. Branch `batch/operators-2026-12-06`. Finishes the register lookups that were held back or left out on 2026-12-05, and adds a third answer so a page never says "we did not find" about a company whose register could not be searched.

## What changed

1. **Third state `could_not_check`.** Same shape as `not_found` (`{ status, note }`). The listing page prints "We could not check a company register for this operator." and then the note. Changed: `lib/verification.ts` (page schema), `lib/catalog-review.ts` (type), `scripts/catalog-admit.mjs` (admission gate accepts it, same 10 to 500 character note), `app/components/CatalogSources.tsx` (renderer), `docs/catalog-review.md` (when to use which), and `/how-we-verify` ("We record what we found, that we found nothing, or that we could not check.").
2. **14 records**, all dated 2026-12-06, in `lib/catalog-reviews.json` (only the `operator` key added). After this, only `nyclaw-custom-development` still prints "We have not yet looked this operator up in a company register."
3. **Tests.** New `lib/operator-records-2026-12-06.test.ts`. The old `HELD_BACK` and "left out" assertions in `lib/operator-records-2026-12-05.test.ts` now assert the new records. Three renderings are pinned in `lib/check-this-yourself.test.ts`; schema in `lib/verification.test.ts`; gate in `lib/catalog-admit.test.ts`; page wording in `lib/site-copy-2026-12-05.test.ts`.

## Before

A record was either a found entity or `not_found`, and `not_found` always printed "We did not find the operator in a public company register." The 11 vendors that name a real company whose register has no open search (Delaware) were held back on 2026-12-05 for that reason, and 3 more (cerebra-legal-server, kira-systems, german-law-mcp) had no record because bot walls blocked the vendor or the Swedish register. 15 listings printed "not yet looked".

## The rule used

A record is "found" only when an official register or official-data source shows an entity whose name matches what the vendor's own site names, and one more fact ties them (address, place of incorporation, number). `not_found` only when a register that should list the entity was searched and returned nothing. Otherwise `could_not_check`. A same-name entry nothing ties to the vendor is never recorded as a fact about the vendor, and no negative status (delinquent, dissolved) is printed for one.

## Result

| Listing | State | Source | Tying fact |
|---|---|---|---|
| billing-ai-checkbox | found | NY DOS corporation records, DOS ID 7234014 | Delaware, as the vendor's master services agreement says ("Checkbox Software, Inc., a Delaware corporation") |
| smokeball | found | Texas Comptroller franchise tax records | 200 W Adams St, Ste 1450, Chicago, same as the vendor's terms |
| supabase-legal-mcp | found | Texas Comptroller franchise tax records | 3500 S Dupont Hwy, Dover, same as the vendor's terms |
| timesolv | found | Texas Comptroller franchise tax records | 1555 Palm Beach Lakes Blvd Ste 220, same as timesolv.com footer that names ProfitSolv Purchaser, Inc. |
| luminance | found | Companies House 09857705 | registered office equals the address in the vendor's master agreement for Luminance Technologies Ltd |
| german-law-mcp | found | EU VIES VAT check (not the Swedish company register; the page says so) | VAT number and address equal the vendor's privacy notice |
| lawdroid | not_found | BC Registries via OrgBook open API (it returned Themis Solutions as a control) | vendor names a North Vancouver address; no place of incorporation, so the note says the company may be registered elsewhere |
| composio-legal-toolkit, invoice-my-clients-mcp, gavel | could_not_check | GLEIF, NY, Colorado, Oregon, Texas open data: no entry; Delaware (and Illinois) have no open search | n/a |
| diligent-compliance, smith-ai | could_not_check | same-name entries exist in public data, but nothing on the vendor pages ties them | n/a |
| cerebra-legal-server, kira-systems | could_not_check | vendor sites refused automated requests; no company name | n/a |

Also tried and refused or unusable: SEC EDGAR (HTTP 403 to automated requests), allabolag.se, bolagsfakta.se, ratsit.se (403), Washington open data (no row access), Connecticut open data (timed out), opencorporates.com (bot check), the federal Corporations Canada search (form only).

## Why

A page that says "we did not find" about Supabase or Smokeball tells a reader something false about a real company. Three honest outcomes let each page say exactly what we did.

## Not changed

No database writes, no push. The `/how-we-verify` line "Older listings are being worked through" stays: the owner's own listing is still not looked up.

## Tax numbers removed before ship (Claude Fable 5.2, 2026-12-06)

- What changed: the three Texas register links now filter by company name, and the VAT record no longer prints the VAT number or street address.
- Prior behavior: the links carried each company's Texas taxpayer number and the VAT record printed the number and address.
- Why: tax numbers stay off the site, the same rule the CourtListener record follows. Each name link was fetched and returns the one matching entry.
