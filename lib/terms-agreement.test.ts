// Claude Opus 5.6, 2026-12-27, why: the Terms, the submit form and the paid checkout state that a listing is not an endorsement and that checking a tool is the reader's job. These fail if a later edit drops it.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CHECKOUT_TERMS_LINE, TERMS_EFFECTIVE, TERMS_VERSION } from './terms'

const text = (f: string) => readFileSync(f, 'utf8').replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ').replace(/&apos;/g, "'").replace(/&mdash;/g, '-').replace(/<[^>]+>/g, ' ').replace(/\{' '\}/g, ' ').replace(/\s+/g, ' ')

describe('Terms of Use', () => {
  const t = text('app/terms/page.tsx')
  it.each([
    ['not legal advice', /not legal advice/],
    ['a listing is not an endorsement', /A listing is not an endorsement/],
    ['effort without a promise', /We work to keep listings accurate, clear, and current\. We do not promise that they are/],
    ['due diligence is agreed to', /Before you rely on a listing or use a tool, you agree to do your own due diligence/],
    ['compliance is theirs', /Meeting your ethics, confidentiality, security, and legal obligations is your responsibility, not ours/],
    ['liability ceiling', /the most we will owe you is the amount you paid us in the twelve months before the claim, or \$100, whichever is greater/],
    ['legal exception', /Nothing here limits liability that the law does not allow us to limit/],
    ['as is', /as-is/],
  ])('%s', (_n, re) => expect(t).toMatch(re))
  it('prints the date of the version that checkout saves', () => {
    expect(readFileSync('app/terms/page.tsx', 'utf8')).toMatch(/Effective \{TERMS_EFFECTIVE\}/)
    expect(new Date(`${TERMS_EFFECTIVE} UTC`).toISOString().slice(0, 10)).toBe(TERMS_VERSION)
  })
})

describe('where people agree', () => {
  it('the submit form says it beside the submit button, with a link', () => {
    const src = readFileSync('app/components/SubmitForm.tsx', 'utf8')
    expect(text('app/components/SubmitForm.tsx')).toMatch(/By submitting, you agree to the Terms of Use ?\. A listing is not an endorsement/)
    expect(src.lastIndexOf('href="/terms"')).toBeGreaterThan(src.indexOf('Server-side error'))
  })
  it('the paid checkout line links the Terms and fits Stripe', () => {
    expect(CHECKOUT_TERMS_LINE).toMatch(/^By paying, you agree to the \[Terms of Use\]\(https:\/\/legalaimcp\.com\/terms\)\. A paid placement is not an endorsement\.$/)
  })
})
