// The browser inside Facebook, Messenger, Instagram and the like. Whoever taps our link there gets this page without
// a Home Screen, mostly without passkeys, and with a storage of its own that the phone's real browser never sees.
// So the app says how to get out (components/leave) where it would otherwise offer to install or to back up.
import { isAndroid, isIOS, isStandalone } from './install'
import { insideApp } from './phone'

export interface InApp {
  os: 'android' | 'ios'
  /** The app he's in, when its browser says so. */
  app: string | null
}

/**
 * Whether this page is open in another app's browser. Told by what's missing, since most of these apps don't give
 * their name: an iPhone lets only real browsers have service workers, and Android's web views can't share. null in a
 * real browser, on a computer and in the installed app.
 */
export function inAppBrowser(ua: string = navigator.userAgent): InApp | null {
  const os = isAndroid(ua) ? 'android' : isIOS(ua) ? 'ios' : null
  if (!os || isStandalone()) return null
  const inside = insideApp(ua)
  // Both are also missing on a page without https, which says nothing about the browser (a phone on the dev server).
  const missing = window.isSecureContext && (os === 'ios' ? !('serviceWorker' in navigator) : !('share' in navigator))
  return inside || missing ? { os, app: inside === 'another app' ? null : inside } : null
}

/** Fixed for the page's lifetime. */
export const IN_APP: InApp | null = typeof window === 'undefined' ? null : inAppBrowser()

/**
 * A link that opens `address` in Chrome, from inside another Android app. It has to be a link he taps himself:
 * Facebook ignores most jumps made by a script. Without Chrome on the phone, `address` just opens where it is.
 */
export function chromeLink(address: string): string {
  const { protocol, host, pathname } = new URL(address)
  return `intent://${host}${pathname}#Intent;scheme=${protocol.slice(0, -1)};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(address)};end`
}
