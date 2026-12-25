# Listings heal, 2026-12-25

Claude Sonnet 5.5, 2026-12-25. Prepared by `scripts/loops/legalaimcp-listings/heal.py` (branch `strict/heal-2026-12-25`). Not pushed, not merged, not applied to the database.

Why: a vendor changed its own page, so the quote that backs the listing is no longer on it. The listing text was edited to say only what the page says today. A script checked each edit (verbatim quotes, numbers, names, length, banned words) and a second model read the page and the new text.

Prior behavior: the audit flagged the listing every day until someone fixed it by hand.


## directcase-legal-search (rewrite)

- Field: `description`
- Old text: DirectCase Legal Search is a legal research tool from DirectCase s.r.o. of Prague. It answers legal questions with citations that link to the original law or decision, and it covers EU law, including the Court of Justice of the EU and the European Court of Human Rights. It is built for lawyers, trainee lawyers and in-house teams. The vendor also runs a remote MCP connector at https://mcp.directcase.ai that signs in with OAuth 2.1, so an AI assistant can use the same sources. Country coverage and document counts differ between the vendor's own pages, so this listing gives neither; check your jurisdiction with the vendor first. New accounts get 10 free trial queries. We did not verify accuracy, whether every citation resolves, which countries are covered, MCP tool behavior after sign-in, or security claims.
- New text: DirectCase Legal Search is a legal research tool from DirectCase s.r.o. of Prague. It answers legal questions with citations that link to the original law or decision, and it covers EU law, including the Court of Justice of the EU and the European Court of Human Rights. It is built for lawyers, trainee lawyers and in-house teams. The vendor also runs a remote MCP server at https://mcp.directcase.ai that signs in with OAuth 2.1, so an AI assistant can use the same sources. Country coverage and document counts differ between the vendor's own pages, so this listing gives neither; check your jurisdiction with the vendor first. New accounts get 10 free trial queries. We did not verify accuracy, whether every citation resolves, which countries are covered, MCP tool behavior after sign-in, or security claims.
- URL: https://www.directcase.ai/gb/en/docs/mcp/
  - Old quote: DirectCase Legal Search is a remote Model Context Protocol (MCP) connector
  - New quote: DirectCase MCP v2 ( mcp2 over be2 ) is a remote Model Context Protocol server connecting Claude, ChatGPT, and Microsoft Copilot Studio to European case law, citation polarity analysis, and date-accurate national and EU legislation
- Fingerprint: 5e1c279353ab to 4339bc6fff62

## Order of operations (owner)

1. Read `guards_read.sql` (every guard 1). 2. Dry run `apply.rollback.sql`, then `apply.sql`, then `readback.sql` (ok = true). 3. Merge and deploy this branch. 4. On any failure after apply, run `rollback.sql`.
