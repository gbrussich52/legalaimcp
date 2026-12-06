// Claude Sonnet 5.5, 2026-12-05: label for listings the site's own operator runs. `block` adds the one-sentence disclosure (detail page).
import Link from 'next/link'
import { isOwnOperatorListing, OWN_OPERATOR_LABEL, OWN_OPERATOR_SENTENCE } from '@/lib/operator-listings'

export function OwnOperatorLabel({ slug }: { slug: string }) {
  if (!isOwnOperatorListing(slug)) return null
  return (
    <span className="text-xs bg-white text-navy border border-navy/30 rounded-full px-2.5 py-1">
      {OWN_OPERATOR_LABEL}
    </span>
  )
}

export function OwnOperatorDisclosure({ slug }: { slug: string }) {
  if (!isOwnOperatorListing(slug)) return null
  return (
    <p className="font-body text-sm text-charcoal/80 mt-4 rounded-lg border border-navy/20 bg-white px-4 py-3">
      <strong className="text-navy">{OWN_OPERATOR_LABEL}.</strong> {OWN_OPERATOR_SENTENCE}{' '}
      <Link href="/about" className="text-gold-text underline">About this directory</Link>
    </p>
  )
}
