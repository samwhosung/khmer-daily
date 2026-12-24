import * as K from '../kit.mjs'
const { bean, bubble, thing, arm, arrow, ask, group, path, heart, I, P, S, Y } = K
const box = (x, y, w, h, q = 3, f = P, sw = 5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}" stroke-width="${sw}"/>`
const wheel = (x, y, q) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${P}"/>`
// a thing with a thinner outline
const fine = (name, x, y, k, w) => thing(name, x, y, k).replace(/stroke-width="[^"]*"/, `stroke-width="${K.r(w / k)}"`).replace(/stroke-width="[\d.]+"(?=><circle)/, `stroke-width="${K.r(3 / k)}"`)
// a graduation cap in paper white, for the orange box
const cap = (x, y, k = 1) => group(x, y, k, 0, path('M-9 0V9Q0 15 9 9V0', { f: P, s: P, w: 3 }) + path('M0-9L19-1L0 7L-19-1Z', { f: P, s: P, w: 3 }) + path('M17 0V10', { s: P, w: 4 }))
// three calendar pages of seven days each: three weeks without counting dots
const weeks = [27, 60, 93].map((x) => box(x - 12, 18, 24, 35, 5, Y, 4.5) + K.txt('7', x, 49, 25, P)).join('') + path([15, 48, 81].map((x) => `M${x} 28V23q0-5 5-5h14q5 0 5 5v5Z`).join(''), { f: P, w: 4.5 }) + path([22, 55, 88].map((x) => `M${x} 14v5m10-5v5`).join(''), { w: 4.5 })
export default {
  'from-an-organization-that-digs-wells': () => path('M81 82V38M107 82V38M94 32V46') + path('M73 38L94 14L115 38Z', { f: S }) + path('M87.500 47H100.500L98.500 60H89.500Z', { f: I, w: 3 }) + path('M75 80H113V113H75Z', { f: S }) + path('M75 96H113M88 80V96M101 80V96M94 96V113', { w: 4 }) + path('M58 45V83M51 45H65') + path('M49.500 85H66.500V99Q65 108 58 113Q51 108 49.500 99Z', { f: S }) + bean('you', 25, 113, { w: 40, h: 78, mouth: 'grin', ey: .78, md: .16 }) + arm('M36 84Q50 86 57 69', 1) + `<circle cx="58" cy="68" r="5.5" fill="${Y}" stroke="none"/>` + path('M15 81L11 71M33 81L37 71', { s: P, w: 4 }) + box(13, 81, 22, 21, 3, P, 4) + heart(24, 92, 7),
  'work-in-the-education-department': () => bubble(6, 6, 108, 53, 31, 31, 68, 1) + path('M60 21V33M25 36V29H95V36', { w: 4.5 }) + box(50, 12, 20, 9) + box(15, 36, 20, 14) + box(85, 36, 20, 14) + box(42, 29, 36, 23, 4, Y) + cap(60, 38.5, .7) + bean('you', 31, 113, { w: 44, h: 42, mouth: 'grin' }) + bean('any', 89, 113, { w: 42, h: 42, dir: -1 }),
  'work-for-a-company': () => path('M74 27V36M98 27V36') + box(64, 7, 44, 22, 3) + path('M73 22L82 16L89 20L100 13', { w: 4.5 }) + box(58, 36, 56, 77, 4, S) + [46, 65].map((y) => [66, 81, 96].map((x) => box(x, y, 9, 10, 1, P, 4)).join('')).join('') + box(77, 88, 19, 25, 1) + bean('you', 29, 113, { w: 44, h: 82, mouth: 'grin', ey: .78, md: .15 }) + thing('briefcase', 31, 95, .7),
  'im-staying-three-weeks': () => bubble(6, 6, 108, 58, 95, 96, 73, 1) + weeks + bean('police', 22, 113, { w: 30, h: 35, ey: .6, md: .24 }) + fine('passport', 62.5, 95, .6, 4) + bean('you', 97, 113, { w: 34, h: 37, dir: -1, mouth: 'grin' }),
  'bus-leaves-what-time-q': () => wheel(31, 30, 23.5) + path('M31 13V13.100M31 47V47.100M14 30H14.100M48 30H48.100', { w: 5 }) + ask(31, 41.5, 34) + arrow(66, 30, 113, 30, 0, Y, 8) + path('M48 102V64Q48 55 57 55H102Q109 55 110 61L114 84V102Z', { f: S }) + box(56, 65, 12, 14, 2, P, 4.5) + box(75, 65, 12, 14, 2, P, 4.5) + path('M94 65H103L107 83H94Z', { f: P, w: 4.5 }) + wheel(63, 103, 9) + wheel(98, 103, 9) + bean('you', 23, 113, { w: 36, h: 46, eyes: 'wide', lookY: -2, mouth: 'open' }),
}
