// Accounts, from the phone's side (decisions/0018). Optional: they back progress up and carry it to
// other phones. Two ways in: a passkey, and the backup code every account gets.
import { useEffect } from 'react'
import {
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
  startAuthentication,
  startRegistration,
  WebAuthnError,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/browser'
import type { Me, NewCode } from '@shared/api'
import { accountSheet, closeAccountSheet, restartOnClose } from './accountSheet'
import { api, ApiError, isNetworkError } from './api'
import { doubtCode, dropCode, keepCode, settleCode } from './backupCode'
import { deleteMeta, getMeta, hasRoom, setMeta } from './db'
import { eventLog, loadEvents, readAgain } from './events'
import { tr } from './i18n'
import { firstRunStore, markIntroSeen } from './intro'
import { isIPad } from './install'
import { finishLogout, forgetLogout, logout } from './logout'
import { forgetPhone } from './ownData'
import { rememberPasskey } from './passkeyHere'
import { loadSession, markSignedOut, session, setMe } from './session'
import { createStore, useStore } from './store'
import { rebaseOnAccount, syncBriefly, syncSettled } from './sync'
import { unsavedAnswers } from './trouble'

// ---------------------------------------------------------------- who is signed in

/**
 * Nothing on this phone at all. Either he's new, or the browser cleared its storage: Safari does after
 * a week without a visit, but the login cookie lives on. Or it's a Home Screen app: an iPhone gives it
 * Safari's cookies and nothing else. Only then is it worth asking the server, and again at the next start
 * if it couldn't say (`askAgain`), though he has answered a card by then: his answers go along.
 */
async function isBlank(): Promise<boolean> {
  const { loaded, events } = eventLog.get()
  return loaded && (!events.length || !!(await getMeta('askAgain'))) && !(await getMeta('userId')) && !(await getMeta('logoutPending'))
}

/** Counts up as a new code is asked for and as the answer comes: what /api/me said across that may be about the old one. */
let codeCalls = 0

/** Refresh the cached account from the server. Offline keeps the cache; a 401 drops back to local (in api()). */
export async function refreshMe(): Promise<void> {
  await loadSession()
  await finishLogout()
  const known = session.get().status === 'signed-in'
  if (!known && !(await isBlank())) return
  const calls = codeCalls
  try {
    const me = await api<Me>('/api/me')
    // He may have signed in or out meanwhile, or made a new code.
    if (known !== (session.get().status === 'signed-in') || calls !== codeCalls) return
    if (known && session.get().me?.id === me.id) return void (await Promise.all([setMe(me), settleCode()]))
    if (known) {
      // The cookie is somebody else's: a sign-in cut off at the question whose answers these are (askWhose).
      markSignedOut({ ended: true })
      return await logout()
    }
    await signedIn(me)
    markIntroSeen()
  } catch (e) {
    // Offline or a server hiccup: keep the cached account. Or nobody is signed in here: a new person.
    if (!known) await setMeta('askAgain', !(e instanceof ApiError && e.status === 401)).catch(() => {}) // a full phone
  }
}

let checked = false

/** Hook: the account on this device, or null when it's local-only. */
export function useMe(): { me: Me | null; refresh: () => Promise<void> } {
  useEffect(() => {
    if (checked) return
    checked = true
    void refreshMe()
  }, [])
  const { me } = useStore(session)
  return { me, refresh: refreshMe }
}

// ---------------------------------------------------------------- signing in on somebody else's phone

export type Whose = 'mine' | 'remove' | 'cancel'

/** The question on screen: this phone holds answers from another account (components/account/WhoseSheet). */
export const whoseAnswers = createStore<{ answers: number; unsynced: number; decide: (whose: Whose) => void } | null>(null)

class Canceled extends Error {}

/**
 * Before this phone goes to an account other than the one it was last synced with. Adding its answers
 * can't be undone, and they may be a sister's; but someone locked out of an old account who starts a new
 * one needs them. So he decides. Nothing on the phone, or never an account: no question.
 */
async function askWhose(): Promise<Whose> {
  await readAgain().catch(() => {}) // another window's answers count too
  const { events, unsynced } = eventLog.get()
  const reviews = events.filter((e) => e.kind === 'review')
  if (!reviews.length) return 'mine'
  const whose = await new Promise<Whose>((decide) =>
    whoseAnswers.set({ answers: reviews.length, unsynced: reviews.filter((e) => unsynced.has(e.id)).length, decide }),
  )
  whoseAnswers.set(null)
  return whose
}

/**
 * Joining an account brings this device's progress along: the next sync pulls what's there and
 * uploads what's here, and replay merges the two. The account's settings win over this device's.
 * Signing in again to the account this device already syncs with is no join: it just picks up.
 */
async function signedIn(me: Me, whose?: Whose): Promise<Me> {
  const previous = await getMeta('userId')
  if (previous !== me.id) {
    // The cookie is the new account's already. Until it's settled whose answers are here, this phone is
    // signed in nowhere, and a page closed at the question ends that login when it opens again.
    markSignedOut({ ended: true })
    await syncSettled()
    if (previous && !whose) {
      await setMeta('logoutPending', true)
      whose = await askWhose()
    }
    if (whose === 'cancel') {
      await logout()
      throw new Canceled()
    }
    if (whose === 'remove') {
      await forgetPhone()
      restartOnClose()
    }
    await dropCode()
    await rebaseOnAccount()
  }
  await forgetLogout()
  await deleteMeta('askAgain')
  await setMe(me) // starting a session triggers a sync (see startSync)
  return me
}

// ---------------------------------------------------------------- passkeys

class PasskeysUnsupported extends Error {}

/** Refused within this long: no dialog ever came up (Facebook's browser on iPhone, a phone without a screen lock). */
const AT_ONCE_MS = 800

/** Runs a passkey dialog. Refused at once means this browser can't, whatever it claims; later, he closed it. */
async function dialog<T>(open: () => Promise<T>): Promise<T> {
  if (!browserSupportsWebAuthn()) throw new PasskeysUnsupported()
  const openedAt = performance.now()
  // A slow answer from the server: the tap is too long ago, and every browser refuses. The next tap can work.
  const tapped = navigator.userActivation?.isActive !== false
  try {
    return await open()
  } catch (e) {
    throw tapped && errorName(e) === 'NotAllowedError' && performance.now() - openedAt < AT_ONCE_MS ? new PasskeysUnsupported() : e
  }
}

const errorName = (e: unknown) => (e instanceof Error ? ((e.cause as Error | undefined)?.name ?? e.name) : '')

/** He closed the dialog (or it timed out). Browsers don't say which. */
export const closedIt = (e: unknown) =>
  ['NotAllowedError', 'AbortError'].includes(errorName(e)) || (e instanceof WebAuthnError && e.code === 'ERROR_CEREMONY_ABORTED')

export const passkeysSupported = browserSupportsWebAuthn

// ---------------------------------------------------------------- an account

class PhoneFull extends Error {}
/** The code is made and on screen, but this phone won't know it next time. */
class CodeNotKept extends Error {}

/** One answer on the disk, rounded up (Chrome takes about 330). */
const ANSWER_BYTES = 400

/**
 * A full phone couldn't keep the login or the code either: say so before there's an account nobody can get back into.
 * `withAnswers`: a new account writes every answer here once more too (rebaseOnAccount). Not asked when he signs in: back
 * in his own account nothing is written again, and in another one a try that fails leaves nothing behind.
 */
async function needsSpace({ withAnswers = false } = {}): Promise<void> {
  if (withAnswers) await loadEvents()
  const answers = withAnswers ? eventLog.get().events.length : 0
  if (unsavedAnswers.get() || !(await hasRoom(4096 + answers * ANSWER_BYTES))) throw new PhoneFull()
}

/** Throws when there's no room for new accounts, so he hears it before he types his name. */
export async function checkRoom(): Promise<void> {
  // After another account he may still take its answers off this phone (askWhose), which makes room.
  await needsSpace({ withAnswers: !(await getMeta('userId')) })
  try {
    await api('/api/auth/open', { timeoutMs: 4000 })
  } catch (e) {
    if (e instanceof ApiError && (e.status === 403 || e.status === 429)) throw e
    // Offline, slow, or an older server: the sign-up itself will tell.
  }
}

/**
 * Make an account: a passkey if this phone can, and always a backup code. `passkey: false` once the
 * passkey dialog has failed him. Afterwards the code is on screen.
 */
export async function createAccount(name: string, { passkey = true } = {}): Promise<void> {
  await needsSpace()
  // A new account is never the one this phone was on: ask before there's anything to undo.
  const whose = (await getMeta('userId')) ? await askWhose() : 'mine'
  if (whose === 'cancel') return
  if (whose === 'mine') await needsSpace({ withAnswers: true })
  await finishLogout()
  const join = async (me: Me) => {
    await signedIn(me, whose)
    // The phone was somebody else's, this account is new: he is asked what every new person is (firstRunDue).
    if (whose === 'remove') firstRunStore.set({ step: 'yes' })
  }
  const response = passkey && browserSupportsWebAuthn() && (await platformAuthenticatorIsAvailable()) ? await tryPasskey(name) : null
  if (response) {
    await join(await api<Me>('/api/auth/register/verify', { body: { response, ...(isIPad() && { label: 'iPad' }) } }))
    rememberPasskey(response)
    // No code after all (the connection just went)? Today asks him to make one. (No sheet to close either: after a removal the app starts again now.)
    try {
      await makeCode()
    } catch (e) {
      if (!(e instanceof CodeNotKept)) return closeAccountSheet()
    }
  } else {
    const { me, code } = await api<NewCode>('/api/auth/register/code', { body: { name } })
    await join(me)
    await keepCode(me, code)
  }
  accountSheet.set({ show: 'code', fresh: true })
}

async function tryPasskey(name: string): Promise<RegistrationResponseJSON | null> {
  const optionsJSON = await api<PublicKeyCredentialCreationOptionsJSON>('/api/auth/register/options', { body: { name } })
  try {
    return await dialog(() => startRegistration({ optionsJSON }))
  } catch (e) {
    if (closedIt(e)) throw e
    return null // the browser can't, for whatever reason: the code will do
  }
}

/** Sign in with a discoverable passkey (no username). */
export async function signIn(): Promise<void> {
  await needsSpace()
  if (!browserSupportsWebAuthn()) throw new PasskeysUnsupported()
  await finishLogout()
  const optionsJSON = await api<PublicKeyCredentialRequestOptionsJSON>('/api/auth/login/options', { body: {} })
  const response = await dialog(() => startAuthentication({ optionsJSON }))
  await signedIn(await api<Me>('/api/auth/login/verify', { body: { response } }))
  rememberPasskey(response)
  // A returning learner has seen the first-run guide elsewhere (Settings reopens it).
  markIntroSeen()
}

/** Sign in with the backup code (16 digits, see shared/code.ts readCode). */
export async function signInWithCode(code: string): Promise<void> {
  await needsSpace()
  await finishLogout()
  const me = await signedIn(await api<Me>('/api/auth/login/code', { body: { code } }))
  await keepCode(me, code)
  markIntroSeen()
}

/** Add another passkey (e.g. a new phone) to the signed-in account. */
export async function addPasskey(label?: string): Promise<Me> {
  const optionsJSON = await api<PublicKeyCredentialCreationOptionsJSON>('/api/auth/register/options', { body: {} })
  const response = await dialog(() => startRegistration({ optionsJSON }))
  const me = await api<Me>('/api/auth/register/verify', { body: { response, ...(label && { label }) } })
  rememberPasskey(response)
  await setMe(me)
  return me
}

export async function renamePasskey(id: string, label: string): Promise<Me> {
  const me = await api<Me>(`/api/passkeys/${encodeURIComponent(id)}`, { method: 'PATCH', body: { label } })
  await setMe(me)
  return me
}

export async function removePasskey(id: string): Promise<Me> {
  const me = await api<Me>(`/api/passkeys/${encodeURIComponent(id)}`, { method: 'DELETE' })
  await setMe(me)
  return me
}

/**
 * Stop backing up on this device. Progress stays here (and on the server) and signing in again picks up,
 * or `remove` takes it off this phone; then the page has to start again (startOver).
 */
export async function signOut({ remove = false } = {}): Promise<void> {
  await syncBriefly() // best effort: anything still unsynced stays on this device and goes up next time
  await logout()
  markSignedOut()
  await dropCode() // it opens his account, and he has just left this phone
  if (remove) await forgetPhone()
}

/** Everything goes: the account on the server, then what's on this phone. The page has to start again after it. */
export async function deleteAccount(): Promise<void> {
  await api('/api/me', { method: 'DELETE' })
  markSignedOut()
  await forgetPhone()
}

/** A (new) backup code; the old one stops working at once. */
export async function makeCode(): Promise<void> {
  await needsSpace()
  codeCalls++
  try {
    const { me, code } = await api<NewCode>('/api/auth/code', { body: {} })
    // Memory first, both at once: the code is on screen even if the disk filled up this minute.
    await Promise.all([setMe(me), keepCode(me, code)]).catch(() => {
      throw new CodeNotKept()
    })
  } catch (e) {
    // Without a clear no, the server may have made it all the same, and the old one is dead.
    if (!(e instanceof CodeNotKept) && !(e instanceof ApiError && e.status < 500)) await doubtCode()
    throw e
  } finally {
    codeCalls++
  }
}

// ---------------------------------------------------------------- errors

/** He changed his mind: nothing went wrong and there's nothing to say. */
export const isCanceled = (e: unknown) => e instanceof Canceled

/** A friendly sentence, in the interface language, for any error thrown by the functions above. */
export function authErrorMessage(e: unknown): string {
  const t = tr('settings').auth
  if (e instanceof CodeNotKept) return tr('mend').codeNotKept
  if (e instanceof PhoneFull || errorName(e) === 'QuotaExceededError') return tr('mend').phoneFull
  if (e instanceof PasskeysUnsupported) return t.unsupported
  if (e instanceof WebAuthnError) {
    if (e.code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED') return t.alreadyRegistered
    if (e.code === 'ERROR_INVALID_DOMAIN' || e.code === 'ERROR_INVALID_RP_ID') return t.badDomain
  }
  if (closedIt(e)) return t.canceled
  if (isNetworkError(e)) return t.offline
  if (e instanceof ApiError) {
    if (e.status === 429) return t.tooMany
    if (e.status >= 500) return t.serverDown
    return t.server(e.message)
  }
  return t.unknown
}
