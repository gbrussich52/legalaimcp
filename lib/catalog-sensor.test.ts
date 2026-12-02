import {describe,it,expect} from 'vitest'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {auditPublishedCatalog} from '../scripts/import-reviewed-catalog.mjs'
const db=(data:unknown[],error:unknown=null)=>({from:()=>({select:()=>({eq:async()=>({data,error})})})})
describe('source-change sensor',()=>{
 it('invalidates prior success and preserves actionable failures instead of accepting changed evidence',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'catalog-sensor-'));const file=join(dir,'health.json')
  try{
   await writeFile(file,JSON.stringify({ok:true,checkedAt:'2026-01-01'}))
   const gate={CATALOG_CLAIM_FIELDS:['slug'],assertCatalogReview:async()=>{throw Error('Primary source changed; review required')}}
   const result=await auditPublishedCatalog(db([{slug:'changed-product'}]),{output:file,gate})
   expect(result.ok).toBe(false);expect(result.findings[0].slug).toBe('changed-product')
   expect(JSON.parse(await readFile(file,'utf8')).ok).toBe(false)
   expect(await readFile(join(dir,'catalog-improve.md'),'utf8')).toContain('Do not rewrite claims')
  }finally{await rm(dir,{recursive:true})}
 })
 it('does not treat an empty catalog or failed read as successful verification',async()=>{
  const gate={CATALOG_CLAIM_FIELDS:['slug'],assertCatalogReview:async()=>{}}
  await expect(auditPublishedCatalog(db([]),{output:false,gate})).rejects.toThrow('incomplete')
 })
 it('deduplicates shared primary sources while checking each product',async()=>{
  let requests=0,checked=0
  const gate={CATALOG_CLAIM_FIELDS:['slug'],assertCatalogReview:async(_row:unknown,{fetcher}:{fetcher:typeof fetch})=>{checked++;const r=await fetcher('https://vendor.example/docs');expect(await r.text()).toBe('Source text')}}
  const result=await auditPublishedCatalog(db([{slug:'one'},{slug:'two'}]),{output:false,gate,fetcher:async()=>{requests++;return new Response('Source text')}})
  expect(result.ok).toBe(true);expect(result.checked).toBe(2);expect(checked).toBe(2);expect(requests).toBe(1)
 })
})

// Claude Sonnet 5.5, 2026-11-27: the request budget scales with the catalog and running out is "not checked", never a finding.
describe('audit request budget',()=>{
 const urlsGate=(per:number)=>({CATALOG_CLAIM_FIELDS:['slug'],assertCatalogReview:async(row:{slug:string},{fetcher}:{fetcher:typeof fetch})=>{for(let i=0;i<per;i++)await fetcher(`https://v.example/${row.slug}/${i}`)}})
 it('audits 30 listings x 5 distinct sources (150 requests, past the old 100 cap) with no finding',async()=>{
  const rows=Array.from({length:30},(_,i)=>({slug:`p${i}`}))
  const result=await auditPublishedCatalog(db(rows),{output:false,gate:urlsGate(5),fetcher:async()=>new Response('x')})
  expect(result.findings).toEqual([]);expect(result.notChecked).toEqual([]);expect(result.ok).toBe(true);expect(result.sourceRequests).toBe(150)
 })
 it('at the ceiling, leftover listings are "not checked", not findings, and the run is not ok',async()=>{
  const rows=Array.from({length:6},(_,i)=>({slug:`p${i}`}))
  const result=await auditPublishedCatalog(db(rows),{output:false,gate:urlsGate(5),fetcher:async()=>new Response('x'),maxRequests:12})
  expect(result.findings).toEqual([]);expect(result.sourceRequests).toBeLessThanOrEqual(12)
  expect(result.notChecked.length).toBeGreaterThan(0);expect(result.checked+result.notChecked.length).toBe(6)
  expect(result.ok).toBe(false);expect(result.errorCode).toBe('AUDIT_INCOMPLETE')
 })
 it('records page-changed-quotes-intact rows without failing',async()=>{
  const gate={CATALOG_CLAIM_FIELDS:['slug'],assertCatalogReview:async(row:{slug:string},o:{onSourceDrift:(d:unknown)=>void})=>{o.onSourceDrift({slug:row.slug,url:'https://v.example/a'})}}
  const result=await auditPublishedCatalog(db([{slug:'one'}]),{output:false,gate,fetcher:async()=>new Response('x')})
  expect(result.ok).toBe(true);expect(result.findings).toEqual([]);expect(result.drift).toEqual([{slug:'one',url:'https://v.example/a'}])
 })
})

