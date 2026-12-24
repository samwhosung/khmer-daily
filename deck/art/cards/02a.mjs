import * as K from '../kit.mjs'
import * as Q from '../poses.mjs'
const { bean, bubble, thing, arm, arrow, ask, bang, badge, cal, clock, dot, drop, path, tick, r, SIZE, I, Y, P, S } = K
const round = (x, y, q, f = P, w = 6) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}" stroke-width="${w}"/>`
const polar = (x, y, q, a) => `${r(x + q * Math.sin((a * Math.PI) / 180))} ${r(y - q * Math.cos((a * Math.PI) / 180))}`
const rays = (x, y, a, b, angles, w = 6) => path(angles.map((t) => `M${polar(x, y, a, t)}L${polar(x, y, b, t)}`).join(''), { w })
const all = [0, 45, 90, 135, 180, 225, 270, 315]
const sun = (x, y, q, gap = 9, len = 8) => rays(x, y, q + gap, q + gap + len, all) + round(x, y, q, Y)
const halfSun = (x, y, q) => path(`M${x - q} ${y}A${q} ${q} 0 0 1 ${x + q} ${y}Z`, { f: Y, w: 6 })
// a calendar page in front of something: paper gap round it, tick = this one, or a number
const page = (s, x, y, k) => { const L = Math.max(4, x - 51 * k - 7), t = y - 40 * k - 10; return `<rect x="${r(L)}" y="${r(t)}" width="${r(Math.min(116, x + 51 * k + 7) - L)}" height="${r(114 - t)}" rx="${r(14 * k + 7)}" fill="${P}" stroke="none"/>` + cal(s, x, y, k, 56) + (s ? '' : tick(x, y + 20 * k, 2 * k, P, 7)) }
const star = (x, y, q, f = I) => path('M' + [0, 1, 2, 3, 4].map((i) => polar(x, y, q, i * 72) + 'L' + polar(x, y, q * .5, i * 72 + 36)).join('L') + 'Z', { f, w: 3, s: f === I ? '' : f })
const flip = (x, s) => `<g transform="translate(${2 * x} 0) scale(-1 1)">${s}</g>`
const waves = (x, y, n) => path(`M${x} ${y}q5-5 10 0${'t10 0'.repeat(n - 1)}`)
const slipper = (x, y, a, k = 1) => { const sole = 'M0-19C7-19 10-13 9-7C8 0 7 4 7 10C7 16 5 19 0 19C-5 19-7 16-7 10C-7 4-8 0-9-7C-10-13-7-19 0-19Z'; return K.group(x, y, k, a, path(sole, { f: S }) + path('M-7 2Q-5-6 0-10Q5-6 7 2', { w: 4 })) }
// an arrow running clockwise along a circle, from angle a to angle z (0 = twelve o'clock)
const sweep = (x, y, q, a, z, c = I) => { const [u, v] = polar(x, y, q, z).split(' ').map(Number), t = z - 8
  return path(`M${polar(x, y, q, a)}A${q} ${q} 0 ${z - a > 180 ? 1 : 0} 1 ${u} ${v}M${polar(u, v, 13, t - 90 - 37)}L${u} ${v}L${polar(u, v, 13, t - 90 + 37)}`, { w: 6.5, s: c === I ? '' : c }) }
// a rooster crowing, beak open, facing left; feet at y + 27 k
const crower = (x, y, k, f) => { const body = 'M-18-12C-18-22-2-22-2-10C-2-3 5-2 8-8C9-20 18-28 28-25C23-21 21-18 21-15Q27-14 29-8Q23-8 22-3Q27-1 27 5L20 6C17 15 10 20 1 20C-14 20-19 9-17 0Z'
  return K.group(x, y, k, 0, `<g stroke-width="${r(6 / k)}">` + path('M-6 18V27H-11M6 18V27H1') + dot(-13, -23, 4.5) + dot(-6, -25, 5.5) + dot(1, -21, 4.5) + path('M-16-16L-30-19L-18-11ZM-17-7L-28-1L-17-1Z', { f: I, w: 4 / k }) + path(body, { f }) + dot(-9, -11, 2.8) + '</g>') }
const mini = (x, y, q, h = 4) => round(x, y, q, S, 5) + path(`M${x} ${r(y - q * .55)}V${y}L${polar(x, y, q * .5, h * 30)}`, { w: 5 })
const sling = (x1, x2, y, sag) => path(`M${x1} ${y}Q${(x1 + x2) / 2} ${y + sag} ${x2} ${y}Q${(x1 + x2) / 2} ${y + sag * 3} ${x1} ${y}Z`, { f: S, w: 6 })

