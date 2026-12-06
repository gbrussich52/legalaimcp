// Claude Sonnet 5.5, 2026-12-05: the /best date follows the listings it shows.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { newestCheckDate } from './newest-check-date'

describe('newestCheckDate', () => {
  it('returns the newest verified_at, formatted in UTC', () => {
    expect(newestCheckDate([{ verified_at: '2026-10-17T03:00:00Z' }, { verified_at: '2026-12-04T23:59:00Z' }, { verified_at: '2026-11-01T00:00:00Z' }])).toBe('December 4, 2026')
  })
  it('ignores null, missing and unreadable dates', () => {
    expect(newestCheckDate([{ verified_at: null }, {}, { verified_at: 'not a date' }, { verified_at: '2026-11-02T10:00:00Z' }])).toBe('November 2, 2026')
  })
  it('returns null when no listing has a date, so the page prints no date', () => {
    expect(newestCheckDate([])).toBeNull()
    expect(newestCheckDate([{ verified_at: null }])).toBeNull()
  })
  it('moves when a newer listing appears', () => {
    const base = [{ verified_at: '2026-10-17T00:00:00Z' }]
    expect(newestCheckDate(base)).toBe('October 17, 2026')
    expect(newestCheckDate([...base, { verified_at: '2026-12-05T00:00:00Z' }])).toBe('December 5, 2026')
  })
  it('the page no longer hard-codes a date', () => {
    const page = readFileSync(resolve(__dirname, '../app/best/legal-mcp-servers/page.tsx'), 'utf8')
    expect(page).not.toMatch(/Reviewed (October|November|December) \d/)
    expect(page).toContain('newestCheckDate(listings)')
  })
})
