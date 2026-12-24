import * as K from '../../art/kit.mjs'
import * as Q from '../../art/poses.mjs'
const { bean, bubble, thing, arm, arrow, ask, bang, badge, cal, heart, spark, group, path, dot, txt, tick, cross, sompeah, SIZE, I, Y, P, S, T } = K
const rect = (x, y, w, h, q, f = S) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"/>`
const ring = (x, y, q, f = P) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}"/>`
// A phone standing at x..x+w with something on its screen, home bar at the bottom
const phone = (x, y, w, h, on = '', f = P) => rect(x, y, w, h, 7, f) + path(`M${x + w / 2 - 4} ${y + h - 7}h8`, { w: 4 }) + on
// A taped parcel seen from the front
const parcel = (x, y, w, h) => rect(x, y, w, h, 4) + path(`M${x + w / 2 - 6} ${y}h12v${h * .3}l-4-3-4 3-4-3Z`, { f: T, w: 4 })
// A price on a paper tag, 42 wide
const price = (s, x, y) => path(`M${x - 11} ${y - 12}H${x + 17}Q${x + 21} ${y - 12} ${x + 21} ${y - 8}V${y + 8}Q${x + 21} ${y + 12} ${x + 17} ${y + 12}H${x - 11}L${x - 21} ${y + 4}V${y - 4}Z`, { f: P }) + txt(s, x + 3, y + 7.5, 21)
// A plain T-shirt that stays clean when tiny, 56 wide at scale 1
const tee = (x, y, k) => group(x, y, k, 0, path('M-10-26L-28-17L-22 4L-15 1V27H15V1L22 4L28-17L10-26Q0-14-10-26Z', { f: S, w: 4 / k }))
export default {
  'en-online-more-photos': () => bubble(6, 6, 108, 48, 88, 88, 63, 1) + path('M13 31H27M20 24V38', { s: Y, w: 6.5 }) + [-24, 24, 0].map((a) => `<g transform="rotate(${a} 57 45)">${rect(44, a ? 18 : 12, 26, a ? 25 : 35, 3, a ? S : P)}</g>`).join('') + path('M50 29H64L66 40H48ZM53 28Q53 22 57 22T61 28', { w: 3.5 }) + ask(98, 44, 38)
    + phone(13, 62, 42, 51, thing('handbag', 34, 83, .56), P) + bean('you', 87, 113, { ...SIZE.Q, h: 46, dir: -1, eyes: 'wide', mouth: 'small', look: 2.5 }),
  'en-online-size-usually-wear': () => bubble(6, 6, 108, 40, 28, 28, 57, 1) + tee(20, 30, .22) + tee(43, 28, .34) + tee(73, 25.5, .47) + ask(101, 38, 32)
    + bean('you', 28, 113, { w: 42, h: 48, mouth: 'open' }) + bean('friend', 86, 113, { w: 42, h: 49, dir: -1, ey: .73, md: .15, mouth: 'smile' }) + path('M74 91Q86 101 98 91L108 94L113 105L104 108V113H68V108L59 105L64 94Z', { f: S }),
  'en-online-include-delivery': () => bubble(6, 6, 108, 48, 26, 26, 63, 1) + path('M13 30H27M20 23V37', { s: Y, w: 6.5 }) + rect(36, 13, 20, 14, 2) + thing('moto', 58, 30, .62) + ask(98, 44, 38)
    + bean('you', 28, 113, { w: 40, h: 45, mouth: 'open' }) + thing('handbag', 82, 87.5, .88) + price('15', 90, 101),
  'en-online-send-qr': () => bean('you', 28, 113, { w: 44, h: 62, eyes: 'wide', look: 2.5, mouth: 'grin' }) + phone(54, 6, 60, 107) + bubble(62, 14, 32, 23, 74, 64, 42, 0, 7) + txt('$?', 78, 32, 18) + bubble(63, 48, 43, 43, 92, 106, 98, 1, 8)
    + [[71, 56], [88, 56], [71, 73]].map(([x, y]) => `<rect x="${x + 1.5}" y="${y + 1.5}" width="8" height="8" stroke-width="4"/>`).join('') + path('M88 73H93V78H99V84H93V79H88Z', { f: I, w: 1 }),
  'en-online-send-a-screenshot': () => phone(62, 13, 40, 54, thing('dress', 82, 36, .68)) + path('M53 17V5H65M99 5H111V17M53 62V74H65M99 74H111V62', { s: Y, w: 6.5 }) + ask(24, 46, 48) + arrow(88, 84, 58, 100, -9)
    + bean('you', 28, 113, { w: 42, h: 54, mouth: 'open' }),
  'en-online-send-your-address': () => bubble(6, 6, 108, 46, 90, 90, 61, 1) + thing('house', 30, 29, .6) + thing('pin', 69, 29, .62) + ask(98, 44, 40)
    + bean('you', 90, 113, { ...SIZE.Q, dir: -1, mouth: 'open' }) + parcel(8, 60, 58, 53) + path('M19 84V82H55V106H19V84', { f: P, w: 4.5, dash: '4 8' }) + arm('M80 98Q74 104 66 98', 1),
  'en-online-thanks-for-your-order': () => bean('you', 34, 113, { w: 52, h: 105, eyes: 'happy', mouth: 'smile', ey: .82, md: .12 }) + sompeah(36, 67, 1.05) + parcel(7, 87, 56, 26) + rect(70, 20, 43, 76, 7, P) + thing('shoppingbag', 91.5, 48, .66) + badge('yes', 91.5, 81, 11),
  'en-online-send-it-today': () => bubble(6, 6, 52, 50, 44, 53, 67, 1) + cal('', 32, 29, .36) + tick(32, 34, .58, P, 5) + parcel(66, 7, 46, 38) + arm('M72 90Q56 72 70 47M98 90Q116 74 107 47', 1) + bean('you', 84, 113, { w: 42, h: 52, lean: 8, mouth: 'grin' }) + path('M22 76H42M12 90H40M22 104H42', { s: Y }),
  'en-online-on-the-way': () => group(1, 21, .82, 0, Q.ride('driver', 53, 113, { h: 56, ey: .71, mouth: 'smile' }) + rect(4, 30, 26, 32, 4, Y) + path('M17 30V41', { s: P })) + path('M83 109Q104 108 94 76', { s: Y, w: 6.5, dash: '.1 11' }) + path('M91 68Q68 42 68 28A23 23 0 0 1 114 28Q114 42 91 68Z', { f: Y }) + ring(91, 28, 14) + path('M82 28L91 20L100 28M85 28H97V35H85Z', { f: I, w: 3 }),
  'en-phone-translation-app': () => bubble(6, 6, 51, 47, 22, 22, 60, 1) + thing('wat', 31.5, 30, .54) + bubble(63, 6, 51, 47, 98, 98, 59) + thing('globe', 88.5, 29.5, .56)
    + bean('you', 22, 113, { w: 32, h: 46, mouth: 'open' }) + bean('friend', 98, 113, { w: 32, h: 41, dir: -1, mouth: 'smile' }) + phone(43, 60, 34, 53) + path('M52 73H68M62 67L68 73L62 79', { s: Y, w: 5.5 }) + path('M68 92H52M58 86L52 92L58 98', { w: 5.5 }),
  'en-online-color-same-as-photo': () => bubble(6, 6, 108, 38, 60, 60, 53) + ring(27, 25, 9.5, Y) + path('M44 21H56M44 30H56', { w: 5.5 }) + ring(73, 25, 9.5, S) + ask(98, 36, 32, I)
    + bean('friend', 61, 113, { w: 31, h: 46, mouth: 'wave' }) + phone(6, 58, 32, 55, thing('dress', 22, 80, .6, 0, Y)) + thing('dress', 98.5, 85, .66),
  'en-online-run-small': () => bubble(6, 6, 108, 46, 32, 32, 58) + thing('shirt', 49, 29, .62) + path('M13 29H24M18 23L24 29L18 35M85 29H74M80 23L74 29L80 35') + ask(101, 42, 34, I)
    + bean('friend', 32, 113, { w: 44, h: 41, mouth: 'open', ey: .7, md: .22 }) + bean('you', 88, 113, { w: 44, h: 50, dir: -1, eyes: 'wide', lookY: -2, look: 2, mouth: 'flat' }),
  'en-online-authentic': () => bubble(6, 6, 82, 34, 26, 26, 46) + tick(23, 24, .68) + cross(47, 23, .62) + ask(71, 34, 30, I)
    + bean('friend', 27, 113, { w: 42, h: 58, face: false }) + dot(14, 74, 3.8) + path('M20 98h9', { w: 4.5 }) + path('M50 88L62 99', { w: 8 }) + ring(38, 76, 16) + dot(41, 77, 9) + dot(44, 74, 3, P)
    + bean('you', 95, 113, { w: 40, h: 72, dir: -1, eyes: 'happy', mouth: 'smile', ey: .82, md: .15, gx: 0 }) + rect(66, 81, 26, 9, 3, P) + rect(63, 90, 32, 23, 6) + spark(79, 101.5, 7, I),
  'en-online-in-the-fridge': () => bubble(6, 5, 108, 57, 26, 26, 70) + path('M13 40H30M23 33L30 40L23 47') + rect(39, 12, 30, 42, 4) + path('M41 25H67V52H41Z', { f: P, s: 'none' }) + path('M39 25H69M39 40H69', { w: 4 }) + path('M69 25L83 28V55L69 52Z', { f: S }) + path('M47 18.5H53', { w: 3.5 }) + ask(101, 45, 32, I)
    + bean('friend', 26, 113, { w: 38, h: 34, mouth: 'open', md: .24, ey: .72 }) + path('M53 69H63V76Q71 79 71 86V109Q71 113 67 113H49Q45 113 45 109V85Q45 79 53 76Z', { f: S }) + path('M51 101Q62 101 62 91Q67 93 65 99Q61 107 51 101Z', { f: I, w: 2 }) + path('M63 90Q63 87 66 86', { w: 3.5 }) + bean('you', 96, 113, { w: 38, h: 43, dir: -1, mouth: 'small' }),
  'en-online-pre-order-only': () => bubble(6, 6, 108, 45, 28, 28, 61, 1) + rect(14, 13, 26, 31, 3, P) + tick(27, 29.5, .6) + arrow(47, 28.5, 65, 28.5) + thing('plane', 90, 27.5, .58)
    + bean('you', 28, 113, { w: 42, h: 46, mouth: 'open' }) + path('M72 76Q73 63 82 63T92 76M63 91L65 82H73M91 82H99L100 86M61 99L59 109H67M76 109H84M78 82H86', { w: 5 }) + badge('clock', 100, 99, 15),
  'en-online-when-more': () => bubble(6, 6, 108, 48, 26, 26, 63, 1) + path('M13 30H25M19 24V36', { s: Y, w: 6.5 }) + thing('dress', 47, 30, .6) + cal('?', 88.5, 31, .34, 64)
    + bean('you', 26, 113, { w: 40, h: 45, eyes: 'wide', look: 2.5, mouth: 'open' }) + path('M57 113V66H113V113', { w: 6 }) + path('M78 80Q78 74 85 74Q91 75 90 80Q89 84 85 86V89L68 102Q66 105 70 105H100Q104 105 102 102L85 89'),
  'en-online-sale-ends-tonight': () => thing('moon', 97, 29, .62) + bean('you', 53, 100, { w: 46, h: 88, eyes: 'wide', mouth: 'open', ey: .74, md: .17 }) + K.priceTag('−50%') + path('M17 91Q2 70 14 58Q22 50 17 42', { w: 4.5 }) + spark(18, 28, 15) + path('M8 18L10 20M28 18L26 20M28 38L26 36', { s: Y }),
  'en-online-old-price': () => rect(8, 7, 46, 62, 5, P) + thing('cobweb', 27, 26, .7, 0, 'none') + txt('15', 33, 63, 23) + thing('handbag', 88, 28, .8) + price('18', 91, 56)
    + bean('friend', 30, 113, { w: 42, h: 33, mouth: 'open', md: .24, ey: .72 }) + bean('you', 88, 113, { w: 44, h: 40, dir: -1, brow: 'sorry', ey: .56, mouth: 'wave', gx: 0 }),
  'en-online-hold-until-tonight': () => bubble(6, 6, 108, 44, 42, 42, 58, 1) + thing('hourglass', 36, 28, .55) + thing('moon', 84, 28, .56)
    + bean('you', 40, 113, { w: 50, h: 50, eyes: 'happy', mouth: 'smile' }) + thing('dress', 82, 87, .92) + arm('M52 98Q74 106 94 92', 1),
  'en-online-still-interested': () => bubble(6, 6, 68, 42, 26, 26, 57, 1) + heart(26, 27, 13) + ask(55, 42, 38) + bean('you', 24, 113, { w: 38, h: 50, brow: 'sorry', ey: .6, mouth: 'smile', gx: 0 })
    + path('M52 77V73C52 57 73 57 73 73V77') + path('M44 76H81Q84 76 85 79L89 108Q89 113 84 113H41Q36 113 36 108L40 79Q41 76 44 76Z', { f: S }) + path('M42 78L74 96M42 78L58 111M62 77Q58 82 59 87Q50 89 49 94Q44 94 40 97M77 77Q71 88 73 96Q60 96 57 110', { w: 3 })
    + bean('friend', 99, 113, { w: 32, h: 60, eyes: 'away', mouth: 'small', gx: .14 }),
  'en-online-add-one-more': () => bubble(6, 6, 58, 34, 22, 22, 51) + txt('+1?', 35.5, 32.5, 27) + arm('M30 96Q48 88 56 66') + bean('friend', 22, 113, { w: 33, h: 49, mouth: 'open', gx: -.02 }) + bean('you', 101, 113, { w: 31, h: 50, dir: -1, eyes: 'wide', mouth: 'small', look: 2.5 })
    + path('M46 92H82L78 85H50Z', { f: I }) + rect(46, 92, 36, 21, 3) + path('M46 92L40 99M82 92L88 99') + rect(56, 47, 16, 7, 2, P) + rect(53, 54, 22, 18, 5),
  'en-online-pick-it-up': () => bubble(6, 6, 108, 52, 28, 28, 66) + path('M17 28V50H43V28', { f: P }) + path('M17 14H43L47 28H13Z', { f: S }) + path('M26 50V38H35V50', { w: 4 }) + bean('friend', 66.5, 51, { w: 22, h: 27, gx: 0, mouth: 'none' }) + path('M80 40V38Q80 34 83.5 34T87 38V40', { w: 3.5 }) + rect(76, 40, 15, 11, 2) + ask(102, 43, 28, I)
    + bean('friend', 28, 113, { w: 44, h: 33, mouth: 'open', md: .24, ey: .7 }) + bean('you', 90, 113, { w: 44, h: 42, dir: -1, mouth: 'smile' }),
  'en-online-need-it-by-saturday': () => bubble(6, 6, 108, 46, 44, 38, 65) + path('M14 30H33M25 22L33 30L25 38', { w: 6 }) + rect(43, 17, 46, 28, 5, P) + path('M56 13V20M76 13V20') + group(66, 32, .86, -22, `<ellipse rx="17" ry="5" stroke-width="4"/><circle r="9" fill="${S}" stroke-width="4.500"/>` + path('M-17 0C-17 7 17 7 17 0', { w: 4 })) + bang(101, 42, 34, I)
    + thing('dress', 62.5, 92, .7) + bean('any', 23, 113, { w: 34, h: 34, mouth: 'open', ey: .66, md: .25 }) + path('M11 84L16 65L31 79Z', { f: S }) + dot(16, 63, 4.5) + bean('you', 99, 113, { w: 32, h: 46, dir: -1, mouth: 'small' }),
}
