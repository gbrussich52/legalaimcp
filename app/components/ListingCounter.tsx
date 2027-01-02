'use client'

import { useEffect, type AnchorHTMLAttributes } from 'react'
import { countOnce } from '@/lib/count-once'

function send(slug: string, kind: 'view' | 'site' | 'docs') {
  try {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean }
    if (nav.globalPrivacyControl || nav.doNotTrack === '1') return
    let store: Storage | null = null
    try { store = window.localStorage } catch { /* storage blocked: the server rule remains */ }
    countOnce(store, () => nav.sendBeacon('/api/count', JSON.stringify({ slug, kind })), slug, kind)
  } catch { /* counting must never break a page or a link */ }
}

/** Counts a listing page only once it is on screen, so a background preload is not a visit. */
export function ListingViewCounter({ slug }: { slug: string }) {
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      document.removeEventListener('visibilitychange', onVisible)
      send(slug, 'view')
    }
    document.addEventListener('visibilitychange', onVisible)
    onVisible()
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [slug])
  return null
}

/** A plain direct link to the company. It never goes through a redirect, and it works with scripts off. */
export function CountedLink({ slug, kind, ...link }: { slug: string; kind: 'site' | 'docs' } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...link} onClick={() => send(slug, kind)} onAuxClick={(e) => { if (e.button === 1) send(slug, kind) }} />
}
