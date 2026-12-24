// "iPhone, Safari 18, installed": which phone and browser something came from, for feedback and
// problem reports. Coarse on purpose (no model, no exact version). English in both apps: the maintainer reads it.
import { isStandalone } from './install'

const PHONES: [RegExp, string][] = [
  [/iPhone|iPod/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'], // which version isn't worth saying: Chrome calls every one of them 10
  [/CrOS/, 'Chromebook'],
  [/Windows/, 'Windows'],
  [/Linux/, 'Linux'],
]

/** In order: most of them also say Chrome or Safari. */
const BROWSERS: [RegExp, string][] = [
  [/SamsungBrowser\/(\d+)/, 'Samsung Internet'],
  [/(?:Edg|EdgA|EdgiOS)\/(\d+)/, 'Edge'],
  [/(?:OPR|OPiOS|OPT)\/(\d+)/, 'Opera'],
  [/(?:Firefox|FxiOS)\/(\d+)/, 'Firefox'],
  [/(?:Chrome|CriOS)\/(\d+)/, 'Chrome'],
  [/Version\/(\d+)[\d.]* (?:Mobile\/\w+ )?Safari/, 'Safari'],
  [/ OS (\d+)_/, 'iOS'], // from the Home Screen, or inside another app: no "Safari" in it
]

/** Apps that open links in a browser of their own, by what they add to the user agent. */
const INSIDE: [RegExp, string][] = [
  [/Messenger|Orca-Android/i, 'Messenger'],
  [/Instagram/, 'Instagram'],
  [/FBAN|FBAV|FB_IAB/, 'Facebook'],
  [/musical_ly|BytedanceWebview|TikTok/i, 'TikTok'],
  [/\bLine\//, 'Line'],
  [/Telegram/, 'Telegram'],
  [/; wv\)/, 'another app'],
]

/** The app whose own browser this is, by the user agent. Not every app says so: see inApp.ts. */
export const insideApp = (ua: string): string | null => INSIDE.find(([re]) => re.test(ua))?.[1] ?? null

/** `touchMac`: an iPad says it's a Mac, but a Mac has no touch screen. */
export function describePhone(ua: string, { touchMac = false, installed = false } = {}): string {
  const phone = /Macintosh/.test(ua) ? (touchMac ? 'iPad' : 'Mac') : PHONES.find(([re]) => re.test(ua))?.[1]
  const browser = BROWSERS.flatMap(([re, name]) => {
    const m = re.exec(ua)
    return m ? [`${name} ${m[1]}`] : []
  })[0]
  const inside = insideApp(ua)
  return [phone ?? 'Unknown phone', browser ?? 'unknown browser', ...(inside ? [`in ${inside}`] : []), ...(installed ? ['installed'] : [])].join(', ')
}

/** This phone, now. */
export const thisPhone = (): string => describePhone(navigator.userAgent, { touchMac: navigator.maxTouchPoints > 1, installed: isStandalone() })

/** With the app's version: what goes along with feedback and flags, shown to him before he sends it (SentAlong). */
export const thisPhoneAndApp = (): string => `${thisPhone()}, app ${__APP_BUILD__}`
