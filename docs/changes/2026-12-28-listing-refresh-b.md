# Listing refresh b, 2026-12-28

Claude Sonnet 5.5, 2026-12-28. Hand-prepared with the listings fixer's own helpers. Not pushed, not applied to the database.

Why: vendor pages changed and the daily audit found recorded quotes gone. Every new or changed sentence is backed by a verbatim quote fetched on 2026-12-28.

Prior behavior: the loop's fixer failed on these listings for days (queued, or "no rewrite passed").

## uk-case-law-mcp-server (description, sources)
The repository was rewritten on 2026-12-22 (version 2, Node.js, 13 commits). Description now says: neutral citation or a path or URL from Find Case Law; no account or API key; coverage of England and Wales courts, the UK Supreme Court and the Privy Council; each court starts in a different year (was "from 2003"); runs on Node.js 22 or later over stdio (was Bun). The "one commit" history sentence is cut: it is false now and no vendor page states the history.

## uk-legal-skills (description, sources)
README now: 48 skills (was 38), 12 agents, Claude Code, ChatGPT and Codex, two optional MCP servers set up separately. Cut: "/legal commands", "contract triage and review", "need no API key" (not stated for both servers), and the "16 commits over 8 and 9 June" sentence (now 25 commits to 21 December; no page states it).

## vaquill-ai (description, pricing_details, sources)
6M+ sections is now 7M+; free credits 1,000 is now 2,000; US server tools 52 is now 35 (README); local install is now `uvx vaquill-mcp`. The sentence on constitutions, court rules, executive orders and agency guidance now cites the vendor, not the README. "Bluebook" is dropped (no page says it).

## specterai, uk-legal-mcp (sources only, no text change)
specterai: the Specter Cite page added a sentence inside the old quote, so it is split in two rows. uk-legal-mcp: the install command now has `--scope user`.

## regulationsgov-mcp (not edited, for the owner)
1102tools.com/mcp/regulations-gov now redirects (301) to the home page. The home page, sitemap and privacy page no longer list Regulations.gov. The vendor's GitHub README says the Regulations.gov server "still run locally but are no longer supported".

## Order of operations (owner)
1. Read `guards_read.sql` (every guard 1). 2. Dry run `apply.rollback.sql`, then `apply.sql`, then `readback.sql`. 3. Merge and deploy. 4. On failure after apply, run `rollback.sql`.
The SQL pack is in scripts/loops/legalaimcp-listings/out/sql/legalaimcp-heal-2026-12-28-refresh-b/ in the main checkout. specterai and uk-legal-mcp have no database change.
