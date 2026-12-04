// Claude Sonnet 5.5, 2026-12-04: prose audit. skills/legalaimcp/SKILL.md states the server
// version and tool count by hand; this test reads the real route and fails when they drift,
// so the skill text no longer needs a "keep in sync" rule.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const read = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8')
const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 }

describe('skills/legalaimcp/SKILL.md matches the MCP server', () => {
  const skill = read('skills/legalaimcp/SKILL.md')
  const route = read('app/api/mcp/route.ts')
  const app = read('lib/chatgpt-app.ts')
  const claim = skill.match(/server (\d+\.\d+\.\d+) \((\w+) tools?\)/)

  it('states a version and tool count in the form "server X.Y.Z (N tools)"', () => {
    expect(claim, 'SKILL.md must say "server X.Y.Z (N tools)"; restore that phrase so this check can read it.').not.toBeNull()
  })

  it('names the version the route advertises', () => {
    const served = route.match(/serverInfo:\s*\{[^}]*version:\s*'(\d+\.\d+\.\d+)'/)?.[1]
    expect(claim?.[1], `SKILL.md says server ${claim?.[1]} but app/api/mcp/route.ts serves ${served}; update the version in SKILL.md.`).toBe(served)
  })

  it('counts every tool the server registers', () => {
    const registered = (route.match(/server\.registerTool\(/g) ?? []).length + (app.match(/registerAppTool\(server,/g) ?? []).length
    const said = WORDS[(claim?.[2] ?? '').toLowerCase()] ?? Number(claim?.[2])
    expect(said, `SKILL.md says ${said} tools but the server registers ${registered} (route.ts registerTool plus lib/chatgpt-app.ts registerAppTool); fix the count in SKILL.md.`).toBe(registered)
  })
})
