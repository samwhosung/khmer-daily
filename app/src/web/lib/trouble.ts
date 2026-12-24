// What goes wrong on someone's phone, all in one place: each kind passes through `trouble()`, which
// also reports it (lib/problems.ts), and the screens that tell the learner read the stores here.
import type { ProblemKind } from '@shared/api'
import { createStore } from './store'

/**
 * - crash: a screen threw; code: a screen's file didn't arrive
 * - storage: the browser refuses to keep anything; save: one answer or setting couldn't be written
 * - deck: no phrases after SLOW_MS, or they couldn't be loaded; sound: a clip that won't load
 * - sync: the server said no
 */
export type Trouble = Exclude<ProblemKind, 'full'>

/** Set once, by startProblems. Not an import: this file is under everything problems.ts needs (db.ts uses it). */
let report: (kind: Trouble, error: unknown) => void = () => {}
export const reportTroubleTo = (to: typeof report): void => void (report = to)

/** Every problem goes through here, once. Never throws. */
export function trouble(kind: Trouble, error?: unknown): void {
  console.error(`[${kind}]`, error ?? '')
  report(kind, error)
}

/**
 * The phone couldn't save his answers: they're only in memory (lib/events.ts writes them again with
 * the next one). components/trust/Unsaved says so, and nothing reloads the page by itself meanwhile,
 * except when the account changes in another tab (session.ts): better a few answers less than somebody else's.
 */
export const unsavedAnswers = createStore(false)

/** All of those are in his account by now: the phone is full, but nothing is lost when he closes the app. */
export const unsavedInAccount = createStore(false)

/**
 * As the app opens (lib/events.ts checkRoomAtStart): `full`, the phone takes nothing, so his next answers won't be
 * saved either; `lost`, the last ones were only in memory when the app was closed. Until a save works.
 */
export const roomAtStart = createStore({ full: false, lost: false })

/** A setting didn't make it to the disk (a full phone): components/trust/Notices says so. */
export const settingNotSaved = createStore(false)

/** The line about `unsavedAnswers` (components/trust/Unsaved) is on this screen: not every screen has it. */
export const unsavedShown = createStore(false)

/** components/trust/Notices has a line up. The one about a new version waits: it's in the same place. */
export const noticeShown = createStore(false)

/** A screen's own file didn't arrive (each browser says it differently). */
export const isMissingCode = (e: unknown): boolean =>
  /dynamically imported module|importing a module script|unable to preload|failed to load module/i.test(e instanceof Error ? e.message : String(e))

/** An error in one short line, without web addresses. */
export function errorLine(e: unknown): string {
  const text = e instanceof Error ? `${e.name}: ${e.message}` : typeof e === 'string' ? e : ''
  return text
    .replace(/\w+:\/\/\S+/g, '…')
    .replace(/\s+/g, ' ')
    .slice(0, 160)
    .trim()
}

const RELOADED = 'kd-reloaded'
/** Reloading didn't help within this time: say so instead of trying again. */
const ONCE_MS = 5 * 60_000

let reloading = false
/** The page is about to start again: nothing to show any more. */
export const isReloading = () => reloading

/**
 * Ask for the screens' files once more, before starting again. Safari remembers one that failed and
 * doesn't ask for it after a reload, however often he taps: a plain request for it makes it forget.
 * (Vite leaves a link in the page for each file it wanted.)
 */
async function refetchCode(): Promise<void> {
  if (typeof document === 'undefined') return
  const files = [...document.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"]')].map((l) => l.href)
  const all = Promise.allSettled(files.map(async (f) => (await fetch(f)).blob()))
  await Promise.race([all, new Promise((r) => setTimeout(r, 3000))])
}

/**
 * A screen's file is missing: after a release its name has changed, so the page as it was opened
 * can't find it, but a fresh start can. Reload once by ourselves. False when that has just been tried,
 * when there's no connection to get anything with, when we couldn't remember having tried, or when
 * answers are only in memory.
 */
export function reloadForMissingCode(now = Date.now(), reload = () => location.reload()): boolean {
  if (reloading) return true
  try {
    if (unsavedAnswers.get() || !navigator.onLine || now - Number(sessionStorage.getItem(RELOADED) ?? 0) < ONCE_MS) return false
    sessionStorage.setItem(RELOADED, String(now))
  } catch {
    return false
  }
  reloading = true
  void refetchCode().then(reload)
  return true
}

/** Vite's own event for a file that didn't arrive. Before anything is rendered (App.tsx). */
export function watchMissingCode(): void {
  if (typeof window === 'undefined') return
  window.addEventListener('vite:preloadError', (e) => {
    trouble('code', e.payload)
    reloadForMissingCode()
  })
}

/** Start again, with the new version if one is waiting: it may be what fixes this. */
export async function freshStart(): Promise<void> {
  await refetchCode()
  // Whatever the service worker does, the page reloads.
  setTimeout(() => location.reload(), 1500)
  try {
    const waiting = (await navigator.serviceWorker?.getRegistration())?.waiting
    if (waiting) {
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
      waiting.postMessage({ type: 'SKIP_WAITING' })
      return
    }
  } catch {
    // No service worker here: just reload.
  }
  location.reload()
}

/** The line at the top about a sound that won't load (trust/Notices), until a place of its own says it (study/SoundTrouble). */
export const soundNotice = createStore<string | null>(null)
