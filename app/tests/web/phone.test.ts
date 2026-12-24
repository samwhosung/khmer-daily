import { expect, it } from 'vitest'
import { describePhone } from '@web/lib/phone'

const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko)'
const WEBVIEW = 'Mozilla/5.0 (Linux; Android 13; SM-A135F; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36'

it.each([
  ['iPhone, Safari 18', `${IOS} Version/18.5 Mobile/15E148 Safari/604.1`],
  ['iPhone, Chrome 143', `${IOS} CriOS/143.0.0.0 Mobile/15E148 Safari/604.1`],
  ['iPhone, Opera 5', `${IOS} Version/18.5 Mobile/15E148 Safari/604.1 OPT/5.2.1`],
  ['iPhone, iOS 18, in Facebook', `${IOS} Mobile/22F76 [FBAN/FBIOS;FBAV/520.0.0.38.101;FBDV/iPhone14,5]`],
  ['iPhone, iOS 18, in Instagram', `${IOS} Mobile/22F76 Instagram 400.0.0.0 (iPhone14,5; iOS 18_5; FBAV/400.0)`],
  // From the Home Screen: no "Safari" in it.
  ['iPhone, iOS 18', `${IOS} Mobile/15E148`],
  ['Android, Chrome 143', `${ANDROID} Chrome/143.0.0.0 Mobile Safari/537.36`],
  ['Android, Samsung Internet 28', `${ANDROID} SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36`],
  ['Android, Chrome 143, in Facebook', `${WEBVIEW} [FB_IAB/FB4A;FBAV/540.0.0.0;]`],
  ['Android, Chrome 143, in Messenger', `${WEBVIEW} [FB_IAB/Orca-Android;FBAV/540.0.0.0;]`],
  ['Android, Chrome 143, in Line', `${WEBVIEW} Line/14.0.0`],
  ['Android, Chrome 143, in another app', WEBVIEW],
  ['Windows, Edge 143', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0'],
  ['Mac, Firefox 146', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:146.0) Gecko/20100101 Firefox/146.0'],
  ['Unknown phone, unknown browser', 'something else entirely'],
])('%s', (line, ua) => expect(describePhone(ua)).toBe(line))

it('says when it runs from the Home Screen, and knows an iPad that says it’s a Mac', () => {
  const ua = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
  expect(describePhone(ua, { touchMac: true, installed: true })).toBe('iPad, Safari 18, installed')
  expect(describePhone(ua)).toBe('Mac, Safari 18')
})
