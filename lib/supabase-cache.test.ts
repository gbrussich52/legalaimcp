import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchPublicCatalog, createSchemaClient, CATALOG_CACHE_REVISION, CATALOG_FETCH_TIMEOUT_MS } from './supabase'

describe('public catalog cache boundary', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('bounds public GET/HEAD freshness while retaining request headers', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}'))
    vi.stubGlobal('fetch', fetchMock)
    for (const method of ['GET', 'HEAD']) {
      await fetchPublicCatalog('https://example.test/listings', { method, headers: { accept: 'application/json' } })
      const options = fetchMock.mock.lastCall![1]
      expect(options.cache).toBe('force-cache')
      expect(options.next.revalidate).toBeGreaterThan(0)
      expect(options.next.revalidate).toBeLessThanOrEqual(300)
      expect(options.headers.accept).toBe('application/json')
      expect(options.headers['x-client-info']).toContain(`catalog/${CATALOG_CACHE_REVISION}`)
    }
  })
  it('preserves SDK/authentication headers while separating the corrected read cache', async () => {
    const fetchMock=vi.fn().mockResolvedValue(new Response('{}'));vi.stubGlobal('fetch',fetchMock)
    await fetchPublicCatalog(new Request('https://example.test/listings',{headers:{authorization:'Bearer fictional-test','x-client-info':'supabase-js/test'}}))
    expect(fetchMock.mock.lastCall![1].headers).toMatchObject({authorization:'Bearer fictional-test','x-client-info':`supabase-js/test; catalog/${CATALOG_CACHE_REVISION}`})
  })
  it('never caches submission mutations, including Request objects', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}'))
    vi.stubGlobal('fetch', fetchMock)
    for (const method of ['POST', 'PATCH', 'DELETE']) {
      await fetchPublicCatalog('https://example.test/submissions', { method, body: '{}' })
      expect(fetchMock.mock.lastCall![1]).toMatchObject({ cache: 'no-store', next: { revalidate: 0 }, body: '{}' })
    }
    await fetchPublicCatalog(new Request('https://example.test/submissions', { method: 'POST' }))
    expect(fetchMock.mock.lastCall![1]).toMatchObject({ cache: 'no-store', next: { revalidate: 0 } })
  })
})

// Claude Fable 5.2, 2026-12-26: a stalled Supabase read must end inside the
// MCP route's 30-second limit. Before the fix this read made 4 attempts and
// took 47 seconds (10s timeout x 4, plus 1s + 2s + 4s waits in postgrest-js).
describe('stalled catalog read', () => {
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

  /** A fetch that never answers; it rejects only when its signal aborts, as Node's fetch does. */
  function stallForever() {
    return vi.fn((_input: unknown, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason))
    }))
  }
  /** AbortSignal.timeout runs on a real clock; this copy runs on vitest's fake one and aborts with the same TimeoutError. */
  function fakeTimeoutSignal() {
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms: number) => {
      const controller = new AbortController()
      setTimeout(() => controller.abort(new DOMException('The operation was aborted due to timeout', 'TimeoutError')), ms)
      return controller.signal
    })
  }

  it('fails once at the 10-second timeout and does not retry', async () => {
    vi.useFakeTimers()
    fakeTimeoutSignal()
    const fetchMock = stallForever()
    vi.stubGlobal('fetch', fetchMock)
    const client = createSchemaClient('https://example.test', 'anon-test', { global: { fetch: fetchPublicCatalog } })
    const started = Date.now()
    let finished = 0
    const settled = client.from('listings').select('id').then((result) => { finished = Date.now(); return result })
    await vi.advanceTimersByTimeAsync(60_000)
    const { data, error } = await settled
    expect(data).toBeNull()
    expect(error).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(finished - started).toBe(CATALOG_FETCH_TIMEOUT_MS)
  })

  it('still retries a read that fails fast with a network error', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValue(new Response('[{"id":1}]', { status: 200, headers: { 'content-type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)
    const client = createSchemaClient('https://example.test', 'anon-test', { global: { fetch: fetchPublicCatalog } })
    const settled = client.from('listings').select('id').then((result) => result)
    await vi.advanceTimersByTimeAsync(5_000)
    const { data, error } = await settled
    expect(error).toBeNull()
    expect(data).toEqual([{ id: 1 }])
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
