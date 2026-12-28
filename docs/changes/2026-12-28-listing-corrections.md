# Listing corrections, 2026-12-28

Claude Sonnet 5.5, 2026-12-28. Hand-prepared with the listings fixer's own helpers. Not pushed, not applied to the database.

Why: vendor pages changed or vendors asked for corrections, and the loop's fixer did not ship them. Every new sentence is backed by a verbatim quote fetched on 2026-12-28.

Prior behavior: the audit flagged ai-workdeck and taiwan-legal-rag; the vendor requests for ai-workdeck, directcase-legal-search and the iptorch MCP endpoint sat open.

## ai-workdeck (description, pricing_details, sources, operator note)
- Old: "...the agent only proposes while the file changes when the lawyer clicks Accept." New: "...the agent only proposes and the file changes only when the lawyer clicks Accept." Quote (github.com/AI-WorkDeck/aiworkdeck): "The agent only proposes. A proposal shows as a badge on the file and a bar at the top of the open document; the file changes only when you click Accept and apply as tracked changes"
- Old: operator named as BEIJING GONG FU INFORMATION TECHNOLOGY LIMITED. New: "The vendor's about page says the international site is operated by Zhen Shan Mei Grace Legacy US Limited." Quote (aiworkdeck.us/en/about): "The international site is operated by Zhen Shan Mei Grace Legacy US Limited."
- Vendor request (pricing without figures, link to pricing page): description and pricing_details no longer quote prices and point to https://www.aiworkdeck.us/en/pricing. Quotes (aiworkdeck.us/en/pricing): "Community Edition is free.", "Free open-source desktop workspace with local files.", "Credits, spent as you use online services", "Top up and unlock Recommended Personal Pro". The vendor's own address workdeck.ai/en/pricing redirects to this page.

## directcase-legal-search (description, sources)
- Old: "law tools cover the national law of all 27 EU member states plus EU law" and "We leave out a document count...". New: law tools "live across 28 EU member states", "31.2m indexed legal documents", and a pointer to the vendor MCP page. Quotes (directcase.ai/gb/en/docs/mcp/): "The law tools ( get_law , search_law ) and citation polarity ( get_cited_by ) are live across all 28 EU member states.", "Indexed legal documents 31.2m", "Getting started Connect 1. Add a custom connector", and the Czechia / EU-level collections sentence for the unchanged case-law caveat.

## iptorch (description, sources)
- Added: "IPtorch also has an MCP endpoint at https://iptorch.com/mcp over streamable HTTP, with the account key as a bearer token." Quote (iptorch.com/llms.txt): "[MCP endpoint](https://iptorch.com/mcp): streamable HTTP, with the account key as a bearer token"

## taiwan-legal-rag (sources only, no text change)
- The hidden README author quote was reworded by the vendor. Old: "作者：黃思齊（Aaron Huang）律師，[法律偵探／Dr.Legal](https://dr-legal.com.tw) 創辦人". New: "作者：黃思齊（Aaron Huang）律師，[Dr.Legal 法律偵探](https://dr-legal.com.tw) 創辦人". Same sentence backed; no database change.

## Order of operations (owner)
1. Read `guards_read.sql` (every guard 1). 2. Dry run `apply.rollback.sql`, then `apply.sql`, then `readback.sql` (ok = true). 3. Merge and deploy. 4. On failure after apply, run `rollback.sql`.
The SQL pack is in scripts/loops/legalaimcp-listings/out/sql/legalaimcp-heal-2026-12-28-corrections/ in the main checkout, not in this branch.

## Final pass (Claude Fable 5.2, 2026-12-28)

- DirectCase: the listing says the law tools are live across 28 countries, not "28 EU member states". The vendor's page says 28 and its table includes the United Kingdom; the EU has 27 member states, so the listing does not repeat that label.
- `lib/supabase.ts`: `CATALOG_CACHE_REVISION` stepped to `2026-12-28-fix-2`.
