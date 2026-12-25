import * as K from '../kit.mjs'
const { bean, bubble, thing, arm, ask, badge, path, dot, drop, group, txt, I, Y, P, S, T } = K
const ring = (x, y, q, f = P, w = 5) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}" stroke-width="${w}"/>`
// half-shut eyes at (x, y): paper on him
const lids = (x, y) => path(`M${x - 6.5} ${y}h13a6.500 6.500 0 0 1-13 0Z`, { f: P, s: 'none' }) + dot(x, y + 2.5, 2.8)
// a price tag with the price going down, 46 wide
const down = (x, y, rot) => group(x, y, 1, rot, path('M-22-3L-11-16H18Q23-16 23-11V11Q23 16 18 16H-11L-22 3Q-24 0-22-3Z', { f: S }) + dot(-11, 0, 3) + path('M7-9V8M-.5 1.500L7 9L14.500 1.500', { w: 5.5 }))
// first prize: a 1 on a rosette
const medal = (x, y) => path(`M${x - 5} ${y + 6}L${x - 9} ${y + 15}L${x - 3} ${y + 13}ZM${x + 5} ${y + 6}L${x + 9} ${y + 15}L${x + 3} ${y + 13}Z`, { f: I, w: 3 }) + ring(x, y - 1, 9.5, S, 4) + txt('1', x - .5, y + 4.5, 15.5)
// a pomelo cut in half: neck and leaf on top, thick white rind, eight segments
const half = (x, y) => path(`M${x} ${y - 31}V${y - 38}`) + path(`M${x + 1} ${y - 34}C${x + 5} ${y - 45} ${x + 17} ${y - 47} ${x + 27} ${y - 41}C${x + 22} ${y - 31} ${x + 11} ${y - 28} ${x + 1} ${y - 34}Z`, { f: S }) + path(`M${x} ${y - 32}C${x + 9} ${y - 32} ${x + 10} ${y - 27} ${x + 17} ${y - 23}C${x + 44} ${y - 7} ${x + 33} ${y + 29} ${x} ${y + 29}S${x - 44} ${y - 7} ${x - 17} ${y - 23}C${x - 10} ${y - 27} ${x - 9} ${y - 32} ${x} ${y - 32}Z`, { f: P }) + `<circle cx="${x}" cy="${y + 2}" r="18.500" fill="${S}" stroke-width="4"/>` + path([0, 45, 90, 135].map((t) => { const u = 18 * Math.cos(t * Math.PI / 180), v = 18 * Math.sin(t * Math.PI / 180); return `M${K.r(x - u)} ${K.r(y + 2 - v)}L${K.r(x - u * .4)} ${K.r(y + 2 - v * .4)}M${K.r(x + u * .4)} ${K.r(y + 2 + v * .4)}L${K.r(x + u)} ${K.r(y + 2 + v)}` }).join(''), { w: 3.5 })
// a fat paintbrush whose tip touches (x, y); at 0 it stands upright, tip down, 56 long. f = the paint on it, h = its handle
const brush = (x, y, rot, f = Y, h = S, s = 1) => { const g = 'M-7-50Q-7-56 0-56T7-50V-34H18V-10Q12-1 6-7Q0 3-6-7Q-12-1-18-10V-34H-7Z'
  return group(x, y, s, rot, path(g, { s: P, w: 14 / s }) + path(g, { f: h, w: 5 / s }) + path('M-18-24H18V-10Q12-1 6-7Q0 3-6-7Q-12-1-18-10Z', { f, w: 5 / s }) + path('M-21-35H21V-23H-21Z', { f: P, w: 5 / s })) }
// one traffic light, lamp n of 0 1 2 freshly painted
const light = (n) => { const Q3 = [26, 60, 94], y = Q3[n]
  return `<rect x="24" y="6" width="44" height="108" rx="15" fill="${I}"/>` + Q3.map((v, i) => (i === n ? dot(46, v, 14.5, Y) : `<circle cx="46" cy="${v}" r="12" stroke="${P}" stroke-width="4.5"/>`)).join('') + path(`M14 ${y}H6M15 ${y - 13}L8 ${y - 18}M15 ${y + 13}L8 ${y + 18}`) + brush(59, y + [2, 0, -2][n], [116, 90, 64][n], Y, S, .9) }
