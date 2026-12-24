import * as K from '../../art/kit.mjs'
import * as Q from '../../art/poses.mjs'
const { bean, bubble, thing, arm, ask, badge, path, dot, group, txt, drop, cal, clock, music, I, P, S, T, Y } = K
const box = (x, y, w, h, q, f = S) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"/>`
const ring = (x, y, q, f = P) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}"/>`
// a bed seen from its foot end, 48 wide, headboard top at y: someone sits up in it under the blanket, b.h tall
const bedFront = (x, y, b, front = '') => box(x - 24, y, 48, 113 - y, 9, P) + bean({ x, y: 112, w: 34, h: 52, ...b }) + front + path(`M${x - 24} 100Q${x} 93 ${x + 24} 100V113H${x - 24}Z`, { f: S })
// a framed portrait with the black band of mourning across its corner
const mourned = (x, y, w, h, inner) => box(x, y, w, h, 3, P) + inner + path(`M${x + w - 19} ${y}H${x + w}V${y + 19}Z`, { f: I })
const mango = (x, y, a = 0) => group(x, y, 1, a, path('M0-10V-16', { w: 6 }) + path('M0-10C11-11 13 3 5 9C-1 14-12 12-11 5C-9 0-10-9 0-10Z', { f: S, w: 6 }))

