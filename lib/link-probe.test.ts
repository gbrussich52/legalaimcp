import { describe, it, expect } from 'vitest'
import { classify, probe } from '../scripts/link-probe.mjs'

// Claude Sonnet 5.5, 2026-11-27: guards the link check. A live MCP server answers a plain GET with 400/405,
// so those must not count as unreachable; real 404/410/5xx/DNS/timeout failures must still count.
const abort = () => Object.assign(new Error('aborted'), { name: 'AbortError' })

describe('link check classification', () => {
  it('treats 400 and 405 as alive (a live server refusing the method)', () => {
    expect(classify(405)).toBe('alive')
    expect(classify(400)).toBe('alive')
  })
  it('keeps 401, 403 and 429 as bot-blocked', () => {
    for (const s of [401, 403, 429]) expect(classify(s)).toBe('blocked')
  })
  it('still calls a real failure dead', () => {
    for (const s of [404, 410, 500, 502, 503, 'timeout', 'error']) expect(classify(s)).toBe('dead')
  })
  it('keeps 2xx and 3xx alive', () => {
    for (const s of [200, 204, 301]) expect(classify(s)).toBe('alive')
  })
})

describe('probe', () => {
  it('returns the status a server gives (405 on HEAD and GET)', async () => {
    const calls: string[] = []
    const fetcher = async (_u: unknown, o?: { method?: string }) => { calls.push(String(o?.method)); return new Response(null, { status: 405 }) }
    expect(await probe('https://x.example/mcp', { fetcher })).toBe(405)
    expect(calls).toEqual(['HEAD', 'GET'])
  })
  it('retries one timeout once and uses the second answer', async () => {
    let n = 0
    const fetcher = async () => { if (n++ === 0) throw abort(); return new Response(null, { status: 200 }) }
    expect(await probe('https://x.example/', { fetcher })).toBe(200)
    expect(n).toBe(2)
  })
  it('reports timeout after the retry also times out', async () => {
    let n = 0
    const fetcher = async () => { n++; throw abort() }
    expect(await probe('https://x.example/', { fetcher })).toBe('timeout')
    expect(n).toBe(2)
  })
  it('does not retry a DNS or connection error', async () => {
    let n = 0
    const fetcher = async () => { n++; throw new TypeError('fetch failed') }
    expect(await probe('https://x.example/', { fetcher })).toBe('error')
    expect(n).toBe(1)
  })
  it('does not turn a 404 into alive', async () => {
    expect(await probe('https://x.example/', { fetcher: async () => new Response(null, { status: 404 }) })).toBe(404)
  })
})
