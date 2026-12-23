// Claude Fable 5.2, 2026-12-23: /submit must state the rules the intake job applies, with the same domain-age number
// the realness check uses, and must not use the words the owner reserves for things we have not shown.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { MIN_DOMAIN_AGE_DAYS, SUBMIT_ANSWERS, SUBMIT_RULES, SUBMIT_WHO } from './submit-criteria'
import { judge, type Check } from './realness'

const root = resolve(__dirname, '..')
const page = readFileSync(resolve(root, 'app/submit/page.tsx'), 'utf8')
const words = [...SUBMIT_RULES, ...SUBMIT_ANSWERS.map((a) => `${a.label} ${a.text}`), SUBMIT_WHO].join(' ')

const ageCheck = (registered: string): Check[] => [
  { id: 'domain_age', result: 'pass', value: registered, observed: '', how_to_repeat: '', public: true } as Check,
]
const daysBefore = (today: string, days: number) => new Date(Date.parse(`${today}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)

describe('/submit rules', () => {
  it('the domain-age rule matches the line the realness check draws', () => {
    const today = '2026-12-23'
    expect(judge(ageCheck(daysBefore(today, MIN_DOMAIN_AGE_DAYS - 1)), today).level).toBe('watch')
    expect(judge(ageCheck(daysBefore(today, MIN_DOMAIN_AGE_DAYS)), today).level).toBe('pass')
    expect(SUBMIT_RULES.join(' ')).toContain(`at least ${MIN_DOMAIN_AGE_DAYS} days`)
  })

  it('the page renders the rules, the answers and who decides from the one source', () => {
    for (const name of ['SUBMIT_RULES.map', 'SUBMIT_ANSWERS.map', '{SUBMIT_WHO}']) expect(page).toContain(name)
    expect(page).toContain('href="/how-we-verify"')
    expect(page).not.toMatch(/manually reviewed for quality/i)
  })

  it('states five rules and four answers, and that a person publishes', () => {
    expect(SUBMIT_RULES).toHaveLength(5)
    expect(SUBMIT_ANSWERS.map((a) => a.label)).toEqual(['Listed', 'Not a fit', 'Not yet', 'Not listed'])
    expect(SUBMIT_WHO).toMatch(/A person .* publishes every new listing/)
  })

  it('uses none of the reserved or banned words', () => {
    expect(words).not.toMatch(/verified|safe\b|safely|approved|trusted|guaranteed/i)
    expect(words).not.toMatch(/delve|leverage|seamless|robust|unlock|elevate|streamline|game-changer|—|\s--\s/i)
  })
})
