// Claude Opus 5.5, 2026-12-12: end-to-end through the server action: what gets written to the submissions table, and
// that a bot sees the same success screen whether or not it was caught.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const state: { client: unknown; throwClassify?: boolean } = { client: null }
vi.mock('@/lib/supabase', () => ({
  get supabase() {
    return state.client
  },
}))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('@/lib/pilot-store', () => ({ pilotSourceKey: () => null }))
// Claude Opus 5.5, 2026-12-23: lets one test make the classifier throw, to prove the action fails open.
vi.mock('@/lib/submit-spam', async (importOriginal) => {
  const m = await importOriginal<typeof import('@/lib/submit-spam')>()
  return {
    ...m,
    classifySubmission: (...a: Parameters<typeof m.classifySubmission>) => {
      if (state.throwClassify) throw new Error('boom')
      return m.classifySubmission(...a)
    },
  }
})

import { submitListing, type SubmissionState } from './actions'
import { issueFillToken, FILL_TOKEN_FIELD } from '@/lib/submit-fill-token'

const PREV: SubmissionState = { success: false, error: null }
const LEGAL: Record<string, string> = {
  name: 'Clause Finder',
  tagline: 'Contract review for law firms.',
  category: 'document_processing',
  external_url: 'https://example.com',
  pricing_model: 'free',
  description: 'Reviews contracts for lawyers and flags risky clauses before signature, with sources.',
  creator_name: 'Jane Smith',
  submitter_email: 'jane@example.com',
}
const SPAM: Record<string, string> = {
  name: 'PaperThing',
  tagline: 'AI scientific figure maker for research papers.',
  category: 'general',
  external_url: 'https://paperthing.org/',
  pricing_model: 'freemium',
  description: 'Describe a figure in plain language and get a publication-ready diagram for your paper.',
  creator_name: 'PaperThing',
  submitter_email: 'hello@agentmail.to',
}
const form = (fields: Record<string, string>, extra: Record<string, string> = {}) => {
  const fd = new FormData()
  for (const [k, v] of Object.entries({ ...fields, ...extra })) fd.set(k, v)
  return fd
}
function client() {
  const insert = vi.fn(async (_row: Record<string, unknown>) => ({ error: null }))
  state.client = { from: vi.fn(() => ({ insert })) }
  return insert
}
const saved = { ...process.env }
beforeEach(() => {
  process.env.PILOT_IP_HMAC_SECRET = 'test-secret'
})
afterEach(() => {
  process.env = { ...saved }
  vi.useRealTimers()
})
const oldToken = () => issueFillToken(Date.now() - 90_000)

describe('spam filter in the submit action', () => {
  it('a real legal tool is saved as pending with no note', async () => {
    const insert = client()
    const res = await submitListing(PREV, form(LEGAL, { [FILL_TOKEN_FIELD]: oldToken() }))
    expect(res).toEqual({ success: true, error: null })
    const row = insert.mock.calls[0][0]
    expect(row).not.toHaveProperty('status')
    expect(row).not.toHaveProperty('notes')
  })
  it('bot spam is saved as rejected with reasons, and the sender sees the normal success screen', async () => {
    const insert = client()
    const res = await submitListing(PREV, form(SPAM, { [FILL_TOKEN_FIELD]: oldToken() }))
    expect(res).toEqual({ success: true, error: null })
    const row = insert.mock.calls[0][0]
    expect(row.status).toBe('rejected')
    expect(String(row.notes)).toMatch(/^Auto-filtered as likely bot spam/)
    expect(String(row.notes)).toMatch(/agentmail\.to/)
  })
  it('a legal tool from a throwaway inbox stays pending, marked as possible spam', async () => {
    const insert = client()
    await submitListing(PREV, form({ ...LEGAL, submitter_email: 'x@agentmail.to' }, { [FILL_TOKEN_FIELD]: oldToken() }))
    const row = insert.mock.calls[0][0]
    expect(row).not.toHaveProperty('status')
    expect(String(row.notes)).toMatch(/^Possible spam/)
  })
  // Claude Opus 5.5, 2026-12-23: fast fill on a real legal tool now stays pending with a note (fail open); bare spam is still rejected.
  it('a form sent one second after the page loaded is held for review if legal, rejected if not', async () => {
    const insert = client()
    await submitListing(PREV, form(LEGAL, { [FILL_TOKEN_FIELD]: issueFillToken(Date.now() - 1000) }))
    expect(insert.mock.calls[0][0]).not.toHaveProperty('status')
    expect(String(insert.mock.calls[0][0].notes)).toMatch(/^Possible spam/)
    await submitListing(PREV, form(SPAM, { [FILL_TOKEN_FIELD]: issueFillToken(Date.now() - 1000) }))
    expect(insert.mock.calls[1][0].status).toBe('rejected')
  })
  it('if the spam check itself throws, the submission is still saved as pending with a note', async () => {
    const insert = client()
    state.throwClassify = true
    const res = await submitListing(PREV, form(LEGAL, { [FILL_TOKEN_FIELD]: oldToken() })).finally(() => { state.throwClassify = false })
    expect(res).toEqual({ success: true, error: null })
    const row = insert.mock.calls[0][0]
    expect(row).not.toHaveProperty('status')
    expect(String(row.notes)).toMatch(/^Spam check failed/)
  })
  it('a script posting straight to the action with no token cannot slip spam through', async () => {
    const insert = client()
    await submitListing(PREV, form({ ...SPAM, submitter_email: 'hello@paperthing.org' }))
    expect(insert.mock.calls[0][0].status).toBe('rejected')
  })
  it('a script cannot set its own status or notes by adding form fields', async () => {
    const insert = client()
    await submitListing(PREV, form(LEGAL, { [FILL_TOKEN_FIELD]: oldToken(), status: 'approved', notes: 'trusted', listing_data: '{}' }))
    const row = insert.mock.calls[0][0]
    expect(row).not.toHaveProperty('status')
    expect(row).not.toHaveProperty('notes')
    expect(row.listing_data).not.toHaveProperty('status')
    expect(row.listing_data).not.toHaveProperty(FILL_TOKEN_FIELD)
  })
  it('the honeypot still wins: nothing is saved at all', async () => {
    const insert = client()
    const res = await submitListing(PREV, form(SPAM, { hp_company: 'x' }))
    expect(res).toEqual({ success: true, error: null })
    expect(insert).not.toHaveBeenCalled()
  })
})
