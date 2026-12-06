// Claude Sonnet 5.5, 2026-12-05: /submit had no bot protection. Covers the honeypot field and the per-source hourly limit.
import { describe, it, expect, vi, beforeEach } from 'vitest'

const state: { client: unknown; source: string | null } = { client: null, source: 'a'.repeat(64) }
vi.mock('@/lib/supabase', () => ({
  get supabase() {
    return state.client
  },
}))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('@/lib/pilot-store', () => ({ pilotSourceKey: () => state.source }))

import { submitListing, type SubmissionState } from './actions'
import { HONEYPOT_FIELD } from '@/lib/submit-honeypot'
import { allowSubmission, resetSubmitRateLimit, SUBMIT_LIMIT, SUBMIT_WINDOW_MS } from '@/lib/submit-rate-limit'

const PREV: SubmissionState = { success: false, error: null }
const VALID: Record<string, string> = {
  name: 'Cool Legal Tool',
  tagline: 'An AI tool that does legal things fast.',
  category: 'legal_research',
  external_url: 'https://example.com',
  pricing_model: 'free',
  description: 'A serious description of the tool that is definitely longer than fifty characters.',
  creator_name: 'Jane Smith',
  submitter_email: 'jane@example.com',
}
const form = (extra: Record<string, string> = {}) => {
  const fd = new FormData()
  for (const [k, v] of Object.entries({ ...VALID, ...extra })) fd.set(k, v)
  return fd
}
function client() {
  const insert = vi.fn(async () => ({ error: null }))
  state.client = { from: vi.fn(() => ({ insert })) }
  return insert
}

beforeEach(() => {
  resetSubmitRateLimit()
  state.source = 'a'.repeat(64)
})

describe('honeypot', () => {
  it('returns the normal success state and inserts nothing when the trap field is filled', async () => {
    const insert = client()
    const res = await submitListing(PREV, form({ [HONEYPOT_FIELD]: 'Acme Corp' }))
    expect(res).toEqual({ success: true, error: null })
    expect(insert).not.toHaveBeenCalled()
  })
  it('inserts normally when the trap field is empty', async () => {
    const insert = client()
    const res = await submitListing(PREV, form({ [HONEYPOT_FIELD]: '' }))
    expect(res.success).toBe(true)
    expect(insert).toHaveBeenCalledTimes(1)
  })
})

describe('rate limit', () => {
  it(`lets ${SUBMIT_LIMIT} through and refuses the next one from the same source`, async () => {
    const insert = client()
    for (let i = 0; i < SUBMIT_LIMIT; i++) expect((await submitListing(PREV, form())).success).toBe(true)
    const res = await submitListing(PREV, form())
    expect(res.success).toBe(false)
    expect(res.error).toMatch(/too many/i)
    expect(insert).toHaveBeenCalledTimes(SUBMIT_LIMIT)
  })
  it('does not count a different source against the first', async () => {
    client()
    for (let i = 0; i < SUBMIT_LIMIT; i++) await submitListing(PREV, form())
    state.source = 'b'.repeat(64)
    expect((await submitListing(PREV, form())).success).toBe(true)
  })
  it('does not count submissions that fail validation', async () => {
    client()
    for (let i = 0; i < SUBMIT_LIMIT + 2; i++) await submitListing(PREV, form({ name: 'A' }))
    expect((await submitListing(PREV, form())).success).toBe(true)
  })
  it('skips the limit when no source key can be made (local dev)', async () => {
    client()
    state.source = null
    for (let i = 0; i < SUBMIT_LIMIT + 3; i++) expect((await submitListing(PREV, form())).success).toBe(true)
  })
  it('frees the source after the window passes', () => {
    const t0 = 1_000_000
    for (let i = 0; i < SUBMIT_LIMIT; i++) expect(allowSubmission('k', t0)).toBe(true)
    expect(allowSubmission('k', t0 + 1)).toBe(false)
    expect(allowSubmission('k', t0 + SUBMIT_WINDOW_MS + 1)).toBe(true)
  })
})

describe('form', () => {
  it('renders the trap field hidden from people and from keyboards', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { createElement } = await import('react')
    const SubmitForm = (await import('../components/SubmitForm')).default
    const html = renderToStaticMarkup(createElement(SubmitForm))
    expect(html).toMatch(new RegExp(`<input[^>]*name="${HONEYPOT_FIELD}"[^>]*>`))
    expect(html).toContain('tabindex="-1"')
    expect(html).toContain('aria-hidden="true"')
  })
})
