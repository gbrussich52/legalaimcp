import { afterEach, beforeEach, expect, it, vi } from 'vitest'
vi.mock('@/lib/supabase-admin',()=>({getAdminClient:vi.fn()}))
vi.mock('@/lib/stripe',()=>({FEATURED_PRICE_CENTS:6900,getStripe:vi.fn(),isStripeConfigured:()=>true}))
import { getAdminClient } from '@/lib/supabase-admin'
import { getStripe } from '@/lib/stripe'
import { POST } from './route'

type Payment = {listing_id:string,status:string,created_at:string}
const payments = new Map<string,Payment>()
let listing: Record<string,unknown>
let failUpdate: boolean
let failLookup: boolean
let raceInsert: boolean
let session: Record<string,unknown>
let eventType: string
let updateCount: number
let nextCreatedAt: string|null
let onListingUpdate: (()=>void)|null
const orCalls:string[]=[]
// Claude Sonnet 5.5, 2026-11-23: row matches when any and(a,b) term has both atoms true for the current listing.
function atom(a:string):boolean {
  if(a==='featured_purchased_at.is.null') return listing.featured_purchased_at==null
  if(a.startsWith('featured_purchased_at.lte.')) return listing.featured_purchased_at!=null && Date.parse(String(listing.featured_purchased_at))<=Date.parse(a.slice('featured_purchased_at.lte.'.length))
  if(a==='featured.eq.false') return listing.featured===false
  if(a==='featured_until.not.is.null') return listing.featured_until!=null
  // Claude Sonnet 5.5, 2026-11-23: atoms of the "no active term bought by a different payment" guard.
  if(a==='featured_until.is.null') return listing.featured_until==null
  if(a.startsWith('featured_until.lte.')) return listing.featured_until!=null && Date.parse(String(listing.featured_until))<=Date.parse(a.slice('featured_until.lte.'.length))
  // Claude Sonnet 5.5, 2026-11-23: same payment = same Stripe session id, compared as a string like Postgres does.
  if(a.startsWith('stripe_checkout_session_id.eq.')) return listing.stripe_checkout_session_id===a.slice('stripe_checkout_session_id.eq.'.length)
  throw new Error('unknown atom '+a)
}
function matchesOr(expr:string):boolean {
  return expr.split(/,(?=and\()/).some(t=>{const m=/^and\((.*)\)$/.exec(t);if(!m) throw new Error('bad term '+t);return m[1].split(',').every(atom)})
}

function dbFrom(table:string) {
  let operation='select'; let payload:Record<string,unknown>={}; let field=''; let value=''; let orExpr:string|null=null;
  const execute = async () => {
    if(table==='listing_payments') {
      if(operation==='insert') {
        const id=String(payload.stripe_session_id)
        const record={listing_id:String(payload.listing_id),status:'completed',created_at:nextCreatedAt??new Date().toISOString()}
        if(raceInsert) { payments.set(id,record); raceInsert=false; return {data:null,error:{code:'23505'}} }
        payments.set(id,record); return {data:record,error:null}
      }
      if(operation==='update') {
        // Claude Sonnet 5.5, 2026-11-23: ledger status write (no_placement).
        const row=payments.get(value); if(row) Object.assign(row,payload); return {data:null,error:null}
      }
      return {data:payments.get(value)??null,error:failLookup?{message:'lookup unavailable'}:null}
    }
    if(operation==='update') {
      updateCount++
      // Claude Sonnet 5.5, 2026-11-23: lets a test move the clock between the update and the readback.
      onListingUpdate?.()
      if(failUpdate) return {data:null,error:{message:'temporary failure'}}
      // Claude Sonnet 5.5, 2026-11-23: evaluate the single nested or=(and(..),and(..)) the way PostgREST would.
      if(orExpr!==null && !matchesOr(orExpr)) return {data:null,error:null}
      if(listing.featured_purchased_at && Date.parse(String(listing.featured_purchased_at))>Date.parse(String(payload.featured_purchased_at))) return {data:null,error:null}
      Object.assign(listing,payload); return {data:{id:value},error:null}
    }
    return {data:listing,error:null}
  }
  const builder={select:vi.fn(()=>builder),eq:vi.fn((f:string,v:string)=>{field=f;value=v;return builder}),or:vi.fn((filter:string)=>{expect(field).toBe('id');orCalls.push(filter);orExpr=filter;return builder}),insert:vi.fn((data:Record<string,unknown>)=>{operation='insert';payload=data;return builder}),update:vi.fn((data:Record<string,unknown>)=>{operation='update';payload=data;return builder}),single:execute,maybeSingle:execute,then:(res:(v:unknown)=>unknown,rej:(e:unknown)=>unknown)=>execute().then(res,rej)}
  return builder
}
function request() {return new Request('https://example.com/api/stripe/webhook',{method:'POST',headers:{'stripe-signature':'synthetic'},body:'fixture'})}
beforeEach(()=>{
  vi.resetAllMocks(); vi.useFakeTimers(); vi.setSystemTime(new Date('2026-09-15T12:00:00Z'))
  vi.stubEnv('STRIPE_WEBHOOK_SECRET','synthetic-webhook-secret')
  vi.spyOn(console,'info').mockImplementation(()=>{});vi.spyOn(console,'error').mockImplementation(()=>{});vi.spyOn(console,'warn').mockImplementation(()=>{})
  orCalls.length=0;payments.clear();listing={featured:false,featured_purchased_at:null};failUpdate=false;failLookup=false;raceInsert=false;updateCount=0;nextCreatedAt=null;onListingUpdate=null
  session={id:'cs_original',payment_status:'paid',metadata:{listing_id:'listing-one',slug:'listing-slug'},amount_total:6900,currency:'usd',payment_intent:'pi_fixture'}
  eventType='checkout.session.completed'
  vi.mocked(getAdminClient).mockReturnValue({from:dbFrom} as unknown as ReturnType<typeof getAdminClient>)
  vi.mocked(getStripe).mockReturnValue({webhooks:{constructEvent:()=>({type:eventType,data:{object:session}})}} as unknown as ReturnType<typeof getStripe>)
})
afterEach(()=>{vi.useRealTimers();vi.unstubAllEnvs();vi.restoreAllMocks()})

it('recovers failed listing fulfillment from existing ledger without shifting the paid term',async()=>{
  failUpdate=true;expect((await POST(request())).status).toBe(500);expect(payments.size).toBe(1);expect(listing.featured).toBe(false)
  failUpdate=false;vi.setSystemTime(new Date('2026-09-17T12:00:00Z'))
  expect((await POST(request())).status).toBe(200);expect(listing.featured).toBe(true)
  expect(listing.featured_purchased_at).toBe('2026-09-15T12:00:00.000Z');expect(listing.featured_until).toBe('2026-10-15T12:00:00.000Z')
})
it('duplicate successful completed/async events never extend the original term',async()=>{
  await POST(request());const original={...listing}
  eventType='checkout.session.async_payment_succeeded';vi.setSystemTime(new Date('2026-09-20T12:00:00Z'))
  expect((await POST(request())).status).toBe(200);expect(listing).toEqual(original);expect(payments.size).toBe(1)
})
it('a distinct purchase after the term ended resets the term and an older replay cannot overwrite it',async()=>{
  // Claude Sonnet 5.5, 2026-11-23: was 2026-09-20, inside the first term. A second payment inside an active term no longer restarts it (see the active-term tests below).
  await POST(request());vi.setSystemTime(new Date('2026-10-20T12:00:00Z'));session.id='cs_new'
  await POST(request());expect(listing.featured_until).toBe('2026-11-19T12:00:00.000Z');expect(payments.size).toBe(2)
  session.id='cs_original';expect((await POST(request())).status).toBe(200)
  expect(listing.stripe_checkout_session_id).toBe('cs_new');expect(listing.featured_until).toBe('2026-11-19T12:00:00.000Z')
})
it.each(['checkout.session.completed','checkout.session.async_payment_succeeded'])('never grants an unpaid %s event',async type=>{
  eventType=type;session.payment_status='unpaid'
  expect((await POST(request())).status).toBe(200);expect(payments.size).toBe(0);expect(updateCount).toBe(0)
})
it('concurrent ledger insert winner still reaches fulfillment',async()=>{
  raceInsert=true;expect((await POST(request())).status).toBe(200);expect(listing.featured).toBe(true);expect(payments.size).toBe(1)
})
it('payment evidence lookup failure asks Stripe to retry and never grants placement',async()=>{
  failLookup=true;expect((await POST(request())).status).toBe(500);expect(updateCount).toBe(0)
})


it('replaying an expired purchase after expiry cleanup cannot reactivate featured placement',async()=>{
  await POST(request());listing.featured=false
  vi.setSystemTime(new Date('2026-10-16T12:00:00Z'))
  const writesBefore=updateCount
  expect((await POST(request())).status).toBe(200)
  // Claude Sonnet 5.5, 2026-11-23: a term already over must not be written at all, or a plain row keeps a past end date.
  expect(updateCount).toBe(writesBefore)
  expect(listing.featured).toBe(false);expect(listing.featured_until).toBe('2026-10-15T12:00:00.000Z')
  session.id='cs_fresh';await POST(request());expect(listing.featured).toBe(true)
  session.id='cs_original';await POST(request());expect(listing.featured).toBe(true)
  expect(listing.stripe_checkout_session_id).toBe('cs_fresh')
})

// Claude Sonnet 5.5, 2026-11-23: an admin can make a row editorial after checkout started; the paid event must never convert it.
it('an editorial row at payment time is left alone, logged as PAID_NO_PLACEMENT, and answered 200',async()=>{
  listing={featured:true,featured_until:null,featured_purchased_at:null}
  const before={...listing}
  const res=await POST(request())
  expect(res.status).toBe(200)
  expect(listing).toEqual(before)
  expect(payments.get('cs_original')?.status).toBe('no_placement')
  const line=vi.mocked(console.error).mock.calls.map(c=>String(c[0])).find(m=>m.startsWith('PAID_NO_PLACEMENT'))
  expect(line).toContain('cs_original');expect(line).toContain('listing-one')
})
it('a replay of an editorial-blocked payment stays 200 and leaves the row alone',async()=>{
  listing={featured:true,featured_until:null,featured_purchased_at:null}
  await POST(request());expect((await POST(request())).status).toBe(200);expect(listing.featured_until).toBeNull()
})

// Claude Sonnet 5.5, 2026-11-23: two tabs, two paid sessions for one listing. The second payment must not change the row.
const noPlacementLines=()=>vi.mocked(console.error).mock.calls.map(c=>String(c[0])).filter(m=>m.startsWith('PAID_NO_PLACEMENT'))
it('order A then B: a second payment inside an active term leaves the row alone and logs active_term once',async()=>{
  session.id='cs_A';await POST(request());const afterA={...listing}
  vi.setSystemTime(new Date('2026-09-16T12:00:00Z'));session.id='cs_B'
  expect((await POST(request())).status).toBe(200)
  expect(listing).toEqual(afterA);expect(payments.size).toBe(2)
  expect(noPlacementLines()).toEqual(['PAID_NO_PLACEMENT session=cs_B listing=listing-one reason=active_term slug=listing-slug'])
})
it('order B then A (B ledger is older, A is applied first): the older payment is logged, row unchanged',async()=>{
  payments.set('cs_B',{listing_id:'listing-one',status:'completed',created_at:'2026-09-15T12:00:00.000Z'})
  vi.setSystemTime(new Date('2026-09-16T12:00:00Z'));session.id='cs_A';await POST(request());const afterA={...listing}
  session.id='cs_B'
  expect((await POST(request())).status).toBe(200)
  expect(listing).toEqual(afterA)
  expect(noPlacementLines()).toEqual(['PAID_NO_PLACEMENT session=cs_B listing=listing-one reason=active_term slug=listing-slug'])
})
it('redelivery of the payment that holds the term is idempotent and silent',async()=>{
  session.id='cs_A';await POST(request());const afterA={...listing}
  vi.setSystemTime(new Date('2026-09-16T12:00:00Z'))
  expect((await POST(request())).status).toBe(200)
  expect(listing).toEqual(afterA);expect(noPlacementLines()).toEqual([])
})
it('a purchase after the term ended places the listing, also when the cron has not cleared featured',async()=>{
  listing={featured:true,featured_until:'2026-09-10T12:00:00.000Z',featured_purchased_at:'2026-08-11T12:00:00.000Z',stripe_checkout_session_id:'cs_old'}
  expect((await POST(request())).status).toBe(200)
  expect(listing.stripe_checkout_session_id).toBe("cs_original")
  expect(listing.featured_until).toBe('2026-10-15T12:00:00.000Z');expect(noPlacementLines()).toEqual([])
})

// Claude Sonnet 5.5, 2026-11-23: follow-up A. JavaScript reads timestamps to the millisecond, Postgres keeps microseconds,
// so two payments can look like the same instant. The Stripe session id is the identity.
it('A: a different session whose ledger time rounds to the same millisecond is still a different payment',async()=>{
  vi.setSystemTime(new Date('2026-11-23T13:00:00Z'))
  listing={featured:true,featured_until:'2026-12-23T12:00:00.000Z',featured_purchased_at:'2026-11-23T12:00:00.123100Z',stripe_checkout_session_id:'cs_A'}
  const before={...listing}
  payments.set('cs_B',{listing_id:'listing-one',status:'completed',created_at:'2026-11-23T12:00:00.123900Z'})
  session.id='cs_B'
  expect((await POST(request())).status).toBe(200)
  expect(listing).toEqual(before)
  expect(noPlacementLines()).toEqual(['PAID_NO_PLACEMENT session=cs_B listing=listing-one reason=active_term slug=listing-slug'])
})
it('A: two sessions with identical ledger times are not the same payment; the second never overwrites the first',async()=>{
  const t='2026-11-23T12:00:00.000Z'
  payments.set('cs_A',{listing_id:'listing-one',status:'completed',created_at:t})
  payments.set('cs_B',{listing_id:'listing-one',status:'completed',created_at:t})
  vi.setSystemTime(new Date('2026-11-23T13:00:00Z'))
  session.id='cs_A';await POST(request());const afterA={...listing}
  session.id='cs_B';expect((await POST(request())).status).toBe(200)
  expect(listing).toEqual(afterA);expect(listing.stripe_checkout_session_id).toBe('cs_A')
  expect(noPlacementLines()).toEqual(['PAID_NO_PLACEMENT session=cs_B listing=listing-one reason=active_term slug=listing-slug'])
})
it('A: a session id that would break the filter string is refused before any write',async()=>{
  session.id='cs_x),featured.eq.true';expect((await POST(request())).status).toBe(500)
  expect(updateCount).toBe(0)
})

// Claude Sonnet 5.5, 2026-11-23: follow-up B. One clock reading per event: the other payment's term ends after the update.
it('B: a term that ends between the update and the readback is still reported as active_term',async()=>{
  vi.setSystemTime(new Date('2026-11-23T12:00:00Z'))
  listing={featured:true,featured_until:'2026-11-23T12:30:00.000Z',featured_purchased_at:'2026-10-24T12:30:00.000Z',stripe_checkout_session_id:'cs_A'}
  const before={...listing}
  payments.set('cs_B',{listing_id:'listing-one',status:'completed',created_at:'2026-11-23T12:00:00.000Z'})
  onListingUpdate=()=>vi.setSystemTime(new Date('2026-11-23T13:00:00Z'))
  session.id='cs_B'
  expect((await POST(request())).status).toBe(200)
  expect(listing).toEqual(before)
  expect(noPlacementLines()).toEqual(['PAID_NO_PLACEMENT session=cs_B listing=listing-one reason=active_term slug=listing-slug'])
})

// Claude Sonnet 5.5, 2026-11-23: follow-up C. A "no placement" decision stays decided when Stripe resends the event later.
it('C: a payment logged active_term is not placed when its event is resent after the other term ended',async()=>{
  vi.setSystemTime(new Date('2026-11-10T12:00:00Z'))
  session.id='cs_A';await POST(request())
  vi.setSystemTime(new Date('2026-12-01T12:00:00Z'))
  session.id='cs_B';await POST(request())
  expect(payments.get('cs_B')?.status).toBe('no_placement')
  const afterA={...listing}
  vi.setSystemTime(new Date('2026-12-11T12:00:00Z'))
  expect((await POST(request())).status).toBe(200)
  expect(listing).toEqual(afterA);expect(payments.get('cs_B')?.status).toBe('no_placement')
  expect(noPlacementLines()).toHaveLength(1)
})
it('C: an editorial-blocked payment is marked no_placement and not placed on a resend',async()=>{
  listing={featured:true,featured_until:null,featured_purchased_at:null}
  await POST(request());expect(payments.get('cs_original')?.status).toBe('no_placement')
  listing={featured:false,featured_until:null,featured_purchased_at:null}
  expect((await POST(request())).status).toBe(200)
  expect(listing).toEqual({featured:false,featured_until:null,featured_purchased_at:null})
})

// Claude Sonnet 5.5, 2026-11-23: PostgREST's own tests prove nesting inside ONE or= parameter, not two same-key or= parameters.
it('sends the listing update with exactly one or() holding the twelve and() terms',async()=>{
  await POST(request())
  expect(orCalls).toHaveLength(1)
  const at='2026-09-15T12:00:00.000Z'
  const now='2026-09-15T12:00:00.000Z'
  // not newer x not editorial x (no term, term over, or this very session holds it)
  const a=['featured_purchased_at.is.null',`featured_purchased_at.lte.${at}`]
  const b=['featured.eq.false','featured_until.not.is.null']
  const c=['featured_until.is.null',`featured_until.lte.${now}`,`stripe_checkout_session_id.eq.cs_original`]
  const want=a.flatMap(x=>b.flatMap(y=>c.map(z=>`and(${x},${y},${z})`)))
  expect(want).toHaveLength(12)
  expect(orCalls[0].split(/,(?=and\()/).sort()).toEqual(want.sort())
})

// Claude Sonnet 5.5, 2026-12-07: audit item 2. The PAID_NO_PLACEMENT line is the record the hourly intake loop and the log
// drain read. It must name the session and the listing slug and never carry the buyer's email.
it('the paid-no-placement alert line carries session id and listing slug, and no customer email',async()=>{
  session.customer_details={email:'buyer@example.com',name:'Pat Buyer'};session.customer_email='buyer@example.com'
  listing={featured:true,featured_until:null,featured_purchased_at:null}
  await POST(request())
  const all=vi.mocked(console.error).mock.calls.map(c=>c.map(String).join(' ')).concat(vi.mocked(console.warn).mock.calls.map(c=>c.map(String).join(' ')))
  expect(noPlacementLines()).toEqual(['PAID_NO_PLACEMENT session=cs_original listing=listing-one reason=editorial_pick slug=listing-slug'])
  expect(all.join('\n')).not.toMatch(/buyer@example\.com|Pat Buyer/)
})
it('a slug that is not plain letters, digits and hyphens is not printed',async()=>{
  session.metadata={listing_id:'listing-one',slug:'x reason=forged\nPAID_NO_PLACEMENT'}
  listing={featured:true,featured_until:null,featured_purchased_at:null}
  await POST(request())
  expect(noPlacementLines()).toEqual(['PAID_NO_PLACEMENT session=cs_original listing=listing-one reason=editorial_pick slug=unknown'])
})
it('a paid session with no listing id raises the alert too (no ledger row can exist for it) and answers 200',async()=>{
  session.metadata={slug:'listing-slug'}
  expect((await POST(request())).status).toBe(200)
  expect(noPlacementLines()).toEqual(['PAID_NO_PLACEMENT session=cs_original listing=none reason=missing_listing_id slug=listing-slug'])
  expect(payments.size).toBe(0);expect(updateCount).toBe(0)
})
it('a failed status write is tried once more before the log says it was not saved',async()=>{
  listing={featured:true,featured_until:null,featured_purchased_at:null}
  const real=dbFrom;let writes=0
  vi.mocked(getAdminClient).mockReturnValue({from:(t:string)=>{const b=real(t) as Record<string,unknown>;if(t!=='listing_payments')return b
    const upd=b.update as (d:Record<string,unknown>)=>unknown
    b.update=(d:Record<string,unknown>)=>{if(d.status==='no_placement'){writes++;return {eq:()=>Promise.resolve({error:writes===1?{message:'blip'}:null})}};return upd(d)}
    return b}} as unknown as ReturnType<typeof getAdminClient>)
  expect((await POST(request())).status).toBe(200)
  expect(writes).toBe(2)
  expect(vi.mocked(console.error).mock.calls.map(c=>String(c[0])).some(m=>m.startsWith('NO_PLACEMENT_STATUS_NOT_SAVED'))).toBe(false)
})
it('a status write that fails twice logs the slug so the alert can still be matched',async()=>{
  listing={featured:true,featured_until:null,featured_purchased_at:null}
  const real=dbFrom
  vi.mocked(getAdminClient).mockReturnValue({from:(t:string)=>{const b=real(t) as Record<string,unknown>;if(t!=='listing_payments')return b
    const upd=b.update as (d:Record<string,unknown>)=>unknown
    b.update=(d:Record<string,unknown>)=>d.status==='no_placement'?{eq:()=>Promise.resolve({error:{message:'down'}})}:upd(d)
    return b}} as unknown as ReturnType<typeof getAdminClient>)
  expect((await POST(request())).status).toBe(200)
  expect(vi.mocked(console.error).mock.calls.map(c=>String(c[0]))).toContain('NO_PLACEMENT_STATUS_NOT_SAVED session=cs_original slug=listing-slug')
})

// Claude Opus, 2026-12-25: the Stripe account is shared with other products, so this endpoint also gets their paid
// Checkout sessions. Prod logged PAID_NO_PLACEMENT ... reason=missing_listing_id slug=unknown twice in December 2026,
// each time in the minute another product took a payment. Fixtures below are made up. A session with
// no LegalAIMCP mark is someone else's: one quiet line, no alarm, no database. A LegalAIMCP session missing its listing
// id still raises the alarm.
const quietLines=()=>vi.mocked(console.info).mock.calls.map(c=>String(c[0])).filter(m=>m.startsWith('FOREIGN_CHECKOUT_SESSION'))
it('another product\'s session (its own metadata keys, its own success url) is ignored quietly',async()=>{
  session={id:'cs_live_otherproduct',payment_status:'paid',metadata:{record:'0000000000',label:'1 Example Street'},success_url:'https://other-product.example/report/0000000000?session_id={CHECKOUT_SESSION_ID}',amount_total:4900,currency:'usd'}
  expect((await POST(request())).status).toBe(200)
  expect(noPlacementLines()).toEqual([])
  expect(quietLines()).toEqual(['FOREIGN_CHECKOUT_SESSION session=cs_live_otherproduct ignored: not a LegalAIMCP checkout'])
  expect(vi.mocked(getAdminClient)).not.toHaveBeenCalled()
  expect(payments.size).toBe(0);expect(updateCount).toBe(0)
})
it('a payment-link session with no metadata and no success url is ignored quietly',async()=>{
  session={id:'cs_live_paymentlink',payment_status:'paid',metadata:{},success_url:null,payment_link:'plink_fixture',amount_total:5000,currency:'usd'}
  expect((await POST(request())).status).toBe(200)
  expect(noPlacementLines()).toEqual([])
  expect(quietLines()).toEqual(['FOREIGN_CHECKOUT_SESSION session=cs_live_paymentlink ignored: not a LegalAIMCP checkout'])
  expect(vi.mocked(getAdminClient)).not.toHaveBeenCalled()
})
it('a LegalAIMCP session (product featured_30d, legalaimcp.com success url) missing its listing id still raises the alarm',async()=>{
  session={id:'cs_live_ours',payment_status:'paid',metadata:{product:'featured_30d',amount_cents:'6900'},success_url:'https://legalaimcp.com/featured/success?session_id={CHECKOUT_SESSION_ID}&slug=x',amount_total:6900,currency:'usd'}
  expect((await POST(request())).status).toBe(200)
  expect(noPlacementLines()).toEqual(['PAID_NO_PLACEMENT session=cs_live_ours listing=none reason=missing_listing_id slug=unknown'])
  expect(quietLines()).toEqual([])
})
it('a session whose only LegalAIMCP mark is the legalaimcp.com success url still raises the alarm',async()=>{
  session={id:'cs_live_ours2',payment_status:'paid',metadata:{},success_url:'https://legalaimcp.com/featured/success?session_id={CHECKOUT_SESSION_ID}',amount_total:6900,currency:'usd'}
  expect((await POST(request())).status).toBe(200)
  expect(noPlacementLines()).toEqual(['PAID_NO_PLACEMENT session=cs_live_ours2 listing=none reason=missing_listing_id slug=unknown'])
  expect(quietLines()).toEqual([])
})

// Claude Opus, 2026-12-25 (review round, outside-model attack): one case per mark alone, host variants, null metadata,
// the async event, unpaid foreign, the $69 safety net and a non-string id. Amount 4900 keeps the safety net out of the
// cases that test one mark.
const OURS='https://legalaimcp.com/featured/success?session_id={CHECKOUT_SESSION_ID}'
const bare=(over:Record<string,unknown>)=>({id:'cs_live_case',payment_status:'paid',metadata:{},success_url:null,amount_total:4900,currency:'usd',...over})
const loud=()=>{expect(noPlacementLines()).toEqual(['PAID_NO_PLACEMENT session=cs_live_case listing=none reason=missing_listing_id slug=unknown']);expect(quietLines()).toEqual([])}
const quiet=()=>{expect(noPlacementLines()).toEqual([]);expect(quietLines()).toEqual(['FOREIGN_CHECKOUT_SESSION session=cs_live_case ignored: not a LegalAIMCP checkout']);expect(vi.mocked(getAdminClient)).not.toHaveBeenCalled()}
it('mark alone: listing_id only is ours and goes to placement',async()=>{
  session=bare({metadata:{listing_id:'listing-one'}})
  expect((await POST(request())).status).toBe(200)
  expect(quietLines()).toEqual([]);expect(vi.mocked(getAdminClient)).toHaveBeenCalled()
})
it('mark alone: slug only is ours (loud)',async()=>{
  session=bare({metadata:{slug:'acme'}})
  expect((await POST(request())).status).toBe(200)
  expect(noPlacementLines()).toEqual(['PAID_NO_PLACEMENT session=cs_live_case listing=none reason=missing_listing_id slug=acme']);expect(quietLines()).toEqual([])
})
it('mark alone: product featured_30d only is ours (loud)',async()=>{session=bare({metadata:{product:'featured_30d'}});expect((await POST(request())).status).toBe(200);loud()})
it('mark alone: app legalaimcp only is ours (loud)',async()=>{session=bare({metadata:{app:'legalaimcp'}});expect((await POST(request())).status).toBe(200);loud()})
it('mark alone: success_url only is ours (loud)',async()=>{session=bare({success_url:OURS});expect((await POST(request())).status).toBe(200);loud()})
it('www host success_url is ours (loud)',async()=>{session=bare({success_url:'https://www.legalaimcp.com/featured/success?session_id=x'});expect((await POST(request())).status).toBe(200);loud()})
it('uppercase host success_url is ours (loud)',async()=>{session=bare({success_url:'https://LegalAIMCP.com/featured/success'});expect((await POST(request())).status).toBe(200);loud()})
it('bare origin success_url with no path is ours (loud)',async()=>{session=bare({success_url:'https://legalaimcp.com'});expect((await POST(request())).status).toBe(200);loud()})
it('lookalike host legalaimcp.com.evil.com is foreign (quiet)',async()=>{session=bare({success_url:'https://legalaimcp.com.evil.com/x'});expect((await POST(request())).status).toBe(200);quiet()})
it('unparseable success_url is foreign, not a 500',async()=>{session=bare({success_url:'not a url'});expect((await POST(request())).status).toBe(200);quiet()})
it('metadata null is foreign (quiet)',async()=>{session=bare({metadata:null});expect((await POST(request())).status).toBe(200);quiet()})
it('a foreign session on checkout.session.async_payment_succeeded is quiet',async()=>{eventType='checkout.session.async_payment_succeeded';session=bare({});expect((await POST(request())).status).toBe(200);quiet()})
it('an unpaid foreign session logs the quiet line and touches no database',async()=>{session=bare({payment_status:'unpaid'});expect((await POST(request())).status).toBe(200);quiet();expect(vi.mocked(console.warn)).not.toHaveBeenCalled()})
it('safety net: an unmarked paid session for exactly 6900 usd is treated as ours (loud)',async()=>{session=bare({amount_total:6900,currency:'usd'});expect((await POST(request())).status).toBe(200);loud()})
it('safety net is usd only: 6900 eur unmarked stays foreign',async()=>{session=bare({amount_total:6900,currency:'eur'});expect((await POST(request())).status).toBe(200);quiet()})
it('a non-string session id on a foreign session answers 200, not 500',async()=>{
  session=bare({id:12345})
  expect((await POST(request())).status).toBe(200)
  expect(quietLines()).toEqual(['FOREIGN_CHECKOUT_SESSION session=12345 ignored: not a LegalAIMCP checkout'])
})
it('a non-string session id on our missing-listing path answers 200 and still alarms',async()=>{
  session=bare({id:12345,metadata:{product:'featured_30d'}})
  expect((await POST(request())).status).toBe(200)
  expect(noPlacementLines()).toEqual(['PAID_NO_PLACEMENT session=12345 listing=none reason=missing_listing_id slug=unknown'])
})
