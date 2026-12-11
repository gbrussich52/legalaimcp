// Claude Opus, 2026-11-12: keep /servers/[slug] titles near Google's ~60 char
// display limit. The old "<name> — AI Tool for Law Firms | LegalAIMCP" ran to
// 71-86 chars on 13 long community-server names and got cut mid-word.
// Claude, 2026-11-26: Ahrefs 11/26 still flagged 15 titles as too long. Every rendered title was already 60 or fewer
// characters, but the template allowed up to 65 before fitTitle dropped the brand, so many sat at 58 to 60 and lost
// "| LegalAIMCP". The budget is now 55, with a shorter suffix tried before none, so most titles keep the brand at the end
// with room to spare under a pixel-width check.
import { DESC_MAX, DESC_MIN, FILLER, fitDescription } from './seo-meta'

const SUFFIX = ' — AI Tool for Law Firms'
const SHORT_SUFFIX = ' — Legal AI Tool'
const BRAND = ' | LegalAIMCP' // appended by the root layout title template
export const SERVER_TITLE_MAX = 55
const SERVER_LISTING_TITLE_BUDGET = 58

const CATEGORY_SHORT_LABELS: Record<string, string> = {
  document_processing: 'Contract & Doc AI',
  case_management: 'Case Management AI',
  client_communication: 'Legal Intake AI',
  legal_research: 'Legal Research AI',
  billing_time: 'Legal Billing AI',
  compliance: 'Legal Compliance AI',
  general: 'Legal AI Tool',
}

export interface ServerMetaInput {
  name: string
  tagline: string
  category?: string | null
  pricing_model?: string | null
  mcp_repo_url?: string | null
  tags?: string[] | null
}

export function serverPageTitle(name: string): string {
  for (const suffix of [SUFFIX, SHORT_SUFFIX]) {
    if (name.length + suffix.length + BRAND.length <= SERVER_TITLE_MAX) return `${name}${suffix}`
  }
  return name
}

function hasDocumentedMcp(listing: Pick<ServerMetaInput, 'mcp_repo_url' | 'tags'>): boolean {
  return Boolean(listing.mcp_repo_url) || (listing.tags ?? []).includes('mcp')
}

/**
 * Concrete SERP title for /servers/[slug] using category, free pricing, and MCP signals
 * while keeping the rendered title (including " | LegalAIMCP") <= 58 chars when a suffix fits.
 */
export function serverListingTitle(listing: Pick<ServerMetaInput, 'name' | 'category' | 'pricing_model' | 'mcp_repo_url' | 'tags'>): string {
  const name = listing.name.trim()
  const cat = CATEGORY_SHORT_LABELS[listing.category ?? ''] ?? 'Legal AI Tool'
  const hasMcp = hasDocumentedMcp(listing)
  const nameHasMcp = /\bmcp\b/i.test(name)
  const isFree = listing.pricing_model === 'free'

  let candidates: string[]
  if (hasMcp && !nameHasMcp) {
    candidates = isFree
      ? [`: Free ${cat} MCP`, ': Free Legal MCP', ': Free MCP', ' (MCP)']
      : [`: ${cat} MCP`, ': Legal MCP Server', ': MCP Setup', ' (MCP)']
  } else if (hasMcp && nameHasMcp) {
    candidates = isFree
      ? [`: Free ${cat}`, ': Free Setup & Sources', ': Free']
      : [`: ${cat} Setup`, ': Setup & Pricing', `: ${cat}`]
  } else {
    candidates = isFree
      ? [`: Free ${cat}`, `: ${cat}`, ': Free Legal AI']
      : [`: ${cat} & Pricing`, `: ${cat}`, ': Legal AI']
  }

  for (const suffix of candidates) {
    if (name.length + suffix.length + BRAND.length <= SERVER_LISTING_TITLE_BUDGET) {
      return `${name}${suffix}`
    }
  }
  return name
}

/**
 * Concrete SERP meta description (110-155 chars) for /servers/[slug]: names the tool,
 * keeps its verified tagline, and appends truthful pricing/MCP/source context.
 */
export function serverListingDescription(listing: ServerMetaInput): string {
  const name = listing.name.trim()
  const tag = listing.tagline.trim()
  const hasName = tag.toLowerCase().includes(name.toLowerCase())
  const stemRaw = hasName ? tag : `${name}: ${tag}`
  const stem = /[.!?]$/.test(stemRaw) ? stemRaw : `${stemRaw}.`
  const hasMcp = hasDocumentedMcp(listing)

  let tails: string[]
  if (hasMcp) {
    if (listing.pricing_model === 'free') {
      tails = [
        'Free MCP setup, access notes, and primary sources on LegalAIMCP.',
        'Free access, MCP setup, and primary sources on LegalAIMCP.',
        'Free MCP setup and source links on LegalAIMCP.',
        'Free MCP setup and sources.',
        'Free & MCP details.',
      ]
    } else if (listing.pricing_model === 'freemium') {
      tails = [
        'Freemium access, MCP setup, and primary sources on LegalAIMCP.',
        'Freemium pricing, MCP setup, and sources on LegalAIMCP.',
        'Freemium MCP setup and source links.',
        'Freemium & MCP details.',
      ]
    } else if (listing.pricing_model === 'paid') {
      tails = [
        'Paid plans, MCP setup details, and primary sources on LegalAIMCP.',
        'Pricing, MCP setup details, and sources on LegalAIMCP.',
        'Pricing, MCP setup, and sources.',
        'See MCP & sources.',
      ]
    } else {
      tails = [
        'See MCP setup, pricing notes, and primary sources on LegalAIMCP.',
        'See MCP setup, access notes, and sources on LegalAIMCP.',
        'See MCP setup and source links.',
        'See MCP & sources.',
      ]
    }
  } else if (listing.pricing_model === 'free') {
    tails = [
      'Free access, capability notes, and primary sources on LegalAIMCP.',
      'Free access, notes, and primary sources on LegalAIMCP.',
      'See free access and source links on LegalAIMCP.',
      'Free access & sources.',
    ]
  } else {
    tails = [
      'See pricing notes, access details, and primary sources on LegalAIMCP.',
      'See pricing, access notes, and primary sources on LegalAIMCP.',
      'See pricing, access notes, and sources on LegalAIMCP.',
      'See pricing & sources.',
    ]
  }

  if (stem.length >= 135) return fitDescription(stem, FILLER.listing)
  for (const tail of tails) {
    const out = `${stem} ${tail}`
    if (out.length <= DESC_MAX && out.length >= DESC_MIN) return out
  }
  const plain = /[.!?]$/.test(tag) ? tag : `${tag}.`
  for (const tail of tails) {
    const out = `${plain} ${tail}`
    if (out.length <= DESC_MAX && out.length >= DESC_MIN) return out
  }
  return fitDescription(stem, FILLER.listing)
}
