// Sync with the server: push unsynced events + settings, pull everything after our cursor.
import { useEffect } from 'react'
import type { Settings, SyncRequest, SyncResponse } from '@shared/api'
import { api, ApiError, isNetworkError } from './api'
import { hasAnswers, settleAdult } from './adult'
import { clearPersonalData, getMeta, setMeta, write } from './db'
import { applySynced, eventLog, loadEvents, markAllUnsynced, readAgain, releaseHeld, resetEvents, retryUnsaved, setPushing, uploadable } from './events'
import { flushOutbox } from './flags'
import { session } from './session'
import { applyRemoteSettings, joinSettings, loadSettings, pendingSettings, resendSettings, resetSettings, retrySettings, settingsStore } from './settings'
import { settleMinutes } from './settleMinutes'
import { createStore, useStore } from './store'
import { trouble } from './trouble'

/** `local`: no account on this device, so nothing to sync. */
export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'error' | 'local'

/** Sync status, readable outside React (useSyncStatus inside). */
export const syncStatus = createStore<{ status: SyncStatus; lastSyncedAt: number | null }>({ status: 'idle', lastSyncedAt: null })

/**
 * Events per push: about 100 KB, which gets through within the time limit on a very slow connection too, and
 * each push that arrives is kept. A keepalive request (page being hidden) has a 64 KB body limit.
 */
const PUSH_BATCH = 500
const KEEPALIVE_BATCH = 200
const DEBOUNCE_MS = 4000
/** Pull on resume if the last sync is older than this. */
const RESUME_PULL_MS = 60_000

const setStatus = (status: SyncStatus) => syncStatus.set({ ...syncStatus.get(), status })

/** Something to upload now. An answer still held back for Undo isn't, or every sync would loop on it. */
const hasPending = () => uploadable(eventLog.get()).length > 0 || settingsStore.get().dirty

/**
 * The server cursor (SyncRequest.since), kept in memory too: a keepalive sync started as the
 * page is hidden or closed must send its request within microtasks, before the page is gone,
 * and an IndexedDB read would need another task.
 */
let cursor: number | null = null
/**
 * The id of the event at the cursor, sent along with it. If the server has another one there, an older
 * backup was put back and others have studied on since: then its counter alone wouldn't give it away.
 */
let last: string | undefined

async function getCursor(): Promise<number> {
  if (cursor === null) {
    const [at, id] = await Promise.all([getMeta('cursor'), getMeta('last')])
    if (cursor === null) [cursor, last] = [at ?? 0, id]
  }
  return cursor
}

/** Ask for everything from the start. (Forwards the cursor only goes together with the answers: applySynced.) */
async function resetCursor(): Promise<void> {
  cursor = 0
  last = undefined
  await write('meta', (s) => [s.put(0, 'cursor'), s.delete('last')])
}

/**
 * Set from the moment this device joins an account until it has heard what the account holds
 * (rebaseOnAccount). Until then the sync only listens: it sends no answers and no settings, so
 * what comes back is the account as it was. On disk too, so an interrupted first sync
 * starts over the same way. It holds the settings this device had on joining, to tell what he
 * changes after it. Kept in memory for the same reason as the cursor (undefined = not read yet).
 */
let joining: Settings | null | undefined

async function getJoining(): Promise<Settings | null> {
  if (joining === undefined) joining = (await getMeta('joining')) ?? null
  return joining
}

async function setJoining(value: Settings | null): Promise<void> {
  joining = value
  await setMeta('joining', value)
}

let running: Promise<void> | null = null
let again = false

/** Sync now (coalesced: a call during a sync queues exactly one more round). */
export function syncNow(opts: { keepalive?: boolean } = {}): Promise<void> {
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    try {
      do {
        again = false
        await syncOnce(opts.keepalive ?? false)
      } while (again)
    } finally {
      running = null
    }
  })()
  return running
}

/**
 * Sync, but don't wait longer than a few seconds for it: a request can hang on a weak connection. For signing out:
 * first what another window left on the disk, or "remove" would delete answers nobody has told him about.
 */
export const syncBriefly = (): Promise<void> =>
  Promise.race([
    readAgain()
      .catch(() => {})
      .then(() => syncNow()),
    new Promise<void>((done) => setTimeout(done, 8000)),
  ])

/** Waits for a sync that's under way. Before the phone changes hands, or its reply would land in the next account. */
export const syncSettled = (): Promise<void> => running ?? Promise.resolve()