export default {
  'seven-thirty': () => round(60, 60, 53, Y) + path([30, 60, 120, 150, 210, 240, 300, 330].map((t) => `M${polar(60, 60, 42, t)}h.1`).join(''), { s: P, w: 5 }) + path('M60 18h.1M102 60h.1M18 60h.1', { s: P, w: 9 }) + path('M60 60V98', { s: P, w: 7 }) + path(`M60 60L${polar(60, 60, 25, 225)}`, { s: P, w: 11 }),
  'half-an-hour': () => round(49, 60, 42) + path('M49 18A42 42 0 0 1 49 102Z', { f: Y, w: 6 }) + rays(49, 60, 31, 33, [210, 240, 270, 300, 330], 5) + sweep(49, 60, 57, 18, 158),
  'time-now': () => path('M8 103H13M27 103H34M48 103H111M102 94L112 103L102 112', { w: 7 }) + path('M60 103C50 85 23 72 23 44A37 37 0 0 1 97 44C97 72 70 85 60 103Z', { f: Y, w: 6 }) + round(60, 44, 23) + path('M60 30V44L70 50', { w: 6 }),
  'time-tonight': () => thing('moon', 43, 45, 1.35, 0, Y) + star(92, 25, 13) + page('', 81, 83, .62),
  'time-yesterday': () => cal('−1', 60, 58.5, 1.03, 58),
  morning: () => rays(60, 110, 46, 54, [-72, -44, 44, 72]) + halfSun(60, 112, 35) + path('M7 113H113', { w: 6 }) + crower(61, 40, 1.12, S),
  afternoon: () => sun(62, 34, 14, 7, 6) + sweep(62, 34, 43, 52, 104) + path('M9 54V113M111 54V113', { w: 6 }) + sling(9, 111, 62, 26),
  evening: () => arrow(66, 7, 66, 25, 0, I) + halfSun(66, 63, 26) + rays(66, 63, 35, 43, [-72, -40, 40, 72]) + path('M7 63H113', { w: 6 }) + thing('boat', 37, 90, .85) + waves(74, 82, 3) + waves(82, 99, 3),
  night: () => thing('moon', 37, 37, 1.1, 0, Y) + star(75, 22, 11) + star(105, 15, 8) + star(97, 47, 9.5) + path('M7 113H113', { w: 6 }) + path('M62 95V113M102 95V113') + path('M60 78H104V97H60Z', { f: P }) + path('M54 78L64 63H100L110 78Z', { f: I }) + `<rect x="75" y="82" width="14" height="13" fill="${Y}" stroke="none"/>`,
  midday: () => rays(60, 32, 21, 27, all) + round(60, 32, 14, Y) + thing('palmtree', 60, 92, .74) + path('M7 113H113', { w: 6 }),
  'day-off-tomorrow': () => { const h = { who: 'you', x: 60, y: 113, ...SIZE.Q, eyes: 'happy', mouth: 'grin' }
    return bean(h) + Q.up(h) + bubble(7, 6, 106, 48, 60, 60, 63, true) + cal('+1', 34, 29, .37) + path('M63 15V46M104 15V46') + sling(63, 104, 20, 12) },
  'get-up-early-tomorrow': () => { const d = { who: 'friend', x: 24, y: 113, w: 36, h: 47, mouth: 'flat', ey: .66, md: .22 }
    return bean(d) + flip(63, thing('mug', 63, 93, .62)) + arm('M34 99Q43 105 52 99') + bean('you', 99, 113, { w: 32, h: 46, dir: -1, lean: 4, eyes: 'wide', mouth: 'grin' }) + bubble(7, 6, 106, 44, 92, 97, 61, true) + cal('+1', 36, 27, .35) + thing('alarmclock', 82, 28, .64) },
  'what-time-leave-q': () => bean('you', 23, 113, { w: 35, h: 47, eyes: 'wide', mouth: 'open' }) + bean('dad', 93, 113, { w: 36, h: 47, dir: -1, mouth: 'small' }) + thing('suitcase', 57, 95, .6) + bubble(7, 5, 106, 48, 30, 25, 62, true) + round(34, 29, 18, P, 5) + ask(34, 38.5, 27) + thing('van', 82, 29, .7),
  'leave-at-seven': () => `<circle cx="32" cy="31" r="25" stroke-width="6"/>` + path('M32 15V31', { w: 6 }) + path('M32 31L24 45', { s: Y, w: 7.5 }) + path('M16 31h.1M48 31h.1', { w: 5.5 }) + arrow(72, 27, 110, 27, 0, Y, 7) + bean('bro', 27, 98, { w: 27, h: 32, ey: .74, mouth: 'small' }) + bean('you', 58, 98, { w: 28, h: 36, ey: .74 }) + path('M75 104V65Q75 59 81 59H89Q94 59 97 65L103 81Q112 83 112 91V104Z', { f: S }) + path('M83 68H88L94 81H83Z', { f: P, w: 4 }) + path('M8 86H75V104H8Z', { f: S }) + round(28, 105, 8.5, P, 5) + round(91, 105, 8.5, P, 5),
  'coffee-first-then-go': () => bean('you', 30, 113, { w: 52, h: 82, eyes: 'shut', mouth: 'smile', ey: .8, md: .12 }) + path('M59 77H61Q69 77 69 84T61 91H57') + path('M19 68H60V90Q60 108 43 108H36Q19 108 19 90Z', { f: S }) + `<ellipse cx="39.5" cy="81" rx="5.5" ry="8" fill="${I}" stroke="none" transform="rotate(28 39.5 81)"/>` + arm('M10 92Q22 99 42 97', true) + K.steam(67, 61, .7) + thing('moto', 94, 93, .72) + arrow(57, 20, 95, 60, 11),
  'late-again': () => [bean, Q.crossed].map((f) => f({ who: 'pal', x: 36, y: 113, w: 48, h: 50, brow: 'mad', ey: .67, md: .165, mouth: 'flat' })).join('') + bubble(7, 5, 88, 40, 40, 40, 50) + mini(33, 25, 14, 8) + badge('more', 69, 25, 14) + bean('you', 95, 113, { w: 36, h: 44, dir: -1, brow: 'sorry', ey: .6, mouth: 'sad' }) + drop(108, 60),
  'this-evening': () => arrow(42, 7, 42, 25, 0, I) + halfSun(42, 65, 26) + rays(42, 65, 34, 41, [-62, -34, 34]) + path('M7 65H113', { w: 6 }) + waves(8, 83, 3) + waves(14, 100, 3) + page('', 84, 83, .56),
  'this-afternoon': () => rays(89, 32, 20, 23.5, all) + round(89, 32, 12, Y) + cal('', 32, 32, .47) + tick(32, 41, .95, P, 6.5) + path('M9 66V113M111 66V113', { w: 6 }) + sling(9, 111, 71, 19),
  'just-got-home': () => path('M15 42V78M15 112H105V42') + path('M7 46L60 9L113 46', { w: 8 }) + arrow(7, 97, 38, 97) + bean('you', 78, 109.5, { w: 42, h: 46, eyes: 'happy', mouth: 'grin' }) + slipper(39, 68, -62, .86) + slipper(63, 42, 30, .86),
  'last-night': () => flip(75, thing('moon', 75, 45, 1.3, 0, Y)) + star(27, 25, 13) + page('−1', 39, 82, .62),
  'time-how-long': () => path('M15 11V28C15 46 30 48 30 60S15 74 15 92V109H53V92C53 74 38 72 38 60S53 46 53 28V11Z', { f: P, s: 'none' }) + path('M15 31C17 47 30 48 30 60H38C38 48 51 47 53 31ZM15 109V96Q34 72 53 96V109Z', { f: Y, s: 'none' }) + path('M15 11V28C15 46 30 48 30 60S15 74 15 92V109M53 11V28C53 46 38 48 38 60S53 74 53 92V109M8 10H60M8 110H60', { w: 6 }) + ask(90, 97, 102),
  'time-late-already': () => bean('you', 26, 113, { w: 38, h: 50, lean: -7, eyes: 'wide', mouth: 'yell' }) + bubble(7, 6, 62, 42, 26, 23, 58, true) + mini(27, 27, 14) + bang(53, 41, 38) + bean('bro', 96, 113, { w: 35, h: 76, dir: -1, ey: .73, md: .16, eyes: 'happy' }) + thing('mirror', 62, 78, .76) + arm('M92 90Q80 104 63 97'),
}
