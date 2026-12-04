// Claude Sonnet 5.5, 2026-12-03: one fast-check property per past fix in pure logic (search, logo URL, CSRF origin, ranking, admin session, category counts, MCP endpoint URLs, SEO length builders). Each was run against the old code to prove it fails there; see docs/quality/2026-12-03-bugs-invariants-deadcode.md.
import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { sanitizeSearchQuery, rankSearchResults, searchScore } from './search'
import { sanitizeLogoUrl } from './logo-url'
import { isSameOriginRequest } from './origin'
import { createSessionToken, verifySessionToken, SESSION_TTL_SECONDS } from './admin-session'
import { countListingsByCategory } from './category-counts'
import { isMcpEndpointUrl } from './mcp-endpoint'
import { fitTitle, fitDescription, FILLER, TITLE_MAX, DESC_MAX } from './seo-meta'
import { CATEGORY_LABELS } from './constants'

const RUNS = 300
// Plain unicode strings rarely contain the characters that matter, so mix them in on purpose.
const nastyChar = fc.oneof(fc.constantFrom('(', ')', ',', '%', '*', '\\', '.', ' ', 'a', 'b'), fc.string({ unit: 'grapheme', minLength: 1, maxLength: 1 }))
const nasty = (maxLength: number) => fc.string({ unit: nastyChar, maxLength })
// Prose of any length, so titles and descriptions cross their limits often.
const prose = fc.oneof(fc.lorem({ maxCount: 60 }), fc.lorem({ maxCount: 12, mode: 'sentences' }), fc.string({ unit: 'grapheme', maxLength: 400 }))

