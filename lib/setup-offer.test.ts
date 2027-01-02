// The setup page is the first priced service on this site. These tests guard the promises a buyer would hold us to:
// one price everywhere, real competitor prices with a source, who sells it, and no claim we cannot keep.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import Page, { metadata } from '../app/claude-setup-for-law-firms/page'
import { CARE_PRICE, OTHER_PRICES, SETUP_FAQS, SETUP_PRICE, half, usd } from './setup-offer'

const read = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8')
const html = renderToStaticMarkup(Page() as never)
const text = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')

describe('price', () => {
  it('the two halves add up to the price, and both are shown', () => {
    expect(half(SETUP_PRICE) * 2).toBe(SETUP_PRICE)
    for (const n of [SETUP_PRICE, half(SETUP_PRICE), CARE_PRICE]) expect(text).toContain(usd(n))
  })
  it('every dollar figure on the page is ours or a sourced one', () => {
    const figures = (s: string) => (s.match(/\$[\d,]+/g) ?? []).map((f) => f.replace(/,$/, ''))
    const ok = new Set([...[SETUP_PRICE, half(SETUP_PRICE), CARE_PRICE].map(usd), ...OTHER_PRICES.flatMap((o) => figures(`${o.setup} ${o.monthly}`))])
    for (const figure of figures(text)) expect(ok.has(figure), figure).toBe(true)
  })
  it('each other price has an https source, a read date, and no winner is named', () => {
    for (const o of OTHER_PRICES) { expect(new URL(o.url).protocol).toBe('https:'); expect(o.read).toMatch(/^20\d\d-\d\d-\d\d$/); expect(html).toContain(o.url) }
    expect(text).not.toMatch(/cheapest|lowest price|best value|better than/i)
  })
})

describe('honesty', () => {
  it('says who sells it, that we run the directory, and that we are not lawyers', () => {
    expect(text).toMatch(/NYClaw runs this directory and sells this service/); expect(text).toMatch(/not a law firm/i); expect(text).toMatch(/not lawyers/i)
  })
  it('makes no claim about clients, results or security we cannot show', () => {
    expect(text).not.toMatch(/trusted by|our clients|guarantee|certified|compliant|secure by|hours saved|\d+%|risk-free|legal advice you can/i)
  })
  it('tells the buyer the software is extra, mistakes can happen and they must check output', () => {
    expect(text).toMatch(/Claude seats and your legal software are billed by those companies/); expect(text).toMatch(/check every/i)
  })
  it('no dash, no phone number, no payment taken', () => {
    expect(text).not.toMatch(/\u2014|\(\d{3}\)|\d{3}-\d{3}-\d{4}/); expect(text).toMatch(/No payment is taken on this page/); expect(html).not.toMatch(/stripe|<form/i)
  })
})

describe('wiring', () => {
  it('title, description and canonical fit the same limits as every other page', () => {
    expect(`${metadata.title} | LegalAIMCP`.length).toBeLessThanOrEqual(60)
    const d = metadata.description as string; expect(d.length).toBeGreaterThanOrEqual(110); expect(d.length).toBeLessThanOrEqual(155)
    expect(metadata.alternates?.canonical).toBe('https://legalaimcp.com/claude-setup-for-law-firms'); expect(metadata.openGraph?.url).toBe(metadata.alternates?.canonical)
  })
  it('FAQ text on the page matches the FAQ data', () => { for (const f of SETUP_FAQS) expect(text).toContain(f.a.slice(0, 60)) })
  it('the menu, sitemap and booking link point to it', () => {
    expect(read('app/layout.tsx').match(/href="\/claude-setup-for-law-firms"/g)).toHaveLength(2)
    expect(read('app/sitemap.ts')).toContain('/claude-setup-for-law-firms'); expect(html).toContain('utm_campaign=claude_setup')
  })
  it('the older assessment page is still linked', () => expect(html).toContain('/workflow-assessment'))
})
