import * as K from '../kit.mjs'
import * as Q from '../poses.mjs'
const { bean, bubble, thing, arm, ask, cal, clock, dot, group, path, r, tick, txt, SIZE, I, Y, P, S } = K
// a banknote w x h with a number (or, small, just a dot) on a white oval and four corner dots
const bill = (x, y, w, h, n = '', z = 24, rot = 0) => group(x, y, 1, rot, `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="5" fill="${S}"/>` + (n === '' ? dot(0, 0, 3.5) : `<ellipse rx="${w / 2 - 7}" ry="${h / 2 - 5}" fill="${P}" stroke="none"/>` + [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => dot(a * (w / 2 - 8), b * (h / 2 - 8), 2.5)).join('') + txt(n, 0, r(z * .355), z)))
// a white clock with ink hands, for a bubble: no hour meant
const dial = (x, y, q) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${P}"/>` + path(`M${x} ${y - q * .55}V${y}L${r(x + q * .4)} ${r(y + q * .3)}`, { w: 4.5 })

export default {
  'dollars-or-riel': () => arm('M44 94Q26 84 27 48M76 94Q92 84 88 48', true) + bill(27, 29, 42, 34, '$1', 21, -5) + bill(84, 29, 58, 42, '4,000', 15, 4) + ask(59, 77, 34) + bean('you', 60, 114, { w: 48, h: 34, eyes: 'wide', look: 0, lookY: -2.5, mouth: 'small', md: .28 }),
  'only-big-note': () => bean('you', 27, 113, { w: 38, h: 42, mouth: 'wave', brow: 'sorry', ey: .58 }) + arm('M12 94Q4 76 13 54M42 94Q50 76 42 54', true) + bill(60, 32, 106, 50, '50', 50) + bean('vendor', 92, 113, { w: 34, h: 42, dir: -1, eyes: 'wide', lookY: -2.5, mouth: 'open', ey: .58, md: .24 }) + path('M78 105Q72 110 66 106') + path('M59 90C67 86 70 97 67 104C64 110 56 111 53 105C51 101 50 94 59 90Z', { f: S }) + path('M60 89Q61 84 66 83', { w: 4.5 }),
  'break-big-note': () => bean('you', 27, 113, { w: 42, h: 48, brow: 'sorry', ey: .62, mouth: 'smile' }) + bill(81.5, 91, 65, 44, '50', 36) + arm('M38 102Q46 109 54 104', true) + bubble(7, 6, 106, 50, 28, 28, 62, true) + bill(28, 20.5, 25, 15) + bill(60, 20.5, 25, 15) + bill(44, 41.5, 25, 15) + ask(94, 47, 42),
  'free-no-charge': () => thing('tag', 61, 60, 1.95, 0, Y) + txt('0', 75, 95, 68, P),
  // the number itself is the old man: specs and tache on the 8, a cane beside it. No bean, so nobody claims to be 18
  'n18-casual': () => path('M11 43L25 29V105', { s: Y, w: 15 }) + `<g stroke="${Y}" stroke-width="15"><circle cx="66" cy="34" r="20.500"/><circle cx="66" cy="83" r="22"/></g>` + path('M46 30L38 27M86 30L94 27', { w: 4.5 }) + `<circle cx="55.500" cy="31" r="10.500" fill="${P}"/><circle cx="76.500" cy="31" r="10.500" fill="${P}"/>` + path('M66 57Q57 49 49 59Q57 66 66 60Q75 66 83 59Q75 49 66 57Z', { f: I, w: 3 }) + path('M102 113V73Q102 64 108 64Q114 64 114 72', { w: 6 }),
  'ripped-off': () => { const tag = (x, w, n, c) => path(`M${x - w / 2} 21L${x - w / 2 + 9} 6.5H${x + w / 2 - 5}Q${x + w / 2} 6.5 ${x + w / 2} 11.5V31Q${x + w / 2} 36 ${x + w / 2 - 5} 36H${x - w / 2 + 9}Z`, { f: P }) + txt(n, x + 4, 30.5, 27, c)
    return bean('any', 31, 113, { w: 46, h: 42, ey: .56, md: .26, eyes: 'wide', mouth: 'wave' }) + bean('you', 89, 113, { w: 46, h: 42, dir: -1, ey: .56, md: .22, eyes: 'squeeze', mouth: 'grin' }) + path('M7 21Q2 40 14 53M70 21Q64 40 74 53', { w: 4 }) + thing('hat', 31, 63, .88) + thing('hat', 89, 63, .88) + tag(33, 52, '20', I) + tag(92, 44, '5', Y) },
  million: () => `<g transform="translate(60 0) scale(1.2 1)">${txt('000', 0, 113, 47)}${txt('000', 0, 75, 47)}${txt('1', -27, 37, 47)}</g>` + bean({ who: 'you', x: 78, y: 39, w: 46, h: 34, eyes: 'none', mouth: 'smirk', md: .32 }) + Q.shades({ who: 'you', x: 78, y: 39, w: 46, h: 34 }),
  'time-tomorrow': () => cal('+1', 60, 60, 1.03, 58),
  'in-a-bit': () => path('M7 54V113M74 54V113') + `<g transform="rotate(-27 34 86)">${bean('you', 34, 111, { w: 40, h: 54, eyes: 'happy', mouth: 'grin', ey: .76, md: .16 })}</g>` + path('M7 62C10 84 24 94 42 94C58 94 71 84 74 62C74 92 64 109 41 109S7 92 7 62Z', { f: S }) + ((h) => bean(h) + Q.crossed(h))({ who: 'friend', x: 96, y: 113, w: 34, h: 76, dir: -1, brow: 'mad', ey: .7, md: .15, mouth: 'flat' }) + bubble(7, 5, 52, 39, 26, 27, 50, true) + `<circle cx="33" cy="24.500" r="13"/>` + path('M33 17V24.500L38 28', { w: 4.5 }),
  'ten-minutes': () => path('M60 60V9A51 51 0 0 1 104 34.500Z', { f: Y }) + `<circle cx="60" cy="60" r="52" stroke-width="6"/>` + txt('10', 58, 100, 48),
  'what-time': () => bean('you', 26, 113, { w: 42, h: 44, eyes: 'wide', mouth: 'open' }) + bean('pal', 94, 113, { w: 40, h: 43, dir: -1, mouth: 'grin', ey: .72, md: .24, gx: .0 }) + thing('football', 65, 96, .58) + bubble(6, 5, 108, 51, 28, 28, 64, true) + dial(37, 30.5, 18) + ask(83, 47, 46),
  'what-time-now': () => bean('any', 23, 113, { w: 36, h: 88, ey: .8, md: .13, gx: .14, eyes: 'away', mouth: 'small' }) + path('M34 60H88Q90 50 95 52Q99 54 97 61Q105 62 105 69Q105 76 95 76H34', { f: P }) + path('M96 69H104', { w: 4 }) + thing('watch', 64, 68, 1.02) + bean('you', 96, 114, { w: 38, h: 31, dir: -1, ey: .64, md: .3, eyes: 'wide', lookY: -2, mouth: 'open' }) + ask(97, 41, 48),
  'time-today': () => cal('', 60, 60, 1.03) + tick(59, 82, 1.9, P, 12),
  'time-when': () => bean('you', 60, 113, { w: 58, h: 39, gx: 0, ey: .66, md: .3, eyes: 'odd', mouth: 'open' }) + bubble(5, 5, 110, 57, 60, 60, 71, true) + cal('', 37, 33.5, .42) + dial(58, 41.5, 14) + ask(93, 50, 48),
  'seven-oclock': () => thing('sun', 90, 30, .8) + clock(7, 0, 53, 67, 46, Y),
}
