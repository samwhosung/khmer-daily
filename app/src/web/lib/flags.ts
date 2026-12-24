// Flags: anyone can flag a phrase that seems off. They go to one shared list on the server
// for whoever maintains the deck (no account needed), queued while offline.
import type { FlagInput } from '@shared/api'
import { api, ApiError, isNetworkError } from './api'
import { db, write } from './db'
import { getDeviceId } from './events'
import { createStore, useStore, uuid } from './store'

/** Then it's no better than no connection: it waits on the phone for the next sync. */
const TIME_LIMIT_MS = 15_000

/** What this device has flagged, newest first: the phrase's page says so. Not synced. */
const KEY = 'kd-flagged'
const FLAGGED_MAX = 200

function read(): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return [] // storage off, or not ours
  }
}

const flagged = createStore<string[]>(read())
export const useFlagged = (noteId: string): boolean => useStore(flagged).includes(noteId)

function remember(noteId: string): void {
  const ids = [noteId, ...flagged.get().filter((id) => id !== noteId)].slice(0, FLAGGED_MAX)
  flagged.set(ids)
  try {
    localStorage.setItem(KEY, JSON.stringify(ids))
  } catch {
    // Storage off: remembered until the app closes.
  }
}

/** True once the server has it, false when it waits on the phone for a connection. */
export async function sendFlag(input: Omit<FlagInput, 'id' | 'deviceId'>): Promise<boolean> {
  // The id makes retries idempotent: a request that reached the server but lost its response isn't stored twice.
  const body: FlagInput = { ...input, id: uuid(), deviceId: await getDeviceId().catch(() => undefined) }
  try {
    await api('/api/flags', { body, timeoutMs: TIME_LIMIT_MS })
    remember(input.noteId)
    return true
  } catch (e) {
    if (!isNetworkError(e) && !(e instanceof ApiError && (e.status === 429 || e.status >= 500))) throw e
    await write('outbox', (s) => [s.add({ kind: 'feedback', body, at: Date.now() })])
    remember(input.noteId)
    return false
  }
}

/**
 * Deliver queued flags (sync calls this, signed in or not, and doesn't wait for it). Throws while offline: the next sync tries again.
 * What the server has no room for just now (503: too many waiting) stays for the next sync: that
 * can take days, and his progress is synced all the same.
 */
export async function flushOutbox(): Promise<void> {
  const d = await db()
  for (const item of await d.getAll('outbox')) {
    try {
      await api('/api/flags', { body: item.body, timeoutMs: TIME_LIMIT_MS })
    } catch (e) {
      // A 4xx (other than 429) will never succeed, e.g. a malformed old item: drop it.
      if (!(e instanceof ApiError)) throw e
      if (e.status === 429 || e.status >= 500) return
    }
    await d.delete('outbox', item.id!)
  }
}
