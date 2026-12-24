import * as K from '../../art/kit.mjs'
import * as Q from '../../art/poses.mjs'
const { bean, bubble, thing, arm, arrow, ask, badge, cal, drop, heart, spark, thumb, sompeah, group, path, dot, txt, tick, I, Y, P, S, T } = K
const rect = (x, y, w, h, q, f = S) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"/>`
const ring = (x, y, q, f = P) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}"/>`
// A phone standing at x..x+w with something on its screen, home bar at the bottom
const phone = (x, y, w, h, on = '', f = P) => rect(x, y, w, h, 7, f) + path(`M${x + w / 2 - 4} ${y + h - 7}h8`, { w: 4 }) + on
// A taped parcel from the front
const parcel = (x, y, w, h) => rect(x, y, w, h, 4) + path(`M${x + w / 2 - 6} ${y}h12v${h * .36}l-4-3-4 3-4-3Z`, { f: T, w: 4 })
// The stranger with a thief's eye band, looking right
const crook = (x, y, o = {}) => { const b = { who: 'any', x, y, w: 37, h: 54, md: .25, mouth: 'smirk', ...o }; return bean({ ...b, front: thing('eyeband', x - 5, y - b.h * .7, .76) }) }
// Money or goods going back: a U-turn, its tip points right
const back = (x, y, k = 1, c = Y, w = 6.5) => group(x, y, k, 0, path('M18-14H-6A13 13 0 0 0-6 12H18M8 2L19 12L8 22', { s: c === I ? '' : c, w: w / k }))
// Bank front without a coin, 44 wide
const bank = (x, y, k = 1) => group(x, y, k, 0, path('M-15-4V14M-5-4V14M5-4V14M15-4V14', { w: 5 }) + path('M0-21L21-7Q22-4 18-4H-18Q-22-4-21-7Z', { f: S }) + path('M-21 17H21', { w: 6 }))
// A banknote with 1/2 where the coin would be, w wide
const half = (x, y, w) => rect(x - w / 2, y - w * .34, w, w * .68, 4) + txt('½', x, y + w * .2, w * .56) + dot(x - w * .36, y, 2) + dot(x + w * .36, y, 2)
// A wine glass, 44 high, the courier's sign for fragile. broken: a piece knocked out of the rim
const wine = (x, y, k = 1, broken) => group(x, y, k, 0, path(broken ? 'M-13-22H-5L-1-12L6-16L11-9Q7 1 0 1Q-14 0-13-22Z' : 'M-13-22H13Q14 0 0 1Q-14 0-13-22Z', { f: S, w: 5 / k }) + path('M0 1V20M-10 20H10', { w: 5 / k }) + (broken ? path('M14-27L25-24L20-15Z', { f: S, w: 4.5 / k }) : ''))
// A vase, 48 high, standing on y + 23
const vase = (x, y, k, on = '') => group(x, y, k, 0, path('M-7-24V-14C-23-7-21 17-9 23H9C21 17 23-7 7-14V-24Z', { f: S, w: 5 / k }) + path('M-11-25H11', { w: 6 / k }) + on)
// A thief's band over plain eyes at (x - q, y) and (x + q, y)
const band = (x, y, q, k = 1) => path(`M${x - q} ${y}H${x + q}`, { w: 15 * k }) + [-q, q].map((u) => dot(x + u, y, 4.8 * k, P) + dot(x + u + 1, y, 2.4 * k)).join('')
// Open carton, front view: flaps out to both sides
const carton = (x, y, w, h) => path(`M${x} ${y}L${x - 5} ${y + 11}M${x + w} ${y}L${x + w + 5} ${y + 11}`) + rect(x, y, w, h, 3)
// A plain banknote, w wide
const bill = (x, y, w = 36) => rect(x - w / 2, y - w * .3, w, w * .6, 4) + ring(x, y, w * .13) + dot(x - w * .32, y, 2.3) + dot(x + w * .32, y, 2.3)
// A short dress, worn or on a screen
const gown = (x, y, k) => group(x, y, k, 0, path('M-17-25Q-13-11 0-11T17-25L19-3L29 21Q0 32-29 21L-19-3Z', { f: S, w: 5 / k }) + path('M-19-2Q0 4 19-2', { w: 5 / k }))
// Two links of a chain, the sign for a web link
const link = (x, y, k = 1) => group(x, y, k, -45, path('M3-7H10A7 7 0 0 1 10 7H3M-3 7H-10A7 7 0 0 1-10-7H-3M-6 0H6', { w: 5 / k }))
// A shop's page with its owner's face on it: his own, or the thief's
const page = (x, own) => `<rect x="${x}" y="7" width="47" height="58" rx="7" fill="${P}" stroke="${own ? Y : I}"/>` + (own ? bean('you', x + 23.5, 48, { w: 28, h: 33, mouth: 'smile' }) : bean('any', x + 23.5, 48, { w: 29, h: 33, eyes: 'none', mouth: 'none' }) + band(x + 23.5, 26, 6, .85) + path(`M${x + 19} 38Q${x + 25} 41 ${x + 29} 36`, { w: 4 })) + path(`M${x + 12} 56H${x + 35}`)
export default {
  'en-online-no-cambodian-account': () => bubble(6, 6, 108, 52, 26, 26, 64) + thing('wat', 32, 32, .66) + bank(79, 32, .98) + badge('no', 95, 42, 10)
    + bean('friend', 26, 113, { w: 38, h: 40, brow: 'sorry', ey: .62, mouth: 'sad' }) + thing('qr', 66, 93, .62) + bean('you', 100, 113, { w: 30, h: 44, dir: -1, eyes: 'wide', mouth: 'small' }),
  'en-online-after-you-pay': () => bubble(6, 6, 108, 44, 72, 72, 58, 1) + bill(31, 28, 34) + arrow(55, 28, 71, 28) + thing('box', 94, 28, .56)
    + bean('friend', 23, 113, { w: 34, h: 46, eyes: 'wide', mouth: 'open' }) + arm('M35 92Q42 86 48 87M35 102Q42 100 48 100') + parcel(78, 70, 36, 43) + bean('you', 72, 113, { w: 36, h: 50, dir: -1, halo: 9, mouth: 'smile', eyes: 'happy' }),
  'en-online-driver-cant-find': () => bubble(6, 6, 108, 62, 60, 60, 75, 1) + group(11, 9, .5, 0, Q.ride('driver', 50, 107, { mouth: 'wave' }) + rect(3, 22, 32, 34, 4)) + K.swirl(63, 24, .8) + path('M75 36L92 19L109 36M79 34V60H105V34', { f: P }) + ask(92, 57, 29)
    + bean('you', 60, 113, { w: 46, h: 36, brow: 'sorry', ey: .62, mouth: 'open' }) + Q.call({ who: 'you', x: 60, y: 113, w: 46, h: 36 }),
  'en-online-tracking-number': () => bubble(6, 6, 108, 48, 28, 28, 61, 1) + path('M18 15V28M36 15V28M43 15V28M65 15V28', { w: 4 }) + path('M27 15V28M53.500 15V28', { w: 7 }) + txt('4071', 41.5, 49, 21) + ask(92, 44, 40)
    + bean('you', 28, 113, { w: 42, h: 46, mouth: 'open' }) + parcel(60, 62, 54, 51) + rect(69, 84, 36, 22, 3, P) + path('M77 91V99M97 91V99', { w: 4 }) + path('M87 91V99', { w: 7 }),
  'en-online-arrive-ok': () => bubble(6, 6, 108, 46, 24, 24, 61, 1) + wine(34, 31.5, .76, 1) + ask(86, 43, 39)
    + bean('you', 24, 113, { w: 36, h: 46, brow: 'sorry', ey: .62, mouth: 'wave' }) + bean('friend', 86, 113, { w: 46, h: 45, dir: -1, mouth: 'smile', ey: .8, md: .13 }) + rect(60, 91, 52, 22, 4) + path('M80 91V99H92V91', { f: T, w: 4 }),
  'en-online-wrong-color': () => phone(7, 7, 39, 55, thing('dress', 26.5, 30, .58, 0, I)) + path('M53 27H65M53 37H65M62 20L56 44', { s: Y, w: 6 }) + thing('dress', 89, 40, 1) + carton(70, 72, 38, 41)
    + bean('you', 30, 113, { w: 44, h: 42, brow: 'sorry', ey: .62, mouth: 'sad' }) + arm('M46 97Q58 90 68 62', 1),
  'en-online-refund-you-today': () => bubble(6, 6, 56, 50, 26, 26, 63, 1) + cal('', 34, 31, .37) + tick(34, 35.5, .58, P, 5) + back(92, 30, 1.05)
    + bean('you', 24, 113, { w: 36, h: 44, brow: 'sorry', ey: .62, mouth: 'smile' }) + bean('friend', 99, 113, { w: 32, h: 44, dir: -1, eyes: 'happy', mouth: 'smile' }) + bill(60, 89, 36) + arm('M36 101Q43 106 49 97', 1),
  'en-online-no-returns-makeup': () => bubble(46, 6, 68, 44, 97, 97, 59, 1) + back(68, 25, .74, I, 6) + badge('no', 98, 28, 10)
    + bean('friend', 26, 113, { w: 42, h: 76, mouth: 'none', ey: .76, front: path('M16 71Q22 64 27 68Q32 64 38 71Q27 84 16 71Z', { f: S, w: 4.5 }) }) + bean('you', 98, 113, { w: 34, h: 46, dir: -1, brow: 'sorry', ey: .62, mouth: 'smile' }) + thing('lipstick', 64, 88, .78),
  'en-online-nicer-than-photo': () => bean('friend', 36, 113, { w: 50, h: 82, eyes: 'happy', mouth: 'grin', ey: .78, md: .15 }) + gown(36, 87, .98) + spark(36, 99, 7.5, I) + spark(12, 22, 8) + spark(73, 17, 10) + path('M67 41L77 49L67 57', { w: 6 }) + phone(84, 28, 30, 42, thing('dress', 99, 45, .42))
    + bean('you', 93, 113, { w: 40, h: 35, dir: -1, blush: 1, eyes: 'happy', mouth: 'smile' }),
  'en-online-leave-a-good-review': () => bubble(6, 6, 108, 36, 26, 26, 50) + [21, 40.5, 60, 79.5, 99].map((x) => group(x, 24.5, .27, 0, path('M0-30L9-10L30-8L14 7L19 28L0 17L-19 28L-14 7L-30-8L-9-10Z', { f: I, w: 9 }))).join('')
    + bean('friend', 26, 113, { w: 40, h: 50, eyes: 'happy', mouth: 'grin' }) + thumb(63, 84, .9) + bean('you', 98, 113, { w: 33, h: 46, dir: -1, blush: 1, eyes: 'happy', mouth: 'smile' }),
  'en-online-orders-only': () => bubble(6, 6, 62, 42, 24, 24, 57) + heart(22, 27, 10.5, S) + ask(45, 39, 33, I) + badge('no', 68, 18, 11)
    + bean('friend', 23, 113, { w: 36, h: 46, lean: 7, eyes: 'wink', mouth: 'grin' }) + bean('you', 92, 113, { w: 46, h: 90, dir: -1, mouth: 'flat', ey: .8, md: .14 }) + thing('shoppingbag', 71, 88, .84) + tick(71, 96, .8, Y),
  'en-online-not-a-scam': () => bubble(6, 6, 108, 52, 56, 56, 65) + parcel(26, 12, 44, 40) + path('M25 33L16 28M25 33L16 39') + path('M29 33H67', { w: 13 }) + [38, 57].map((x) => dot(x, 33, 4.8, P) + dot(x + 1, 33, 2.4)).join('') + path('M42 45Q49 48 54 43', { w: 4.5 }) + ask(92, 48, 42, I)
    + bill(24, 95, 36) + bean('friend', 54, 113, { w: 38, h: 41, halo: 9, eyes: 'odd', mouth: 'flat', ey: .72 }) + bean('you', 98, 113, { w: 33, h: 44, dir: -1, eyes: 'wide', mouth: 'smile' }),
  'en-online-code-i-sent-you': () => bubble(6, 6, 108, 38, 34, 34, 55) + txt('4072?', 60, 36, 31) + crook(34, 113, { h: 52 })
    + bean('you', 98, 113, { w: 36, h: 60, eyes: 'odd', mouth: 'flat', gx: .16 }) + phone(56, 65, 32, 46, thing('lock', 72, 84, .46)) + arm('M107 96Q96 106 79 101', 1),
  'en-online-click-this-link': () => crook(32, 113, { h: 58, w: 35 }) + path('M49 100L58 46Q63 9 91 9', { w: 5 }) + path('M91 9V24', { w: 4 }) + bill(91, 35, 42) + arm('M38 102L50 95')
    + bean('you', 101, 113, { w: 30, h: 46, dir: -1, eyes: 'hearts', mouth: 'open', gx: -.04 }) + phone(60, 60, 32, 50, link(76, 81, .8)) + arm('M93 103Q84 106 80 93', 1),
  'en-online-minimum-order': () => bubble(6, 6, 108, 40, 26, 26, 57, 1) + txt('1? 100?', 60, 36, 27)
    + bean('you', 23, 113, { w: 34, h: 48, eyes: 'wide', mouth: 'open' }) + thing('handbag', 54, 97, .5) + path('M72 113V58H82V79L93 68V79L104 68V79L113 70V113Z', { f: S }) + path('M83 96H86M98 96H101', { w: 7 }),
  'en-online-name-on-account': () => bubble(6, 6, 108, 46, 28, 28, 60, 1) + bank(31, 30, .82) + rect(55, 17, 24, 25, 4, P) + dot(67, 25, 4) + path('M60 37Q67 28 74 37Z', { f: I, w: 3 }) + ask(96, 43, 38)
    + bean('you', 28, 113, { w: 42, h: 46, mouth: 'open' }) + phone(66, 58, 42, 55, bill(87, 82, 28)) + arm('M42 98Q54 100 68 92', 1),
  'en-online-half-now-half-later': () => bubble(6, 6, 108, 48, 26, 26, 62, 1) + thing('box', 29.5, 30, .56) + arrow(50, 30, 64, 30) + half(88, 30, 36)
    + bean('you', 24, 113, { w: 36, h: 46, mouth: 'smile' }) + half(62, 86, 38) + arm('M35 103Q46 108 53 99', 1) + bean('friend', 101, 113, { w: 29, h: 46, dir: -1, eyes: 'wide', mouth: 'smile' }),
  'en-online-pack-it-well': () => bubble(6, 6, 48, 50, 24, 24, 64, 1) + vase(27, 32, .72, path('M1-14L-6-2L5 5L-2 20', { w: 5.5 })) + badge('no', 49, 16, 10) + bean('you', 26, 113, { w: 42, h: 45, eyes: 'wide', mouth: 'open' })
    + vase(84, 52, 1.3, path('M-17-1Q-8-7 0-1T17-1', { w: 4 })) + path('M58 86V76A9 9 0 0 1 70 65A9 9 0 0 1 84 69A9 9 0 0 1 98 65A9 9 0 0 1 110 76V86Z', { f: T }) + carton(58, 82, 52, 31),
  'en-online-says-delivered': () => bean('friend', 23, 113, { w: 36, h: 60, brow: 'mad', ey: .62, mouth: 'sad' }) + arm('M35 90Q45 86 49 62') + phone(46, 7, 42, 54, parcel(54, 16, 26, 25)) + badge('yes', 86, 49, 12)
    + path('M49 73H81V101H49Z', { dash: '6.500 8.500' }) + path('M46 110H84', { w: 7 }) + bean('you', 102, 113, { w: 27, h: 44, dir: -1, eyes: 'wide', mouth: 'open' }),
  'en-online-made-my-skin-itchy': () => bean('friend', 28, 113, { w: 46, h: 88, eyes: 'squeeze', mouth: 'wave', ey: .72, md: .16 }) + [[16, 72], [38, 77], [25, 80], [14, 89], [36, 92], [24, 98], [39, 104]].map(([x, y]) => dot(x, y, 3.2)).join('') + arm('M49 81Q86 62 50 44') + path('M60 38L67 33M57 29L61 22', { w: 4.5 })
    + thing('lotion', 77, 93, .68, 180) + bean('you', 104, 113, { w: 25, h: 46, dir: -1, eyes: 'wide', mouth: 'open' }),
  'en-online-not-my-page': () => page(7) + page(66, 1) + badge('no', 52, 58, 11)
    + bean('friend', 29, 113, { w: 44, h: 36, brow: 'mad', ey: .62, mouth: 'open' }) + bean('you', 90, 113, { w: 44, h: 41, dir: -1, eyes: 'wide', mouth: 'flat' }),
  'en-online-sent-too-much': () => bubble(6, 6, 108, 46, 34, 34, 62) + thing('notes', 29, 29, .6) + back(70, 27, .68, I, 5.5) + ask(99, 43, 37, I) + crook(34, 113, { h: 46, mouth: 'sad' })
    + bean('you', 100, 113, { w: 31, h: 48, dir: -1, eyes: 'odd', mouth: 'flat', gx: -.03 }) + phone(57, 64, 30, 48, txt('0', 72, 95, 28)),
}
