# 2027-01-01: which legal software supports MCP

New page `/legal-software-with-mcp`. It compares 26 legal products that document their own MCP connector, and names 10 where we found none.

- Data: `lib/mcp-support.json`. One official source, one short quote and one check date per row. Read on the web only; no customer account was opened.
- Order: A to Z. Paid placements are not read by this page (a test checks this).
- Filters: use, AI assistant, and whether the connector can change records. All rows are in the server HTML.
- Listing pages for CoCounsel, Relativity and Concord now show the vendor's own connector. Their database text is unchanged.
- To add or fix a product: edit the JSON with a new source and date, then run `npx vitest run lib/mcp-support.test.ts`. Bump the date in `app/sitemap.ts`.
- Recheck about once a quarter. Vendors change these pages often, and CoCounsel's connector is a pilot.
