// Claude Sonnet 5.5, 2026-12-03: property tests for implicit rules of the search, listing, MCP output, admin session and featured-pricing code. Pure and offline. `it.fails` marks a counterexample found on current main that is reported, not fixed.
import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { createHmac } from 'node:crypto'
import { rankSearchResults, searchScore, searchTerms, sanitizeSearchQuery } from './search'
import { toListItem, toDetailItem, ListItem, DetailItem } from './mcp-results'
import { featuredState, filterEligibleFeaturedListings, filterPickerListings, formatFeaturedPrice, FEATURED_PRICE_CENTS } from './featured-pricing'
import { verifyAdminPassword } from './password'
import { createSessionToken, verifySessionToken } from './admin-session'
import { generateSlug } from './catalog-review'
import { SITE_URL, CATEGORY_LABELS, PRICING_LABELS } from './constants'
import registry from './catalog-reviews.json'

const RUNS = 300
const nastyChar = fc.oneof(fc.constantFrom('(', ')', ',', '%', '*', '\\', '.', ' ', 'a', 'b'), fc.string({ unit: 'grapheme', minLength: 1, maxLength: 1 }))
const nasty = (maxLength: number) => fc.string({ unit: nastyChar, maxLength })
const vocab = ['contract', 'review', 'intake', 'billing', 'research', 'clio', 'zzz', 'the', 'ai', 'legal']
const words = fc.array(fc.constantFrom(...vocab), { maxLength: 4 }).map((w) => w.join(' '))
const searchRow = fc.record({
  name: words, tagline: fc.option(words, { nil: null }), description: words, category_label: words,
  verified: fc.boolean(), verified_at: fc.option(fc.constant('2026-01-01'), { nil: null }), featured: fc.boolean(),
})

describe('search invariants', () => {
  it('I1: every ranked result matches a requested term, comes from the input, is unique, and fits the limit', () => {
    fc.assert(
      fc.property(fc.array(searchRow, { maxLength: 30 }), nasty(60), fc.integer({ min: 1, max: 25 }), (rows, q, limit) => {
        const terms = searchTerms(q)
        const out = rankSearchResults(rows, terms, limit)
        expect(out.length).toBeLessThanOrEqual(limit)
        expect(new Set(out).size).toBe(out.length)
        for (const r of out) {
          expect(rows).toContain(r)
          expect(searchScore(r, terms)).toBeGreaterThan(0)
        }
        // Nothing that scores above zero was dropped unless the limit cut it.
        const matching = rows.filter((r) => searchScore(r, terms) > 0).length
        expect(out.length).toBe(Math.min(matching, limit))
      }),
      { numRuns: RUNS },
    )
  })

  it('I2: tie-break order is verified, then featured, then name, after score', () => {
    fc.assert(
      fc.property(fc.array(searchRow, { maxLength: 30 }), (rows) => {
        const terms = ['contract']
        const out = rankSearchResults(rows, terms, 25)
        const key = (r: (typeof rows)[number]) => [searchScore(r, terms), Number(Boolean(r.verified && r.verified_at)), Number(r.featured)]
        for (let i = 1; i < out.length; i++) {
          const a = key(out[i - 1])
          const b = key(out[i])
          for (let k = 0; k < 3; k++) {
            if (a[k] !== b[k]) { expect(a[k]).toBeGreaterThan(b[k]); break }
          }
        }
      }),
      { numRuns: RUNS },
    )
  })

  it('I3: search terms are at most 4, lowercase, and free of the characters that break a PostgREST or() string', () => {
    fc.assert(
      fc.property(nasty(200), (q) => {
        const terms = searchTerms(q)
        expect(terms.length).toBeLessThanOrEqual(4)
        for (const t of terms) {
          expect(t).toBe(t.toLowerCase())
          expect(t).not.toMatch(/[,()*\\%]/)
          expect(t.length).toBeGreaterThan(0)
        }
      }),
      { numRuns: RUNS },
    )
  })

  // Counterexample found on main: the /servers?q= guard strips ( ) , % but keeps * and \, which PostgREST reads as a wildcard and an escape.
  // searchTerms (the MCP path) strips them; sanitizeSearchQuery (the web path) does not. Wildcard only; no filter injection, no unpublished rows.
  it.fails('I4: the web search guard strips every character the MCP search guard strips (counterexample: "*")', () => {
    fc.assert(
      fc.property(nasty(120), (q) => {
        expect(sanitizeSearchQuery(q)).not.toMatch(/[,()*\\%]/)
      }),
      { numRuns: RUNS },
    )
  })
})

