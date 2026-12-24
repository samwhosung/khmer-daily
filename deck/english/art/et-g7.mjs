import * as K from '../../art/kit.mjs'
const { bean, bubble, thing, arm, ask, badge, path, dot, group, txt, tick, arrow, I, P, S, Y } = K
const box = (x, y, w, h, q, f = S) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"/>`
const flip = (x, s) => `<g transform="translate(${2 * x} 0) scale(-1 1)">${s}</g>`
// a thick winter coat someone wears, 56 wide, from the chin (y) down to the ground, with a fur collar; x = its middle
const worn = (x, y) => path(`M${x - 12} ${y}Q${x - 29} ${y} ${x - 29} ${y + 18}V105Q${x - 29} 113 ${x - 21} 113H${x + 21}Q${x + 29} 113 ${x + 29} 105V${y + 18}Q${x + 29} ${y} ${x + 12} ${y}Z`, { f: S }) + path(`M${x} ${y}V113M${x - 16} ${y + 12}V103M${x + 16} ${y + 12}V103`) + box(x - 19, y - 8, 38, 14, 7, P)
const flake = (x, y) => group(x, y, 1, 0, [0, 60, 120, 180, 240, 300].map((a) => `<g transform="rotate(${a})">` + path('M0 0V-16M-5-15L0-9.500L5-15', { w: 4 }) + '</g>').join(''))
const rays = (x, y) => path(`M${x} ${y - 6}V${y + 6}M${x - 6} ${y}H${x + 6}M${x - 4} ${y - 4}L${x + 4} ${y + 4}M${x + 4} ${y - 4}L${x - 4} ${y + 4}`, { s: Y, w: 3 }) + `<circle cx="${x}" cy="${y}" r="12" stroke="${Y}" stroke-width="4" stroke-dasharray=".1 9.325"/>`

