# 2026-12-23 SEO schema (audit follow-up)

Claude Sonnet 5.5, 2026-12-23. Branch `blitz/2026-12-23-legalaimcp-seo`, local only.

- Added `ServiceJsonLd` and `CollectionPageJsonLd` to `app/components/JsonLd.tsx`. Added Service to /workflow-plan, /document-check, /workflow-assessment. Added CollectionPage and a two-step BreadcrumbList to /servers.
- Old code: those pages had WebSite and Organization from the layout only; /servers had ItemList only.
- Why Service and not WebApplication: the file already records that Google's software-app rich result needs a rating we do not have and must not invent (Ahrefs flagged 69 pages). Service has no rich result, so it cannot fail that check.
- FAQPage was NOT added to /pilot or the three tool pages. None of them shows questions and answers on the page, so any FAQPage would describe text a reader cannot see. Add visible Q&A first, then the schema.
- Test: `lib/seo-schema-2026-12-23.test.ts` parses every block.
