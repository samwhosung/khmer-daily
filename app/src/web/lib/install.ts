// Adding the app to the Home Screen. On iPhone it's done by hand (Share → Add to Home Screen),
// and it matters: Safari may clear a site's data after a week away, a Home Screen app keeps it.
// Chrome and friends offer their own install dialog (beforeinstallprompt).
import { createStore, useStore } from './store'
import { waveAway } from './waveAway'

/** "Not now" (the row in Settings stays). Before December 2026 the key held "1", for ever: long past, so the tip is back. */
const tip = waveAway('kd-install-tip-hidden')
export const hideInstallTip = tip.hide

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** The browser's install dialog, held until Install is tapped. Only fires while the app isn't installed. */
const promptStore = createStore<InstallPromptEvent | null>(null)

if (typeof window !== 'undefined') {
  // Listen from the start: the event can fire before Today is on screen.
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // no mini-infobar: the tip on Today offers it instead
    promptStore.set(e as InstallPromptEvent)
  })
  window.addEventListener('appinstalled', () => promptStore.set(null))
}

/** Running from the Home Screen (or as an installed app), not in a browser tab. */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false // unit tests
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: fullscreen)').matches ||
    (navigator as { standalone?: boolean }).standalone === true
  )
}

/** iPhone or iPad (an iPad's Safari says it's a Mac, but a Mac has no touch screen). */
export function isIOS(ua: string = navigator.userAgent): boolean {
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
}

/** Opened from an iPhone's Home Screen: a storage of its own, whatever he did in Safari. On Android it's the browser's. */
export const apartFromSafari = (): boolean => isStandalone() && isIOS()

/** An iPhone's browser may forget everything after a week away (a Home Screen app doesn't). */
export const safariForgets = (): boolean => isIOS() && !isStandalone()

/** Also one that says it's a Mac, as every iPad's Safari does. */
export const isIPad = (): boolean => isIOS() && !/iPhone|iPod/.test(navigator.userAgent)
export const isAndroid = (ua: string = navigator.userAgent): boolean => /Android/.test(ua)

/**
 * Adding the app to the Home Screen brings Safari's cookies along, and nothing else: since iOS 17.2, and only from
 * Safari itself (webkit.org/blog/14787). Safari's own version, since its "iPhone OS" number stands still at 18.
 */
export function bringsCookies(ua: string = navigator.userAgent): boolean {
  const v = ua.match(/Version\/(\d+)\.(\d+).*Safari\//)
  return isIOS(ua) && !!v && (Number(v[1]) > 17 || (Number(v[1]) === 17 && Number(v[2]) >= 2))
}

/**
 * How the app gets onto this phone: by hand on an iPhone, with an Install button where the browser offers one (phones and
 * tablets only), by hand from the browser's menu on any other Android phone. null: it's installed, or this is a computer.
 */
export function useInstallWay(): 'ios' | 'prompt' | 'menu' | null {
  const prompt = useStore(promptStore)
  if (isStandalone()) return null
  if (isIOS()) return 'ios'
  if (prompt && window.matchMedia?.('(pointer: coarse)').matches) return 'prompt'
  return isAndroid() ? 'menu' : null
}

/**
 * Which tip Today shows, unless he waved it away. Not the browser's menu: without an offer the app is mostly there
 * already. That way is only in Settings.
 */
export function useInstallTip(): 'ios' | 'prompt' | null {
  const way = useInstallWay()
  const away = tip.useAway()
  return away || way === 'menu' ? null : way
}

/** Chrome's own install dialog. However it ends, the event can't be used again. */
export async function install(): Promise<void> {
  const e = promptStore.get()
  if (!e) return
  promptStore.set(null)
  await e.prompt()
}
