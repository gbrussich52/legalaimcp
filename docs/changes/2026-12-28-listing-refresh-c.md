# Listing refresh c, 2026-12-28

Claude Sonnet 5.5, 2026-12-28. Hand-prepared with the listings fixer's own helpers. Not pushed, not applied to the database.

Why: the vendor moved the Regulations.gov MCP page and ended support for the server. Every new sentence is backed by a verbatim quote from a page fetched on 2026-12-28. The listing stays on the site, corrected.

Prior behavior: the listing said "Its hosted connector is offered without a user account or API key" and linked to `https://1102tools.com/mcp/regulations-gov`. That address now answers 301 with `location: /` (the vendor home page). The vendor home page no longer lists Regulations.gov.

## regulationsgov-mcp (tagline, description, pricing_details, external_url, mcp_repo_url, sources)
- Tagline was "Independent connector for rulemaking dockets, documents and public comments." Now: "Unsupported local connector for Regulations.gov rulemaking dockets, proposed rules and public comments."
- Description: the hosted-connector sentence is cut. New sentences say the vendor no longer supports the hosted server or maintains the package, that it still works as a free local install in the Claude or ChatGPT desktop app, that it uses a free API key from api.data.gov, and that it is independently built and not affiliated with or endorsed by any federal agency. The advice line stays. Review line now reads December 28, 2026; installation and deployed operation not tested.
- Pricing: was "free MIT-licensed hosted and local options; hosted access needs no user API key". Now: "Free and MIT licensed. The vendor no longer hosts or maintains it. The local install needs a free API key from api.data.gov."
- `external_url` was the redirected address; now the server's folder in the vendor repository (loads, HTTP 200). `mcp_repo_url` was null; now the vendor repository, which holds this server under `servers/regulations-gov-mcp`. `mcp_install_command` stays null: the site's own test (`lib/catalog-evidence.test.ts`) requires it to be null for every record, and the vendor's command carries a key placeholder.
- Sources: the two old rows (the redirected product page and the home page) are replaced by six rows from the vendor repository README and the server README.
- Not changed: name, category, pricing_model, tags, creator fields, operator block (the vendor's privacy page still says the project is not a business). `reviewed_at` is unchanged.

## Quotes (all fetched 2026-12-28)
Repository README (`.../federal-contracting-mcps/main/readme.md`):
- "These servers are no longer hosted or maintained. They still work as a free local install in the Claude or ChatGPT desktop app."
- "Regulations.gov | Public rulemaking dockets and contractor comments | [Setup](servers/regulations-gov-mcp#installation) (free key)"

Server README (`.../servers/regulations-gov-mcp/readme.md`):
- "Search federal rulemaking dockets, proposed rules, comment deadlines, and contractor comments on Regulations.gov"
- "The hosted Regulations.gov server is no longer supported, and this package is no longer maintained. It still works as a free local install in the Claude or ChatGPT desktop app"
- "Uses a free `REGULATIONS_GOV_API_KEY` from [api.data.gov](https://api.data.gov/signup/)."
- "MIT licensed ([license](license)). Independently built and not affiliated with or endorsed by any federal agency."

## Order of operations (owner)
1. Read `guards_read.sql` (every row: both guards 1). 2. Dry run `apply.rollback.sql`, then `apply.sql`, then `readback.sql` (ok = true). 3. Merge and deploy. 4. On failure after apply, run `rollback.sql`.
The SQL pack is in scripts/loops/legalaimcp-listings/out/sql/legalaimcp-heal-2026-12-28-refresh-c/ in the main checkout. Cache revision is now 2026-12-28-fix-5.
