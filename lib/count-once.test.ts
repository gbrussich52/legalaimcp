// A reload can land on another server, which has no memory of the visitor. So the browser keeps its own note for the day.
import { describe, expect, it, vi } from 'vitest'
import { countOnce } from './count-once'

const store = (start: Record<string, string> = {}) => {
  const m = new Map(Object.entries(start))
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}
const DAY = '2027-01-02'

describe('one browser counts once a day', () => {
  it('a reload or a second tab sends nothing more, and each kind and listing is separate', () => {
    const s = store(); const send = vi.fn(() => true)
    for (let i = 0; i < 20; i++) countOnce(s, send, 'gavel', 'site', DAY)
    expect(send).toHaveBeenCalledTimes(1)
    countOnce(s, send, 'gavel', 'view', DAY); countOnce(s, send, 'irys', 'site', DAY)
    expect(send).toHaveBeenCalledTimes(3)
  })
  it('the next day counts again, and the old note is thrown away', () => {
    const s = store(); const send = vi.fn(() => true)
    countOnce(s, send, 'gavel', 'site', DAY); countOnce(s, send, 'irys', 'view', '2027-01-03')
    expect([...s.m.values()].join()).not.toContain('gavel')
    countOnce(s, send, 'gavel', 'site', '2027-01-03'); expect(send).toHaveBeenCalledTimes(3)
  })
  it('a click the browser could not send may be tried again', () => {
    const s = store(); const send = vi.fn(() => false)
    countOnce(s, send, 'gavel', 'site', DAY); countOnce(s, send, 'gavel', 'site', DAY)
    expect(send).toHaveBeenCalledTimes(2)
  })
  it.each(['garbage{{', 'null', '[]', '{"day":"2027-01-02","done":5}', '{"day":5}'])('a broken note %j does not lose the click or throw', (raw) => {
    const send = vi.fn(() => true)
    expect(() => countOnce(store({ 'legalaimcp-counted': raw }), send, 'gavel', 'site', DAY)).not.toThrow()
    expect(send).toHaveBeenCalledTimes(1)
  })
  it('with storage blocked or full the click is still sent once per click, and the server rule remains', () => {
    const send = vi.fn(() => true); const no = () => { throw new Error('blocked') }
    expect(() => countOnce({ getItem: no, setItem: no }, send, 'gavel', 'site', DAY)).not.toThrow()
    countOnce(null, send, 'gavel', 'site', DAY)
    expect(send).toHaveBeenCalledTimes(2)
  })
  it('the note cannot grow without end', () => {
    const s = store(); const send = vi.fn(() => true)
    for (let i = 0; i < 2000; i++) countOnce(s, send, `l${i}`, 'view', DAY)
    expect(s.m.get('legalaimcp-counted')!.length).toBeLessThan(20_000)
  })
  it('the note holds only the day, the listing and the kind', () => {
    const s = store(); countOnce(s, () => true, 'gavel', 'site', DAY)
    expect(JSON.parse(s.m.get('legalaimcp-counted')!)).toEqual({ day: DAY, done: ['site:gavel'] })
  })
})