async function syncOnce(keepalive: boolean): Promise<void> {
  if (session.get().status !== 'signed-in') {
    // No account: nothing to sync, but queued flags still go up. Nobody waits for them: they can hang on a weak connection.
    setStatus('local')
    return void flushOutbox().catch(() => {})
  }
  await Promise.all([loadEvents(), loadSettings()])
  setStatus('syncing')
  try {
    // Push in batches and pull in pages until both sides are caught up.
    let more = true
    /** The server takes no more answers (its disk is nearly full, or the account is). What others sent still comes. */
    let refused: ApiError | null = null
    while (more) {
      const before = joining === undefined ? await getJoining() : joining
      const listening = before !== null
      const events = listening || refused ? [] : uploadable(eventLog.get()).slice(0, keepalive ? KEEPALIVE_BATCH : PUSH_BATCH)
      const settings = listening ? undefined : pendingSettings()
      const ids = events.map((e) => e.id)
      const since = cursor ?? (await getCursor())
      const offline = navigator.onLine === false
      setPushing(ids, true)
      try {
        const res = await api<SyncResponse>('/api/sync', { body: { since, ...(last && { last }), events, account: session.get().me?.id, ...(settings && { settings }) } satisfies SyncRequest, keepalive, timeoutMs: 90_000 })
        if (res.cursor < since) {
          // The server's database was reset, or an older backup put back: start over and re-upload everything we have.
          await markAllUnsynced()
          await resendSettings()
          await resetCursor()
          setPushing(ids, false)
          continue
        }
        cursor = res.cursor
        last = res.events.at(-1)?.id ?? last
        await applySynced(ids, res.events, { cursor, last })
        if (before && !res.hasMore) {
          // Heard it all. Everything here was marked unsent on joining, so what's synced now is the
          // account's. Cut off anywhere here, the next sync does this again: every reply has the settings.
          const { events, unsynced } = eventLog.get()
          await joinSettings(res.settings, before, hasAnswers(events.filter((e) => !unsynced.has(e.id))))
          await setJoining(null)
        }
        // A full phone doesn't hold up the sync: they're in memory, and he hears of it (settingNotSaved).
        if (!listening) await applyRemoteSettings(res.settings, settings).catch(() => {})
        more = listening || res.hasMore || (!refused && uploadable(eventLog.get()).length > 0)
        setPushing(ids, false)
      } catch (e) {
        // Refused or never sent: Undo can still take them back. Otherwise only the reply may have got lost,
        // and what the server has would come back with the next sync.
        if (e instanceof ApiError || offline) setPushing(ids, false)
        if (!ids.length || !(e instanceof ApiError) || (e.status !== 507 && e.status !== 413)) throw e
        refused = e
      }
    }
    if (refused) throw refused // the answers stay unsent, and go up with a later try
    settleAdult({ synced: true })
    settleMinutes({ synced: true })
    void flushOutbox().catch(() => {})
    const at = Date.now()
    await setMeta('lastSyncedAt', at).catch(() => {}) // a full phone: it is backed up all the same
    syncStatus.set({ status: 'idle', lastSyncedAt: at })
    failures = 0
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return setStatus('local')
    const offline = isNetworkError(e) || navigator.onLine === false
    setStatus(offline ? 'offline' : 'error')
    if (!offline) trouble('sync', e)
    retryLater()
  }
}

let failures = 0
let retryTimer: ReturnType<typeof setTimeout> | undefined
let debounceTimer: ReturnType<typeof setTimeout> | undefined

function retryLater() {
  clearTimeout(retryTimer)
  // Back off: 5 s, 10 s, 20 s … 5 min. Also while "offline": the 'online' event isn't reliable
  // everywhere, and a failed try costs nothing.
  retryTimer = setTimeout(() => void syncNow(), Math.min(300_000, 5_000 * 2 ** failures++))
}

let started = false

/** Wire up the sync triggers. Call once at app start. */
export function startSync(): void {
  if (started) return
  started = true
  void getMeta('lastSyncedAt').then((at) => at && !syncStatus.get().lastSyncedAt && syncStatus.set({ ...syncStatus.get(), lastSyncedAt: at }))
  void syncNow()

  // Signing in (or the server confirming a session we didn't have cached).
  let wasSignedIn = session.get().status === 'signed-in'
  session.subscribe(() => {
    const signedIn = session.get().status === 'signed-in'
    if (signedIn && !wasSignedIn) void syncNow()
    wasSignedIn = signedIn
  })

  // After answers (and settings changes): once the learner pauses for a few seconds.
  const onChange = () => {
    if (!hasPending()) return
    clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => void syncNow(), DEBOUNCE_MS)
  }
  eventLog.subscribe(onChange)
  settingsStore.subscribe(onChange)

  window.addEventListener('online', () => {
    // The connection often needs a moment more than the event suggests: if this try fails,
    // the next comes 5 s later, not after the long back-off built up while offline.
    failures = 0
    void syncNow()
  })
  window.addEventListener('offline', () => {
    if (session.get().status === 'signed-in') setStatus('offline') // without an account nothing waits to go up
  })
  document.addEventListener('visibilitychange', () => {
    retryUnsaved()
    retrySettings().catch(() => {}) // the line about it is back
    if (document.visibilityState === 'hidden') {
      releaseHeld() // he may not come back: the last answer goes up now too
      if (!hasPending()) return
      clearTimeout(debounceTimer)
      void syncNow({ keepalive: true })
      return
    }
    // Read first: what he took back in another window must not go up from this one.
    void readAgain()
      .catch(() => {})
      .then(() => {
        if (Date.now() - (syncStatus.get().lastSyncedAt ?? 0) > RESUME_PULL_MS) void syncNow()
      })
  })
}

export function useSyncStatus(): { status: SyncStatus; lastSyncedAt: number | null; unsynced: number } {
  const { status, lastSyncedAt } = useStore(syncStatus)
  const { unsynced } = useStore(eventLog)
  useEffect(() => void loadEvents(), [])
  return { status, lastSyncedAt, unsynced: unsynced.size }
}

/**
 * This device joins an account it wasn't last synced with (a new phone, or another account): its
 * server cursor means nothing there, so start from 0 and upload every answer on this device (a
 * merge). Settings don't merge: the account's win, apart from what he changes from here on (joinSettings).
 */
export async function rebaseOnAccount(): Promise<void> {
  clearTimeout(retryTimer)
  failures = 0
  await loadSettings()
  await setJoining(settingsStore.get().value)
  await Promise.all([markAllUnsynced(), resetCursor()])
}

/** Forget everything personal on this device (tests reset with it). */
export async function wipeLocalData(): Promise<void> {
  clearTimeout(debounceTimer)
  clearTimeout(retryTimer)
  await clearPersonalData()
  cursor = null
  last = undefined
  joining = undefined
  resetEvents()
  resetSettings()
  failures = 0
  syncStatus.set({ status: 'idle', lastSyncedAt: null })
}
