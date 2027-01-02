// classification: PUBLIC
// Which legal software has an MCP server or connector from the company itself. Data is in mcp-support.json: one official source,
// one short quote and one check date per row, read on the date shown. Nothing here was tested with a customer account.
// Order is alphabetical and cannot be bought. This file must never read a paid placement field (see mcp-support.test.ts).
import data from './mcp-support.json'

export const GROUP_LABELS = {
  contracts: 'Contracts and e-signature',
  practice: 'Practice management',
  research: 'Legal research',
  court_data: 'Court data and litigation',
  documents: 'Document management',
  ediscovery: 'E-discovery',
  spend: 'Legal spend',
  deals: 'Deal rooms',
  patents: 'Patents',
} as const
export type SupportGroup = keyof typeof GROUP_LABELS

export interface McpSupport {
  name: string
  company: string
  group: SupportGroup
  does: string
  needs: string
  /** Only the assistants the source names. */
  assistants: string[]
  /** true: the source says it can add or change records. false: the source says read-only. null: the source does not say. */
  canWrite: boolean | null
  watch: string | null
  sourceUrl: string
  sourceLabel: string
  quote: string
  checked: string
  listingSlug: string | null
}
export interface McpNotFound { name: string; note: string; checked: string; listingSlug: string | null }

export const MCP_SUPPORT = data.official as McpSupport[]
export const MCP_NOT_FOUND = data.notFound as McpNotFound[]
export const ALL_ASSISTANTS = ['Claude', 'ChatGPT', 'Copilot', 'Gemini', 'Perplexity', 'Harvey'] as const

export const ACCESS_LABELS = { read: 'Read-only', write: 'Can change records' } as const
export function accessLabel(row: Pick<McpSupport, 'canWrite'>): string {
  return row.canWrite === null ? 'Not stated' : row.canWrite ? ACCESS_LABELS.write : ACCESS_LABELS.read
}

export interface SupportFilter { group?: string; assistant?: string; access?: string }
const own = (o: object, k: string | undefined): k is string => Boolean(k) && Object.prototype.hasOwnProperty.call(o, k as string)

/** Unknown filter values are ignored, so a bad value never shows an empty page. */
export function filterMcpSupport({ group, assistant, access }: SupportFilter, rows: readonly McpSupport[] = MCP_SUPPORT): McpSupport[] {
  const byAssistant = ALL_ASSISTANTS.find((a) => a === assistant)
  return rows.filter((r) =>
    (!own(GROUP_LABELS, group) || r.group === group) &&
    // "Microsoft 365 Copilot" and "Copilot Studio" both count as Copilot.
    (!byAssistant || r.assistants.some((a) => a.includes(byAssistant))) &&
    (!own(ACCESS_LABELS, access) || r.canWrite === (access === 'write')))
}

export function supportForListing(slug: string): McpSupport | null {
  return MCP_SUPPORT.find((r) => r.listingSlug === slug) ?? null
}

export function newestSupportCheck(): string {
  return [...MCP_SUPPORT, ...MCP_NOT_FOUND].reduce((d, r) => (r.checked > d ? r.checked : d), '')
}

const names = (group: SupportGroup) => {
  const list = filterMcpSupport({ group }).map((r) => r.name)
  return list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`
}
const writers = MCP_SUPPORT.filter((r) => r.canWrite === true).length
const readers = MCP_SUPPORT.filter((r) => r.canWrite === false).length

export const MCP_SUPPORT_PATH = '/legal-software-with-mcp'
export const MCP_SUPPORT_TITLE = `Which Legal Software Supports MCP? ${MCP_SUPPORT.length + MCP_NOT_FOUND.length} Checked`
export const MCP_SUPPORT_DESCRIPTION = 'Compare legal software with an official MCP connector for Claude, ChatGPT or Copilot: what it does, what you need, and if it can change records.'

// Questions are worded the way people search. Product lists come from the data, so an answer cannot drift from the table.
export const MCP_SUPPORT_FAQS: { q: string; a: string }[] = [
  { q: 'Which contract and e-signature platforms support MCP?', a: `${names('contracts')} each document their own MCP connector. Docusign and Juro can send or create agreements from the AI assistant, so check the permissions before you connect.` },
  { q: 'Which legal research platforms offer MCP integrations?', a: `${names('research')} each document one. Most need a paid account with that company. CourtListener, run by the nonprofit Free Law Project, says its accounts are free for individuals.` },
  { q: 'Which practice management software works with Claude?', a: `${names('practice')} each document a connector for Claude. The Clio connector needs Clio Work. MyCase needs a Claude Team or Enterprise plan, and only its Advanced plan can add or change records.` },
  { q: 'Which litigation and court data providers offer MCP?', a: `${names('court_data')}. Trellis covers state trial courts. Bloomberg Law covers federal and state dockets. CourtListener covers US opinions and dockets.` },
  { q: 'Can I connect Claude to iManage or NetDocuments?', a: 'Yes. Both companies document a connector that works with Claude. In both, an administrator has to turn it on first.' },
  { q: 'Which legal intake platforms support MCP?', a: 'We checked Smith.ai, Lawmatics and LawDroid on January 1, 2027 and did not find an MCP server from any of them. Our directory lists other client communication tools, with the sources we read for each.' },
  { q: 'Can an AI assistant change records in my legal software?', a: `Sometimes. Of the ${MCP_SUPPORT.length} products with an official connector, ${writers} say it can add or change something and ${readers} say it is read-only. The rest do not say, so ask the company.` },
]
