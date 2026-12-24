import * as K from '../kit.mjs'
const { bean, bubble, priceTag, thing, ask, badge, group, path, dot, txt, Y, P, S } = K
// a bare number, stretched tall to fill the square
const num = (s, z, k) => `<g transform="translate(60 60) scale(1 ${k})">${txt(s, 0, z * .355, z, Y)}</g>`
// a banknote w by h with a plain middle; m = what is in the middle
const bill = (x, y, w, h, rot, f, m = '') => group(x, y, 1, rot, `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${w > 40 ? 5 : 3}" fill="${f}"/>` + m)
// her wallet
const purse = (x, y) => `<rect x="${x - 25}" y="${y - 12}" width="50" height="24" rx="6" fill="${S}"/>` + path(`M${x + 25} ${y - 5}H${x + 12}Q${x + 7} ${y - 5} ${x + 7} ${y}T${x + 12} ${y + 5}H${x + 25}Z`, { f: P })
// small notes, one on the other
const small = (x, y, k = 1) => bill(x - 8 * k, y - 6 * k, 32 * k, 21 * k, 0, S) + bill(x + 8 * k, y + 6 * k, 32 * k, 21 * k, 0, S, dot(0, 0, 4 * k))
// a price tag without its string, for a bubble: q = the size of the "?" on it
const tagq = (x, y, q = 27) => path(`M${x - 8} ${y - 14}H${x + 13}Q${x + 18} ${y - 14} ${x + 18} ${y - 9}V${y + 9}Q${x + 18} ${y + 14} ${x + 13} ${y + 14}H${x - 8}L${x - 18} ${y + 5}V${y - 5}Z`, { f: S }) + dot(x - 11, y, 2.5) + ask(x + 4.5, y + q * .355, q)
// a round fruit on a pan
const ball = (x, y, q = 11) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${S}"/>`

export default {
  n11: () => num('11', 100, 1.3),
  n15: () => num('15', 94, 1.35),
  n25: () => num('25', 92, 1.35),
  n35: () => num('35', 92, 1.35),
  n60: () => num('60', 90, 1.35),
  n70: () => num('70', 90, 1.35),
  n80: () => num('80', 90, 1.35),
  n90: () => num('90', 90, 1.35),
  n100: () => num('100', 62, 1.9),
  'price-500': () => thing('candy', 60, 31, 1.3, 14, Y) + priceTag('500'),
  'price-2000': () => thing('coffee', 63, 40, 1.22, 0, Y) + priceTag('2,000'),
  'price-5000': () => thing('noodles', 60, 41.5, 1.2, 0, Y) + priceTag('5,000'),
  'price-6000': () => thing('friedrice', 60, 36.5, 1.14, 0, Y) + priceTag('6,000'),
  'price-20000': () => { const t = [[17, 17, 15], [33, 14, 9.5], [46.5, 17, 9.5], [59.5, 22, 9], [72, 29, 8.5]], foot = (c, e) => t.map(([x, y, w]) => path(`M${x} ${y}V38`, { s: c, w: w + e })).join('') + path('M14 30L46 29L70 37C70 52 60 58 59 80H27C27 62 14 52 14 30Z', { f: c, s: c, w: 7 + e }); return foot(K.I, 11) + foot(P, 0) + t.map(([x, y, w], i) => `<ellipse cx="${x}" cy="${y + 2}" rx="${i ? 3.5 : 5.5}" ry="${i ? 5 : 6.5}" fill="${Y}" stroke="none"/>`).join('') + thing('nailpolish', 98, 41, .72, 0, Y) + priceTag('20,000') },
  'price-1-dollar': () => bill(60, 60, 104, 76, -5, Y, [[-39, -20], [39, -20], [-39, 32], [39, 32]].map(([x, y]) => txt('1', x, y, 19, P)).join('') + `<circle r="28" fill="${P}"/>` + txt('$1', 0, 13.5, 38)),
  'price-1-50': () => path('M68 26L73 7H88') + path('M32 17H88L83 61Q82 67 76 67H44Q38 67 37 61Z', { f: P }) + path('M33.500 30H86.500L83 61Q82 67 76 67H44Q38 67 37 61Z', { f: Y }) + `<rect x="40" y="22" width="17" height="17" rx="4" fill="${P}" transform="rotate(-14 48 30)"/><ellipse cx="67" cy="49" rx="7" ry="10" fill="${P}" stroke="none" transform="rotate(30 67 49)"/>` + path('M70 42C69 48 64 49 64 56', { s: Y, w: 3 }) + priceTag('$1.50'),
  riel: () => bill(60, 60, 109, 84, 0, Y, path('M-45-20Q-37-21-35-33M45-20Q37-21 35-33M-45 20Q-37 21-35 33M45 20Q37 21 35 33', { s: P }) + `<ellipse rx="36" ry="33" fill="${P}"/>` + thing('wat', 0, 1, .82, 0, Y)),
  'how-much-each': () => thing('mango', 27, 85, .7) + thing('mango', 43, 85, .7) + `<rect x="7" y="92" width="56" height="21" rx="3" fill="${P}"/>` + path('M9 102.500H61', { w: 4.5 }) + bean('you', 92, 113, { w: 42, h: 46, dir: -1, eyes: 'wide', mouth: 'small' }) + bubble(6, 6, 108, 47, 92, 92, 63, true) + txt('1', 20, 41, 33, Y) + thing('mango', 47, 31, .54) + tagq(88, 29.5, 26),
  'how-much-kilo': () => ball(21, 41.500) + ball(45, 41.500) + ball(33, 22) + path('M33 11Q35 6 41 7', { w: 4.5 }) + thing('scale', 33, 83.500, 1.06) + `<circle cx="33" cy="93" r="15.500" fill="${P}"/>` + txt('1', 32.5, 102, 26) + bean('you', 92, 113, { w: 44, h: 50, dir: -1, lean: -5, mouth: 'open' }) + bubble(64, 6, 50, 45, 90, 90, 58.5, true) + tagq(88.5, 28.5),
  'change-money': () => bean('vendor', 36, 113, { w: 44, h: 54, mouth: 'smile', ey: .73, md: .14 }) + bill(35, 100.5, 54, 24, 0, S, txt('100', 0, 7.5, 21)) + bean('you', 91, 113, { w: 46, h: 48, dir: -1, eyes: 'happy', mouth: 'grin' }) + K.arrow(18, 40, 98, 53, 25, Y, 7) + small(57, 18, .78),
  'small-notes-q': () => bean('you', 30, 113, { w: 46, h: 47, eyes: 'wide', lookY: -2, mouth: 'small' }) + bean('vendor', 83, 113, { w: 46, h: 52, dir: -1, eyes: 'wide', look: 1, lookY: 2.5, mouth: 'flat', ey: .71, md: .15 }) + purse(83, 101) + bubble(6, 6, 108, 37, 30, 30, 61, true) + small(40, 24.5, .72) + ask(88, 36.5, 33),
  'no-change': () => bean('vendor', 83, 113, { w: 46, h: 52, dir: -1, eyes: 'wide', mouth: 'small', ey: .71, md: .15 }) + bill(83, 101, 60, 24, 0, S, txt('100', 0, 8, 22)) + bean('you', 27, 113, { w: 40, h: 47, brow: 'sorry', ey: .62, mouth: 'wave' }) + bubble(6, 6, 108, 37, 27, 27, 61, true) + small(40, 24.5, .72) + badge('no', 88, 24.5, 12.5),
}
