// Grok Bot (Crack Bot), 2026-12-14, why: guards the answer-first lead on /blog/ai-contract-review-tools-compared and the
// true sitemap dates. The lead must repeat only what the post's own feature table says, and must follow the table.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { getPostBySlug, getAllPosts } from './blog'
import { contractReviewAnswer, featureRows, CONTRACT_REVIEW_SLUG } from './contract-review-answer'
import { blogLastModified, listingLastModified } from '@/app/sitemap'

const post = getPostBySlug(CONTRACT_REVIEW_SLUG)!
const plain = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()

describe('contract review answer', () => {
  it('reads every row of the feature table', () => {
    const rows = featureRows(post.content)
    expect(rows.length).toBeGreaterThanOrEqual(3)
    expect(rows.map((r) => r.name)).toContain('Luminance')
    expect(rows.map((r) => r.name)).toContain('Ironclad')
  })

  it('repeats each table cell word for word, apart from the first letter', () => {
    const answer = contractReviewAnswer(post.content)!
    for (const row of featureRows(post.content)) {
      expect(answer).toContain(row.name)
      const body = row.feature.replace(/\.$/, '')
      expect(answer.toLowerCase()).toContain(body.toLowerCase())
    }
  })

  it('adds no price, rank or preference', () => {
    const answer = contractReviewAnswer(post.content)!
    expect(answer).not.toMatch(/\$|best|top |prefer|rank(ed|ing)? (first|highest)/i)
    expect(answer.startsWith('The table below lists ')).toBe(true)
  })

  it('follows the table when a row is added', () => {
    const extra = post.content.replace('</tbody>', '<tr><td>Example Tool</td><td>Checks clauses.</td></tr></tbody>')
    const answer = contractReviewAnswer(extra)!
    expect(answer).toContain('Example Tool describes checks clauses')
  })

  it('returns null when there is no table, so the page keeps its description', () => {
    expect(contractReviewAnswer('<p>No table here.</p>')).toBeNull()
  })

  it('is the visible lead on that post only', () => {
    const src = readFileSync(new URL('../app/blog/[slug]/page.tsx', import.meta.url), 'utf8')
    expect(src).toContain('post.slug === CONTRACT_REVIEW_SLUG && contractReviewAnswer(post.content)')
    expect(src).toContain('|| post.description}</p>')
  })
})

describe('sitemap dates', () => {
  it('dates the contract review post 2026-12-14, the day its visible lead changed', () => {
    expect(blogLastModified(CONTRACT_REVIEW_SLUG, '2026-10-27')).toBe('2026-12-14')
    expect(blogLastModified(CONTRACT_REVIEW_SLUG, '2026-12-14')).toBe('2026-12-14')
  })

  it('leaves other posts on their own date', () => {
    for (const p of getAllPosts()) {
      if (p.slug === CONTRACT_REVIEW_SLUG) continue
      const d = p.updatedDate ?? p.date
      expect(blogLastModified(p.slug, d)).toBe(d)
    }
  })

  it('never moves a date backwards', () => {
    expect(blogLastModified(CONTRACT_REVIEW_SLUG, '2027-01-01')).toBe('2027-01-01')
  })

  it('dates the Clio listing 2026-12-05, when its operator check appeared, and keeps later row dates', () => {
    expect(listingLastModified('clio', '2026-11-21T14:08:34.187Z').toISOString().slice(0, 10)).toBe('2026-12-05')
    expect(listingLastModified('clio', '2026-12-20T00:00:00.000Z').toISOString().slice(0, 10)).toBe('2026-12-20')
  })

  it('keeps the old rule for other listings', () => {
    expect(listingLastModified('ironclad', '2026-12-14T14:32:53.836Z').toISOString()).toBe('2026-12-14T14:32:53.836Z')
    expect(listingLastModified('x', '2026-01-01T00:00:00.000Z').toISOString().slice(0, 10)).toBe('2026-10-19')
  })

  it('dates /pricing and /blog from their last visible change', () => {
    const src = readFileSync(new URL('../app/sitemap.ts', import.meta.url), 'utf8')
    expect(src).toContain("lastModified: '2026-12-05', changeFrequency: 'monthly', priority: 0.6")
    expect(src).toContain("blogIndex: '2026-12-10'")
  })
})
