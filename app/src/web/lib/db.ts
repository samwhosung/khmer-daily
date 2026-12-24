// IndexedDB schema (via idb). Everything the app needs to work offline.
import { openDB, type DBSchema, type IDBPDatabase, type IDBPObjectStore, type IDBPTransaction, type StoreNames } from 'idb'
import type { FlagInput, Mark, Me, Pace, Settings, StudyEvent, VersionedSettings } from '@shared/api'
import type { ArtFile, Deck } from '@shared/content'
import { settingNotSaved, trouble, unsavedAnswers } from './trouble'

export interface StoredEvent extends StudyEvent {
  /** The server has it. */
  synced: boolean
}

export interface StoredSettings extends VersionedSettings {
  /** Changed locally since the last successful sync. */
  dirty: boolean
}

export interface OutboxItem {
  id?: number
  /** Always a flag (the name predates flags). */
  kind: 'feedback'
  body: FlagInput
  at: number
}

export interface Meta {
  deviceId: string
  /** Last server seq we have (SyncRequest.since). */
  cursor: number
  /** The id of the event at the cursor (SyncRequest.last). */
  last: string
  me: Me | null
  /** The user whose data is on this device; survives sign-out so we can tell if a different user signs in. */
  userId: string
  /**
   * Set while this device has joined an account but hasn't heard from it yet (lib/sync.ts): its
   * settings at that moment. Survives a restart.
   */
  joining: Settings | null
  lastSyncedAt: number
  /**
   * This phone's own copy of the backup code (decisions/0018): the server only has its hash. `createdAt`
   * is the server's: when the account's code is a newer one, made on another phone, this copy is dead.
   * `unsure`: a new one was asked for and no answer came (lib/backupCode.ts).
   */
  code: { code: string; createdAt: number; unsure?: boolean }
  /** The login ended without him signing out (Session.ended). */
  signedOut: boolean
  /** He signed out here, but the server hasn't heard it yet (lib/logout.ts). Outlives a wipe. */
  logoutPending: boolean
  /** Asked who is signed in here, and no answer came: ask at the next start too (lib/auth.ts isBlank). */
  askAgain: boolean
  /** Written and deleted again, to see whether the phone still takes anything (hasRoom). */
  room: Uint8Array
  /** Last study day (YYYY-MM-DD) covered by anonymous daily stats, sent or deliberately skipped. */
  reportedThrough: string
  /** Which firsts this browser has counted (lib/marks.ts). `start`: its first study day, or null for whoever was here before firsts were. */
  marks: { start: string | null; done: Mark[]; pace?: Pace }
}

interface KdSchema extends DBSchema {
  events: { key: string; value: StoredEvent }
  /** The offline copies of what the server builds (lib/contentFile.ts): the deck under 'current', the drawings under 'art', a woman's own under 'art-woman'. */
  deck: { key: 'current' | 'art' | 'art-woman'; value: (Deck | ArtFile) & { tag?: string } }
  settings: { key: 'current'; value: StoredSettings }
  meta: { key: keyof Meta; value: Meta[keyof Meta] }
  outbox: { key: number; value: OutboxItem }
}

type KdDb = IDBPDatabase<KdSchema>

let dbPromise: Promise<KdDb> | null = null

export function db(): Promise<KdDb> {
  dbPromise ??= openDB<KdSchema>('khmer-daily', 1, {
    upgrade(d) {
      d.createObjectStore('events', { keyPath: 'id' })
      d.createObjectStore('deck')
      d.createObjectStore('settings')
      d.createObjectStore('meta')
      d.createObjectStore('outbox', { keyPath: 'id', autoIncrement: true })
    },
    // Safari sometimes drops the connection of a page that was in the background: open a new one. If it can't be
    // opened again, only a fresh page gets one, and his next answers would be lost without a word.
    terminated: () => {
      dbPromise = null
      db().catch(() => {
        if (!unsavedAnswers.get()) location.reload()
      })
    },
  }).catch((e: unknown) => {
    dbPromise = null // not for good: the next one who asks tries again
    throw e
  })
  return dbPromise
}

