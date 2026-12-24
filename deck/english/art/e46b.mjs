import * as K from '../../art/kit.mjs'
import * as Q from '../../art/poses.mjs'
const { bean, bubble, thing, arm, arrow, ask, bang, badge, cal, clock, drop, stopHand, sompeah, speed, group, path, dot, tick, I, Y, P, S, T } = K
const rect = (x, y, w, h, q, f = S) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"/>`
const ring = (x, y, q, f = P, w = 5) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}" stroke-width="${w}"/>`
// An open doorway, 30 wide and 32 high, its door swung out to the left
const doorway = (x, y) => path(`M${x - 5} ${y - 16}H${x + 14}V${y + 16}H${x - 5}`, { f: P }) + path(`M${x - 5} ${y - 16}L${x - 16} ${y - 10}V${y + 20}L${x - 5} ${y + 16}Z`, { f: S })
// Spots of a rash
const spots = (l) => l.map(([x, y]) => dot(x, y, 2.4, Y)).join('')
const crumb = (x, y) => group(x, y, 1, 0, path('M-4 3L-3-4L3-4L5 1L1 5Z', { f: S, w: 4 }))
// The shrimp of cant-eat-shrimp, clearer in a bubble than the object
const SHRIMP = path('M19 20Q14 12 26 11M18 28Q11 32 15 41', { w: 4 }) + path('M54 36L67 38L62 48L51 43ZM17 24C24 13 42 10 51 17C61 25 60 38 52 45L42 40C46 34 44 30 38 30C30 31 23 29 17 24Z', { f: S, w: 4.5 }) + path('M39 13L37 29M53 20L44 32', { w: 4 }) + dot(28, 22, 2.5)
// A slim vase, its foot on (x, y), 40 high
const VASE = 'M-6-40H6M-4-40C-4-30-13-28-13-16C-13-7-7-4-6 0H6C7-4 13-7 13-16C13-28 4-30 4-40'
export default {
  'en-house-let-him-in': () => { const h = { who: 'you', x: 27, y: 113, w: 42, h: 46, mouth: 'open' }
    return bubble(6, 6, 108, 46, 50, 50, 72) + bean('pal', 25, 45, { w: 23, h: 28 }) + arrow(42, 30, 53, 30, 0, I, 6) + group(77, 29, .9, 0, doorway(0, 0)) + ask(102, 42, 34, I)
      + bean(h) + Q.call(h) + rect(60, 62, 10, 51, 2) + bean('pal', 95, 113, { w: 36, h: 42, dir: -1, mouth: 'grin' }) },
  'en-house-dont-let-anyone-in': () => bubble(6, 6, 108, 45, 22, 22, 61) + `<g stroke-dasharray="5.500 7">${bean('any', 28, 44, { w: 27, h: 31, face: false })}</g>` + arrow(48, 29, 64, 29, 0, I, 6.5) + doorway(88, 27) + badge('no', 100, 37, 11)
    + rect(57, 59, 52, 54, 2) + dot(100, 74, 3.5) + bean('friend', 23, 113, { w: 34, h: 40, mouth: 'flat' }) + bean('you', 80, 113, { w: 34, h: 38, dir: -1, brow: 'mad', ey: .6, mouth: 'flat' }) + arm('M67 98Q56 98 49 86M93 98Q106 98 113 86', 1),
  'en-house-move-your-car': () => path('M70 51H108M74 42V90M88 42V90') + rect(5, 34, 11, 79, 2) + rect(104, 34, 11, 79, 2) + bean('you', 38, 100, { w: 38, h: 72, brow: 'sorry', ey: .75, md: .15, mouth: 'open' }) + bubble(62, 6, 52, 27, 68, 61, 42, 1, 11) + arrow(74, 19.5, 101, 19.5, 0, Y, 7)
    + path('M34 87L43 67Q45 63 51 63H79Q85 63 88 68L99 87Z', { f: P }) + bean('any', 70, 96, { w: 26, h: 29, ey: .74, md: .17, mouth: 'small' }) + path('M7 104V94Q7 85 15 84H96L107 88Q113 90 113 97V104Z', { f: S }) + ring(32, 104, 9) + ring(89, 104, 9),
  'en-house-dont-let-dog-out': () => path('M66 88V7H98V113', { f: P }) + path('M98 7L114 17V107L98 113Z', { f: S }) + dot(107, 64, 3) + badge('no', 82, 25, 12.5)
    + path('M60 94L70 111M66 90L85 105', { w: 7 }) + path('M30 74C44 68 50 70 58 60L76 74C76 90 66 99 52 99H34Z', { f: S })
    + group(66, 59, 1.05, 0, path('M9 11Q9 24 1 21L-1 10Z', { f: T, w: 4 }) + path('M-12-10C-4-20 10-18 11-8L17-5Q22 1 17 7L6 12C-8 16-18 4-12-10Z', { f: S }) + path('M-5-13C-17-22-28-12-28-5C-18-3-8-2-4-8Z', { f: I }) + dot(17, -2, 4.5) + dot(4, -5, 3))
    + bean('you', 32, 111, { w: 40, h: 54, lean: -14, eyes: 'wide', mouth: 'yell' }) + arm('M34 98Q50 102 57 84', 1),
  'en-house-already-fed-dog': () => bubble(6, 6, 50, 46, 24, 24, 62, 1) + thing('emptybowl', 30, 26, .6) + badge('yes', 43, 38, 10.5)
    + bean('you', 24, 113, { w: 38, h: 47, mouth: 'smile' })
    + group(86, 113, .94, 0, path('M22-10Q34-12 30-26') + path('M0 0C-34 0-32-40 0-40S34 0 0 0Z', { f: S }) + path('M-20 0q-10 0-10-6t10-6 10 6-10 6ZM20 0q10 0 10-6t-10-6-10 6 10 6Z', { f: P }) + path('M-23-52C-23-71-12-77 0-77S23-71 23-52C23-37 14-31 0-31S-23-37-23-52Z', { f: S }) + path('M-18-71Q-31-70-30-48Q-20-47-16-59ZM18-71Q31-70 30-48Q20-47 16-59Z', { f: I })
    + dot(-9, -57, 6) + dot(9, -57, 6) + dot(-7, -59.5, 2.4, P) + dot(11, -59.5, 2.4, P) + path('M-5-47h10l-5 5Z', { f: I, w: 3 }) + path('M-7-38Q0-33 7-38', { w: 4 })),
  'en-house-repairman-here': () => bubble(6, 6, 34, 42, 21, 21, 57, 1) + bang(23, 41, 38) + path('M47 113V8H113V113', { f: P })
    + bean('any', 72, 113, { w: 38, h: 68, hat: 'driver', mouth: 'grin' }) + arm('M86 84Q101 84 101 68') + thing('wrench', 101, 53, .62, -45) + path('M84 93V87Q84 83 88 83H98Q102 83 102 87V93') + rect(75, 92, 36, 21, 4) + path('M89 99H97') + bean('you', 22, 113, { w: 36, h: 49, eyes: 'happy', mouth: 'grin' }),
  'en-house-an-hour-late': () => { const h = { who: 'you', x: 29, y: 110, w: 42, h: 48, brow: 'sorry', ey: .66, mouth: 'wave' }, c = (x, p) => ring(x, 28, 16.5) + path(`M${x} 28V17`, { w: 4.5 }) + path(p, { s: Y, w: 5.5 })
    return bubble(6, 6, 108, 45, 30, 30, 58, 1) + c(30, 'M30 28L22.500 32.500') + arrow(53, 28, 67, 28) + c(90, 'M90 28H81.500') + thing('moto', 90, 82, .84) + bean(h) + Q.call(h) + path('M6 102Q15 95 24 102T42 102T60 102T78 102T96 102T114 102V113H6Z', { f: S }) },
  'en-house-guest-allergic-shrimp': () => bubble(6, 6, 108, 57, 24, 24, 72) + group(-1, 10, .84, 0, SHRIMP) + arrow(58, 35, 69, 35, 0, I, 6) + bean('any', 92, 58, { w: 33, h: 34, eyes: 'squeeze', mouth: 'sad', md: .3, ey: .56 }) + spots([[80, 49], [104, 49]]) + thing('hat', 92, 22, .52)
    + bean('friend', 23, 113, { w: 34, h: 30, mouth: 'flat' }) + bean('you', 96, 113, { w: 38, h: 40, dir: -1, eyes: 'wide', ey: .66, mouth: 'open' }) + path('M46 95H71L68 109H49ZM71 99H81', { f: S }),
  'en-house-even-a-little-sick': () => bubble(6, 6, 108, 56, 22, 22, 72) + path('M31 38Q38 36 41 27T53 17', { w: 5.5 }) + `<ellipse cx="25" cy="42" rx="12" ry="8.500" transform="rotate(-20 25 42)" fill="${S}"/>` + dot(24, 42, 3.8, Y) + arrow(50, 40, 65, 40, 0, I, 6) + bean('sis', 88, 57, { w: 31, h: 38, dir: -1, eyes: 'squeeze', mouth: 'sad' }) + spots([[77, 45], [98, 47]])
    + bean('friend', 22, 113, { w: 34, h: 32, mouth: 'flat' }) + bean('you', 97, 113, { w: 36, h: 42, dir: -1, eyes: 'wide', mouth: 'open' }) + thing('rice', 60, 97, .55),
  'en-house-careful-breaks-easily': () => bubble(6, 6, 62, 45, 22, 22, 58) + path('M13 32L21 28L25 35L31 27L38 33C37 41 31 41 31 46H20C20 41 14 40 13 32Z', { f: S, w: 4.5 }) + group(37, 17, 1, 38, path('M-5.500-5H5.500L7 3L1 1L-4 6L-7 2Z', { f: S, w: 4.5 })) + bang(55, 42, 36, I)
    + bean('friend', 21, 113, { w: 34, h: 44, brow: 'sorry', ey: .62, mouth: 'wave' }) + bean('you', 96, 113, { w: 38, h: 82, dir: -1, eyes: 'wide', look: 2, lookY: 2, ey: .76, md: .14, mouth: 'wave' }) + group(61, 111, 1.12, 0, path(VASE + 'Z', { f: S }) + path('M-4-32H4', { w: 4 })) + arm('M88 84Q82 104 56 99', 1),
  'en-house-never-mix-these': () => group(30, 34, .9, 128, path('M-6-27H6V-17Q13-13 13-4V22Q13 26 9 26H-9Q-13 26-13 22V-4Q-13-13-6-17Z', { f: Y }) + path('M-6-18H6') + path('M-5 9H5', { s: P })) + group(90, 34, .9, -128, path('M-5-27H5V-15L15 20Q16 26 10 26H-10Q-16 26-15 20L-5-15Z', { f: S }) + path('M-5-16H5') + dot(0, 11, 5))
    + path('M51 54Q53 62 53 78M69 54Q67 62 67 78', { w: 6 }) + path('M32 80L37 113H83L88 80Z', { f: Y }) + `<ellipse cx="60" cy="80" rx="28" ry="7" fill="${P}"/>`
    + path('M48 20C48 2 72 2 72 20Q72 26 67 28V35H53V28Q48 26 48 20Z', { f: P }) + dot(55.5, 20, 3.6) + dot(64.5, 20, 3.6) + badge('no', 97, 95, 18),
  'en-house-washing-machine-wont-start': () => rect(48, 20, 62, 93, 8) + path('M50 46H108') + ring(62, 33, 4) + path('M76 33H84') + ring(79, 79, 22, P, 6) + path('M65 77q5 5 10 0M83 77q5 5 10 0', { w: 4.5 }) + `<ellipse cx="79" cy="89" rx="3.500" ry="4" fill="${I}" stroke="none"/>` + badge('no', 100, 20, 15)
    + bean('you', 24, 113, { w: 38, h: 58, brow: 'mad', ey: .64, mouth: 'wave' }) + arm('M39 95Q54 82 59 38', 1) + drop(14, 42) + drop(31, 36),
  'en-house-is-she-expecting-you': () => bubble(6, 6, 108, 47, 26, 26, 62, 1) + bean('sis', 32, 46, { w: 28, h: 32 }) + rect(53, 14, 34, 33, 5, P) + path('M62 9V17M78 9V17') + bean('friend', 70, 45, { w: 21, h: 20, face: false }) + dot(67, 35, 2.4) + dot(74, 35, 2.4) + ask(101, 43, 36)
    + bean('you', 26, 113, { w: 40, h: 43, eyes: 'wide', mouth: 'open' }) + rect(54, 63, 10, 50, 2) + bean('friend', 92, 113, { w: 38, h: 41, dir: -1, mouth: 'grin' }),
  'en-house-where-my-ring': () => bubble(6, 6, 108, 46, 22, 22, 60) + thing('ring', 28, 29, .62) + thing('pin', 61, 29, .62) + ask(95, 43, 38, I)
    + bean('friend', 23, 113, { w: 36, h: 42, brow: 'sorry', ey: .62, mouth: 'sad' }) + rect(46, 99, 34, 14, 5) + arm('M37 100Q45 97 48 87') + group(63, 77, 1, -24, path('M-16-11Q0-7 16-11Q12 0 16 11Q0 7-16 11Q-12 0-16-11Z', { f: S })) + bean('you', 101, 113, { w: 30, h: 50, dir: -1, lean: -6, eyes: 'wide', look: 2, lookY: 3, mouth: 'open' }),
  'en-house-feed-cat-while-away': () => bubble(6, 6, 66, 40, 22, 22, 52) + path('M17 26Q31 8 45 26Z', { f: T }) + path('M13 39L18 26H44L49 39Z', { f: S }) + path('M36 29.500L40 35V29.500L36 35Q28 38 23 32.500Q28 27 36 32', { f: I, w: 1 }) + ask(60, 37, 29, I)
    + bean('friend', 23, 113, { w: 34, h: 40, ey: .62, mouth: 'grin' }) + thing('hat', 23, 69, .6) + thing('suitcase', 54, 95, .58) + bean('you', 93, 113, { w: 40, h: 84, dir: -1, ey: .82, md: .13, mouth: 'smile' }) + thing('cat', 92, 90, .74),
  'en-house-dont-swim-yet': () => path('M42 100Q51 92 60 100T78 100T96 100T114 100V113H42Z', { f: S }) + rect(6, 92, 36, 21, 2, T) + bubble(6, 6, 40, 40, 22, 22, 50, 1) + thing('hourglass', 26, 26, .5)
    + bean('you', 21, 92, { w: 32, h: 38, mouth: 'open' }) + arm('M33 84Q42 86 46 80', 1) + stopHand(49, 65, .72, 1)
    + `<ellipse cx="93" cy="64" rx="21" ry="10" fill="${S}"/>` + bean('friend', 93, 86, { w: 30, h: 60, dir: -1, eyes: 'wide', ey: .76, md: .16, mouth: 'open' }) + path('M72 64C72 83 114 83 114 64C114 60 110 57 107 57C108 68 78 68 79 57C76 57 72 60 72 64Z', { f: S }) + path('M84 67L82 75M102 67L104 75'),
  'en-house-fine-at-the-house': () => { const h = { who: 'you', x: 30, y: 113, w: 44, h: 62, eyes: 'happy', mouth: 'grin' }
    return path('M69 64V113H105V64', { f: P }) + path('M60 66L87 40L113 66Z', { f: S }) + path('M82 113V90H93V113', { f: I }) + [57, 81, 105].map((x) => tick(x, 18, .72, Y, 7)).join('') + bean({ ...h, halo: 9 }) + Q.call(h) },
  'en-house-new-year-off': () => bubble(5, 5, 110, 57, 62, 66, 70, 1) + `<g transform="rotate(-70 66 35)">${bean('you', 66, 53, { w: 24, h: 36, mouth: 'smile' })}</g>` + path('M91 54V13v9C88 36 79 44 65 44S42 37 37 27C39 46 48 53 65 53S91 44 91 22', { f: S }) + path('M10 53V38l4-10 4 8Q18 20 24 12T30 36l4-8 4 10V53Z', { f: S }) + ask(103, 52, 30) + `<g transform="matrix(-1 0 0 1 64 0)">${thing('waterpistol', 34, 92, .76)}</g>` + bean('you', 69, 113, { w: 32, h: 42 }) + arm('M60 99H46', 1) + bean('boss', 101, 113, { w: 27, h: 40, dir: -1 }),
  'en-house-sister-can-come': () => arrow(24, 30, 70, 26, 11, Y, 7.5) + bean('you', 22, 113, { w: 35, h: 66, ey: .77, eyes: 'happy', mouth: 'smile' }) + thing('suitcase', 17, 99, .54) + bean('sis', 72, 113, { w: 36, h: 70, ey: .77, eyes: 'happy', mouth: 'smile' }) + path('M55 89H89M60 89H84L87 111H57Z', { f: S }) + path('M67 99H77', { w: 4.5 }) + thing('broom', 104, 84, .7, -45),
  'en-house-emergency-at-home': () => bubble(6, 6, 108, 52, 54, 56, 68, 1) + thing('house', 28, 32, .54) + thing('ambulance', 69, 34, .64) + bang(102, 49, 42)
    + `<g transform="rotate(12 58 113)">${bean('you', 58, 111, { w: 42, h: 40, eyes: 'wide', mouth: 'open' }) + Q.call({ who: 'you', x: 58, y: 111, w: 42, h: 40 })}</g>` + speed(28, 94) + drop(100, 78) + drop(106, 96),
  'en-house-pay-back-next-month': () => bubble(6, 6, 108, 47, 24, 24, 62, 1) + cal('+30', 32, 31, .37, 45) + thing('note', 86, 24, .62) + path('M74 53H98', { s: P, w: 8 }) + arrow(86, 44, 86, 64, 0, Y, 7)
    + bean('you', 27, 113, { w: 42, h: 46, eyes: 'happy', mouth: 'grin' }) + bean('friend', 86, 113, { w: 40, h: 34, dir: -1, eyes: 'happy', mouth: 'smile' }),
}
