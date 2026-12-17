// PUBLIC. The exact strings a source-reviewed listing page must show.
// Claude Fable 5.2, 2026-11-23: split out of check-catalog-artifacts.mjs so it can be tested. The post-build check
// searched every page for review.claims.pricing_details. For a record with no pricing claim that value is null, and
// String.includes(null) looks for the word "null", so the production build would fail on a page that is correct.
// All 42 earlier records carried pricing text, so the gap never showed; 7 of the 27 records admitted on
// 2026-11-22 have none. A page with no pricing claim prints no pricing section, so there is nothing to look for.
// Claude Sonnet 5.5, 2026-11-23: the listing block is now titled "Check this yourself" (it replaces "Primary sources
// reviewed"); the build check must look for the new heading or every reviewed page would fail it.
// Claude Opus 5.5, 2026-12-16: renamed again, to "How we checked this listing". The pricing notes stay on every page:
// a dated line prints them after "Pricing as of", and a not published line prints them under it.
export function expectedEvidence(review) {
  // Claude Fable 5.2, 2026-11-26: a source marked show:false stays in the record but is not printed on the page
  // (CatalogSources.tsx skips it), so its URL is not expected there. Before, every source URL was required and the
  // build failed on captainlegal, whose founder quote is hidden to keep a person's name off the page.
  const required = [review.claims.name, 'How we checked this listing', review.reviewed_at, ...review.sources.filter((s) => s.show !== false).map((s) => s.url)]
  for (const value of required) {
    if (typeof value !== 'string' || value.length === 0) throw Error(`Review record is missing required evidence text: ${review.slug}`)
  }
  const pricing = review.claims.pricing_details
  if (pricing == null) return required
  if (typeof pricing !== 'string' || pricing.length === 0) throw Error(`Review record has an unusable pricing claim: ${review.slug}`)
  return [...required, pricing]
}
