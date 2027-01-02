// classification: PUBLIC
// Runs in the visitor's browser. Two visits minutes apart can reach two servers, and a server only remembers its own, so the
// browser keeps a note of what it already counted today. The note stays on the device and holds no detail about the person.
const KEY = 'legalaimcp-counted'
const MAX = 500
type Store = Pick<Storage, 'getItem' | 'setItem'>

/** Sends at most once per listing, kind and day for this browser. With storage blocked it still sends, and the server rule remains. */
export function countOnce(store: Store | null, send: () => boolean, slug: string, kind: string, today = new Date().toISOString().slice(0, 10)): void {
  const item = `${kind}:${slug}`
  let done: string[] = []
  try {
    const note = JSON.parse(store?.getItem(KEY) ?? 'null') as { day?: unknown; done?: unknown } | null
    if (note?.day === today && Array.isArray(note.done)) done = note.done.filter((v): v is string => typeof v === 'string')
  } catch { /* a broken or blocked note counts as no note */ }
  if (done.includes(item) || !send()) return
  try { store?.setItem(KEY, JSON.stringify({ day: today, done: [...done, item].slice(-MAX) })) } catch { /* storage blocked or full */ }
}
