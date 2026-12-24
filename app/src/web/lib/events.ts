// Append-only event log: IndexedDB for durability, an in-memory sorted copy for fast replay.
import { useEffect } from 'react'
import type { StudyEvent } from '@shared/api'
import { db, getMeta, hasRoom, setMeta, write, writeTogether, type StoredEvent } from './db'
import { session } from './session'
import { createStore, useStore, uuid } from './store'
import { roomAtStart, unsavedAnswers, unsavedInAccount } from './trouble'

export type NewEvent = Omit<StudyEvent, 'id' | 'deviceId' | 'at'> & { at?: number }

export interface EventLog {
  /** Every event, sorted by (at, id). Replaced (never mutated) on change. */
  events: StudyEvent[]
  /** Ids the server doesn't have yet. */
  unsynced: ReadonlySet<string>
  /**
   * The newest answer of a running session, not uploaded yet so that Undo can take it back. On
   * disk and in `unsynced` like any other; only in memory here, so closing the app just ends the wait.
   */
  held?: string
  /** Bumps on every change: the memo key for everything derived from the log. */
  version: number
  loaded: boolean
}

export const eventLog = createStore<EventLog>({ events: [], unsynced: new Set(), version: 0, loaded: false })

export const compareEvents = (a: StudyEvent, b: StudyEvent) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/** Keep only the contract fields (the server may add e.g. `seq`; IndexedDB rows carry `synced`). */
function clean(e: StudyEvent): StudyEvent {
  const out: StudyEvent = { id: e.id, cardId: e.cardId, kind: e.kind, at: e.at, deviceId: e.deviceId }
  if (e.rating !== undefined) out.rating = e.rating
  // Below zero: the phone's clock jumped back during the card. The server used to refuse it, and everything after it.
  if (e.durationMs !== undefined && e.durationMs >= 0) out.durationMs = e.durationMs
  return out
}

/** Merge two lists already sorted by compareEvents. */
function mergeSorted(a: StudyEvent[], b: StudyEvent[]): StudyEvent[] {
  if (!b.length) return a
  if (!a.length || compareEvents(a[a.length - 1], b[0]) < 0) return [...a, ...b]
  const out: StudyEvent[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) out.push(compareEvents(a[i], b[j]) <= 0 ? a[i++] : b[j++])
  while (i < a.length) out.push(a[i++])
  while (j < b.length) out.push(b[j++])
  return out
}

let deviceId: string | null = null
let loading: Promise<void> | null = null

/** This browser's anonymous id (stamped on events; flags carry it too). */
export async function getDeviceId(): Promise<string> {
  if (deviceId) return deviceId
  let id = await getMeta('deviceId')
  if (!id) await setMeta('deviceId', (id = uuid()))
  return (deviceId = id)
}

/**
 * What isn't on the disk yet, by event id (null: taken back). Usually empty again a moment after each
 * answer or sync. A full phone refuses to write: then it all stays here, and goes along with every next write.
 *
 * So the log in memory is the disk, which all windows of the app share, plus this. An answer leaves the memory
 * only when it's taken back, here or in another window (readAgain), or with a wipe.
 */
const pending = new Map<string, StoredEvent | null>()

/**
 * Whether answers are only in memory, and a mark of it that outlives the app. In localStorage, which has room of
 * its own: usually it still takes something when the rest of the phone is "full" to the browser.
 */
function onlyInMemory(yes: boolean): void {
  const rows = [...pending.values()].filter((row) => row !== null)
  unsavedInAccount.set(yes && rows.length > 0 && rows.every((row) => row.synced))
  unsavedAnswers.set(yes)
  try {
    if (yes) localStorage.setItem(UNSAVED, '1')
    else localStorage.removeItem(UNSAVED)
  } catch {
    // Not even that: then only the full phone itself is said next time.
  }
}
const UNSAVED = 'kd-unsaved'

