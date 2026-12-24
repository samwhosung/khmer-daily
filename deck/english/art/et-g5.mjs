import * as K from '../../art/kit.mjs'
const { bean, bubble, thing, arm, ask, badge, path, dot, group, txt, heart, drop, clock, burst, I, P, S, T } = K
const box = (x, y, w, h, q, f = S) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"/>`
const flower = (x, y) => dot(x, y - 5, 3.6) + dot(x + 5, y - 1, 3.6) + dot(x + 3, y + 4.5, 3.6) + dot(x - 3, y + 4.5, 3.6) + dot(x - 5, y - 1, 3.6) + dot(x, y, 2.8, S)
const fifty = (x, y, rot) => group(x, y, 1, rot, box(-19, -12, 38, 24, 4) + txt('50', 0, 6.5, 18))
// the hen with her eyes shut: she's off the menu
const relieved = (s) => s.replace(/<circle[^>]*cx="-13" cy="-8"[^>]*>/, path('M-17-9q3.500 5 7 0', { w: 5 }))

export default {
  'en-dlg-partner-guest-list': () => bean('you', 98, 113, { w: 36, h: 66, dir: -1, mouth: 'grin', eyes: 'happy', gx: -.08 })
    + path('M43 8H86V97Q86 111 72 111H15V98H36Q43 98 43 90Z', { f: P }) + `<circle cx="14" cy="104.500" r="6.500" fill="${P}"/>` + heart(64.5, 21, 8) + txt('300', 64.5, 46, 15.5) + [57, 70, 83].map((y) => dot(54, y, 3.2) + path(`M63 ${y}H76`, { w: 4.5 })).join('') + arm('M102 98Q92 94 81 96', 1)
    + bean('her', 24, 98, { w: 29, h: 78, eyes: 'wide', mouth: 'open', ey: .77, md: .16 }) + group(23, 77, 1, -7, box(-12, -13, 24, 26, 2, P) + txt('11', 0, 2.5, 14) + path('M-5 7.500H5', { w: 4 })),

  'en-dlg-partner-moms-cooking': () => bubble(7, 7, 106, 47, 92, 94, 60) + bean('mom', 36, 49, { w: 27, h: 28, eyes: 'happy' }) + thing('pot', 80, 31, .62)
    + bean('you', 27, 113, { w: 42, h: 55, gx: -.03, eyes: 'shut', mouth: 'grin', ey: .76 }) + thing('drumstick', 54, 79, .52, 190) + path('M7 94H53Q51 113 39 113H21Q9 113 7 94Z', { f: S })
    + bean('her', 94, 113, { w: 31, h: 50, dir: -1, gx: .02, mouth: 'wave' }) + thing('rice', 71, 101, .5),

  'en-dlg-partner-money-home': () => bubble(7, 7, 106, 50, 28, 26, 68, 1) + bean('her', 37, 51, { w: 30, h: 36, brow: 'mad', mouth: 'sad', ey: .55 }) + K.bolt(63, 27, .8) + ask(91, 46, 42)
    + bean('you', 26, 113, { w: 42, h: 41, eyes: 'wide', brow: 'sorry', mouth: 'small', ey: .56, md: .27 }) + bean('her', 94, 113, { w: 32, h: 49, dir: -1, eyes: 'happy', mouth: 'grin', ey: .74 }) + group(64, 100, .9, -8, fifty(0, 0, 0)),

  'en-dlg-partner-grandma-snow': () => box(40, 7, 74, 52, 8) + bean('gran', 64, 56.5, { w: 38, h: 36, eyes: '-', mouth: 'small', md: .28 }) + dot(59.5, 33.5, 2.8) + dot(75, 33.5, 2.8) + ask(97, 45, 32, I)
    + bean('you', 25, 113, { w: 42, h: 58, eyes: 'happy' }) + arm('M38 92Q51 84 49 62', 1)
    + path('M50 76V113M112 76V113') + bean('girl', 81, 113, { w: 30, h: 28, eyes: 'wide', mouth: 'none', ey: .54 }) + box(46, 68, 68, 9, 4.5),

  'en-dlg-partner-midnight-cake': () => thing('moon', 61, 18, .45) + clock(3, 0, 97, 25, 17)
    + bean('dad', 27, 113, { w: 45, h: 86, eyes: 'wink', mouth: 'none', ey: .84 }) + path('M19 66H36', { w: 4.5 })
    + group(27, 61, .88, 0, path('M-4 24V2Q-4-2 0-2T4 2V15H15Q20 15 20 20V26Q20 31 14 31H3Q-4 31-4 24Z', { f: T, w: 5 }) + path('M4 15V23M12 16V23', { w: 4 }))
    + bean('you', 99, 113, { w: 33, h: 54, dir: -1, eyes: 'wide', mouth: 'grin' })
    + thing('cake', 65, 94, .6) + path('M47 109H83'),

  'en-dlg-one-guest-missing': () => bubble(7, 7, 106, 53, 26, 26, 70, 1) + bean('any', 25, 54, { w: 22, h: 30, mouth: 'none' }) + bean('any', 95, 54, { w: 22, h: 30, dir: -1, mouth: 'none' }) + path('M47 30C43 56 50 54 60 54S77 56 73 30', { w: 4.5, dash: '5 7' }) + thing('hat', 60, 21, .62) + ask(60, 51, 20)
    + bean('you', 28, 113, { w: 46, h: 39, brow: 'sorry', mouth: 'sad', ey: .57 })
    + bean('any', 87, 113, { w: 42, h: 32, mouth: 'small', ey: .43 }) + thing('hat', 87, 81, .62),

  'en-dlg-lucky-chicken': () => bubble(7, 7, 106, 48, 24, 22, 66) + thing('drumstick', 32, 30, .56) + badge('no', 53, 42, 8)
    + path('M94 34L107 43', { w: 7 }) + dot(82, 30, 17.5) + `<path d="M71 27Q74 17 82 20Q94 17 93 28Q97 37 86 40Q73 43 71 27Z" fill="${P}" stroke="none"/><circle cx="82" cy="30" r="5" fill="${S}" stroke-width="4"/>`
    + bean('friend', 19, 113, { w: 28, h: 39 }) + bean('you', 102, 113, { w: 28, h: 46, dir: -1, mouth: 'grin' })
    + relieved(thing('hen', 63.5, 91, .8)) + drop(70, 71, 1),

  'en-dlg-photo-for-everybody': () => group(66, 34, 1, 10, box(-27, -26, 54, 52, 3, P)) + group(56, 34, 1, -5, box(-28, -27, 56, 53, 3) + bean('gran', -2, 23.5, { w: 39, h: 37, eyes: 'happy', mouth: 'grin', md: .28 }))
    + bean('friend', 26, 113, { w: 40, h: 36, eyes: 'happy', mouth: 'grin' }) + bean('you', 94, 113, { w: 40, h: 42, dir: -1, eyes: 'wide', mouth: 'grin', lookY: -2, look: 2 }) + arm('M41 99Q53 92 51 67') + arm('M80 99Q68 92 71 65', 1),

  // she has a flowered scarf round her shoulders, and now so does he
  'en-dlg-men-too': () => { const man = (x, h, w) => bean('bro', x, h, { w, h: 42, mouth: 'none', ey: .76 }) + path(`M${x - 8} ${h - 20}q4.500-6 9-1q4.500-5 9 1`, { w: 5.5 })
    return bubble(7, 6.5, 106, 50, 32, 31, 67) + bean('mom', 26, 53, { w: 27, h: 35, ey: .76 }) + path('M12 38Q26 47 40 38L42 49Q26 58 10 49Z', { f: S, w: 4.5 }) + K.tick(49, 32, .5, I, 5.5) + man(74, 54, 27) + ask(100.5, 43, 34, I)
      + man(29, 113, 44) + path('M28 103H33', { w: 4.5 }) + bean('you', 100, 113, { w: 32, h: 44, dir: -1, mouth: 'grin' }) + path('M59 105V112M69 107V113M79 105V112', { w: 4 }) + path('M56 68Q69 73 82 68V103Q69 109 56 103Z', { f: S }) + path([79.5, 95.5].map((y) => `M69 ${y - 4.5}h.1M73.500 ${y - 1}h.1M71.500 ${y + 4}h.1M66.500 ${y + 4}h.1M64.500 ${y - 1}h.1`).join(''), { w: 5.5 }) },

  'en-dlg-storm-bananas': () => box(7, 11, 68, 54, 6, P) + path('M7 23H75V17Q75 11 69 11H13Q7 11 7 17ZM24 6V15M58 6V15', { f: S }) + path('M7 44H75M29.500 23V65M52.500 23V65', { w: 4 }) + path([[18, 33.5], [41, 33.5], [64, 33.5], [18, 54.5], [41, 54.5]].map(([x, y]) => `M${x - 4} ${y - 4}l8 8m0-8l-8 8`).join(''), { w: 4 }) + `<circle cx="64" cy="54.500" r="11" fill="${P}" stroke="${K.Y}" stroke-width="6"/>`
    + thing('storm', 98, 27, .56) + bean('friend', 26, 113, { w: 40, h: 37, mouth: 'sad', brow: 'sorry', ey: .6 }) + thing('suitcase', 63, 95, .62) + bean('you', 98, 113, { w: 34, h: 50, dir: -1 }),

  // the learner's parents in a frame, with the learner as a child
  'en-dlg-walking-home': () => path('M46 14L60 6L74 14') + box(9, 14, 102, 57, 3) + bean('bro', 33, 71, { w: 35, h: 46, mouth: 'none', ey: .76 }) + path('M26 47q4.500-6 9-1q4.500-5 9 1', { w: 5.5 }) + path('M31 55.500q4 4 8 0', { w: 4.5 }) + bean('mom', 87, 71, { w: 34, h: 40, dir: -1 }) + bean('you', 60, 71, { w: 19, h: 23, face: false }) + path('M57 57h.1M64 57h.1', { s: P, w: 4 })
    + bean('you', 28, 113, { w: 42, h: 32 }) + bean('friend', 94, 113, { w: 40, h: 29, dir: -1, mouth: 'small' }) + ask(61, 112, 38, I),
}
