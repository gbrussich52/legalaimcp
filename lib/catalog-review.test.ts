import { describe, it, expect } from 'vitest'
import { createHash } from 'node:crypto'
import { assertCatalogReview, catalogFingerprint, sourceFingerprint, normalize, MAX_REVIEW_SOURCES } from './catalog-review'

const listing = { slug: 'real-tool', name: 'Real Tool MCP', tagline: 'Search published decisions.', description: 'Search published court decisions with the maintainer MCP server.', external_url: 'https://vendor.example/tool', mcp_repo_url: null, mcp_install_command: null }
const source = '<main>Real Tool provides an MCP server to search published court decisions.</main>'
const now = new Date('2026-10-27T23:00:00Z')
const approved = () => ({ slug: listing.slug, decision: 'approved', reviewed_at: '2026-10-27', reviewer: 'Test reviewer', listing_sha256: catalogFingerprint(listing), identity_confirmed: true, capabilities_confirmed: true, mcp_confirmed: true, sources: [{ url: 'https://vendor.example/docs', kind: 'vendor', sha256: sourceFingerprint(source), quote: 'provides an MCP server to search published court decisions' }] })
const fetcher = async () => new Response(source)

describe('publication evidence gate', () => {
  it('blocks an HTTP-200 product with no claim review', async () => {
    await expect(assertCatalogReview(listing, { reviews: [], fetcher, now })).rejects.toThrow('source review')
  })
  it('accepts the exact reviewed copy with matching primary-source evidence', async () => {
    await expect(assertCatalogReview(listing, { reviews: [approved()], fetcher, now })).resolves.toBeUndefined()
  })
  it('blocks changed capabilities, links, prices and install commands', async () => {
    for (const change of [{ description: 'Calculates court deadlines.' }, { external_url: 'https://unrelated.example' }, { pricing_details: 'Free forever' }, { mcp_install_command: 'npx invented-package' }]) {
      await expect(assertCatalogReview({ ...listing, ...change }, { reviews: [approved()], fetcher, now })).rejects.toThrow('changed')
    }
  })
  it('blocks expired and future-dated reviews', async () => {
    for (const reviewed_at of ['2026-01-01', '2026-11-01', '2026-02-30', 'invalid']) {
      await expect(assertCatalogReview(listing, { reviews: [{ ...approved(), reviewed_at }], fetcher, now })).rejects.toThrow('date')
    }
  })
  it('blocks contradictory or changed source pages even if HTTP 200', async () => {
    await expect(assertCatalogReview(listing, { reviews: [approved()], fetcher: async () => new Response('We do not have an MCP server.'), now })).rejects.toThrow('source changed')
  })
  it('blocks unreadable and failing sources', async () => {
    await expect(assertCatalogReview(listing, { reviews: [approved()], fetcher: async () => new Response('Forbidden', { status: 403 }), now })).rejects.toThrow('source unavailable')
  })
  it('requires explicit identity, capability and MCP review', async () => {
    for (const field of ['identity_confirmed', 'capabilities_confirmed', 'mcp_confirmed']) {
      await expect(assertCatalogReview(listing, { reviews: [{ ...approved(), [field]: false }], fetcher, now })).rejects.toThrow('confirmed')
    }
  })
  it('does not accept search results or directory pages as primary evidence', async () => {
    const review = approved(); review.sources[0].kind = 'directory'
    await expect(assertCatalogReview(listing, { reviews: [review], fetcher, now })).rejects.toThrow('primary')
  })
  it('blocks the reported domain even under a new slug or www alias', async () => {
    await expect(assertCatalogReview({ ...listing, slug: 'different-name', external_url: 'https://www.deadlinewatch.com/anything' }, { reviews: [approved()], fetcher, now })).rejects.toThrow('misattribution')
  })
  it('requires the supporting quote to exist in the captured source', async () => {
    const review = approved(); review.sources[0].quote = 'Calculates statutes of limitations'
    await expect(assertCatalogReview(listing, { reviews: [review], fetcher, now })).rejects.toThrow('quote')
  })
  it('bounds source downloads even without a Content-Length header', async () => {
    await expect(assertCatalogReview(listing, { reviews: [approved()], fetcher: async () => new Response('x'.repeat(2_000_001)), now })).rejects.toThrow('size limit')
  })
  it('does not fetch a submitted URL when no trusted review exists', async () => {
    let calls = 0
    await expect(assertCatalogReview({ ...listing, external_url: 'http://127.0.0.1/private' }, { reviews: [], fetcher: async () => { calls++; return new Response(source) }, now })).rejects.toThrow('source review')
    expect(calls).toBe(0)
  })
  it('requires MCP evidence when only a repository or installation field asserts MCP', async () => {
    const plain = { ...listing, name: 'Real Tool', description: 'Search published decisions.', mcp_repo_url: 'https://github.com/maintainer/adapter' }
    const review = { ...approved(), listing_sha256: catalogFingerprint(plain), mcp_confirmed: false }
    await expect(assertCatalogReview(plain, { reviews: [review], fetcher, now })).rejects.toThrow('confirmed')
  })
  it('accepts a legitimate digit-prefixed vendor hostname',async()=>{
    const review=approved();review.sources[0].url='https://1102tools.com/docs'
    await expect(assertCatalogReview(listing,{reviews:[review],fetcher,now})).resolves.toBeUndefined()
  })
  it('does not turn an explicit negative MCP disclaimer into a positive integration claim',async()=>{
    const plain={...listing,name:'Real Tool',description:'General software. MCP support has not been established.'}
    const review={...approved(),listing_sha256:catalogFingerprint(plain),mcp_confirmed:false}
    await expect(assertCatalogReview(plain,{reviews:[review],fetcher,now})).resolves.toBeUndefined()
  })
})