// Claude Sonnet 5.5, 2026-12-02: one finding per listing that lists every failing source, and redirect headers survive the audit's cache.
describe('audit findings with several failing sources', () => {
  it('reports every failing source of a listing in one finding, keyed by slug for the Python runner', async () => {
    const gate = { CATALOG_CLAIM_FIELDS: ['slug'], assertCatalogReview: async (_row: unknown, o: { onSourceFailure: (f: unknown) => void }) => {
      o.onSourceFailure({ url: 'https://v.example/a', kind: 'quote_missing', detail: 'quote not on page' })
      o.onSourceFailure({ url: 'https://www.v.example/b', kind: 'redirect_cross_domain', detail: 'redirects to another domain', target: 'https://other.example/b' })
      throw Error('Publication blocked: 2 of 3 sources failed')
    } }
    const result = await auditPublishedCatalog(db([{ slug: 'many' }]), { output: false, gate, fetcher: async () => new Response('x') })
    expect(result.findings).toHaveLength(1)
    const [finding] = result.findings
    expect(finding.slug).toBe('many')
    expect(finding.sources).toEqual([
      { url: 'https://v.example/a', kind: 'quote_missing', detail: 'quote not on page' },
      { url: 'https://www.v.example/b', kind: 'redirect_cross_domain', detail: 'redirects to another domain', target: 'https://other.example/b' },
    ])
    expect(finding.reason).toContain('https://v.example/a'); expect(finding.reason).toContain('https://other.example/b')
    expect(finding.reason.indexOf('quote_missing')).toBeLessThan(160) // the Python runner keeps only the first 160 characters
  })
  it('keeps a plain failure as it was: slug and reason only', async () => {
    const gate = { CATALOG_CLAIM_FIELDS: ['slug'], assertCatalogReview: async () => { throw Error('Publication blocked: no review') } }
    const result = await auditPublishedCatalog(db([{ slug: 'one' }]), { output: false, gate })
    expect(result.findings).toEqual([{ slug: 'one', reason: 'Publication blocked: no review' }])
  })
  it('hands the gate a failure callback and the drift callback together', async () => {
    let seen: string[] = []
    const gate = { CATALOG_CLAIM_FIELDS: ['slug'], assertCatalogReview: async (_r: unknown, o: Record<string, unknown>) => { seen = Object.keys(o).sort() } }
    await auditPublishedCatalog(db([{ slug: 'one' }]), { output: false, gate })
    expect(seen).toEqual(['fetcher', 'onSourceDrift', 'onSourceFailure'])
  })
  it('keeps the Location header of a redirect in the audit cache, so the gate can follow it', async () => {
    let location: string | null = null, status = 0
    const gate = { CATALOG_CLAIM_FIELDS: ['slug'], assertCatalogReview: async (_r: unknown, { fetcher }: { fetcher: typeof fetch }) => { const r = await fetcher('https://www.v.example/a', { redirect: 'manual' }); status = r.status; location = r.headers.get('location') } }
    await auditPublishedCatalog(db([{ slug: 'one' }]), { output: false, gate, fetcher: async () => new Response(null, { status: 301, headers: { location: 'https://v.example/a' } }) })
    expect(status).toBe(301); expect(location).toBe('https://v.example/a')
  })
})
