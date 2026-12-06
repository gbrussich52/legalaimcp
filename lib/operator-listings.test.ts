// Claude Sonnet 5.5, 2026-12-05: the site's own operator runs `nyclaw-custom-development`. Its card and page must say so.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { isOwnOperatorListing, OWN_OPERATOR_LABEL, OWN_OPERATOR_SENTENCE, OWN_OPERATOR_SLUGS } from './operator-listings'
import { ListingCard } from '../app/components/ListingCard'
import { RoundupItem } from '../app/components/RoundupItem'
import { OwnOperatorDisclosure } from '../app/components/OwnOperatorNote'
import type { ListingCardData } from './types'

const card = (slug: string): ListingCardData => ({
  id: slug, slug, name: 'Some Tool', tagline: 'Does a thing for law firms.', category: 'general', pricing_model: 'free',
  verified: false, verified_at: null, logo_url: null, featured: false, featured_until: null,
}) as ListingCardData
const read = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8')

describe('operator-owned listings', () => {
  it('lists nyclaw-custom-development and nothing else', () => {
    expect(OWN_OPERATOR_SLUGS).toEqual(['nyclaw-custom-development'])
    expect(isOwnOperatorListing('nyclaw-custom-development')).toBe(true)
    expect(isOwnOperatorListing('clio')).toBe(false)
  })
  it('uses the About page wording and plain words', () => {
    expect(OWN_OPERATOR_LABEL).toBe("Operator's own service")
    expect(OWN_OPERATOR_SENTENCE).toContain('built and maintained by NYClaw.io')
    expect(read('app/about/page.tsx')).toContain('built and maintained by')
    expect(`${OWN_OPERATOR_LABEL} ${OWN_OPERATOR_SENTENCE}`).not.toMatch(/—|delve|leverage|seamless|robust|unlock|elevate|streamline/i)
  })
  it('shows the label on the card and roundup item for the own listing only', () => {
    for (const C of [ListingCard, RoundupItem] as const) {
      expect(renderToStaticMarkup(createElement(C, { listing: card('nyclaw-custom-development') }))).toContain('Operator&#x27;s own service')
      expect(renderToStaticMarkup(createElement(C, { listing: card('clio') }))).not.toContain('own service')
    }
  })
  it('shows the one-sentence disclosure on the detail page for the own listing only', () => {
    const own = renderToStaticMarkup(createElement(OwnOperatorDisclosure, { slug: 'nyclaw-custom-development' }))
    expect(own).toContain('Operator&#x27;s own service')
    expect(own).toContain(OWN_OPERATOR_SENTENCE)
    expect(renderToStaticMarkup(createElement(OwnOperatorDisclosure, { slug: 'clio' }))).toBe('')
    expect(read('app/servers/[slug]/page.tsx')).toContain('<OwnOperatorDisclosure slug={listing.slug} />')
  })
})