// Claude Sonnet 5.5, 2026-11-27: audit mode. A changed page whose recorded quote is still there is not a finding.
describe('source drift with quote intact (audit mode)', () => {
  const drifted = async () => new Response(source + '<footer>New cookie banner 2026</footer>')
  const gone = async () => new Response('We do not have an MCP server. Different page entirely.')
  it('stays strict by default: a changed page blocks even if the quote is still there', async () => {
    await expect(assertCatalogReview(listing, { reviews: [approved()], fetcher: drifted, now })).rejects.toThrow('source changed')
  })
  it('passes and reports drift when every quote is intact', async () => {
    const seen: Array<{ url: string }> = []
    await expect(assertCatalogReview(listing, { reviews: [approved()], fetcher: drifted, now, onSourceDrift: (d) => seen.push(d) })).resolves.toBeUndefined()
    expect(seen).toEqual([{ slug: 'real-tool', url: 'https://vendor.example/docs' }])
  })
  it('flags a changed page when the quote is gone, and names the quote', async () => {
    await expect(assertCatalogReview(listing, { reviews: [approved()], fetcher: gone, now, onSourceDrift: () => {} })).rejects.toThrow(/source changed; review it again.*provides an MCP server/)
  })
  // Claude Sonnet 5.5, 2026-12-02: a hidden source is checked like a visible one in audit mode. The old strict rule failed
  // captainlegal, merit and taiwan-legal-rag on every page edit while their quotes were intact (3 of the 10 findings of 2026-12-02).
  it('passes and reports drift for a hidden (show:false) source whose quote is intact', async () => {
    const review = approved(); (review.sources[0] as { show?: false }).show = false
    const seen: Array<{ url: string }> = []
    await expect(assertCatalogReview(listing, { reviews: [review], fetcher: drifted, now, onSourceDrift: (d) => seen.push(d) })).resolves.toBeUndefined()
    expect(seen).toEqual([{ slug: 'real-tool', url: 'https://vendor.example/docs' }])
  })
  it('still blocks a changed hidden source in strict mode (no audit callback)', async () => {
    const review = approved(); (review.sources[0] as { show?: false }).show = false
    await expect(assertCatalogReview(listing, { reviews: [review], fetcher: drifted, now })).rejects.toThrow('source changed')
  })
  it('flags a hidden source whose quote is gone and never prints that quote', async () => {
    const review = approved(); (review.sources[0] as { show?: false }).show = false
    const failures: Array<{ kind: string; detail: string }> = []
    await expect(assertCatalogReview(listing, { reviews: [review], fetcher: gone, now, onSourceDrift: () => {}, onSourceFailure: (f) => failures.push(f) })).rejects.toThrow('source changed')
    expect(failures).toHaveLength(1); expect(failures[0].kind).toBe('quote_missing')
    expect(JSON.stringify(failures)).not.toContain('provides an MCP server')
  })
  it('keeps the strict rule for a source with no usable quote', async () => {
    const review = approved(); review.sources[0].quote = ''
    await expect(assertCatalogReview(listing, { reviews: [review], fetcher: drifted, now, onSourceDrift: () => {} })).rejects.toThrow('quote are required')
  })
  it('does not report drift when the page is unchanged', async () => {
    const seen: unknown[] = []
    await assertCatalogReview(listing, { reviews: [approved()], fetcher, now, onSourceDrift: (d) => seen.push(d) })
    expect(seen).toEqual([])
  })
})

