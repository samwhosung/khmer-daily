import * as K from '../../art/kit.mjs'
import * as Q from '../../art/poses.mjs'
const { bean, bubble, thing, arm, ask, bang, badge, cal, clock, arrow, drop, bolt, spark, tick, stopHand, thumb, group, path, dot, txt, I, Y, P, S } = K
const rect = (x, y, w, h, q, f = S) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"/>`
const ring = (x, y, q, f = P) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}"/>`
// The repairman's hard hat: dome, ridge, a brim that sticks out in front. Goes on a bean with ey about .62
const lid = (b) => { const u = (n) => (b.x + b.dir * n * b.w).toFixed(1), v = (n) => (b.y - n * b.h).toFixed(1)
  return path(`M${u(-.48)} ${v(.82)}C${u(-.52)} ${v(1.2)} ${u(.52)} ${v(1.2)} ${u(.48)} ${v(.82)}Z`, { f: P }) + path(`M${u(-.52)} ${v(.82)}H${u(.72)}`, { w: 6 }) + path(`M${u(.02)} ${v(1.1)}V${v(.96)}`, { w: 7 }) }
// Wall AC, its top left corner at 0,0
const ac = (w, h) => rect(0, 0, w, h, 7) + path(`M11 ${h - 9}H${w - 11}M${w - 12} 9h.1`, { w: 4.5 })
// A plain small bulb for bubbles, 20 x 34
const mini = (x, y, f = S) => group(x, y, 1, 0, path('M-5 6C-5 1-10-1-10-6A10 10 0 0 1 10-6C10-1 5 1 5 6Z', { f }) + path('M-3 13.500H3'))
// A bulb on its wire, hanging from y0
const hung = (x, y0, y, k) => path(`M${x} ${y0}V${y - 26 * k}`) + thing('bulb', x, y, k, 180)
// Drill, points right, the tip of its bit at 26,-8
const drill = (x, y, k = 1) => group(x, y, k, 0, path('M12-8H26', { w: 5 }) + path('M-13-2H-1L2 18H-11Z', { f: P }) + path('M-20-13Q-20-17-16-17H6L13-12V-4L6 1H-16Q-20 1-20-3Z', { f: S }))
// Pliers, open jaws to the right
const pliers = (x, y, k = 1, rot = 0) => group(x, y, k, rot, ['M-26-11Q-12-13 0 0', 'M-26 11Q-12 13 0 0'].map((p) => path(p, { w: 13 }) + path(p, { s: S, w: 4 })).join('') + path('M-3 4Q2 14 13 14L25 7L13 5L5-3ZM-3-4Q2-14 13-14L25-7L13-5L5 3Z', { f: P, w: 4.5 }) + dot(1, 0, 3.5))
// Breaker box, 48 x 62, middle at 0,0: a bolt on it, one big switch
const breaker = (up) => rect(-24, -31, 48, 62, 7) + bolt(0, -17, .72) + rect(-9, 0, 18, 24, 5, I) + rect(-15, up ? 0 : 11, 30, 13, 4.5, P)
// An open hand held up: stop, wait
const hand = (x, y) => group(x, y, .85, 0, [[9.5, I], [3.5, K.T]].map(([w, s]) => path('M-9.500 0V-10M-3-2V-15M3.500-2V-14M10 0V-9M9 9L17 1', { s, w })).join('') + path('M-12-1V5Q-12 14-3 14H4Q12 14 12 5V-1', { f: K.T, w: 3 }) + path('M-9.500-3H10V6H-9.500Z', { f: K.T, s: K.T, w: 1 }))
const Q1 = { w: 42, h: 46 }
export default {
  'en-house-fix-friend-gave-number': () => { const f = { who: 'friend', x: 28, y: 113, ...Q1, mouth: 'open' }, h = { who: 'you', x: 92, y: 113, ...Q1, dir: -1, eyes: 'wide', mouth: 'smile', gx: -.03 }
    return bean(f) + Q.call(f) + bean(h) + Q.call(h) + bubble(6, 6, 108, 42, 28, 28, 57) + bean('pal', 26, 42.5, { w: 25, h: 27, eyes: 'happy', md: .22 }) + arrow(44, 27, 56, 27, 0, I, 6) + txt('012', 85, 36.5, 25) },
  'en-house-fix-electrician': () => { const h = { who: 'you', x: 94, y: 113, w: 40, h: 68, dir: -1, mouth: 'grin', ey: .66 }
    return bean('friend', 22, 113, { w: 32, h: 46, mouth: 'open' }) + path('M57 90V100Q57 110.500 68 110.500H90') + bean(h) + lid(h) + arm('M80 90Q72 92 66 84', 1) + path('M52 72V61M62 72V61M45 72H69V80Q69 91 57 91T45 80Z', { f: S }) + bubble(6, 6, 58, 45, 23, 22, 57) + mini(22, 29) + ask(47, 41, 34, I) },
  'en-house-fix-come-at-four': () => { const h = { who: 'you', x: 32, y: 113, w: 46, h: 48, eyes: 'happy', mouth: 'grin' }
    return bean(h) + Q.call(h) + thing('toolbox', 93, 92, .76) + bubble(6, 6, 108, 49, 32, 32, 62, 1) + clock(4, 0, 31, 30.5, 17) + arrow(54, 31, 66, 31) + thing('house', 90, 30.5, .6) },
  'en-house-fix-tomorrow-morning-ok': () => { const h = { who: 'you', x: 88, y: 113, w: 46, h: 48, dir: -1, brow: 'sorry', ey: .62, mouth: 'smile' }
    return bean(h) + Q.call(h) + thing('toolbox', 27, 92, .76) + bubble(6, 6, 108, 49, 88, 88, 62, 1) + cal('+1', 27, 32, .29) + path('M53 43A11 11 0 0 1 75 43Z', { f: Y, s: Y, w: 3 }) + path('M49 43H79M64 24V18M53 29L49 25M75 29L79 25', { s: Y, w: 4.5 }) + ask(98, 43, 36) },
  'en-house-fix-when-did-it-start': () => bean('you', 23, 113, { w: 34, h: 48, eyes: 'odd', mouth: 'small' }) + group(81, 85, 1, -7, `<g transform="translate(-26 -12)">${ac(52, 24)}</g>` + path('M-32.500-8Q-36 0-32.500 8M32.500-8Q36 0 32.500 8M-13 19L-17 26M0 19V27M13 19L17 26', { w: 4.5 }))
    + bubble(6, 6, 92, 45, 24, 24, 60, 1) + ask(24, 41, 36) + path('M55.500 39V34Q55.500 25 48 25H42M48 18L41 25L48 32', { s: Y, w: 6 }) + cal('', 78, 31, .26),
  'en-house-fix-ac-dripping': () => { const h = { who: 'you', x: 99, y: 113, w: 31, h: 48, dir: -1, eyes: 'wide', lookY: -2.5, mouth: 'small', ey: .6 }
    return `<g transform="translate(7 7)">${ac(106, 31)}</g>` + [54, 74].map((y) => group(57, y, 1.25, 0, drop(0, 0, true))).join('') + bean('friend', 22, 113, { w: 32, h: 46, brow: 'mad', ey: .62, mouth: 'flat' }) + path('M43 90L47 110Q47.500 113 51 113H63Q66.500 113 67 110L71 90', { f: S }) + `<ellipse cx="57" cy="90" rx="14" ry="4.500" fill="${P}"/>` + bean(h) + lid(h) },
  'en-house-fix-no-power-bedroom': () => { const f = { who: 'friend', x: 23, y: 113, w: 34, h: 44, brow: 'sorry', ey: .62, mouth: 'sad' }, h = { who: 'you', x: 98, y: 113, w: 31, h: 44, dir: -1, mouth: 'small', ey: .6 }
    return bean(f) + path('M57 88V81', { w: 4 }) + rect(49.5, 88, 15, 25, 3) + path('M57.500 65Q66 74 63.500 79T51 79T57.500 65Z', { f: P, w: 4.5 }) + bean(h) + lid(h) + bubble(6, 6, 108, 48, 24, 24, 62) + thing('bed', 38, 30, .8) + bolt(84, 28, 1.3) + badge('no', 97, 38, 10.5) },
  'en-house-fix-outlet': () => { const f = { who: 'friend', x: 22, y: 113, w: 33, h: 44, brow: 'sorry', ey: .62, mouth: 'wave' }, h = { who: 'you', x: 99, y: 113, w: 30, h: 44, dir: -1, eyes: 'wide', mouth: 'small', ey: .6 }
    return rect(8, 7, 86, 44, 9) + ring(30, 29, 14) + dot(24.5, 29, 3.4) + dot(35.5, 29, 3.4) + ring(66, 29, 14) + path('M66 29V56Q66 64 62 66T58 74V78', { w: 6 }) + dot(66, 28, 6.5) + thing('lamp', 58, 95, .6) + bean(f) + bean(h) + lid(h) + badge('no', 99.5, 20, 13.5) },
  'en-house-fix-found-the-problem': () => { const end = (y, d) => path(`M78 ${y}V${y + d * 12}H96V${y}`, { f: S }) + path(`M87 ${y + d * 12}v${d * 7}M81.500 ${y + d * 12}l-4 ${d * 6}M92.500 ${y + d * 12}l4 ${d * 6}`, { w: 4 })
    return rect(60, 7, 53, 106, 8) + path('M101 7Q102 16 94 19T87 28M87 74Q87 90 80 96T74 113M68 15H68.100M105 105H105.100') + bean('you', 24, 113, { w: 38, h: 60, mouth: 'grin', eyes: 'wide' }) + path('M66 71L49 92', { w: 15 }) + path('M66 71L49 92', { s: S, w: 5.5 }) + ring(87, 50, 26) + end(27, 1) + end(73, -1) + ring(87, 50, 26, 'none') + arm('M32 99Q42 102 48 93', 1) + bang(27, 43, 42) },
  'en-house-fix-just-needs-cleaning': () => bean('you', 29, 113, { w: 46, h: 47, eyes: 'happy', mouth: 'grin' }) + bean('friend', 92, 113, { w: 40, h: 42, dir: -1, eyes: 'squeeze', mouth: 'wave' }) + bubble(6, 6, 50, 47, 29, 29, 61, 1) + thing('cleaningspray', 30.5, 29.5, .62)
    + `<g transform="translate(63 7)">${ac(50, 30)}</g>` + [[68, 47], [78, 52], [88, 46], [99, 51], [109, 46], [67, 60], [110, 60]].map(([x, y]) => dot(x, y, 3)).join(''),
  'en-house-fix-price-first': () => job({ eyes: 'dot', gx: -.02 }, { eyes: 'wide', look: -2, mouth: 'small' }, 83) + bubble(6, 6, 58, 45, 23, 22, 56) + thing('tag', 36, 29.5, .66) + ask(40, 41, 23, I) + hand(43, 95),
  'en-house-fix-include-parts': () => bean('you', 22, 113, { w: 34, h: 46, eyes: 'wide', mouth: 'small' }) + bean('friend', 99, 113, { w: 31, h: 46, dir: -1, eyes: 'odd', mouth: 'small' }) + path('M43 83H75Q79 83 79 87V108Q79 112 75 112H43L36 105V90Z', { f: P }) + txt('$50', 58, 104, 17.5) + arm('M30 98H38', 1) + bubble(6, 6, 108, 48, 96, 97, 57) + txt('+', 25, 42, 38) + thing('gear', 59, 30, .66) + ask(94, 44, 38, I),
  'en-house-fix-go-ahead': () => job({ eyes: 'happy' }, { eyes: 'happy', mouth: 'grin', md: .11 }, 76, 60, 99) + bubble(6, 6, 92, 42, 23, 22, 56) + tick(31, 27.5, 1.1, I, 8) + arrow(58, 27, 84, 27, 0, I, 7),
  'en-house-fix-turning-off-power': () => bean('you', 31, 113, { w: 44, h: 45, mouth: 'yell', eyes: 'wide', look: -1, ey: .72 }) + group(91, 84, .94, 0, breaker(true)) + arm('M46 98Q66 98 76 87', 1) + bubble(6, 6, 108, 43, 31, 31, 60, 1) + mini(31, 28, Y) + path('M15 20H13M47 20H49M18 32L16 33.500M44 32L46 33.500', { s: Y, w: 4.5 }) + arrow(56, 27, 71, 27) + mini(88, 28, P) + badge('no', 98, 34, 9.5),
  'en-house-fix-is-the-power-off': () => path('M101 100H94') + rect(100, 93, 12, 14, 3) + path('M112 60V112', { w: 8 }) + bolt(95, 74, .95) + bean('you', 25, 113, { w: 40, h: 54, brow: 'sorry', ey: .68, mouth: 'wave' }) + pliers(66, 100, .82) + `<ellipse cx="47" cy="100" rx="9.500" ry="13" fill="${Y}" stroke="none"/>` + bubble(6, 6, 80, 44, 25, 25, 56, 1) + mini(27, 28) + badge('no', 38, 34, 10) + ask(67, 41, 36) + drop(55, 70),
  'en-house-fix-come-back-tomorrow': () => rect(7, 65, 37, 48, 6) + path('M15 74H21M35 74H35.100', { w: 4.5 }) + ring(25.5, 94, 11.5) + dot(25.5, 94, 5.5) + bean('you', 99, 113, { w: 32, h: 48, brow: 'sorry', ey: .62, mouth: 'smile', dir: -1 }) + thing('gear', 65, 97, .53)
    + bubble(6, 6, 108, 46, 95, 95, 61, 1) + cal('+1', 35, 31, .3) + path('M72 18H89Q98 18 98 27T89 36H68M76 28L68 36L76 44', { s: Y, w: 6 }),
  'en-house-fix-another-job': () => { const h = { who: 'you', x: 58, y: 87, w: 36, h: 41, eyes: 'wide', lookY: -2, mouth: 'smirk', gx: .1 }
    return path('M43 88L34 113M73 88L82 113M38 101H78') + rect(35, 85, 46, 7, 3) + hung(97, 6, 37, .74) + bean(h) + Q.call({ ...h, dir: -1 }) + arm('M71 72Q96 77 97 61', 1) + bubble(18, 6, 52, 34, 52, 55, 45, 1) + path('M36 14H52L37 32H51Z', { f: S, w: 4.5 }) + path('M33 13.500H55M33 32.500H55') },
  'en-house-fix-charge-to-look': () => { const f = { who: 'friend', x: 27, y: 113, w: 40, h: 46, eyes: 'odd', mouth: 'small', gx: 0 }, h = { who: 'you', x: 88, y: 113, w: 39, h: 46, dir: -1, eyes: 'wide', mouth: 'smile', ey: .56, gx: .1 }
    return bean(f) + Q.call(f) + bean(h) + lid(h) + Q.call({ ...h, dir: 1, y: 119 }) + bubble(6, 6, 108, 42, 27, 27, 57) + thing('eye', 32, 27, .66) + path('M58 22H68M58 32H68') + txt('$?', 91, 38, 30) },
  'en-house-fix-breaker-tripping': () => { const h = { who: 'you', x: 99, y: 113, w: 27, h: 41, dir: -1, eyes: 'wide', mouth: 'small', ey: .58 }
    return group(60, 40, 1.06, 0, breaker(false)) + bean('friend', 19, 113, { w: 28, h: 43, brow: 'mad', ey: .62, mouth: 'flat' }) + bean(h) + lid(h) + badge('more', 97, 22, 17) + path('M60 85V97M48 86L42 96M72 86L77 95') },
}
// The same job twice: the price first (drill held back from the wall), and go ahead (it bites)
function job(f, y, x, h = 66, v = 92) {
  return rect(110, 12, 4, 101, 1, I) + bean('friend', 20, 113, { w: 29, h: 48, ...f }) + bean('you', x - 9, 113, { w: 32, h, ey: .765, md: .135, ...y }) + drill(x, v, .78)
}
