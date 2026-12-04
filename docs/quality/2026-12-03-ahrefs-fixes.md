# Ahrefs fixes, 2026-12-03 (Claude Sonnet 5.5)

Source: Ahrefs Site Audit crawl of 3 Dec. Each item was re-checked live first.

## 1. Error: link to broken page (clears the 1 error, health 99 to 100)
- Where: `lib/catalog-reviews.json`, MAK record, `operator.url`. It renders on `/servers/mak-immigration-source-guide` through `CatalogSources`.
- Old: `https://register.college-ic.ca/Public-Register-EN/RCIC_Search.aspx`, the register's search form. Ahrefs got 404 (the form is a session page; to curl it answers 200 today, so it is unstable for crawlers).
- New: `https://college-ic.ca/protecting-the-public/find-an-immigration-consultant`, the College's own page that explains and links the Public Register. curl: 200, no redirect.
- Why: same regulator, same register, a plain CMS page that crawlers can read. Link text and sentence unchanged.
- The same URL may also sit in the production listing's review pack; the page reads the repo file, so this commit is the whole fix.

## 2. Article schema on 6 blog posts and 3 setup guides
- New `ArticleJsonLd` in `app/components/JsonLd.tsx`. `RoundupArticleJsonLd` now delegates to it (same output as before).
- Blog: `app/blog/[slug]/page.tsx` renders it with the post's `date` and `updatedDate ?? date`.
- Guides: `ReviewedConnectionGuide` renders it for harvey, clio, courtlistener, with the guide's own reviewed date (`lib/connections.ts`) as published and modified date (the rule the iManage guide already follows; the page shows that date). Each guide page passes its `path`.
- Old code: none of these pages had Article JSON-LD. Author and publisher are the site Organization; no person, rating or review is invented.
- Clears: "Article page missing Article schema" (9 pages) and, for `/guides/connect-claude-to-harvey`, "Date modified missing or not updated" (the only dateModified it carried was the site-wide WebSite one; it now has a page-level one from real data).

## 3. Redirect link in the General Legal post
- `lib/blog.ts`: link `https://go.general.legal/` (307 to `/enterprise`) changed to `https://go.general.legal/enterprise` (200). Wording unchanged.
- Clears: "Page has links to redirect" and "External 3XX" for that post.

## Kept by design
- Product schema on 32 `/servers/*` pages: not added. Google's Product rules need `offers`, `review` or `aggregateRating`. Listings are third-party tools, not goods sold here, and no real ratings exist. A made-up Offer or rating is fabrication, and Product without them fails Google validation. `SoftwareApplication` fails the same way and was removed 2026-11-26 (69 pages); the owner accepted the rating notice on 2026-11-21. Trading one notice for a validation error is a loss.
- External 4XX notices for ironclad, nm.sos, lexisnexis: bot blocks, 200 to a browser (settled earlier).

## Needs a database row change (not made)
- `/servers/concord-contract-intelligence` links `https://www.concord.app/` (301 to `https://concord.app/`). It comes from the listing row `external_url` (and `creator_url`), and `lib/catalog-reviews.json` must keep matching the public row, so the repo file is left alone. Owner to approve: table `listings`, slug `concord-contract-intelligence`, `external_url` and `creator_url` from `https://www.concord.app/` to `https://concord.app/`; then update the same two fields in the catalog-reviews record and `lib/catalog-realness.json` in one commit.

## Tests
`lib/article-schema.test.ts`: renders every blog post and the three guides and fails if the Article is missing, loses a real date, or gains a rating or offer; plus guards for the two link fixes.
