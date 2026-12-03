# Source links restored: 2026-11-28

Claude Sonnet 5.5, 2026-11-27. Why: on 2026-11-27 six sources were hidden (`show: false`) because their quotes held a person's name or email. For three listings the hidden source was the only one from its URL, so the public page lost that source link.

Only `lib/catalog-reviews.json` changed. No claim changed, so no database fingerprint changed. Nothing was un-hidden. Each page was fetched on 2026-11-27 and its normalized hash matched the recorded hash of the hidden source, so the page was whole.

## lexery

- Added a visible source on `https://lexery.com.ua/terms`. Quote: "фізична особа – підприємець (розділ 19)". It backs "The operator is a sole proprietor in Ukraine." The quote leaves out the name and the tax number.
- Before: 4 sources, the terms one hidden. The terms URL showed no link. Now 5.

## uk-case-law-mcp-server

- Added a visible source on the repository `package.json`. Quote: "Model Context Protocol (MCP) server for searching UK case law via The National Archives API". It backs "MCP server ... search UK case law" and the National Archives API claim. The quote leaves out the author field.
- Before: 3 sources, one hidden. Now 4.

## taiwan-legal-rag

- The record had 5 sources, so one visible source was replaced. Removed: the `server.json` source (quote "Taiwan law MCP server: 22M court judgments, statutes, agency rulings, with citation checks"). Added: a visible source on the README. Quote: the line that lists the six tools (judgment search, full text with appeal links, citation bundle, statute lookup, ruling lookup by number, ruling search by meaning).
- Why this swap: the new quote backs the six-tool claim and the court judgment, statute and ruling scope, which is what the removed quote backed. The listing text states no corpus count, so the "22M" figure backed nothing.
- Cost: the public page no longer links `server.json`.
