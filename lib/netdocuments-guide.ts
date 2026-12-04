// classification: PUBLIC
// Grok Bot (Crack Bot), 2026-12-04, why: Google suggests "netdocuments mcp", "netdocuments mcp server", "netdocuments claude
// connector" and "netdocuments claude integration", and the site has no NetDocuments page. Every statement below was read
// today (2026-12-04) on the two pages listed in NETDOCS_GUIDE_SOURCES. NetDocuments' own setup article (support site) did
// not load without JavaScript, so none of its steps are copied here. The page and its FAQPage schema both render from these strings.

export const NETDOCS_GUIDE_CHECKED = '2026-12-04'

export const NETDOCS_GUIDE_SOURCES = [
  { label: 'Claude connector directory: NetDocuments (made by NetDocuments)', url: 'https://claude.com/marketplace/connectors/netdocuments' },
  { label: 'NetDocuments: AI & MCP Integrations', url: 'https://www.netdocuments.com/legal-ai-integrations/' },
] as const

/** NetDocuments' own setup article. Linked as the place for admin screens; not read by us (needs JavaScript). */
export const NETDOCS_SETUP_ARTICLE = 'https://support.netdocuments.com/s/article/MCP-via-ndConnect'

export const NETDOCS_GUIDE_LEAD =
  'To connect Claude to NetDocuments, an administrator first turns on MCP for the organization in NetDocuments Security Center. Then each person adds the NetDocuments connector in Claude and signs in with their NetDocuments credentials. Claude gets two tools, search and fetch, and NetDocuments says its permissions, ethical walls and data loss prevention rules apply to every request.'

export const NETDOCS_ADMIN_STEPS = [
  'An administrator turns on MCP for the organization in NetDocuments Security Center. NetDocuments says MCP is opt-in at the organization level and that administrators control which AI tools may connect.',
  'NetDocuments describes agent access through MCP as ndConnect Enterprise, the tier for ndMAX Enterprise customers. Ask your NetDocuments representative whether your firm has it.',
  'For the admin screens and any licensing details, use NetDocuments’ own setup article, “MCP via ndConnect”, linked below.',
] as const

export const NETDOCS_CLAUDE_STEPS = [
  'In Claude, open the connector directory and find NetDocuments. The listing is marked Anthropic verified and made by NetDocuments.',
  'Add the connector to Claude.',
  'Sign in with your NetDocuments credentials when Claude asks. The listing says sign-in is required, and NetDocuments says people authenticate through their NetDocuments credentials, not a shared account.',
  'Ask Claude to search your repository. It uses search to find documents and fetch to retrieve them.',
] as const

/** Connector addresses as the Claude directory prints them. They are MCP endpoints, not web pages, so the page shows them as text. */
export const NETDOCS_REGIONS = [
  { region: 'United States', url: 'https://web-api.us.netdocuments.app/connect/mcp' },
  { region: 'Canada', url: 'https://web-api.ca.netdocuments.app/connect/mcp' },
  { region: 'United Kingdom', url: 'https://web-api.uk.netdocuments.app/connect/mcp' },
  { region: 'Germany', url: 'https://web-api.de.netdocuments.app/connect/mcp' },
  { region: 'Australia', url: 'https://web-api.au.netdocuments.app/connect/mcp' },
] as const

export const NETDOCS_TOOLS = ['search', 'fetch'] as const

export const NETDOCS_GUIDE_FAQS = [
  {
    q: 'What is the NetDocuments MCP server URL?',
    a: 'The Claude directory lists one address per region: https://web-api.us.netdocuments.app/connect/mcp for the United States, with ca, uk, de and au in place of us for Canada, the United Kingdom, Germany and Australia. Ask your NetDocuments administrator which region your repository is in.',
  },
  {
    q: 'Does NetDocuments work with Claude through MCP?',
    a: 'Yes. Claude’s connector directory lists a NetDocuments connector made by NetDocuments, and NetDocuments names Claude, ChatGPT and Microsoft Copilot as the AI tools approved for MCP today.',
  },
  {
    q: 'What can Claude do with NetDocuments?',
    a: 'The connector has two tools, search and fetch. NetDocuments describes them as searching your repository and retrieving documents on your behalf, so Claude can answer questions from your own documents and draft from your precedents.',
  },
  {
    q: 'Who has to turn MCP on in NetDocuments?',
    a: 'An administrator. NetDocuments says MCP is opt-in at the organization level through Security Center, and that administrators decide which AI tools may connect. If Claude cannot reach your repository, ask your administrator whether MCP is on.',
  },
  {
    q: 'Do NetDocuments permissions still apply when Claude connects?',
    a: 'NetDocuments says permissions, ethical walls and data loss prevention rules are applied before anything comes back, and that each connection is scoped to the signed-in user. It says the AI tool can read what that user could already open.',
  },
  {
    q: 'Where do my documents go when Claude uses the connector?',
    a: 'NetDocuments says documents stay in NetDocuments and that the MCP server sends the relevant content to the AI tool as text, scoped to the signed-in user. What the AI provider does with that content afterwards is governed by your organization’s agreement with that provider, so check that agreement first.',
  },
  {
    q: 'Do I need ndMAX Enterprise to connect Claude?',
    a: 'NetDocuments describes MCP agent access as ndConnect Enterprise, for ndMAX Enterprise customers. It also offers standard ndConnect to all customers, where users pick documents and load them into an authorized partner application. Ask your NetDocuments representative which applies to your firm.',
  },
] as const