describe('MCP output invariants', () => {
  const realSlugs = (registry.reviews as { slug: string }[]).map((r) => r.slug)
  const nullable = (a: fc.Arbitrary<string>) => fc.option(a, { nil: null })
  const row = fc.record({
    slug: fc.oneof(fc.constantFrom(...realSlugs), fc.string({ maxLength: 30 })),
    name: fc.string({ maxLength: 40 }),
    tagline: nullable(fc.string({ maxLength: 80 })),
    category: fc.constantFrom(...Object.keys(CATEGORY_LABELS)), // the database column is an enum, so only these values exist
    pricing_model: fc.oneof(fc.constantFrom(...Object.keys(PRICING_LABELS)), fc.string({ maxLength: 10 })),
    pricing_details: nullable(fc.string({ maxLength: 60 })),
    verified: fc.boolean(),
    verified_at: nullable(fc.constantFrom('2026-11-02T10:00:00Z', '2026-01-01', '')),
    external_url: nullable(fc.webUrl()),
    mcp_repo_url: nullable(fc.webUrl()),
    mcp_install_command: nullable(fc.string({ maxLength: 40 })),
    creator_name: nullable(fc.string({ maxLength: 30 })),
    description: nullable(fc.string({ maxLength: 200 })),
  })

  it('I5: list and detail output parse against their declared schemas for any row', () => {
    fc.assert(
      fc.property(row, (r) => {
        expect(ListItem.safeParse(toListItem(r)).success).toBe(true)
        expect(DetailItem.safeParse(toDetailItem(r)).success).toBe(true)
      }),
      { numRuns: RUNS },
    )
  })

  // Counterexample found on main: a category such as "valueOf" finds Object.prototype.valueOf in CATEGORY_LABELS, so category_label is a function, not a string.
  // The database column is an enum and the MCP tool input is an enum, so no outside input reaches it today.
  it.fails('I5b: list output parses against its schema even for a category name that is not in the enum (counterexample: "valueOf")', () => {
    fc.assert(
      fc.property(fc.constantFrom('valueOf', 'constructor', 'toString', '__proto__', 'hasOwnProperty'), (category) => {
        const r = { slug: 's', name: 'n', category, pricing_model: 'free' }
        expect(ListItem.safeParse(toListItem(r)).success).toBe(true)
      }),
      { numRuns: 50 },
    )
  })

  it('I6: a link is reported verified only together with a date, the listing URL is built from the slug, and no row field leaks into extra keys', () => {
    fc.assert(
      fc.property(row, (r) => {
        const out = toListItem(r)
        expect(out.links_verified).toBe(Boolean(r.verified && r.verified_at))
        expect(out.links_verified_at !== null).toBe(out.links_verified)
        expect(out.listing_url).toBe(`${SITE_URL}/servers/${r.slug}`)
        expect(out).not.toHaveProperty('description')
      }),
      { numRuns: RUNS },
    )
  })
})

describe('featured listing and pricing invariants', () => {
  const h = 3_600_000
  const now = new Date('2026-12-03T12:00:00Z')
  const until = fc.oneof(fc.constant(null), fc.integer({ min: -2000, max: 2000 }).filter((n) => n !== 0).map((n) => new Date(now.getTime() + n * h).toISOString()))
  const pl = fc.record({ id: fc.uuid(), slug: fc.string({ maxLength: 20 }), name: fc.string({ maxLength: 20 }), featured: fc.constantFrom(true, false, null), featured_until: until })

  it('I7: the picker offers a listing only when it has no live placement, and every state is exactly one of three', () => {
    fc.assert(
      fc.property(fc.array(pl, { maxLength: 20 }), (ls) => {
        const eligible = filterEligibleFeaturedListings(ls, now)
        for (const l of ls) {
          const s = featuredState(l.featured, l.featured_until, now)
          expect(['editorial', 'paid-active', 'none']).toContain(s)
          expect(eligible.includes(l)).toBe(s === 'none')
          if (l.featured && l.featured_until == null) expect(s).toBe('editorial')
        }
      }),
      { numRuns: RUNS },
    )
  })

  it('I8: picker search returns exactly the listings whose name or slug contains the text, in the original order', () => {
    fc.assert(
      fc.property(fc.array(pl, { maxLength: 20 }), fc.string({ maxLength: 4 }), (ls, q) => {
        const needle = q.trim().toLowerCase()
        const want = needle ? ls.filter((l) => l.name.toLowerCase().includes(needle) || l.slug.toLowerCase().includes(needle)) : ls
        expect(filterPickerListings(ls, q)).toEqual(want)
      }),
      { numRuns: RUNS },
    )
  })

  it('I9: the displayed price parses back to the price in cents and the catalog price is $69', () => {
    expect(FEATURED_PRICE_CENTS).toBe(6900)
    expect(formatFeaturedPrice()).toBe('$69')
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 10_000_000 }), (cents) => {
        const s = formatFeaturedPrice(cents)
        expect(Math.round(Number(s.slice(1)) * 100)).toBe(cents)
      }),
      { numRuns: RUNS },
    )
  })
})

