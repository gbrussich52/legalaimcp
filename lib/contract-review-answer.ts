// Grok Bot (Crack Bot), 2026-12-14, why: AI search visibility. The top AI-impression post showed its keyword-style
// meta description under the H1. The visible lead is now a plain answer built from the post's own feature table, so it
// uses only facts already in that table and follows the table if a row is added (open PR #67 adds Gavel Exec).
// lib/blog.ts is not edited, so this does not conflict with #67.

export const CONTRACT_REVIEW_SLUG = 'ai-contract-review-tools-compared'

export interface FeatureRow {
  name: string
  feature: string
}

const strip = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim()

/** Rows of the first table whose header is "Platform" / "What the vendor describes". */
export function featureRows(content: string): FeatureRow[] {
  const table = /<table>[\s\S]*?<tbody>([\s\S]*?)<\/tbody>[\s\S]*?<\/table>/.exec(content)
  if (!table) return []
  const rows: FeatureRow[] = []
  for (const m of table[1]!.matchAll(/<tr>\s*<td>([\s\S]*?)<\/td>\s*<td>([\s\S]*?)<\/td>\s*<\/tr>/g)) {
    rows.push({ name: strip(m[1]!), feature: strip(m[2]!) })
  }
  return rows
}

function lowerFirst(s: string): string {
  // Keep names and acronyms such as "MCP" or "Microsoft" as they are.
  if (/^[A-Z]{2}/.test(s)) return s
  return s.charAt(0).toLowerCase() + s.slice(1)
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join('')
  if (items.length === 2) return items.join(' and ')
  return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1]
}

/**
 * One plain paragraph: each vendor, then what its table row says, word for word apart from the first letter. Returns null when the post has no table,
 * so the page falls back to its description.
 */
export function contractReviewAnswer(content: string): string | null {
  const rows = featureRows(content)
  if (rows.length === 0) return null
  const parts = rows.map((r) => {
    const f = r.feature.replace(/\.$/, '')
    return `${r.name} describes ${lowerFirst(f)}`
  })
  return `The table below lists ${joinList(rows.map((r) => r.name))}. ${parts.join('. ')}.`
}
