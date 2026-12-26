// Claude Opus, 2026-12-25: regression test for prod fault "HEAD /api/mcp times out after 30s" (Vercel Runtime
// Timeout, 16 hits in 7 days). Next.js serves HEAD with the GET export when no HEAD export exists, and
// mcp-handler 1.1.0 writes no response for HEAD on the streamable endpoint, so the function hung to maxDuration.
import { describe, expect, it, vi } from 'vitest'
vi.mock('@/lib/supabase', () => ({ supabase: { from: vi.fn() } }))
import * as route from './route'
import { autoImplementMethods } from 'next/dist/server/route-modules/app-route/helpers/auto-implement-methods'

const head = (origin?: string) =>
  new Request('https://legalaimcp.com/api/mcp', { method: 'HEAD', headers: origin ? { origin } : {} })

// Claude Opus, 2026-12-25 (review round): clear the race timer so a passing test leaves no timer behind.
async function within<T>(ms: number, work: Promise<T>): Promise<T | 'timeout'> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([work, new Promise<'timeout'>(resolve => { timer = setTimeout(() => resolve('timeout'), ms) })])
  } finally {
    clearTimeout(timer)
  }
}
const routedHead = () => (autoImplementMethods(route as never) as Record<string, (r: Request) => Promise<Response>>).HEAD

describe('HEAD /api/mcp', () => {
  it('answers at once with 405, Allow and no body, by whichever handler Next.js routes HEAD to', async () => {
    const methods = autoImplementMethods(route as never) as Record<string, (r: Request) => Promise<Response>>
    const response = await within(1000, methods.HEAD(head()))
    expect(response).not.toBe('timeout')
    const res = response as Response
    expect(res.status).toBe(405)
    expect(res.headers.get('allow')).toBe('POST')
    expect(await res.text()).toBe('')
  })

  // Claude Opus, 2026-12-25 (review round): the origin check still runs before the HEAD answer.
  it('HEAD with an untrusted Origin gets 403 at once', async () => {
    const res = await within(1000, routedHead()(head('https://evil.example')))
    expect(res).not.toBe('timeout')
    expect((res as Response).status).toBe(403)
  })

  it('HEAD with a trusted Origin gets 405 at once', async () => {
    const res = await within(1000, routedHead()(head('https://chatgpt.com')))
    expect(res).not.toBe('timeout')
    expect((res as Response).status).toBe(405)
    expect((res as Response).headers.get('allow')).toBe('POST')
  })

  it('GET still answers 405 from the MCP handler', async () => {
    const res = await within(1000, route.GET(new Request('https://legalaimcp.com/api/mcp')))
    expect(res).not.toBe('timeout')
    expect((res as Response).status).toBe(405)
  })
})