/** These are on the disk now, unless they've changed since. */
function settled(rows: [string, StoredEvent | null][]): void {
  for (const [id, row] of rows) if (pending.get(id) === row) pending.delete(id)
  if (pending.size) return
  onlyInMemory(false)
  const { full, lost } = roomAtStart.get()
  if (full || lost) roomAtStart.set({ full: false, lost: false })
}

/** How far this device has heard the server (SyncRequest.since and .last). */
export interface Heard {
  cursor: number
  last?: string
}

/**
 * Write what he did or the server said just now, and whatever couldn't be written before. `heard` goes in the
 * same write: a cursor on the disk without the answers up to it, and this phone would never ask for them again.
 */
async function persist(changes: [string, StoredEvent | null][], heard?: Heard): Promise<void> {
  for (const [id, row] of changes) pending.set(id, row)
  const all = [...pending]
  try {
    await put(all, heard)
    settled(all)
  } catch (e) {
    // Little room left: what only this phone has is written alone. A whole history from the server may not fit, but
    // that comes again. (`pending` as it is by now: he may have taken one back.)
    const own = [...pending].filter(([, row]) => !row?.synced)
    const saved = own.length > 0 && own.length < pending.size && (await put(own).then(() => true, () => false))
    if (saved) settled(own)
    onlyInMemory(pending.size > 0) // none left: this phone was wiped meanwhile
    if (!saved) throw e
  }
}

const put = (rows: [string, StoredEvent | null][], heard?: Heard): Promise<void> =>
  writeTogether(heard ? ['events', 'meta'] : ['events'], (tx) => {
    const events = tx.objectStore('events')
    const requests: Promise<unknown>[] = rows.map(([id, row]) => (row ? events.put(row) : events.delete(id)))
    if (!heard) return requests
    const meta = tx.objectStore('meta')
    // Both: a cursor with another one's id would look like a restored backup.
    return [...requests, meta.put(heard.cursor, 'cursor'), heard.last ? meta.put(heard.last, 'last') : meta.delete('last')]
  })

/** Answers the phone had no room for: once more, now that he's back (he may have made some). */
export function retryUnsaved(): void {
  if (unsavedAnswers.get()) persist([]).catch(() => {}) // the line about it is still there
  else if (roomAtStart.get().full) void hasRoom().then((room) => room && roomAtStart.set({ ...roomAtStart.get(), full: false }))
}

/**
 * Before he answers anything: a phone that is still full, and answers that went with the app when he closed it, or
 * Today would show less than he did and not say why. (With an account they may have reached the server in time.)
 */
export async function checkRoomAtStart(): Promise<void> {
  let lost = false
  try {
    lost = session.get().status !== 'signed-in' && localStorage.getItem(UNSAVED) !== null
  } catch {
    // Storage blocked: nothing was kept there.
  }
  const full = !(await hasRoom())
  if (!unsavedAnswers.get() && (full || lost)) roomAtStart.set({ full, lost })
}

/** Read the log from IndexedDB once per app session (what other windows add to it: readAgain). */
export function loadEvents(): Promise<void> {
  loading ??= (async () => {
    const [stored] = await Promise.all([(await db()).getAll('events'), getDeviceId()])
    eventLog.set({
      events: stored.map(clean).sort(compareEvents),
      unsynced: new Set(stored.filter((e) => !e.synced).map((e) => e.id)),
      version: eventLog.get().version + 1,
      loaded: true,
    })
  })()
  return loading
}

/**
 * What another window of the app (a tab beside the Home Screen app) wrote or took back since: they share the disk,
 * not the memory. When this one comes to the front, and before anything is decided about all his answers. Not after
 * every write over there: this window would upload the answer that one still holds back for Undo.
 */