describe('bug properties', () => {
  // 243bfd1 (2026-06-10): the search box value went straight into a PostgREST .or() string.
  it('243bfd1: sanitized search text cannot carry or() structural characters and stays at 100 chars', () => {
    fc.assert(
      fc.property(nasty(400), (q) => {
        const out = sanitizeSearchQuery(q)
        expect(out.length).toBeLessThanOrEqual(100)
        expect(out).not.toMatch(/[(),%]/)
      }),
      { numRuns: RUNS },
    )
  })

  // f5b5bf4 (2026-06-10): logo_url rendered raw into <img src>.
  it('f5b5bf4: a logo URL is either null or an https URL with no credentials and a dotted host', () => {
    const scheme = fc.constantFrom('https://', 'http://', 'javascript:', 'data:', 'file://', 'HTTPS://', '//', '')
    const raw = fc.oneof(
      nasty(80),
      fc.tuple(scheme, fc.string({ maxLength: 40 })).map(([s, r]) => s + r),
      fc.tuple(fc.webUrl(), fc.constantFrom('user:pw@', 'a@', '')).map(([u, c]) => u.replace('://', `://${c}`)),
    )
    fc.assert(
      fc.property(raw, (r) => {
        const out = sanitizeLogoUrl(r)
        if (out === null) return
        const u = new URL(out)
        expect(u.protocol).toBe('https:')
        expect(u.username).toBe('')
        expect(u.password).toBe('')
        expect(u.hostname).toContain('.')
      }),
      { numRuns: RUNS },
    )
    // Fixed hostile inputs must be refused.
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'http://a.com/x.png', 'https://u:p@a.com/x.png', 'https://localhost/x.png']) {
      expect(sanitizeLogoUrl(bad)).toBeNull()
    }
  })

  // 7d04ef5 (2026-06-10): admin mutations had no same-origin check (CSRF).
  it('7d04ef5: cross-site requests are refused and a matching origin is accepted', () => {
    const host = fc.tuple(fc.domain(), fc.option(fc.integer({ min: 1024, max: 65535 }), { nil: undefined })).map(([d, p]) => (p ? `${d}:${p}` : d))
    const reader = (m: Record<string, string>) => ({ get: (k: string) => m[k.toLowerCase()] ?? null })
    fc.assert(
      fc.property(host, host, fc.constantFrom('cross-site', 'same-site', 'bogus'), (h, other, site) => {
        // Browser says cross-site or same-site: always refused, even with a matching Origin.
        expect(isSameOriginRequest(reader({ 'sec-fetch-site': site, origin: `https://${h}`, host: h }))).toBe(false)
        // Same-origin with a matching Origin and host: accepted.
        expect(isSameOriginRequest(reader({ 'sec-fetch-site': 'same-origin', origin: `https://${h}`, host: h }))).toBe(true)
        // Origin names a different host: refused.
        if (other !== h) expect(isSameOriginRequest(reader({ origin: `https://${other}`, host: h }))).toBe(false)
      }),
      { numRuns: RUNS },
    )
  })

  // 2394ea6 (2026-11-12): MCP search cut by verified then featured, ignoring relevance.
  it('2394ea6: ranked search drops non-matches and never puts a lower score above a higher one', () => {
    const word = fc.constantFrom('contract', 'review', 'intake', 'billing', 'research', 'clio', 'zzz')
    const text = fc.array(word, { maxLength: 4 }).map((w) => w.join(' '))
    const row = fc.record({
      name: text,
      tagline: text,
      description: text,
      category_label: text,
      verified: fc.boolean(),
      verified_at: fc.option(fc.constant('2026-01-01'), { nil: null }),
      featured: fc.boolean(),
    })
    const terms = fc.array(fc.constantFrom('contract', 'review', 'intake', 'billing'), { minLength: 1, maxLength: 3 })
    fc.assert(
      fc.property(fc.array(row, { maxLength: 30 }), terms, fc.integer({ min: 1, max: 25 }), (rows, t, limit) => {
        const out = rankSearchResults(rows, t, limit)
        expect(out.length).toBeLessThanOrEqual(limit)
        const scores = out.map((r) => searchScore(r, t))
        for (const s of scores) expect(s).toBeGreaterThan(0)
        for (let i = 1; i < scores.length; i++) expect(scores[i - 1]).toBeGreaterThanOrEqual(scores[i])
      }),
      { numRuns: RUNS },
    )
  })

  // fb392e6 (2026-09-04): the admin cookie was the fixed string "authenticated".
  it('fb392e6: only a token we signed, unexpired, with the current password is accepted', () => {
    const hex = (n: number) => fc.stringMatching(new RegExp(`^[0-9a-f]{${n}}$`))
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 40 }), fc.string({ minLength: 1, maxLength: 40 }), fc.integer({ min: 1_700_000_000_000, max: 1_900_000_000_000 }), hex(32), hex(64), (pw, other, now, nonce, sig) => {
        const tok = createSessionToken(pw, now)
        expect(verifySessionToken(tok, pw, now + 1000)).toBe(true)
        // Expired exactly at the TTL.
        expect(verifySessionToken(tok, pw, now + SESSION_TTL_SECONDS * 1000)).toBe(false)
        // A different password (rotation) revokes it.
        if (other !== pw) expect(verifySessionToken(tok, other, now + 1000)).toBe(false)
        // A forged, well-formed, unexpired token with a random signature is refused.
        const exp = Math.floor(now / 1000) + 1000
        expect(verifySessionToken(`${exp}.${nonce}.${sig}`, pw, now)).toBe(false)
        // The old fixed cookie value is refused.
        expect(verifySessionToken('authenticated', pw, now)).toBe(false)
      }),
      { numRuns: RUNS },
    )
  })

  // b93dcb8 (2026-09-05): home page counts were keyed by the DB value (document_processing), but cards look up the URL slug (document-processing).
  it('b93dcb8: category counts are keyed by URL slug and add up to the row count', () => {
    const cat = fc.constantFrom(...Object.keys(CATEGORY_LABELS))
    fc.assert(
      fc.property(fc.array(cat, { maxLength: 60 }), (cats) => {
        const counts = countListingsByCategory(cats.map((category) => ({ category })))
        let sum = 0
        for (const [k, v] of Object.entries(counts)) {
          expect(k).not.toContain('_')
          sum += v
        }
        expect(sum).toBe(cats.length)
        for (const c of new Set(cats)) expect(counts[c.replace(/_/g, '-')]).toBe(cats.filter((x) => x === c).length)
      }),
      { numRuns: RUNS },
    )
  })

  // 852f9c7 (2026-11-26): MCP server endpoint URLs were printed as links to a "repository" and returned 4XX to crawlers.
  it('852f9c7: an MCP endpoint URL is recognized, a code-host URL is not, and nothing throws', () => {
    const host = fc.domain().filter((d) => !/(^|\.)(github\.com|gitlab\.com|bitbucket\.org|codeberg\.org)$/.test(d))
    fc.assert(
      fc.property(host, fc.constantFrom('/mcp', '/sse', '/v1/mcp', '/MCP/'), fc.constantFrom('github.com', 'gitlab.com', 'www.github.com', 'bitbucket.org', 'codeberg.org'), nasty(60), (h, path, repo, junk) => {
        expect(isMcpEndpointUrl(`https://${h}${path}`)).toBe(true)
        expect(isMcpEndpointUrl(`https://${repo}/owner/mcp`)).toBe(false)
        expect(() => isMcpEndpointUrl(junk)).not.toThrow()
      }),
      { numRuns: RUNS },
    )
  })

  // abbca3f (2026-11-12): page titles and descriptions built from raw data ran past the Ahrefs limits.
  it('abbca3f: fitted titles stay within 60 chars and fitted descriptions within 155', () => {
    const filler = fc.constantFrom(...Object.values(FILLER))
    fc.assert(
      fc.property(prose, filler, (s, f) => {
        const t = fitTitle(s)
        const title = typeof t === 'string' ? t : t.absolute
        expect(title.length).toBeLessThanOrEqual(TITLE_MAX)
        expect(fitDescription(s, f).length).toBeLessThanOrEqual(DESC_MAX)
      }),
      { numRuns: RUNS },
    )
  })
})