export default {
  'owe-you-for-now-q': () => bean('you', 31, 113, { w: 48, h: 52, brow: 'sorry', ey: .62, mouth: 'grin' }) + thing('wallet0', 86, 86, .92) + bubble(6, 6, 108, 46, 32, 32, 60, true) + thing('note', 40, 29, .84) + badge('clock', 63, 37, 11) + ask(92, 44, 42),
  'first-sale': () => bubble(6, 6, 84, 46, 28, 28, 58) + medal(26, 26) + `<rect x="45" y="18" width="35" height="22" rx="4" fill="${S}" stroke-width="5"/>` + ring(62.5, 29, 4.5, 'none', 4) + bean('vendor', 28, 113, { w: 35, h: 42, eyes: 'wide', look: 2, lookY: -1, ey: .6, gx: .02, mouth: 'grin' }) + arm('M42 99Q50 106 58 99') + thing('mango', 64, 87, .5) + bean('you', 98, 113, { w: 34, h: 50, dir: -1, eyes: 'wide', look: 2, mouth: 'open' }),
  'money-not-in': () => path('M36 7H47M55 7H65M73 7H84M90 13V18M90 26V31M84 37H73M65 37H55M47 37H36M30 31V26M30 18V13', { w: 4.5 }) + `<circle cx="60" cy="22" r="6.500" stroke-width="4.5"/>` + dot(43, 22, 3) + dot(77, 22, 3) + `<rect x="41.500" y="48" width="34" height="65" rx="8" fill="${S}"/>` + badge('clock', 58.5, 80, 12) + bean('you', 20, 113, { w: 32, h: 50, gx: 0, brow: 'sorry', ey: .62, mouth: 'sad' }) + bean('vendor', 97, 113, { w: 28, h: 52, dir: -1, gx: 0, mouth: 'flat' }),
  'pomelo-sweet-q': () => half(81, 84) + bean('you', 29, 113, { w: 42, h: 48, eyes: 'wide', lookY: -2, mouth: 'small', halo: 9 }) + bubble(6, 6, 63, 48, 28, 28, 61, true) + path('M25.500 36V48') + `<circle cx="25.500" cy="26" r="11.500" fill="${S}" stroke-width="4.5"/>` + path('M25.500 26C25.500 22 30.500 23 30.500 27C30.500 32 21.500 32 20 26', { w: 3.5 }) + ask(53, 44, 39),
  'cheap-cheap': () => bean('vendor', 30, 113, { w: 36, h: 56, eyes: 'squeeze', mouth: 'open', ey: .66, gx: .02 }) + path('M54 86L75 72V106L54 94Z', { f: S }) + arm('M40 103Q53 108 60 99') + down(35, 23, -4) + down(90, 23, 4) + bean('you', 98, 113, { w: 28, h: 48, dir: -1, lean: 8, eyes: 'wide', mouth: 'open' }),
  'colour-red': () => light(0),
  'colour-blue': () => { const w = 'M28 92C17 84 16 68 20 56C9 55 5 46 8 36C17 35 23 39 25 45C27 38 34 33 43 35C43 46 39 53 31 56C33 65 39 66 45 61C53 52 65 47 78 48C99 49 112 66 109 92Z', sea = 'M5 91Q14 81 23 89T41 89T59 89T77 89T95 89T115 89'
    return path(w, { f: P, s: 'none' }) + path('M67 49C74 48 74 48 78 48C99 49 112 66 109 92H62C69 80 59 70 67 49Z', { f: T, s: 'none' }) + path(w) + dot(95, 73, 4.5) + path('M99 54V46M99 46C99 37 92 35 89 40M99 46C99 37 107 35 110 40', { w: 4.5 }) + path(sea + 'V113H5Z', { f: T, s: 'none' }) + path(sea) + path('M19 105q5-5 10 0t10 0M62 107q5-5 10 0t10 0', { w: 4.5 }) + brush(63, 60, 14, T, Y, .84) },
  'colour-black': () => ring(48, 70, 42, K.BLACK) + K.onBlack('M17 63Q20 49 32 41', 4) + ring(46, 75, 21, P) + txt('8', 46, 87, 34) + brush(75, 44, 48, K.BLACK, Y, .82),
  'colour-white': () => ring(41, 79, 34, P, 6) + ring(40, 30, 24, P, 6) + dot(33, 24, 4) + dot(49, 24, 4) + path('M42 29L74 38L42 42Q36 35 42 29Z', { f: Y }) + dot(40, 72, 4) + dot(40, 88, 4) + brush(66, 80, 90, P, Y, .8),
  'weigh-it': () => bean('vendor', 96, 113, { w: 29, h: 58, dir: -1, gx: 0, mouth: 'smile' }) + thing('durian', 58.5, 93, .7) + bean('you', 22, 113, { w: 36, h: 46, mouth: 'open' }) + arm('M32 101Q41 107 49 99', true) + bubble(6, 6, 66, 49, 27, 24, 63, true) + thing('scale', 39, 30.5, .68),
  'colour-green': () => light(2),
  'colour-yellow': () => light(1),
  shirt: () => path('M42 12L15 25Q7 29 10 37L19 60Q21 66 27 64L33 61V106Q33 113 40 113H80Q87 113 87 106V61L93 64Q99 66 101 60L110 37Q113 29 105 25L78 12Z', { f: Y, w: 6 }) + path('M44 12H76L60 34Z', { f: P }) + path('M43 9L60 34L47 45L33 17ZM77 9L60 34L73 45L87 17Z', { f: Y }) + dot(60, 55, 4, P) + dot(60, 75, 4, P) + dot(60, 95, 4, P),
  trousers: () => path('M31 6H89Q94 6 95 11L105 107Q105 114 98 114H76Q71 114 70 108L60 56L50 108Q49 114 44 114H22Q15 114 15 107L25 11Q26 6 31 6Z', { f: Y, w: 6 }) + path('M27 24H93', { s: P, w: 5 }) + dot(60, 15, 4, P) + path('M39 27Q38 40 27 43M81 27Q82 40 93 43', { s: P, w: 5 }),
  shoes: () => thing('shoes', 47, 31, 1.3, 0, Y) + thing('shoes', 73, 88, 1.3, 0, Y),
  'flip-flops': () => thing('flipflops', 60, 60, 1.85, 0, Y),
  hat: () => thing('hat', 60, 60, 1.88, 0, Y),
  krama: () => thing('krama', 60, 60, 1.85, 0, Y),
  sunglasses: () => path('M5 38Q5 32 11 32H109Q115 32 115 38V46Q111 48 110 54C109 78 102 88 88 88C74 88 66 78 64 58Q60 53 56 58C54 78 46 88 32 88C18 88 11 78 10 54Q9 48 5 46Z', { f: Y, w: 6 }) + path('M20 44H47C46 68 42 77 33 77S20 68 20 44ZM73 44H100C100 68 96 77 87 77S74 68 73 44Z', { f: I }) + path('M27 66L38 48M80 66L91 48', { s: P, w: 5 }),
  soap: () => `<rect x="8" y="62" width="104" height="51" rx="17" fill="${Y}" stroke-width="6"/>` + path('M40 92H80', { s: P, w: 6 }) + ring(26, 62, 11) + ring(46, 58, 13) + ring(67, 62, 10) + ring(84, 32, 18) + ring(48, 24, 10) + dot(66, 9, 4),
  shampoo: () => thing('shampoo', 49, 61, 1.65, 0, Y) + ring(104, 32, 10) + ring(104, 59, 7.5),
  cigarettes: () => thing('cigpack', 52, 49, 1.3, 0, Y) + path('M8 98H100V111H8Z', { f: P }) + path('M8 98H34V111H8Z', { f: Y }) + path('M100 98H110V111H100Z', { f: I }) + path('M106 88q-8-7 0-14t0-14t0-14'),
}