export async function readAgain(): Promise<void> {
  await loadEvents()
  const log = eventLog.get()
  const stored = new Map((await (await db()).getAll('events')).map((e) => [e.id, e]))
  if (eventLog.get() !== log) return readAgain() // he answered meanwhile, or a sync came in
  const known = new Set(log.events.map((e) => e.id))
  const fresh = [...stored.values()].filter((e) => !known.has(e.id) && !pending.has(e.id)).map(clean).sort(compareEvents)
  // Undo only takes back what isn't uploaded. A disk with nothing on it is no Undo: then the memory is all there is.
  const gone = new Set(stored.size ? [...log.unsynced].filter((id) => !stored.has(id) && !pending.has(id)) : [])
  const events = mergeSorted(gone.size ? log.events.filter((e) => !gone.has(e.id)) : log.events, fresh)
  const isUnsynced = (id: string) => {
    const row = pending.get(id) ?? stored.get(id)
    return row ? !row.synced : log.unsynced.has(id)
  }
  const unsynced = new Set(events.filter((e) => isUnsynced(e.id)).map((e) => e.id))
  const same = unsynced.size === log.unsynced.size && [...unsynced].every((id) => log.unsynced.has(id))
  if (!fresh.length && !gone.size && same) return // a new object would work out his whole day again
  eventLog.set({ ...log, events, unsynced, version: log.version + 1 })
}

/** After a sign-out wipe. */
export function resetEvents(): void {
  clearTimeout(holdTimer)
  pending.clear()
  pushing.clear()
  onlyInMemory(false)
  roomAtStart.set({ full: false, lost: false })
  eventLog.set({ events: [], unsynced: new Set(), version: eventLog.get().version + 1, loaded: true })
}

export function useEventLog(): EventLog {
  useEffect(() => void loadEvents(), [])
  return useStore(eventLog)
}

/** Persist an event locally (unsynced). The sync module notices and pushes it a few seconds later. */
export async function recordEvent(e: NewEvent): Promise<StudyEvent> {
  const { event, saved } = await logEvent(e)
  await saved
  return event
}

/**
 * Like recordEvent, but resolves as soon as the event is in the in-memory log, so the study
 * screen can show the next card without waiting for IndexedDB (slow on some phones). `saved`
 * settles when it's on disk. IndexedDB runs transactions in order, so an undo issued later
 * still deletes it. `hold`: its upload waits (see EventLog.held) until the next event, `releaseHeld`
 * or HOLD_MS, whichever comes first.
 */
export async function logEvent(e: NewEvent, { hold = false } = {}): Promise<{ event: StudyEvent; saved: Promise<void> }> {
  await loadEvents()
  const event = clean({ ...e, id: uuid(), deviceId: await getDeviceId(), at: e.at ?? Date.now() })
  // The write goes first: the change in memory redraws the screen, and on a slow phone that takes a while.
  const saved = persist([[event.id, { ...event, synced: false }]])
  const log = eventLog.get()
  eventLog.set({
    ...log,
    events: mergeSorted(log.events, [event]),
    unsynced: new Set(log.unsynced).add(event.id),
    version: log.version + 1,
    held: hold ? event.id : undefined,
  })
  clearTimeout(holdTimer)
  if (hold) holdTimer = setTimeout(releaseHeld, HOLD_MS)
  return { event, saved }
}

/** How long an answer's upload waits for a possible Undo when he does nothing else. */
const HOLD_MS = 60_000
let holdTimer: ReturnType<typeof setTimeout> | undefined

/** Let the held answer upload (he left the session, or the page is being hidden). */
export function releaseHeld(): void {
  clearTimeout(holdTimer)
  const log = eventLog.get()
  if (log.held) eventLog.set({ ...log, held: undefined })
}

/** What a sync may upload now, oldest first. */
export const uploadable = (log: EventLog): StudyEvent[] => log.events.filter((e) => log.unsynced.has(e.id) && e.id !== log.held)