export default {
  'en-dlg-travel-keep-the-fish': () => flip(40, thing('fish', 40, 76, .78, 4)) + thing('fish', 40, 49, .78, 4) + flip(40, thing('fish', 40, 21, .78, 6))
    + box(7, 85, 66, 28, 8) + path('M31 85V96H51V85')
    + bean('you', 97, 113, { w: 37, h: 54, dir: -1, eyes: 'happy', mouth: 'grin' }) + arm('M108 82Q116 62 103 41', 1) + flip(93, thing('shoes', 93, 22, .68)),

  'en-dlg-travel-dont-smile': () => bubble(7, 7, 60, 38, 24, 23, 49) + path('M17 21Q27 34 37 21', { w: 6 }) + badge('no', 53, 26, 10)
    + bean('any', 22, 113, { w: 35, h: 50, hat: 'police', mouth: 'small', ey: .62, md: .2 }) + thing('camera', 49, 99, .58)
    + bean('you', 92, 113, { w: 46, h: 82, dir: -1, eyes: 'happy', mouth: 'none', ey: .78 }) + path('M76 62H108Q106 83 92 83T76 62Z', { f: P, s: P, w: 3 }),

  'en-dlg-travel-three-hours-early': () => path('M24 5V12M96 5V12') + box(7, 11, 106, 42, 8) + thing('plane', 38, 32, .5) + txt('9', 86, 46, 40)
    + bean('friend', 23, 113, { w: 36, h: 44, eyes: 'shut' })
    + bean('you', 97, 113, { w: 34, h: 48, dir: -1, eyes: 'wide', lookY: -3, mouth: 'open' }) + group(61, 87, 1, -6, box(-14, -23, 28, 44, 5, P) + txt('2', 0, 3, 27) + path('M-5 12H5', { w: 4.5 })) + arm('M90 101Q82 106 75 98', 1),

  'en-dlg-travel-landlord-coat': () => bubble(64, 7, 49, 49, 78, 68, 64, 0, 10) + flake(85, 29) + badge('no', 103, 46, 10)
    + bean('any', 35, 113, { w: 42, h: 84, ey: .665, md: .12 }) + thing('beanie', 35, 25.500, .76) + worn(35, 83)
    + bean('you', 96, 113, { w: 34, h: 44, dir: -1, eyes: 'wide', mouth: 'wave', md: .25 }) + arm('M86 99L72 93', 1),

  'en-dlg-travel-only-october': () => bean('you', 35, 113, { w: 42, h: 84, eyes: 'wide', mouth: 'wave', ey: .665, md: .125 }) + thing('beanie', 35, 25.500, .76) + worn(35, 83)
    + group(89, 27, 1.25, 14, path('M0-17L4-8L10-11L9-3L18-4L14 2L17 5L6 9H-6L-17 5L-14 2L-18-4L-9-3L-10-11L-4-8Z', { f: S, w: 4 }) + path('M0 1V17', { w: 4 }))
    + bean('friend', 93, 113, { w: 38, h: 52, dir: -1, eyes: 'happy' }),

  'en-dlg-travel-no-youre-not': () => path('M23 57A16 16 0 0 1 21 25A19 19 0 0 1 44 15A20 17 0 0 1 80 15A19 19 0 0 1 100 25A16 16 0 0 1 97 57Z', { f: P, s: Y }) + thing('wat', 61, 34, .62) + rays(26, 40) + rays(96, 40) + dot(24, 65, 3.5, Y)
    + bean('you', 22, 113, { w: 35, h: 40, eyes: 'wide', mouth: 'sad', lookY: -2.5, md: .25 }) + bean('friend', 97, 113, { w: 34, h: 41, dir: -1, eyes: 'happy', mouth: 'grin' })
    + thing('pot', 60, 98, .56) + path('M55 76q-5-5 0-10M66 76q-5-5 0-10', { w: 4.5 }),

  'en-dlg-mom-is-lost': () => bubble(7, 7, 106, 58, 91, 92, 73) + path('M34 57Q17 39 17 29A17 17 0 0 1 51 29Q51 39 34 57Z', { f: S }) + ask(34, 38, 27, I)
    + bean('mom', 82, 62, { w: 40, h: 38, dir: -1, mouth: 'wave', ey: .6, md: .24 })
    + bean('you', 34, 113, { w: 46, h: 44, eyes: 'happy' }) + bean('girl', 92, 113, { w: 33, h: 34, dir: -1, brow: 'mad', mouth: 'sad', ey: .5, md: .23 }),

  'en-dlg-hotel-key-siem-reap': () => bubble(7, 6.5, 106, 50, 28, 26, 66) + box(18, 24, 38, 26, 2) + path('M27 33h.1M37 33h.1M47 33h.1', { w: 6.5 }) + path('M32 50V42H42V50', { f: P, w: 4.5 }) + [24, 37, 50].map((x) => K.spark(x, 15.5, 5, I)).join('') + thing('pin', 83, 31.5, .66) + dot(83, 26.5, 8.5, P) + ask(83, 34, 21, I) + bean('friend', 25, 113, { w: 40, h: 42, mouth: 'wave' })
    + bean('you', 100, 113, { w: 32, h: 48, dir: -1, eyes: 'wide', look: 2.5, lookY: 0, mouth: 'open' }) + thing('key', 64, 87, .68, 90) + arm('M41 101Q50 104 55 95'),

  'en-dlg-rather-not-photo': () => box(7, 7, 106, 60, 11) + box(20, 7, 80, 60, 0, P) + bean('friend', 42, 66, { w: 36, h: 44, eyes: 'happy', mouth: 'grin' })
    + path('M97.500 21H64Q46 21 46 37.500T64 54H97.500Z', { f: Y, s: P, w: 3 }) + path('M65 29.500H56Q51 30 51 37.500T56 45.500H65Q69 45 69 37.500T65 29.500Z', { f: P, s: 'none' }) + path('M83 30Q86 37 83 45', { s: P, w: 4 }) + path('M20 7H100V67H20Z')
    + bean('friend', 28, 113, { w: 38, h: 33, eyes: 'happy', mouth: 'grin' }) + bean('you', 80, 113, { w: 38, h: 38, eyes: 'wide', look: 2.5, mouth: 'wave', md: .27 }) + path('M93 102Q106 103 106 84', { s: Y, w: 10 }) + path('M106 86V83', { s: P, w: 5 }),

  // a dumbbell of two speech bubbles: practice (as in en-practice-english-with-you), the friend's side much the heavier one
  'en-dlg-not-one-mistake': () => path('M10 36H54', { w: 6 }) + path('M15 24V48M49 24V48', { w: 9 }) + bubble(66, 6.5, 47.5, 48, 86, 64, 68, 1) + `<circle cx="90" cy="30.500" r="15.500" fill="${S}"/><ellipse cx="90" cy="30.500" rx="7" ry="15.500" stroke-width="4"/>` + path('M74.500 30.500H105.500', { w: 4 })
    + arm('M15 88C2 76 14 58 23 38M49 88C64 76 50 58 41 38', 1) + bean('you', 32, 113, { w: 48, h: 48, eyes: 'happy', mouth: 'grin' }) + txt('1', 71, 111, 40) + path('M90 106L86 113M106 106L110 113M88 79L85 82M108 79L111 82', { w: 6 }) + `<circle cx="98" cy="95" r="13.500" fill="${S}"/>` + path('M98 86.500V96H104', { w: 4.5 }),

  'en-dlg-way-to-the-bank': () => path('M44 44L79 7L113 44Z', { f: S }) + `<circle cx="79" cy="31" r="9" fill="${P}" stroke="none"/>` + txt('$', 79, 38, 20) + path('M53 44V101M70 44V101M88 44V101M105 44V101', { w: 6 }) + box(44, 101, 69, 12, 2, P)
    + ask(22, 52, 44, I) + bean('friend', 23, 113, { w: 34, h: 42 }) + path('M78 95L95 60', { s: P, w: 16 }) + bean('you', 66, 113, { w: 36, h: 46, eyes: 'happy', mouth: 'grin', dir: -1, halo: 9 }) + arm('M78 95L95 60', 1),

  'en-dlg-one-to-ten': () => bubble(7, 7, 106, 48, 92, 94, 63, 1) + txt('3', 20, 44, 22, Y) + arrow(33, 36, 51, 36, 0) + txt('10', 83, 47, 43, Y)
    + bean('doc', 22, 113, { w: 36, h: 48 }) + arm('M34 99Q42 102 51 96') + thing('syringe', 60, 89, .64, 155) + bean('you', 95, 113, { w: 34, h: 45, dir: -1, lean: 8, eyes: 'wide', mouth: 'open', ey: .72, md: .3 }),

  'en-dlg-stolen-bag-one-number': () => { const f = { who: 'any', x: 40, y: 113, w: 40, h: 42, mouth: 'sad', tear: 1 }
    return bubble(7, 7, 106, 52, 46, 44, 65) + txt('1', 18, 47, 28) + bean('mom', 42, 54, { w: 26, h: 33 }) + txt('2', 67, 47, 22) + bean('police', 89, 54, { w: 22, h: 28, ey: .54 })
      + bean(f) + path('M9 79L20 77L25 102L14 104Z', { f: S }) + bean('you', 93, 113, { w: 38, h: 46, dir: -1, eyes: 'happy' }) + arm('M80 98Q71 90 62 97', 1) },
}
