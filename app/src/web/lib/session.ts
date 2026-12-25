// Who is signed in. Optional: without an account everything lives on this device.
// Cached in IndexedDB so the app opens offline.
import type { Me } from '@shared/api'
import { getMeta, setMeta } from './db'
import { createStore } from './store'

/**
 * - local: no account on this device (the default); progress stays here
 * - signed-in: syncing with the server (cached or confirmed)
 */
export type SessionStatus = 'local' | 'signed-in'

export interface Session {
  me: Me | null
  status: SessionStatus
  /**
   * The login ended by itself (180 days unused, its passkey or code removed on another phone), not by
   * signing out here: Today says so, because from then on nothing is backed up.
   */
  ended?: boolean
  /** He had an account here and signed out of it (or knows that it ended): all but his newer answers are in it. */
  left?: boolean
}

export const session = createStore<Session>({ me: null, status: 'local' })

/**
 * The app can be open twice on one phone, as a tab and from the Home Screen, with one storage and one login.
 * When the account changes in one, the other starts again: it would go on with somebody else's answers in memory.
 */
const tabs = typeof window === 'undefined' || typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('kd-account')
tabs?.addEventListener('message', () => location.reload())
export const tellOtherTabs = (): void => tabs?.postMessage('changed')

let loading: Promise<void> | null = null

/** Read the cached user once per app session. */
export function loadSession(): Promise<void> {
  loading ??= Promise.all([getMeta('me'), getMeta('signedOut'), getMeta('userId')]).then(([me, signedOut, userId]) => {
    if (session.get().me) return
    // The app before December 2026 didn't note how a login ended: once, he hears that this phone isn't backed up.
    const ended = signedOut ?? !!userId
    if (me) session.set({ me, status: 'signed-in' })
    else if (ended || userId) session.set({ me: null, status: 'local', ended, left: !ended })
  })
  return loading
}

export async function setMe(me: Me): Promise<void> {
  const joined = session.get().me?.id !== me.id
  session.set({ me, status: 'signed-in' })
  await Promise.all([setMeta('me', me), setMeta('userId', me.id), setMeta('signedOut', false)])
  if (joined) tellOtherTabs()
}

/** Back to local-only: signed out here, or `ended` by the server. Keeps all progress. */
export function markSignedOut({ ended = false } = {}): void {
  if (session.get().status === 'local') return
  session.set({ me: null, status: 'local', ended, left: !ended })
  void Promise.all([setMeta('me', null), setMeta('signedOut', ended)])
    .catch(() => {}) // a full phone: the next start still finds him signed in, asks the server and hears it there
    .then(tellOtherTabs)
}

/** He knows, and leaves it at that: this phone goes on without an account. */
export function acceptSignedOut(): void {
  session.set({ me: null, status: 'local', left: true })
  void setMeta('signedOut', false)
}
