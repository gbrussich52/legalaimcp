# Listings heal, 2026-12-27

Claude Sonnet 5.5, 2026-12-27. Prepared by `scripts/loops/legalaimcp-listings/heal.py` (branch `strict/heal-2026-12-27-3`). Not pushed, not merged, not applied to the database.

Why: a vendor changed its own page, so the quote that backs the listing is no longer on it. The listing text was edited to say only what the page says today. A script checked each edit (verbatim quotes, numbers, names, length, banned words) and a second model read the page and the new text.

Prior behavior: the audit flagged the listing every day until someone fixed it by hand.


## iptorch (hint)

- Field: `description`
- Old text: IPtorch offers prior-art search and claim charts for mechanical patents. The prior-art search is free without an account. A registered attorney or agent makes the legal judgment, signs, and submits. We did not test the product.
- New text: IPtorch offers prior-art search and claim charts for mechanical patents. The prior-art search is free without an account. A registered attorney or agent makes the legal judgment, signs, and submits. IPtorch has a free MCP endpoint at https://iptorch.com/mcp/open, with patent search over streamable HTTP, without a key or an account. We did not test the product.
- Dropped source row: https://iptorch.com/pricing "A prior-art search is free without an account."
- URL: https://iptorch.com/llms.txt
  - Old quote: (none: a new quote for a correction request)
  - New quote: [Free MCP endpoint](https://iptorch.com/mcp/open): patent search over streamable HTTP, without a key or an account
- Fingerprint: a8ce8a3d9a2f to d83314b3b26d

## gleanmark-trademark-search (rewrite)

- Field: `description`
- Old text: GleanMark is a trademark research and monitoring service for U.S. federal (USPTO) trademarks. It runs a remote MCP server at https://gleanmark.com/mcp using streamable HTTP. Public register research needs no account; knockout and similar-mark searches, portfolios and other workspace tools need a GleanMark sign-in. Tools include trademark search, lookup by serial number, sound-alike search, owner and attorney search, mark comparison and TTAB owner statistics. The vendor says it is built for IP attorneys, brand teams and startup founders. It covers U.S. federal marks only, not state, common-law or international marks. It is a research tool, not a filing service. Not verified by us: search accuracy, clearance analysis quality, data freshness, security claims, and account behavior.
- New text: GleanMark is a trademark research and monitoring service for U.S. federal (USPTO) trademarks. Endpoint https://gleanmark.com/mcp using streamable HTTP. Public register research needs no account; knockout and similar-mark searches, portfolios and other workspace tools need a GleanMark sign-in. Tools include trademark search, lookup by serial number, sound-alike search, owner and attorney search, mark comparison and TTAB owner statistics. It covers U.S. federal marks only, not state, common-law or international marks. It is a research tool, not a filing service. Not verified by us: search accuracy, clearance analysis quality, data freshness, security claims, and account behavior.
- URL: https://gleanmark.com/llms-full.txt
  - Old quote: Built for IP attorneys, brand teams, and startup founders.
  - New quote: (dropped)
- URL: https://gleanmark.com/llms.txt
  - Old quote: Endpoint: https://gleanmark.com/mcp
  - New quote: Endpoint https://gleanmark.com/mcp
- Fingerprint: b0374b7f2380 to 05388fe95080

## motyv (rewrite)

- Field: `description`
- Old text: Motyv is a Ukrainian court-practice research service. The vendor says its MCP server gives AI agents such as Claude, ChatGPT, Codex and Cursor access to Supreme Court and appeal court legal positions, full court decision texts, laws of Ukraine with their editions and registers, with case numbers and verbatim quotes in the answers. The remote server address is https://mcp.motyv.ai/mcp, with sign-in through the vendor's OAuth page and no API key. The vendor says new users get a 14-day free trial without a card, and the paid plans are on its price page. The pages are in Ukrainian. We did not test the server, and we did not check any answer for accuracy.
- New text: Motyv is a Ukrainian court-practice research service. The vendor says its MCP server gives AI agents such as Claude, ChatGPT, Codex and Cursor access to Supreme Court and appeal court legal positions, full court decision texts, laws of Ukraine with their editions and registers, with case numbers and verbatim quotes in the answers. The remote server address is https://mcp.motyv.ai/mcp, with sign-in through the vendor's OAuth page and no API key. The vendor says new users get a 7‑day free trial without a card, and the paid plans are on its price page. The pages are in Ukrainian. We did not test the server, and we did not check any answer for accuracy.
- URL: https://motyv.ai/mcp-dlya-yurystiv/
  - Old quote: 14 днів безкоштовно · без картки · підключення за 3 хвилини
  - New quote: 7 днів безкоштовно · без картки · підключення за 3 хвилини
- URL: https://motyv.ai/oferta/
  - Old quote: Новий Користувач отримує безкоштовний доступ на 14 днів без введення даних картки
  - New quote: Новий Користувач отримує безкоштовний доступ на 7 днів (Користувачі, чий пробний період почався до 15 грудня 2026 року, — на 14 днів) без введення даних картки
- Fingerprint: 4a03832958ca to f8cea4b6e8a6

## venley-mcp (rewrite)

- Field: `description`
- Old text: Venley MCP connects ChatGPT or Claude to judgments of Venezuela's Supreme Court (TSJ), laws and other norms enabled for the user's account, publication references and the user's own Collections. It runs on the permissions of the user's Venley account, and answers link to the document so the user can check the cited passage in context. Venezolana de Tecnología Legal S.A. makes it for independent lawyers, law firms and legal departments that research Venezuelan law. Its pages are in Spanish. The vendor publishes the server URL and connector steps for ChatGPT and Claude. A free plan includes 10 MCP reads per month, and paid plans allow more. We did not verify answer accuracy, citation quality, account behavior or security claims.
- New text: Venley MCP connects ChatGPT, Claude, Grok and GrokBot to judgments of Venezuela's Supreme Court (TSJ), laws and other norms enabled for the user's account, publication references and the user's own Collections. It runs on the permissions of the user's Venley account, and answers link to the document so the user can check the cited passage in context. Venezolana de Tecnología Legal S.A. makes it for independent lawyers, law firms and legal departments that research Venezuelan law. Its pages are in Spanish. The vendor publishes the server URL and connector steps for ChatGPT, Claude, Grok and GrokBot. A free plan includes 10 MCP reads per month, and paid plans allow more. We did not verify answer accuracy, citation quality, account behavior or security claims.
- URL: https://venley.ai/producto/mcp
  - Old quote: Conecte ChatGPT o Claude con Sentencias del TSJ y normas habilitadas para su cuenta, sus referencias de publicación y sus Colecciones.
  - New quote: Conecte ChatGPT, Claude o Grok y GrokBot con Sentencias del TSJ y normas habilitadas para su cuenta, sus referencias de publicación y sus Colecciones.
- URL: https://venley.ai/ayuda/guias/conectar-claude
  - Old quote: Use el nombre Venley y la URL https://api.venley.ai/mcp. Haga clic en Añadir.
  - New quote: Use el botón Copiar URL.
- Fingerprint: 7d063fa355d6 to 6c0e06039dbb

## Order of operations (owner)

1. Read `guards_read.sql` (every guard 1). 2. Dry run `apply.rollback.sql`, then `apply.sql`, then `readback.sql` (ok = true). 3. Merge and deploy this branch. 4. On any failure after apply, run `rollback.sql`.