export default {
  'en-dlg-upstairs-singer': () => box(7, 7, 106, 106, 4, P) + bean('friend', 40, 57, { w: 38, h: 37, eyes: 'shut', mouth: 'yell', ey: .74, md: .3 }) + arm('M52 48Q67 53 68 40') + path('M68 42V35', { w: 6 }) + box(62, 17, 12, 17, 5) + music(94, 34, .95)
    + path('M7 60H113', { w: 7 }) + bean('you', 30, 111, { w: 34, h: 40, eyes: 'happy', mouth: 'grin' }) + music(60, 83, .7)
    + arm('M80 100L73 87M98 100L105 87') + bean('baby', 89, 111, { w: 28, h: 31, eyes: 'happy' }),

  'en-dlg-chair-and-mango': () => path('M10 56V113M50 91V113') + bean('friend', 34, 88, { w: 40, h: 45, eyes: 'hearts', mouth: 'open', blush: 1, ey: .7, md: .24 }) + path('M10 91H52', { w: 8 }) + thing('chefhat', 34, 27, .78)
    + arm('M80 92Q70 84 74 60M106 92Q116 84 108 58', 1) + bean('you', 93, 113, { w: 40, h: 47, dir: -1, eyes: 'happy', mouth: 'grin' }) + thing('mango', 91, 37, .84),

  'en-dlg-maybe-is-no': () => bean('friend', 26, 113, { w: 40, h: 54, eyes: 'wide', mouth: 'wave', look: 2 }) + ask(26, 40, 46, I)
    + arm('M72 95Q59 88 62 54M94 95Q106 88 101 54', 1) + bean('you', 82, 113, { w: 40, h: 54, dir: -1, eyes: 'away', mouth: 'smirk' }) + badge('yes', 61, 38, 14) + badge('no', 99, 38, 14),

  'en-dlg-old-shirt': () => bean('friend', 23, 113, { w: 34, h: 62, eyes: 'hearts', mouth: 'open' })
    + bean('you', 86, 113, { w: 44, h: 104, dir: -1, blush: 1, mouth: 'wave', brow: 'sorry', ey: .76 }) + arm('M63 84Q48 76 50 42', 1) + path('M41 33Q36 40 40 48M58 32Q62 39 58 46', { s: Y, w: 4 })
    + path('M68 60Q85 73 102 60L113 80L105 86V113H63V86L55 80Z', { f: S }) + path('M70 98L75 91L81 95L85 100L79 106L72 105Z', { f: Y, w: 4 }) + group(92, 84, 1, 10, `<rect x="-8.500" y="-8.500" width="17" height="17" fill="${T}" stroke-width="3.500" stroke-dasharray="4.500 4" stroke-linecap="butt"/>`),

  'en-dlg-dog-pictures': () => mourned(31, 7, 58, 56, thing('dog', 58, 38, .76)) + box(43, 63, 34, 28, 3, P) + txt('14', 60, 85, 23)
    + bean('friend', 21, 113, { w: 34, h: 40, eyes: 'shut', mouth: 'sad', gx: -.04, ey: .74, md: .36 }) + drop(30.5, 93, 1) + bean('you', 99, 113, { w: 34, h: 40, dir: -1, brow: 'sorry', mouth: 'flat', ey: .62 }),

  'en-dlg-sorry-coffee': () => arm('M46 94Q74 106 70 72T78 44') + bean('boss', 35, 113, { w: 42, h: 72, eyes: 'wide', mouth: 'wave', gx: .17, brow: 'sorry', ey: .66 }) + path('M6 8L25 16V113H6Z', { f: S }) + dot(18, 68, 3.5) + drop(44, 26, 1)
    + thing('coffee', 88, 31, .8) + bean({ who: 'you', x: 96, y: 113, w: 37, h: 54, dir: -1, mouth: 'smirk' }),

  'en-dlg-talk-chicken-motorbike': () => bubble(5, 5, 74, 58, 25, 20, 69) + thing('moto', 44, 39, .76, 0, P) + thing('hen', 31, 20.5, .55).replace('<path d="M-5 16V27H-10M8 16V27H3"/>', '') + ring(100, 22, 15) + path('M100 13V22L107 26', { w: 4.5 })
    + bean('friend', 26, 113, { w: 36, h: 32, eyes: 'happy', mouth: 'grin', ey: .66, md: .22 }) + arm('M39 104Q46 109 53 104') + thing('wholeegg', 63, 94, .62) + bean('you', 99, 113, { w: 33, h: 66, dir: -1, eyes: 'wide', mouth: 'open' }),

  'en-dlg-talk-nine': () => group(0, -5, 1, 0, txt('9', 87, 114, 92) + path('M66 24H78L90 38L80 45L91 53L78 63L60 66V20Z', { f: P, s: 'none' })
    + path('M31 14H70Q80 14 78 24L58 39L76 50L60 111Q57 118 50 118H42Q35 118 38 110L54 50H31Q24 50 24 43V21Q24 14 31 14Z', { f: Y, s: 'none' }) + dot(52, 27, 6.5, P) + dot(54, 27, 3.3) + dot(72, 38, 3) + dot(82, 28, 2.5)
    + txt('6', 20, 118, 50) + ring(13, 78, 6) + ring(27, 78, 6) + dot(12, 78, 2.5) + dot(26, 78, 2.5)),

  'en-dlg-talk-saturday-plan': () => thing('balloon', 60, 24, .62) + bean('friend', 22, 113, { w: 32, h: 54, mouth: 'grin', eyes: 'happy' }) + bean('you', 98, 113, { w: 34, h: 40, dir: -1, eyes: 'wide', mouth: 'wave', ey: .64, md: .26 }) + group(60, 70, 1, 8, thing('fridge', 0, 0, 1)) + arm('M29 97Q36 108 51 100') + arm('M90 101Q82 110 67 103', 1) + thing('partyhat', 22, 46, .62, -8) + thing('partyhat', 99, 60, .62, 8),

  'en-dlg-talk-for-grandmother': () => mourned(31, 6, 58, 54, bean('gran', 57, 60, { w: 42, h: 42, ey: .62, md: .32 }))
    + bean('friend', 20, 113, { w: 30, h: 42, eyes: 'happy' }) + thing('cake', 59, 86, .6) + path('M39 101H79M53 101L49 113H70L66 101', { f: P }) + bean('you', 98, 113, { w: 34, h: 48, dir: -1, eyes: 'shut', lean: -5 }),

  'en-dlg-talk-both-eyes': () => bean('friend', 24, 106, { w: 36, h: 76, mouth: 'small', gx: .1, ey: .77 }) + path('M55 107Q55 99 84 99T113 107T84 113.500T55 107Z', { f: T }) + thing('popcorn', 33, 91, .68)
    + bean('you', 85, 106, { w: 50, h: 98, dir: -1, face: false }) + path('M69 40V106M96 40V106', { s: P, w: 9 }) + path('M64 35q5 6 10 0M91 35q5 6 10 0', { s: P, w: 5 }) + path('M77 56q3-5 5.500 0t5.500 0', { s: P, w: 4.5 }),

  'en-dlg-talk-which-room': () => group(36, 32, .92, 8, path('M-21 21V-7C-21-21-12-28 0-28C12-28 21-21 21-7V21Q17 28 12 21Q6 15 0 22Q-5 27-11 21Q-17 16-21 21Z', { f: S }) + dot(-7, -10, 4) + dot(8, -10, 4) + path('M-7-1Q.5 7 8-1', { w: 5 })) + box(7, 61, 56, 52, 9, P)
    + bean('friend', 35, 113, { w: 42, h: 42, eyes: 'wide', mouth: 'none', ey: .62, look: 0, lookY: -2 }) + path('M7 98Q35 91 63 98V113H7Z', { f: S })
    + box(87, 8, 24, 32, 4, P) + box(96, 17, 6, 14, 1, I) + arm('M104 92Q117 70 100 36', 1) + bean('you', 92, 113, { w: 40, h: 56, dir: -1, eyes: 'happy' }),

  'en-dlg-phone-mango-tree': () => { const f = { who: 'friend', x: 38, y: 62, w: 32, h: 40, eyes: 'happy', mouth: 'grin' }, b = { who: 'you', x: 94, y: 113, w: 28, h: 42, dir: -1, eyes: 'wide', mouth: 'small', look: 2 }
    return path('M31 113Q36 98 34 66H45Q43 98 50 113Z', { f: S }) + group(16, 87, .74, 0, mango(0, 0, 8)) + group(62, 87, .74, 0, mango(0, 0, -6))
      + path('M12 62C2 50 6 36 14 34C10 14 28 4 40 8C54 2 70 14 65 34C75 38 78 52 68 62Z', { f: S }) + bean({ ...f, halo: 0 }) + Q.call(f)
      + path('M15 73C2 71 3 55 14 54C20 47 30 50 34 54C40 48 50 48 53 54C62 48 72 53 71 61C72 71 64 75 57 72C48 78 40 76 36 72C28 78 20 77 15 73Z', { f: S })
      + path('M84 28V24M94 28V17M104 28V9', { w: 6.5 }) + bean(b) + Q.call({ ...b, dir: 1 }) + ask(95, 65, 32) },

  'en-dlg-phone-grandma-birthday': () => { const g = { who: 'gran', x: 27, y: 113, w: 40, h: 46, mouth: 'grin', ey: .66, md: .3 }, b = { who: 'you', x: 92, y: 113, w: 34, h: 52, dir: -1, eyes: 'wide', mouth: 'small', look: 0 }
    return bubble(6, 6, 66, 46, 44, 40, 60) + thing('birthdaycake', 39, 28.5, .62) + bean(g) + Q.call({ ...g, x: 30 }) + bean(b) + Q.call(b) + ask(94, 50, 50) },

  'en-dlg-phone-late-for-dinner': () => { const call = (x, a) => group(x, 80, 1, a, `<rect x="-6" y="-12" width="12" height="24" rx="3.5" fill="${I}" stroke="${P}" stroke-width="3"/>`), b = { w: 38, h: 47, mouth: 'smirk' }
    return thing('rice', 27, 25, .7) + ask(58, 39, 38) + thing('rice', 89, 25, .7) + badge('no', 102, 32.5, 12) + bedFront(32, 53, { who: 'friend', ...b }, call(14, -8)) + bedFront(88, 53, { who: 'you', dir: -1, ...b }, call(106, 8)) },

  'en-dlg-phone-shes-here': () => { const b = { who: 'you', x: 90, y: 112, w: 34, h: 48, dir: -1, eyes: 'shut', mouth: 'small', ey: .72 }
    return ask(92, 48, 50) + bedFront(90, 59, b, Q.call(b)) + path('M20 7H48Q61 7 61 20V72L70 82L61 88V100Q61 113 48 113H20Q7 113 7 100V20Q7 7 20 7Z', { f: P }) + bean('baby', 34, 58, { w: 36, h: 33, eyes: 'happy' }) + thing('scale', 34, 78, .78) },

  'en-dlg-phone-cant-wait': () => cal('5', 27, 29, .42, 58) + cal('6', 93, 29, .42, 58) + ask(60, 41, 32) + arm('M26 92Q13 95 12 82M48 92Q62 95 63 82') + path('M6 60V66Q6 72 12 72T18 66V60M12 60V84', { w: 4.5 }) + `<ellipse cx="63" cy="67" rx="5.500" ry="7.500" fill="${S}"/>` + path('M63 75V84')
    + bean('friend', 37, 104, { w: 36, h: 37, eyes: 'happy', mouth: 'grin', ey: .72, md: .24 }) + path('M27 112V113.500M37 112V113.500M47 112V113.500')
    + bean('you', 93, 113, { w: 42, h: 46, dir: -1, eyes: 'shut', mouth: 'grin' }),
}
