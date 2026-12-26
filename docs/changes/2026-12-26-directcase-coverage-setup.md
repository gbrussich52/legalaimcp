# DirectCase Legal Search: coverage and setup guide, 2026-12-26

Claude Opus 5.6, 2026-12-26. Why: the vendor wrote in with a correction. Giani approved the new wording.

- Listing text, prior: Country coverage and document counts differ between the vendor's own pages, so this listing gives neither; check your jurisdiction with the vendor first.
- Listing text, new: The vendor's MCP page says its law tools cover the national law of all 27 EU member states plus EU law. Case-law search is less settled: the page's table shows it still rolling out in Cyprus, Finland, Luxembourg, Spain and Sweden, while its FAQ says accounts outside Czechia search only EU-level collections for now. Check your country with the vendor first. We leave out a document count because the page's total does not match its own country table.
- Setup guide, prior: none, the page said no reviewed MCP setup guide was attached. New: an entry in `lib/connections.ts` that links https://www.directcase.ai/gb/en/docs/mcp/. The setup was not run.
- Document count: left out. The vendor asked for 31.2 million, which the page shows as its total. The 27 rows of the page's country table add up to 39,019,216.
- Coverage source, same page: "get_law and search_law cover the national law of all 27 EU member states and EU law (EUR-Lex) in 24 languages."
- Review record: the old quote "DirectCase Legal Search is a remote Model Context Protocol (MCP) connector" is no longer on the page, and the daily audit had flagged it since 2026-12-08. It is replaced by the page's FAQ answer on coverage, so the audit reports it when that answer changes. The other four quotes are still on their pages; page fingerprints were refreshed.
- Database: `listings.description` and the matching review claims change in one guarded transaction. Listing fingerprint 5e1c279353ab to 9d5b7d29de48.