/**
 * Write what he just did (an answer, a saved phrase, an Undo, a setting). `commit()` hands it to the
 * browser at once, so it lasts even when the app is closed right after the tap. Without it the
 * browser first answers the page, and drops the write if the page is gone by then.
 */
export const write = <S extends StoreNames<KdSchema>>(
  store: S,
  change: (store: IDBPObjectStore<KdSchema, S[], S, 'readwrite'>) => Promise<unknown>[],
): Promise<void> => writeTogether([store], (tx) => change(tx.objectStore(store)))

/** The same in several stores: either all of it is on the disk afterwards, or nothing. */
export async function writeTogether<S extends StoreNames<KdSchema>>(
  stores: S[],
  change: (tx: IDBPTransaction<KdSchema, S[], 'readwrite'>) => Promise<unknown>[],
): Promise<void> {
  const attempt = async () => {
    const tx = (await db()).transaction(stores, 'readwrite')
    const requests = change(tx)
    tx.commit?.() // Not in Safari before 15: there it commits by itself, a moment later.
    await Promise.all([...requests, tx.done])
  }
  try {
    await attempt().catch((e: unknown) => {
      // The connection was gone and nobody had told us yet: once more, on a new one.
      if ((e as Error | null)?.name !== 'InvalidStateError') throw e
      dbPromise = null
      return attempt()
    })
  } catch (e) {
    // His answers and settings: he has to know (a full phone). The rest is ours to fetch or send again.
    const names: string[] = stores
    if (names.includes('events') || names.includes('settings')) trouble('save', e)
    if (names.includes('settings')) settingNotSaved.set(true) // answers: unsavedAnswers in events.ts
    throw e
  }
}

export async function getMeta<K extends keyof Meta>(key: K): Promise<Meta[K] | undefined> {
  return (await (await db()).get('meta', key)) as Meta[K] | undefined
}

export async function deleteMeta(key: keyof Meta): Promise<void> {
  await write('meta', (s) => [s.delete(key)])
}

export async function setMeta<K extends keyof Meta>(key: K, value: Meta[K]): Promise<void> {
  await write('meta', (s) => [s.put(value, key)])
}

/**
 * Whether the phone still takes this much: a real write, because browsers don't say so reliably. Random bytes, because
 * Chrome packs what it stores: a megabyte of one letter took no room at all.
 */
export async function hasRoom(bytes = 4096): Promise<boolean> {
  const filler = new Uint8Array(bytes)
  for (let i = 0; i < bytes; i += 65_536) crypto.getRandomValues(filler.subarray(i, i + 65_536)) // no more at a time
  try {
    await setMeta('room', filler)
    await deleteMeta('room')
    return true
  } catch {
    return false
  }
}

/** Wipe the signed-in user's data (events, settings, cursor, cached Me, outbox). Keeps the deck and device id. */
export async function clearPersonalData(): Promise<void> {
  const d = await db()
  const tx = d.transaction(['events', 'settings', 'meta', 'outbox'], 'readwrite')
  await Promise.all([
    tx.objectStore('events').clear(),
    tx.objectStore('settings').clear(),
    tx.objectStore('outbox').clear(),
    ...(['cursor', 'last', 'me', 'userId', 'joining', 'lastSyncedAt', 'code', 'signedOut'] as const).map((k) => tx.objectStore('meta').delete(k)),
    tx.done,
  ])
}

let asked = false

/**
 * Ask the browser not to evict our data: the app is local-first and most people never make an
 * account, so this IndexedDB is their progress. Never throws. Only once there is something to keep
 * (at start, or after the first answer) and once per visit: Firefox puts the question to the person.
 */
export async function requestPersistence(): Promise<void> {
  if (asked) return
  asked = true
  try {
    const storage = typeof navigator === 'undefined' ? undefined : navigator.storage
    if (!storage?.persist) return
    if (!(await storage.persisted?.())) await storage.persist()
  } catch {
    // Not supported or refused: the data still works, it's just evictable.
  }
}
