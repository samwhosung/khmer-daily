import * as K from '../kit.mjs'
const { bean, bubble, cloud, thing, arm, ask, arrow, cal, cross, dot, drop, group, music, path, thumb, tick, txt, I, Y, P, S } = K
const rect = (x, y, w, h, rx = 3, f = S) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"/>`
// a line of handwriting, n humps, each k wide
const wavy = (x, y, n, k = 4.5, o = {}) => path(`M${x} ${y}q${k / 2} ${-k * 1.3} ${k} 0` + `t${k} 0`.repeat(n - 1), { w: 4.5, ...o })
// a pencil with its tip on (x, y), leaning to the upper right
const pencil = (x, y, k = 1, rot = 0) => group(x, y, k, rot, path('M0 0L3-11L24-32L32-24L11-3Z', { f: P, w: 4.5 / k }) + path('M0 0L2-7L7-2Z', { f: I, w: 3 }) + path('M19-27L27-19', { w: 4 / k }))
// "used to": a clock running backwards, 30 wide around (x, y)
const back = (x, y) => path(`M${x - 11.5} ${y - 9.5}A14.500 14.500 0 1 1 ${x - 13.5} ${y + 3}M${x - 14} ${y - 16}V${y - 8}H${x - 6}`) + path(`M${x + 1} ${y - 9}V${y - .5}L${x + 7} ${y + 3}`, { w: 4.5 })
// a calendar page with days on it (which month doesn't matter)
const month = (x, y, k) => cal('', x, y, k) + path([-26, 0, 26].map((u) => [8, 31].map((v) => `M${K.r(x + u * k)} ${K.r(y + v * k)}h.1`).join('')).join(''), { s: P, w: 4.5 })
// his open hand held up, fingers apart, 30 wide around (x, y) at k = 1
const openHand = (x, y, k = 1) => group(x, y, k, 0, path('M-12-2V-16M-4-2V-24M4-2V-24M12-2V-16M12 8L20-4', { s: Y, w: 6.5 }) + path('M-12-4H12V6Q12 13 8 17H-8Q-12 13-12 6Z', { f: Y, s: Y, w: 6.5 }))
// an open book, 28 wide · a banknote · the round globe · one z
const leaves = (x, y, k = 1) => group(x, y, k, 0, path('M-15-9Q-7-13 0-8Q7-13 15-9V9Q7 5 0 10Q-7 5-15 9ZM0-8V10', { f: S, w: 5 / k }))
const bill = (x, y) => rect(x - 17, y - 11, 34, 22, 4) + `<circle cx="${x}" cy="${y}" r="4.5" fill="${P}" stroke-width="4"/>`
const globe = (x, y, q) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${S}" stroke-width="4"/><ellipse cx="${x}" cy="${y}" rx="${q * .42}" ry="${q}" stroke-width="3"/>` + path(`M${x - q} ${y}h${2 * q}`, { w: 3 })
const z = (x, y, k = 1) => path(`M${x} ${y}h${9 * k}l${-9 * k} ${11 * k}h${9 * k}`, { w: 4.5 })
// eyes that look sideways: pupils dx to the side
const peek = (x1, x2, y, dx, dy = 1) => [x1, x2].map((x) => `<circle cx="${x}" cy="${y}" r="7" fill="${P}" stroke-width="3.500"/>` + dot(x + dx, y + dy, 3.5)).join('')
// a marked sheet, n out of 10 · a triangle on the board · talk that comes out wrong
const score = (x, y, k, n) => group(x, y, k, 0, `<rect x="-14" y="-20" width="28" height="40" rx="3" fill="${P}" stroke-width="${K.r(5 / k)}"/>` + txt(n, 0, -3, 17) + path('M-7 1H7', { w: 3 }) + txt('10', 0, 15, 14))
const tri = (x, y, k) => path(`M${K.r(x - 14 * k)} ${K.r(y + 10 * k)}V${K.r(y - 12 * k)}L${K.r(x + 18 * k)} ${K.r(y + 10 * k)}Z`, { f: P, w: 4.5 })
const tangle = (x, y) => group(x, y, 1, 0, path('M-15 8C-18-12 4-14 3 0S-14 12-10-1S13-13 12 1S-3 12-1 0S10-8 14 9', { s: Y, w: 4 }))
// Khmer: the three towers, solid, for small places
const towers = (x, y, k) => group(x, y, k, 0, path('M-28 22V11H-26V4H-24V-3Q-23-8-20-13Q-17-8-16-3V4H-14V11H-12V1H-9.5V-8H-7V-17Q-5-25 0-31Q5-25 7-17V-8H9.5V1H12V11H14V4H16V-3Q17-8 20-13Q23-8 24-3V4H26V11H28V22Z', { f: I, s: 'none' }))
const phone = (x, y, rot) => group(x, y, 1, rot, `<rect x="-5.500" y="-12" width="11" height="24" rx="3.500" fill="${I}" stroke="${P}" stroke-width="3"/>`)
const half = (x, y) => path(`M${x - 8} ${y}H${x + 8}A8 8 0 0 1 ${x - 8} ${y}Z`, { f: P, s: P, w: 2 }) + dot(x, y + 3.5, 3.2)
export default {
  'class-what-are-you-laughing-at-q': () => bean('kid', 64, 104, { w: 34, h: 82, eyes: 'squeeze', mouth: 'grin', ey: .74, md: .13 }) + bean('kid', 97, 104, { w: 33, h: 70, dir: -1, eyes: 'happy', mouth: 'grin', ey: .74, md: .14 }) + drop(111, 27, 1)
    + rect(47, 69, 66, 44, 3, P) + path('M74 88L68 77Q75 76 79 86M86 88L92 77Q85 76 81 86', { f: Y, s: Y, w: 4 }) + bean('you', 80, 109, { w: 28, h: 24, mouth: 'smile', gx: 0, ey: .64, md: .24 }) + bean('you', 24, 113, { w: 36, h: 48, lean: 4, mouth: 'grin' }) + bubble(6, 6, 36, 44, 24, 24, 60, 1) + ask(24, 42, 38),
  'class-who-has-no-partner-q': () => bubble(6, 6, 108, 48, 27, 27, 64, 1) + bean('any', 27, 47, { w: 27, h: 32 }) + `<g stroke-dasharray="5 7">${bean('any', 63, 47, { w: 27, h: 32, dir: -1, face: false })}</g>` + arm('M37 37Q45 43 53 37') + ask(96, 45, 40)
    + bean('you', 27, 113, { w: 40, h: 46, eyes: 'wide', mouth: 'open' }) + arm('M103 93Q112 86 109 68') + bean('kid', 88, 113, { w: 38, h: 44, dir: -1, eyes: 'away', blush: 1, mouth: 'small' }),
  'class-four-people-to-a-group': () => bubble(6, 6, 42, 44, 25, 25, 60, 1) + txt('4', 27, 41, 38, Y) + [[66, 72, 1], [98, 72, -1]].map(([x, y, dir]) => bean('any', x, y, { w: 28, h: 48, dir, eyes: 'happy' })).join('')
    + [[66, 113, 1], [98, 113, -1]].map(([x, y, dir]) => bean('any', x, y, { w: 28, h: 54, dir, mouth: 'open', ey: .76, md: .17 })).join('') + path('M27 98Q40 103 51 97Q82 106 112 96', { s: Y, w: 8 }) + bean('you', 23, 113, { w: 34, h: 46, mouth: 'grin' }),
  'class-let-him-think-first': () => cloud(80, 28, .9) + thing('gear', 80, 25.5, .52) + dot(93, 54, 4) + bean('kid', 98, 113, { w: 31, h: 42, dir: -1, eyes: 'wide', look: 0, lookY: -3, mouth: 'small', ey: .72 })
    + arm('M15 100Q5 92 9 77') + bean('kid', 25, 113, { w: 29, h: 36, eyes: 'happy', mouth: 'yell', ey: .74, md: .28 }) + bean('you', 61, 113, { w: 35, h: 60, dir: -1, mouth: 'flat', eyes: 'shut' }) + arm('M50 86Q27 78 22 48', 1) + openHand(20, 33, .88),
  'class-much-better-than-before': () => bubble(6, 6, 108, 54, 26, 26, 69, 1) + score(29, 33, .78, 2) + arrow(47, 33, 65, 33) + score(88, 33, 1, 9)
    + arm('M30 101Q38 108 46 102', 1) + thumb(52, 92, .74, 1) + bean('you', 22, 113, { w: 34, h: 38, eyes: 'happy', mouth: 'grin' }) + bean('girl', 92, 113, { w: 31, h: 41, dir: -1, eyes: 'happy' }),
  'class-nothing-goes-in-today': () => group(31, 27, 1, 160, thing('book', 0, 0, .8)) + bean('you', 43, 113, { w: 66, h: 48, face: false }) + half(34, 82) + half(57, 82) + path('M41 98h9', { s: P, w: 4.5 }) + path('M47 42L57 58Q81 26 95 63M84 57L95 65L104 53')
    + group(92, 92, 1, -16, txt('7', 0, 0, 25)) + group(106, 111, 1, 14, txt('3', 0, 0, 25)) + group(87, 112, 1, 12, txt('+', 0, 0, 25)),
  'class-i-make-mistakes-in-khmer-too': () => bean('bro', 98, 113, { w: 29, h: 60, dir: -1, brow: 'sorry', ey: .72, md: .2, mouth: 'sad' }) + rect(82, 88, 31, 25, 3, P) + cross(97.5, 100.5, .55) + bean('you', 21, 113, { w: 32, h: 60, ey: .74, mouth: 'grin' })
    + path('M40 6H74V113H50Q40 113 40 102Z', { f: P }) + towers(57, 27, .46) + [51, 73, 95].map((y) => cross(57, y, .7, Y)).join('') + arm('M26 99Q34 105 43 97', 1),
  'class-looking-up-a-word': () => bubble(6, 6, 72, 47, 24, 24, 62) + thing('book', 31, 31, .62) + thing('magnifier', 53, 29, .6) + bean('you', 97, 113, { w: 36, h: 86, dir: -1, eyes: 'odd', ey: .78, md: .14, mouth: 'flat' }) + bean('kid', 25, 113, { w: 38, h: 43, eyes: 'happy', mouth: 'grin' }) + drop(50, 68, 1)
    + rect(43, 78, 48, 33, 6, P) + thing('gamepad', 67, 94.5, .56) + arm('M34 100Q39 106 46 100'),
  'class-why-call-on-me-q': () => bubble(47, 6, 38, 34, 66, 66, 45) + ask(66, 34.5, 30, I) + arm('M105 92Q114 80 111 56') + bean('kid', 96, 113, { w: 27, h: 47, dir: -1, eyes: 'happy', mouth: 'grin' }) + bean('kid', 65, 113, { w: 37, h: 52, dir: -1, halo: 8, eyes: 'wide', look: 0, lookY: -3, mouth: 'wave', ey: .82, md: .18 }) + `<circle cx="65" cy="98.500" r="8.500" fill="${S}" stroke-width="4"/>` + dot(65, 98.5, 3)
    + bean('you', 20, 113, { w: 31, h: 50, eyes: 'happy', mouth: 'grin', ey: .74, md: .18 }) + arm('M24 98L41 97', 1),
  'class-not-how-you-say-it-in-khmer': () => bubble(6, 6, 60, 46, 26, 26, 62, 1) + group(26, 29, .85, 0, tangle(0, 0)) + cross(53, 29, .6) + bubble(72, 6, 42, 46, 92, 92, 62) + towers(93, 32, .56)
    + bean('you', 28, 113, { w: 42, h: 46, eyes: 'wide', mouth: 'wave' }) + bean('girl', 88, 113, { w: 36, h: 44, dir: -1, eyes: 'squeeze', mouth: 'grin' }),
  'class-lets-play-a-game': () => arm('M52 96Q44 76 54 56M112 96Q119 76 108 50') + bean('kid', 66, 113, { w: 32, h: 40, dir: -1, eyes: 'happy', mouth: 'grin' }) + bean('kid', 98, 113, { w: 29, h: 38, dir: -1, eyes: 'happy', mouth: 'grin' })
    + group(80, 34, 1, -10, rect(-25, -23, 50, 46, 9) + [[-12, -11], [12, -11], [0, 0], [-12, 11], [12, 11]].map(([x, y]) => dot(x, y, 4.5)).join('')) + bean('you', 23, 113, { w: 36, h: 64, eyes: 'wide', lookY: -2, mouth: 'open' }),
  'class-look-at-your-own-paper': () => bean('kid', 70, 110, { w: 38, h: 70, lean: 12, face: false }) + `<g transform="rotate(12 70 110)">${peek(66, 81, 61, 3.5, 2)}${path('M71 77h6', { w: 4.5 })}</g>` + rect(87, 80, 27, 33, 3, P) + tick(100, 90, .5, I, 4.5) + tick(100, 103, .5, I, 4.5)
    + bean('you', 22, 113, { w: 35, h: 46, mouth: 'open' }) + rect(43, 86, 32, 27, 3, P) + arrow(12, 54, 52, 80, 32, Y, 8),
  'class-is-this-on-the-test-q': () => bubble(6, 6, 108, 54, 90, 90, 70) + path('M16 13H60L70 23V53H16Z', { f: S }) + txt('1', 26, 30, 17) + tri(46, 26, .5) + txt('2', 26, 49, 17) + path('M38 44h20', { w: 4.5 }) + ask(93, 49, 44, I)
    + bean('you', 34, 113, { w: 40, h: 50, mouth: 'small', ey: .84, md: .15 }) + rect(6, 86, 58, 27) + tri(33, 100, .62) + bean('girl', 94, 113, { w: 29, h: 37, dir: -1, brow: 'sorry', ey: .62, mouth: 'small' }) + arm('M87 103Q76 106 61 98'),
  'class-minutes-left-q': () => bubble(6, 6, 108, 40, 88, 88, 53) + `<circle cx="38" cy="26" r="15" fill="${P}"/>` + path('M38 26V11A15 15 0 0 0 26 16.500Z', { f: I, w: 3 }) + ask(80, 40, 38, I) + bean('kid', 90, 106, { w: 38, h: 40, dir: -1, eyes: 'wide', mouth: 'small', ey: .7, md: .25 }) + rect(66, 100, 48, 13, 2, P) + pencil(88, 106, .7) + drop(65, 70, 1)
    + bean('you', 23, 113, { w: 35, h: 58, ey: .76, md: .15, mouth: 'flat' }) + arm('M16 94H58', 1) + group(41, 94, 1, 90, thing('watch', 0, 0, .66)),
  'class-he-copied-me': () => { const pic = (x) => rect(x - 24, 72, 48, 41) + bean('girl', x, 107, { w: 24, h: 28, mouth: 'smile' })
    return bean('kid', 91, 104, { w: 40, h: 62, dir: -1, eyes: 'away', gx: .14, mouth: 'small', ey: .78, md: .15 }) + arm('M44 66L68 57') + bean('girl', 32, 104, { w: 36, h: 80, brow: 'mad', ey: .78, md: .14, mouth: 'open' }) + pic(32) + pic(90) + music(103, 22, .85) },
  'class-did-i-pass-q': () => bubble(6, 6, 108, 44, 28, 28, 59) + tick(27, 28, .9) + ask(60, 43, 40, I) + cross(94, 28, .9) + bean('kid', 30, 113, { w: 38, h: 46, eyes: 'wide', mouth: 'wave', ey: .74, md: .24 }) + path('M6 80q-4 6 0 12t0 12M55 80q-4 6 0 12t0 12', { w: 4.5 }) + bean('you', 89, 113, { w: 42, h: 56, dir: -1, mouth: 'flat', ey: .8, md: .17 }) + rect(68, 84, 42, 29, 3, P) + arm('M108 90Q117 101 99 101', 1),
  'teacher-were-you-a-good-student-q': () => bubble(6, 6, 108, 48, 25, 25, 64) + bean('you', 29, 47, { w: 30, h: 34, mouth: 'grin' }) + thing('medal', 60, 31, .62) + ask(94, 45, 42, I) + bean('kid', 24, 113, { w: 34, h: 43, mouth: 'smirk' })
    + group(98, 91, 1, 6, rect(-17, -20, 32, 38, 3, P) + txt('2', 1, -3, 16) + path('M-6 1H8', { w: 3 }) + txt('10', 1, 15, 14)) + bean('you', 67, 113, { w: 38, h: 54, halo: 8, eyes: 'away', mouth: 'wave' }),
  'teacher-used-to-be-lazy-too': () => bubble(6, 6, 108, 44, 26, 26, 63, 1) + back(27, 28) + bean('you', 71, 45.5, { w: 42, h: 25, eyes: 'shut', mouth: 'small', ey: .46, md: .24 }) + group(71, 20, 1, 180, leaves(0, 0, .72)) + z(97, 22) + bean('you', 25, 113, { w: 38, h: 46, mouth: 'smirk' }) + bean('kid', 76, 113, { w: 52, h: 44, dir: -1, eyes: 'shut', mouth: 'small', ey: .46, md: .2 }) + thing('book', 76, 72, .72, 180) + z(104, 70),
  'lesson-did-you-forget-q': () => bubble(6, 6, 108, 46, 27, 27, 62, 1) + cal('', 29, 30, .28) + tick(29, 35, .5, P, 5) + leaves(65, 30) + ask(97, 44, 38) + arm('M20 102Q8 102 10 90', 1) + bean('you', 28, 113, { w: 33, h: 46, mouth: 'flat' }) + phone(11, 84, -10)
    + `<ellipse cx="82" cy="95" rx="29" ry="18" fill="${S}"/>` + bean('bro', 82, 107, { w: 34, h: 44, dir: -1, eyes: 'wide', mouth: 'small', ey: .72, md: .19 }) + path('M53 95A29 18 0 0 0 111 95L100 91A18 9 0 0 1 64 91Z', { f: S }) + path('M68 100L63 107M82 102V111M96 100L101 107', { w: 7 }) + arm('M98 92Q109 92 106 80') + phone(104, 76, 10),
  'lesson-pay-at-the-end-of-the-month': () => bubble(6, 6, 108, 48, 25, 25, 64, 1) + bill(31, 30) + arrow(54, 30, 67, 30) + cal('30', 90, 29, .36, 54) + bean('mom', 98, 113, { w: 31, h: 42, dir: -1, mouth: 'small', eyes: 'wide' }) + bill(79, 102) + bean('you', 22, 113, { w: 34, h: 43, eyes: 'happy' }) + arm('M31 102Q43 106 47 96', 1) + openHand(48, 87, .62),
  'lesson-not-paid-yet': () => bubble(6, 6, 108, 48, 25, 25, 64, 1) + cal('−30', 36, 30, .37, 44) + `<rect x="66" y="17" width="38" height="25" rx="4" stroke-dasharray="5 7"/><circle cx="85" cy="29.500" r="5" stroke-width="4"/>` + bean('you', 24, 113, { w: 38, h: 46, brow: 'sorry', ey: .66, md: .17, mouth: 'smile' }) + thing('book', 48, 102, .56)
    + bean('mom', 89, 113, { w: 38, h: 46, dir: -1, ey: .64, eyes: 'wide', blush: 1, mouth: 'open' }) + drop(112, 68, 1),
  'lesson-how-many-months-to-speak-q': () => bubble(6, 6, 108, 46, 41, 41, 63) + month(28, 31, .28) + txt('×?', 58, 38, 21) + path('M81 14H103Q108 14 108 19V36Q108 41 103 41H90L83 47V41H81Q76 41 76 36V19Q76 14 81 14Z', { f: P, w: 4 }) + globe(92, 27.5, 8.5)
    + bean('mom', 25, 113, { w: 37, h: 38, mouth: 'open' }) + bean('kid', 60, 113, { w: 25, h: 32, mouth: 'small' }) + bean('you', 95, 113, { w: 38, h: 46, dir: -1, eyes: 'wide', mouth: 'wave' }),
  'class-whoever-is-late-sings': () => bubble(6, 6, 108, 50, 23, 23, 65, 1) + path('M34 31V13A18 18 0 0 1 49.500 22Z', { f: Y, s: 'none' }) + `<circle cx="34" cy="31" r="18"/>` + path('M29 38.500L34 31L45.500 24') + arrow(60, 31, 76, 31) + music(93, 31, 1.05, Y)
    + bean('kid', 96, 113, { w: 32, h: 41, dir: -1, eyes: 'wide', mouth: 'open' }) + drop(112, 66, 1) + bean('you', 21, 113, { w: 32, h: 40, eyes: 'happy', mouth: 'grin' }) + thing('mic', 56, 91, .64) + arm('M26 105Q38 111 47 101', 1),
}
