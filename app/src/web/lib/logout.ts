// Telling the server that he signed out. The login cookie can't be deleted from here (scripts can't see
// it), so without a connection the login would stay alive behind an app that says "signed out", and the
// next person on this phone would land in it. So it's written down first and made up for later.
import { api } from './api'
import { deleteMeta, getMeta, setMeta } from './db'

/** In memory too: a full phone can't write it down, and the server has to hear it all the same. */
let pending = false

export async function logout(): Promise<void> {
  pending = true
  await setMeta('logoutPending', true).catch(() => {})
  await finishLogout()
}

/** He has signed in again, and the server ended the old login with that: a late logout would end the new one. */
export async function forgetLogout(): Promise<void> {
  pending = false
  await deleteMeta('logoutPending')
}

let running: Promise<void> | null = null

/** At start and before every sign-in: end a login he has already signed out of. Never throws. */
export function finishLogout(): Promise<void> {
  running ??= (async () => {
    try {
      if (!pending && !(await getMeta('logoutPending'))) return
      await api('/api/auth/logout', { body: {}, timeoutMs: 5000 })
      await forgetLogout()
    } catch {
      // Still offline: next time.
    } finally {
      running = null
    }
  })()
  return running
}
