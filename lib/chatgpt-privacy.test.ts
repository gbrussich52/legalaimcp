// Claude Opus 5.5, 2026-12-04: OpenAI rejected the ChatGPT app on 2026-11-04 because the privacy page did not reflect
// current tool inputs and outputs. These checks list the tools the real /api/mcp handler registers and fail when the
// policy and the handler drift apart: a tool added or removed, an input renamed, or a stated limit changed.
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
const { from } = vi.hoisted(() => ({ from: vi.fn() }))
vi.mock('@/lib/supabase', () => ({ supabase: { from } }))
import { POST } from '../app/api/mcp/route'
import { GET as privacyPage } from '../app/chatgpt/privacy/route'
import { CHATGPT_PAGES } from './chatgpt-information'
import { EFFECTIVE_DATE, POLICY_TOOLS, PRIVACY_HTML } from './chatgpt-privacy'
import { SHORTLIST_RESOURCE } from './chatgpt-app'

type ListedTool = { name: string; inputSchema: { properties?: Record<string, { maximum?: number; maxLength?: number }> } }

async function rpc(method: string, params: Record<string, unknown> = {}) {
  const response = await POST(new Request('https://legalaimcp.com/api/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 41, method, params }),
  }))
  const body = await response.text()
  const messages = body.trim().startsWith('{') ? [JSON.parse(body)] : body.split('\n').filter((l) => l.startsWith('data: ')).map((l) => JSON.parse(l.slice(6)))
  return messages.find((m) => m.id === 41)
}

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

describe('ChatGPT app privacy policy', () => {
  it('describes exactly the tools the MCP handler registers, with their exact input fields', async () => {
    const listed: ListedTool[] = (await rpc('tools/list')).result.tools
    expect(listed.length).toBeGreaterThan(0)
    expect(POLICY_TOOLS.map((t) => t.name).sort()).toEqual(listed.map((t) => t.name).sort())
    for (const tool of listed) {
      const policy = POLICY_TOOLS.find((t) => t.name === tool.name)!
      expect(PRIVACY_HTML, tool.name).toContain(`<strong>${tool.name}</strong> receives`)
      expect(PRIVACY_HTML, tool.name).toContain(`<strong>${tool.name}</strong> returns`)
      expect(policy.fields.sort(), tool.name).toEqual(Object.keys(tool.inputSchema.properties ?? {}).sort())
    }
    expect(from).not.toHaveBeenCalled()
  })

  it('states the same limits the schemas enforce', async () => {
    const listed: ListedTool[] = (await rpc('tools/list')).result.tools
    for (const tool of listed) {
      const policy = POLICY_TOOLS.find((t) => t.name === tool.name)!
      const props = tool.inputSchema.properties ?? {}
      if (props.limit?.maximum) expect(policy.receives, tool.name).toContain(`limit from 1 to ${props.limit.maximum}`)
      for (const [field, schema] of Object.entries(props)) {
        if (schema.maxLength) expect(policy.receives, `${tool.name}.${field}`).toContain(`up to ${schema.maxLength} characters`)
      }
    }
  })

  it('names the app panel resource and the web preview inputs the code accepts', () => {
    expect(PRIVACY_HTML).toContain(SHORTLIST_RESOURCE)
    expect(source('app/api/chatgpt/route.ts')).toContain(`['workflow','firm_size','free_only','limit']`)
    expect(source('chatgpt-widget/widget.ts')).toContain(`limit:'3'`)
    expect(PRIVACY_HTML).toContain('a limit of 3')
  })

  it('matches the cache window and the search word handling in code', () => {
    expect(source('lib/supabase.ts')).toContain('revalidate: 300')
    expect(PRIVACY_HTML).toContain('up to 5 minutes')
    expect(source('lib/search.ts')).toContain('t.length > 2')
    expect(source('lib/search.ts')).toContain('.slice(0, 4)')
    expect(PRIVACY_HTML).toContain('up to four words of three or more letters')
  })

  it('covers every section OpenAI review asks for, names the providers and the contact', () => {
    for (const heading of ['Who runs this app', 'Data each tool receives', 'Data the app returns', 'How we use it', 'Who receives it', 'How long we keep it', 'Your choices and controls', 'Children', 'Changes']) {
      expect(PRIVACY_HTML).toContain(`<h2>${heading}</h2>`)
    }
    for (const name of ['Vercel', 'Supabase', 'OpenAI', 'operated by NYClaw', 'hello@legalaimcp.com']) expect(PRIVACY_HTML).toContain(name)
    expect(EFFECTIVE_DATE).toBe('December 4, 2026')
    expect(CHATGPT_PAGES['/chatgpt/privacy'].modified).toBe('2026-12-04')
  })

  it('uses no dashes and no unfilled blanks', () => {
    expect(PRIVACY_HTML).not.toMatch(/[‒-―]/)
    expect(PRIVACY_HTML).not.toMatch(/\[[A-Z ]+\]|TODO|TBD/)
  })

  it('serves the policy at /chatgpt/privacy', async () => {
    const html = await privacyPage().text()
    expect(html).toContain(`Effective ${EFFECTIVE_DATE}.`)
    for (const tool of POLICY_TOOLS) expect(html).toContain(tool.name)
  })
})
