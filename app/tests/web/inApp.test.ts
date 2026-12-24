import { afterEach, describe, expect, it, vi } from 'vitest'
import { bringsCookies } from '@web/lib/install'
import { chromeLink, inAppBrowser } from '@web/lib/inApp'

const iPhone = (tail: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${tail}`
const android = (tail = '') => `Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36${tail}`
const SAFARI = iPhone('Version/26.1 Mobile/15E148 Safari/604.1')

/** What this browser can do: a real one has all of it. */
function browser({ secure = true, standalone = false, ...can }: { secure?: boolean; standalone?: boolean; share?: unknown; serviceWorker?: unknown } = { share: () => {}, serviceWorker: {} }) {
  vi.stubGlobal('window', { isSecureContext: secure })
  vi.stubGlobal('navigator', { maxTouchPoints: 5, standalone, ...can })
}
afterEach(() => vi.unstubAllGlobals())

describe('which app’s browser this is', () => {
  it.each([
    ['Facebook on an iPhone', iPhone('Mobile/23B85 [FBAN/FBIOS;FBAV/540.0.0.44.70;FBDV/iPhone14,5]'), 'ios', 'Facebook'],
    ['Messenger on an iPhone', iPhone('Mobile/23B85 [FBAN/MessengerForiOS;FBAV/530.0.0.40.106]'), 'ios', 'Messenger'],
    ['Instagram on an iPhone', iPhone('Mobile/23B85 Instagram 410.1.0.36.70 (iPhone14,5; iOS 26_1)'), 'ios', 'Instagram'],
    ['Facebook on Android', android(' [FB_IAB/FB4A;FBAV/540.0.0.46.71;IABMV/1;]'), 'android', 'Facebook'],
    ['Messenger on Android', android(' [FB_IAB/Orca-Android;FBAV/530.0.0.40.110;]'), 'android', 'Messenger'],
    ['Instagram on Android', android(' Instagram 410.0.0.53.71 Android (34/14)'), 'android', 'Instagram'],
    ['an unnamed app on Android', android().replace('; K)', '; K; wv)'), 'android', null],
  ])('%s says so, whatever it can do', (_, ua, os, app) => {
    browser()
    expect(inAppBrowser(ua)).toEqual({ os, app })
  })

  it('others are told by what’s missing: no sharing on Android, no service worker on an iPhone', () => {
    browser({ serviceWorker: {} })
    expect(inAppBrowser(android())).toEqual({ os: 'android', app: null })
    expect(inAppBrowser(SAFARI)).toBeNull()
    browser({ share: () => {} })
    expect(inAppBrowser(SAFARI)).toEqual({ os: 'ios', app: null })
    expect(inAppBrowser(android())).toBeNull()
  })

  it.each([
    ['Chrome on Android', android()],
    ['Samsung Internet', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36'],
    ['Firefox on Android', 'Mozilla/5.0 (Android 14; Mobile; rv:145.0) Gecko/145.0 Firefox/145.0'],
    ['Safari', SAFARI],
    ['Chrome on an iPhone', iPhone('CriOS/142.0.7444.77 Mobile/15E148 Safari/604.1')],
  ])('%s is a real browser', (_, ua) => {
    browser()
    expect(inAppBrowser(ua)).toBeNull()
  })

  it('never a computer, the installed app, or a page without https (where every browser lacks both)', () => {
    browser({})
    vi.stubGlobal('navigator', { maxTouchPoints: 0 })
    expect(inAppBrowser('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36')).toBeNull()
    browser({ standalone: true })
    expect(inAppBrowser(iPhone('Mobile/15E148'))).toBeNull()
    browser({ secure: false })
    expect(inAppBrowser(SAFARI)).toBeNull()
    expect(inAppBrowser(android())).toBeNull()
  })
})

it('only Safari from 17.2 on hands its cookies to the Home Screen app', () => {
  browser()
  expect(bringsCookies(SAFARI)).toBe(true)
  expect(bringsCookies(iPhone('Version/17.2 Mobile/15E148 Safari/604.1'))).toBe(true)
  expect(bringsCookies(iPhone('Version/17.1 Mobile/15E148 Safari/604.1'))).toBe(false)
  expect(bringsCookies(iPhone('Version/16.6 Mobile/15E148 Safari/604.1'))).toBe(false)
  expect(bringsCookies(iPhone('CriOS/142.0.7444.77 Mobile/15E148 Safari/604.1'))).toBe(false)
  expect(bringsCookies(android())).toBe(false)
})

it('the link into Chrome, and where it goes without Chrome', () => {
  expect(chromeLink('https://en.example.com/')).toBe('intent://en.example.com/#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fen.example.com%2F;end')
})