// Claude Sonnet 5.5, 2026-12-02: redirects, every failing source, and entity decoding.
describe('primary source redirects', () => {
  const withUrl = (url: string) => { const review = approved(); review.sources[0].url = url; return review }
  const redirect = (status: number, location: string | null) => new Response(null, { status, headers: location ? { location } : {} })
  it('follows www to apex on the same registrable domain, by hand and without cookies', async () => {
    const calls: Array<{ url: string; redirect?: string }> = []
    const fetcher2 = async (url: URL | string, init?: RequestInit) => { calls.push({ url: String(url), redirect: init?.redirect }); return String(url).startsWith('https://www.') ? redirect(301, 'https://vendor.example/docs') : new Response(source) }
    await expect(assertCatalogReview(listing, { reviews: [withUrl('https://www.vendor.example/docs')], fetcher: fetcher2 as typeof fetch, now })).resolves.toBeUndefined()
    expect(calls.map((c) => c.url)).toEqual(['https://www.vendor.example/docs', 'https://vendor.example/docs'])
    expect(calls.every((c) => c.redirect === 'manual')).toBe(true)
  })
  it('follows a relative Location on the same host', async () => {
    const fetcher2 = async (url: URL | string) => String(url).endsWith('/old') ? redirect(308, '/docs') : new Response(source)
    await expect(assertCatalogReview(listing, { reviews: [withUrl('https://vendor.example/old')], fetcher: fetcher2 as typeof fetch, now })).resolves.toBeUndefined()
  })
  it('reports a cross-domain redirect as its own kind with the target', async () => {
    const fetcher2 = async () => redirect(302, 'https://elsewhere.example/docs')
    await expect(assertCatalogReview(listing, { reviews: [approved()], fetcher: fetcher2 as typeof fetch, now })).rejects.toMatchObject({ kind: 'redirect_cross_domain', target: 'https://elsewhere.example/docs', message: expect.stringContaining('https://elsewhere.example/docs') })
  })
  it('does not treat a shared host suffix as one domain', async () => {
    const fetcher2 = async () => redirect(302, 'https://other.github.io/docs')
    await expect(assertCatalogReview(listing, { reviews: [withUrl('https://mine.github.io/docs')], fetcher: fetcher2 as typeof fetch, now })).rejects.toMatchObject({ kind: 'redirect_cross_domain' })
  })
  it('refuses a downgrade to http, a redirect with no Location, and a loop', async () => {
    await expect(assertCatalogReview(listing, { reviews: [approved()], fetcher: (async () => redirect(301, 'http://vendor.example/docs')) as typeof fetch, now })).rejects.toMatchObject({ kind: 'redirect_insecure' })
    await expect(assertCatalogReview(listing, { reviews: [approved()], fetcher: (async () => redirect(301, null)) as typeof fetch, now })).rejects.toMatchObject({ kind: 'unavailable' })
    await expect(assertCatalogReview(listing, { reviews: [approved()], fetcher: (async () => redirect(301, 'https://vendor.example/docs')) as typeof fetch, now })).rejects.toMatchObject({ kind: 'redirect_loop' })
  })
  it('names the URL and the cause when a fetch itself fails, not a bare "fetch failed"', async () => {
    const boom = async () => { throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNRESET' } }) }
    await expect(assertCatalogReview(listing, { reviews: [approved()], fetcher: boom as typeof fetch, now })).rejects.toMatchObject({ kind: 'fetch_failed', message: expect.stringMatching(/https:\/\/vendor\.example\/docs.*ECONNRESET/) })
  })
  it('lets a budget or other non-fetch error through unchanged', async () => {
    class Budget extends Error {}
    await expect(assertCatalogReview(listing, { reviews: [approved()], fetcher: (async () => { throw new Budget('budget') }) as typeof fetch, now })).rejects.toBeInstanceOf(Budget)
  })
})

describe('every failing source of a listing (audit mode)', () => {
  const three = () => {
    const review = approved()
    review.sources = [
      { ...review.sources[0], url: 'https://vendor.example/a' },
      { ...review.sources[0], url: 'https://vendor.example/b', quote: 'a sentence that is not on any page at all' },
      { ...review.sources[0], url: 'https://vendor.example/c', quote: 'another sentence that is not on any page' },
    ]
    return review
  }
  const pages = async (url: URL | string) => String(url).endsWith('/a') ? new Response(source) : new Response(source + '<footer>changed</footer>')
  it('keeps checking after the first failure and reports each one', async () => {
    const failures: Array<{ url: string; kind: string }> = []
    await expect(assertCatalogReview(listing, { reviews: [three()], fetcher: pages as typeof fetch, now, onSourceDrift: () => {}, onSourceFailure: (f) => failures.push(f) })).rejects.toThrow(/2 of 3 sources failed/)
    expect(failures.map((f) => [f.url, f.kind])).toEqual([['https://vendor.example/b', 'quote_missing'], ['https://vendor.example/c', 'quote_missing']])
  })
  it('stops at the first failure when no failure callback is given (publication and admission)', async () => {
    let fetched = 0
    await expect(assertCatalogReview(listing, { reviews: [three()], fetcher: (async (u: URL | string) => { fetched++; return pages(u) }) as typeof fetch, now })).rejects.toThrow('source changed')
    expect(fetched).toBe(2)
  })
  it('does not call the failure callback for a clean listing', async () => {
    const failures: unknown[] = []
    await assertCatalogReview(listing, { reviews: [approved()], fetcher, now, onSourceDrift: () => {}, onSourceFailure: (f) => failures.push(f) })
    expect(failures).toEqual([])
  })
})

describe('normalize decodes HTML entities', () => {
  it('turns named and numeric entities into the characters a reader sees', () => {
    expect(normalize('<p>Fish &amp; Chips&nbsp;&#39;x&#39; &quot;y&quot; &apos;z&apos; &#x27;w&#x27; &lt;b&gt; &#8217;</p>')).toBe("Fish & Chips 'x' \"y\" 'z' 'w' <b> \u2019")
  })
  it('decodes once, so a double-escaped entity stays one level escaped', () => {
    expect(normalize('&amp;amp; &amp;#39;')).toBe('&amp; &#39;')
  })
  it('matches a quote written with an apostrophe against a page that holds an entity', async () => {
    const page = '<main>Concord&#39;s MCP server &amp; its tools wait for approval.</main>'
    const review = approved(); review.sources[0].quote = "Concord's MCP server & its tools wait for approval."; review.sources[0].sha256 = sourceFingerprint(page)
    await expect(assertCatalogReview(listing, { reviews: [review], fetcher: async () => new Response(page), now })).resolves.toBeUndefined()
  })
  it('leaves every recorded source fingerprint unchanged: the hash still uses the old, non-decoding text', () => {
    const page = '<p>A &amp; B&#39;s   page</p>'
    expect(sourceFingerprint(page)).toBe(createHash('sha256').update('A &amp; B&#39;s page').digest('hex'))
  })
  it('ignores an entity that decodes to a tag, so decoded text is never re-read as markup', () => {
    expect(normalize('x &lt;script&gt;alert(1)&lt;/script&gt; y')).toBe('x <script>alert(1)</script> y')
  })
})

// Claude Fable 5.2, 2026-12-27: the limit moved from five to eight sources. Eight pass the count rule; nine are refused with the new message.
describe('source count limit', () => {
  it('is eight', () => { expect(MAX_REVIEW_SOURCES).toBe(8) })
  it('accepts a record with eight sources', async () => {
    const review = approved(); review.sources = Array.from({ length: 8 }, () => ({ ...review.sources[0] }))
    await expect(assertCatalogReview(listing, { reviews: [review], fetcher, now })).resolves.toBeUndefined()
  })
  it('refuses a record with nine sources and says maximum eight', async () => {
    const review = approved(); review.sources = Array.from({ length: 9 }, () => ({ ...review.sources[0] }))
    await expect(assertCatalogReview(listing, { reviews: [review], fetcher, now })).rejects.toThrow('maximum eight sources')
  })
})
