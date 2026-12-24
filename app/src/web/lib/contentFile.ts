// The big files the server builds (each course's deck, the drawings): the copy on this device, and
// the server's once it has changed. Megabytes, so an unchanged one is never read or stored again:
// that would keep the phone busy just when he starts tapping.
import type { ArtFile, Deck } from '@shared/content'
import { db, write } from './db'
import { trouble } from './trouble'

/** The file's hash in the server's ETag. The proxy may add W/ and -gzip or -zstd around it. */
const tagOf = (res: Response) => res.headers.get('etag')?.match(/[0-9a-f]{20}/)?.[0]

async function countBytes(res: Response, onBytes: () => void) {
  try {
    const reader = res.body?.getReader()
    while (reader && !(await reader.read()).done) onBytes()
  } catch {
    // The download itself says what went wrong.
  }
}

/** `name`: the file, or how to tell which one it is now (the deck follows a setting). */
export function contentFile<T extends Deck | ArtFile>(name: string | (() => string), key: 'current' | 'art' | 'art-woman') {
  const nameNow = () => (typeof name === 'string' ? name : name())
  /** The tag of the copy on this device, once it has been read or stored. */
  let tag: string | undefined
  /** The tag of the one he sees. Ahead of `tag` while a file is still being stored, which takes a slow phone a second or two. */
  let shown: string | undefined

  return {
    /** The copy on this device. None on a first open, or when the browser keeps nothing. */
    async stored(): Promise<T | undefined> {
      const copy = await db()
        .then((d) => d.get('deck', key))
        .catch(() => undefined)
      tag = shown = copy?.tag
      return copy as T | undefined
    },

    /**
     * Ask the server. When its file isn't the one on this device, `show` it, then keep it. Throws without a
     * connection, or when `signal` calls it off. `onBytes`: another piece of it has arrived.
     */
    async refresh(show: (file: T) => void, { signal, onBytes }: { signal?: AbortSignal; onBytes?: () => void } = {}): Promise<void> {
      const asked = nameNow()
      // We say ourselves which one we have, and the browser keeps no copy of its own. When it was asked to compare
      // ("no-cache") and had thrown its copy away, the whole file came again at every open: an unchanged
      // one isn't read, so the browser never had one to keep.
      // Only when it's also the one on screen: a 304 brings nothing to show.
      const have = tag === shown ? tag : undefined
      const res = await fetch(`/content/${asked}`, { cache: 'no-store', signal, headers: have ? { 'If-None-Match': `"${have}"` } : undefined })
      if (res.status === 304) return
      if (!res.ok) throw new Error(`${asked}: ${res.status}`)
      const now = tagOf(res)
      // From baat to jaa and straight back: his old deck is still the stored one, but no longer the one on screen.
      if (now && now === tag && now === shown) return void res.body?.cancel().catch(() => {})
      if (onBytes) void countBytes(res.clone(), onBytes)
      const file = (await res.json()) as T
      if (nameNow() !== asked) return // another one is wanted meanwhile, and on its way
      show(file)
      shown = now
      // A phone too full to keep it has it for now, just not offline. The next check tries again.
      await write('deck', (s) => [s.put({ ...file, tag: now }, key)]).then(
        () => void (tag = now),
        (e: unknown) => trouble('storage', e),
      )
    },
  }
}
