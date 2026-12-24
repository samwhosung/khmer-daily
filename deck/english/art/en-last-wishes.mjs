import * as K from '../../art/kit.mjs'
import * as Q from '../../art/poses.mjs'
const { bean, bubble, thing, arm, badge, heart, drop, burst, stopHand, group, path, dot, txt, priceTag, I, Y, P, S } = K
const rect = (x, y, w, h, q, f = S, sw = 5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}" stroke-width="${sw}"/>`
const WAT = 'M-30 28V21H30V28ZM-28 17V11H-26V4H-24V-3Q-23-8-20-15Q-17-8-16-3V4H-14V11H-9V-8H-7V-17Q-5-25 0-33Q5-25 7-17V-8H9V11H14V4H16V-3Q17-8 20-15Q23-8 24-3V4H26V11H28V17Z'
// an entrance ticket with the temple on it
const entry = (x, y, s, rot) => group(x, y, s, rot, path('M-34-20H34V-8A8 8 0 0 0 34 8V20H-34V8A8 8 0 0 0-34-8Z', { f: Y, w: 5.5 / s }) + group(-7, 2, .5, 0, `<path d="${WAT}" fill="${P}" stroke="none"/>`) + path('M19-11V-10M19 0V1M19 10V11', { s: P, w: 5 / s }))
// a tired hand hanging from the wrist, fingers spread and pointing down
const limp = (x, y, a) => group(x, y, 1, a, path('M0-6V0M-5 0L-13 8M-3 2L-7 19M1 2V22M4 1L9 18', { s: Y, w: 7 }) + dot(0, 0, 9, Y))
// the Old Market: a stall with glasses and a mustache, as in en-ride-near-old-market
const oldStall = (x, y, s, w) => group(x, y, s, 0, `<g stroke-width="${w / s}">` + `<rect x="-30" y="-20" width="60" height="58" rx="3" fill="${P}"/>` + path('M-26-38H26L34-20C31-10 16-10 11-19C7-10-7-10-11-19C-16-10-31-10-34-20Z', { f: S }) + `<circle cx="-12" cy="5" r="8"/><circle cx="12" cy="5" r="8"/>` + path('M-3 4H3') + path('M0 22C-6 16-16 19-22 26C-13 33-4 32 0 27C4 32 13 33 22 26C16 19 6 16 0 22Z', { f: I, w: 3 }) + '</g>')
const cap = (x, y, s, rot) => group(x, y, s, rot, path('M-21-2V11Q0 20 21 11V-2Z', { f: I }) + path('M-37-7L0-22L37-7L0 8Z', { f: I }) + path('M-35-6V14', { w: 4 }) + path('M-35 12V18', { w: 8 }))
export default {
  'en-its-10-dollars': () => thing('hat', 60, 34, 1.35, 0, Y) + priceTag('$10'),
  'en-trip-tickets-not-included': () => thing('tuktuk', 27, 30, .76, 0, S) + badge('yes', 46, 51, 11) + entry(88, 28, .72, 0) + badge('no', 104, 50, 11) + priceTag('$25'),
  'en-massage-your-hour-is-up': () => rect(20, 8, 80, 42, 10, P, 6) + txt('0:00', 60, 39, 28) + path('M10 18Q5 29 10 40M110 18Q115 29 110 40') + path('M54 98V113M102 98V113') + Q.lying('friend', 78, 93, { dir: -1, belly: 1, w: 31, h: 52, mouth: 'small' }) + rect(44, 91, 68, 9, 4) + bean('you', 24, 113, { w: 36, h: 50, eyes: 'happy', mouth: 'open' }),
  'en-massage-thirty-more-minutes': () => txt('+30', 32, 47, 28) + path('M90 14V8M83 7H97', { w: 6 }) + `<circle cx="90" cy="38" r="23" fill="${P}" stroke-width="6"/>` + path('M90 15A23 23 0 0 1 90 61Z', { f: Y }) + priceTag('$5'),
  'en-massage-no-kissing': () => bean('friend', 25, 113, { w: 40, h: 66, lean: 6, eyes: 'shut', mouth: 'none', blush: 1, front: dot(29, 78, 3.8) }) + heart(61, 74, 8, S) + arm('M88 99Q74 92 81 58', 1) + stopHand(81, 42, 1.15, 1) + bean('you', 98, 113, { w: 34, h: 46, dir: -1, brow: 'mad', ey: .6, mouth: 'flat' }),
  'en-massage-hands-are-tired': () => arm('M46 86C34 82 40 50 28 50Q21 50 21 58V72M74 86C86 82 80 50 92 50Q99 50 99 58V72', 1) + limp(21, 76, 4) + `<g transform="translate(120 0) scale(-1 1)">${limp(21, 76, 4)}</g>` + K.zzz(8, 30) + K.zzz(88, 30) + bean('you', 60, 113, { w: 42, h: 64, gx: 0, brow: 'sorry', ey: .66, mouth: 'wave' }),
  'en-job-did-an-internship': () => path('M68 22A19 19 0 1 1 67 35M65 7V22H80') + path('M85 18V29L93 34') + thing('bank', 85, 85, 1) + bean('you', 31, 113, { w: 44, h: 60, eyes: 'happy', mouth: 'grin', ey: .62 }) + cap(33, 49, .74, -5),
  'en-job-studied-accounting': () => bean('you', 42, 113, { w: 52, h: 66, eyes: 'happy', mouth: 'grin', ey: .62 }) + cap(44, 42, .95, -6) + thing('calculator', 89, 78, 1.05, 8),
  'en-job-like-working-in-a-team': () => heart(60, 13, 9) + path('M46 34V28Q46 24 50 24H70Q74 24 74 28V34') + rect(9, 34, 102, 28, 6) + rect(54, 42, 12, 12, 3, P, 4.5) + [22, 98].map((x) => arm(`M${x - 10} 94L${x - 12} 64M${x + 10} 94L${x + 12} 64`)).join('') + arm('M50 94L48 64M70 94L72 64', 1) + bean('any', 22, 113, { w: 28, h: 38, eyes: 'happy' }) + bean('any', 98, 113, { w: 28, h: 38, dir: -1, eyes: 'happy' }) + bean('you', 60, 113, { w: 28, h: 38, gx: 0, eyes: 'happy', mouth: 'grin' }),
  'en-dlg-old-market': () => bubble(6, 6, 48, 47, 26, 26, 59) + oldStall(30, 29.5, .46, 4) + oldStall(88, 36, .72, 5) + bean('friend', 26, 113, { w: 40, h: 42, eyes: 'wide', mouth: 'open' }) + arm('M95 102Q115 98 110 76', 1) + bean('you', 83, 113, { w: 38, h: 38, dir: -1, hat: 'driver', ey: .58, mouth: 'grin' }),
}
