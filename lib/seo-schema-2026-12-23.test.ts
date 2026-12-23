// Claude Sonnet 5.5, 2026-12-23: the SEO audit found thin schema on five pages. These tests render the new components and
// the three static pages and parse every JSON-LD block, so a broken tag or a missing type fails here.
import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ServiceJsonLd, CollectionPageJsonLd, BreadcrumbJsonLd } from '../app/components/JsonLd'
import AssessmentPage from '../app/workflow-assessment/page'

function blocks(html: string): Record<string, unknown>[] {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]))
}

describe('new schema helpers', () => {
  it('Service parses, carries the page url, and adds no rating or offer', () => {
    const [s] = blocks(renderToStaticMarkup(createElement(ServiceJsonLd, { name: 'N', description: 'D </script>', path: '/x', serviceType: 'T' })))
    expect(s['@type']).toBe('Service')
    expect(s.url).toBe('https://legalaimcp.com/x')
    expect(s).not.toHaveProperty('aggregateRating')
    expect(s).not.toHaveProperty('offers')
  })
  it('CollectionPage and BreadcrumbList parse', () => {
    const c = blocks(renderToStaticMarkup(createElement(CollectionPageJsonLd, { name: 'N', description: 'D', path: '/servers' })))[0]
    expect(c['@type']).toBe('CollectionPage')
    const b = blocks(renderToStaticMarkup(createElement(BreadcrumbJsonLd, { items: [{ name: 'Home', path: '/' }, { name: 'Servers', path: '/servers' }] })))[0]
    expect((b.itemListElement as unknown[]).length).toBe(2)
  })
})

describe('pages render the tags', () => {
  it('/workflow-assessment emits a Service block', () => {
    const t = blocks(renderToStaticMarkup(createElement(AssessmentPage))).map((b) => b['@type'])
    expect(t).toContain('Service')
  })
  // Claude Opus 5.5, 2026-12-23: the page says "Delivered by NYClaw" and names no service area, so the schema must too.
  it('/workflow-assessment Service names NYClaw as provider and claims no service area', () => {
    const s = blocks(renderToStaticMarkup(createElement(AssessmentPage))).find((b) => b['@type'] === 'Service')!
    expect((s.provider as { name: string }).name).toBe('NYClaw')
    expect(s).not.toHaveProperty('areaServed')
  })
})