describe('admin session and password invariants', () => {
  const pw = fc.string({ minLength: 1, maxLength: 40 })
  const clock = fc.integer({ min: 1_700_000_000_000, max: 1_900_000_000_000 })

  it('I10: changing any one character of a valid session token makes it refused', () => {
    fc.assert(
      fc.property(pw, clock, fc.nat(), fc.constantFrom('0', '1', 'f', 'a', '.', 'x'), (p, now, pos, ch) => {
        const tok = createSessionToken(p, now)
        const i = pos % tok.length
        if (tok[i] === ch) return
        const bad = tok.slice(0, i) + ch + tok.slice(i + 1)
        expect(verifySessionToken(bad, p, now + 1000)).toBe(false)
      }),
      { numRuns: RUNS },
    )
  })

  it('I11: a token with a valid signature but a later expiry than we signed is refused (the expiry is covered by the signature)', () => {
    fc.assert(
      fc.property(pw, clock, fc.integer({ min: 1, max: 10_000_000 }), (p, now, extra) => {
        const [exp, nonce, sig] = createSessionToken(p, now).split('.')
        const stretched = `${Number(exp) + extra}.${nonce}.${sig}`
        expect(verifySessionToken(stretched, p, now + 1000)).toBe(false)
      }),
      { numRuns: RUNS },
    )
  })

  it('I12: with no admin password configured, nothing is accepted, and a token never verifies for an empty or missing password', () => {
    fc.assert(
      fc.property(pw, clock, fc.string({ maxLength: 120 }), (p, now, junk) => {
        expect(verifySessionToken(createSessionToken(p, now), undefined, now)).toBe(false)
        expect(verifySessionToken(createSessionToken(p, now), '', now)).toBe(false)
        expect(verifySessionToken(junk, p, now)).toBe(false)
        expect(verifySessionToken(undefined, p, now)).toBe(false)
      }),
      { numRuns: RUNS },
    )
    // Sanity that the signature is an HMAC we can compute independently of the module.
    const t = createSessionToken('pw', 1_800_000_000_000)
    const [exp, nonce, sig] = t.split('.')
    const key = createHmac('sha256', 'legalaimcp-admin-session-v1').update('pw').digest()
    expect(createHmac('sha256', key).update(`${exp}.${nonce}`).digest('hex')).toBe(sig)
  })

  it('I13: the password check is exactly string equality, for any pair of strings', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'grapheme', maxLength: 30 }), fc.string({ unit: 'grapheme', maxLength: 30 }), (a, b) => {
        expect(verifyAdminPassword(a, b)).toBe(a === b)
        expect(verifyAdminPassword(a, a)).toBe(true)
      }),
      { numRuns: RUNS },
    )
  })
})

describe('listing slug invariants', () => {
  // Counterexample found on main: generateSlug keeps only ASCII word characters, so a name with no ASCII letters or digits gives ''.
  // The approve action only appends a suffix when the slug already exists, so '' would be saved and its page would be /servers/.
  // Reachable only through an admin approving a public submission whose name has no ASCII letters or digits.
  it.fails('I14: every non-blank listing name gets a non-empty slug (counterexample: "日本語")', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'grapheme', minLength: 1, maxLength: 40 }).filter((n) => n.trim().length > 0), (name) => {
        expect(generateSlug(name).length).toBeGreaterThan(0)
      }),
      { numRuns: RUNS },
    )
  })

  it('I15: a generated slug is URL-safe, so /servers/<slug> is one path segment that resolves back to the same slug', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'grapheme', maxLength: 60 }), (name) => {
        const slug = generateSlug(name)
        expect(slug).toMatch(/^[a-z0-9_-]*$/)
        expect(slug).not.toMatch(/^-|-$|--/)
        if (!slug) return
        const url = new URL(`${SITE_URL}/servers/${slug}`)
        const parts = url.pathname.split('/').filter(Boolean)
        expect(parts).toEqual(['servers', slug])
        expect(url.search + url.hash).toBe('')
      }),
      { numRuns: RUNS },
    )
  })
})