/** Record several events in one go: one change to the log, one write. */
export async function recordEvents(list: NewEvent[]): Promise<StudyEvent[]> {
  await loadEvents()
  const deviceId = await getDeviceId()
  const now = Date.now()
  const events = list.map((e) => clean({ ...e, id: uuid(), deviceId, at: e.at ?? now })).sort(compareEvents)
  const saved = persist(events.map((e) => [e.id, { ...e, synced: false }]))
  const log = eventLog.get()
  eventLog.set({
    ...log,
    events: mergeSorted(log.events, events),
    unsynced: new Set([...log.unsynced, ...events.map((e) => e.id)]),
    version: log.version + 1,
  })
  await saved
  return events
}

/** Ids in a sync request that's under way, or whose reply never came: the server may have them, so it's too late to undo. */
const pushing = new Set<string>()

export function setPushing(ids: string[], on: boolean): void {
  for (const id of ids) (on ? pushing.add(id) : pushing.delete(id))
}

/**
 * Remove a locally recorded event that hasn't synced yet (undo). Returns false if already
 * synced. Resolves once memory is updated (the card comes back at once), without waiting for the
 * IndexedDB delete, which runs after the event's own write.
 */
export async function undoEvent(id: string): Promise<boolean> {
  const log = eventLog.get()
  if (!log.unsynced.has(id) || pushing.has(id)) return false
  persist([[id, null]]).catch((err: unknown) => console.error('Could not remove the answer on this device', err))
  const unsynced = new Set(log.unsynced)
  unsynced.delete(id)
  eventLog.set({ ...log, events: log.events.filter((e) => e.id !== id), unsynced, version: log.version + 1, held: log.held === id ? undefined : log.held })
  return true
}

/** Convenience: anything but an answer (prioritize, bury, suspend, forget, save …) on a card. */
export async function cardAction(cardId: string, kind: Exclude<StudyEvent['kind'], 'review'>): Promise<void> {
  await recordEvent({ cardId, kind })
}

/**
 * The server lost our data (its cursor went backwards), or this is another account: mark everything on this phone
 * for upload, whichever window it's from. Fails if the disk doesn't take it: it would go on saying "sent".
 */
export async function markAllUnsynced(): Promise<void> {
  await readAgain()
  const waiting = [...pending]
  const rows = eventLog.get().events.map((e) => ({ ...e, synced: false }))
  await write('events', (s) => rows.map((r) => s.put(r)))
  const ids = new Set(rows.map((r) => r.id))
  settled(waiting.filter(([id, row]) => row && ids.has(id)))
  // Re-read: the learner may have answered more cards while we were writing.
  const latest = eventLog.get()
  eventLog.set({ ...latest, unsynced: new Set(latest.events.map((e) => e.id)), version: latest.version + 1 })
}

/**
 * Apply a sync response: our pushed events are now on the server; add remote events we don't have. In memory at
 * once. A full phone doesn't hold up the sync: what it can't write waits in `pending`, and until that is on the disk
 * the cursor there stays behind too, so after a restart the server sends it all again.
 */
export async function applySynced(pushedIds: string[], remote: StudyEvent[], heard?: Heard): Promise<void> {
  await loadEvents()
  const log = eventLog.get()
  const known = new Set(log.events.map((e) => e.id))
  const fresh: StudyEvent[] = []
  for (const e of remote) {
    if (known.has(e.id)) continue
    known.add(e.id)
    fresh.push(clean(e))
  }
  fresh.sort(compareEvents)
  const synced = new Set([...pushedIds, ...remote.map((e) => e.id)])
  const confirmed = log.events.filter((e) => log.unsynced.has(e.id) && synced.has(e.id))

  const saved = persist([...fresh, ...confirmed].map((e) => [e.id, { ...e, synced: true }]), heard)
  if (fresh.length || confirmed.length) {
    eventLog.set({
      ...log,
      events: mergeSorted(log.events, fresh),
      unsynced: new Set([...log.unsynced].filter((id) => !synced.has(id))),
      version: log.version + 1,
    })
  }
  await saved.catch(() => {}) // he hears of it (unsavedAnswers)
}
