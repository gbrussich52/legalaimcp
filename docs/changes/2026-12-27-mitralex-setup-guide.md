# Mitralex: setup guide named, 2026-12-27

Claude Fable 5.2, 2026-12-27. Why: Mitralex wrote in on 2026-12-08 and asked for its MCP setup guide to be named on its listing.

- Before: the "Connection details" panel on /servers/mitralex said no reviewed MCP setup guide was attached.
- Now: an entry in `lib/connections.ts` (after DirectCase) with workflow, requirements, permissions, Claude setup steps and a link to https://www.mitralex.com/en/mcp/. Every line was read on that page on 2026-12-27. The setup was not run, and the entry states no price.
- Wording kept to the page: Claude steps are Customize, Connectors, +, Add custom connector, name Mitralex, the server address, Add, sign in, Allow. ChatGPT steps are left to the vendor's page.
- Nothing else changed: no listing text, no review record, no cache revision. The entry feeds only the panel, so no database write is needed.
- Checks: `local-check.py` (type check, tests, production build); screenshots and page HTML of /servers/mitralex from the local production build.
