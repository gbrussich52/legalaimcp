import { handleCount } from '@/lib/listing-counts'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Always the same empty answer, so a caller learns nothing about what was counted. */
export async function POST(req: Request) {
  await handleCount(req)
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
}
