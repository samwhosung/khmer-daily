import * as K from '../../art/kit.mjs'
import * as Q from '../../art/poses.mjs'
const { bean, bubble, thing, arm, ask, cross, cal, arrow, drop, tick, swirl, zzz, heart, stopHand, sompeah, thumb, group, path, dot, txt, I, Y, P, S, T } = K
const rect = (x, y, w, h, q, f = S) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"/>`
const ring = (x, y, q, f = P) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}"/>`
// A name tag with a squiggle for the name, on somebody's chest
const tagged = (b) => bean(b) + rect(b.x - 12.5, b.y - 21, 25, 16, 3.5, P) + path(`M${b.x - 7.5} ${b.y - 12}q2.5-5 5 0t5 0t5 0`, { w: 4 })
// A sheet of writing, middle at x, top at y
const page = (x, y) => rect(x - 14, y, 28, 33, 4) + path(`M${x - 6} ${y + 9}H${x + 6}M${x - 6} ${y + 17}H${x + 6}M${x - 6} ${y + 25}H${x + 1}`, { w: 4 })
// A shop with its price written on the front
const shop = (x, s) => rect(x - 14, 26, 28, 26, 2, P) + path(`M${x - 11} 14H${x + 11}L${x + 15} 27Q${x + 10} 33 ${x + 5} 27Q${x} 33 ${x - 5} 27Q${x - 10} 33 ${x - 15} 27Z`, { f: S, w: 4.5 }) + txt(s, x, 47, 15.5)
// The torn-off page for "last year", as in Khmer Daily's last-year
const lastYear = (x, y, k, rot) => group(x, y, k, rot, path('M-47-29L-35-40L-23-30L-11-40L0-30L11-40L23-30L35-40L47-29V29Q47 39 37 39H-37Q-47 39-47 29Z', { f: Y, w: 5 / k }) + txt('−365', 0, 12, 32, P))
const twin = (x) => path(`M${x - 13} 19V43M${x + 13} 31V43`, { w: 4.5 }) + rect(x - 13, 31, 26, 7, 1) + rect(x - 9, 24, 10, 7, 3, P)
// A backpack on the back of somebody who stands left of it
const pack = (x, d = 1) => path(`M${x - 6 * d} 74V68H${x + 4 * d}V74`) + rect(x - 11, 74, 22, 36, 9) + path(`M${x + 2 * d} 94H${x + 11 * d}`)
export default {
  'en-office-paid-with-my-own-money': () => bean('vendor', 91, 113, { w: 33, h: 50, dir: -1, eyes: 'happy', ey: .72, md: .15 }) + bean('you', 26, 113, { w: 40, h: 48, mouth: 'smile' }) + rect(45, 82, 31, 20, 3) + ring(60.5, 92, 4) + arm('M36 101Q42 104 47 98', 1) + arm('M79 101H74')
    + bubble(6, 5, 72, 52, 26, 26, 62, 1) + rect(17, 14, 50, 34, 7) + path('M69 25H59Q53 25 53 31T59 37H69Z', { f: P }) + bean('you', 35, 44.5, { w: 23, h: 26 }),
  'en-office-permission-to-go-there': () => bean('friend', 29, 113, { w: 44, h: 52, mouth: 'open', ey: .8, md: .17 }) + bean('you', 80, 113, { w: 42, h: 54, dir: -1, eyes: 'wide', lookY: 3, mouth: 'wave', ey: .8, md: .18 })
    + bubble(6, 5, 86, 42, 24, 24, 50) + rect(19, 13, 26, 26, 4, P) + path('M26 20H38M26 27H29', { w: 4 }) + ring(38, 33, 6.5) + ask(69, 40, 38, I)
    + rect(103, 86, 11, 27, 3) + rect(6, 95, 104, 12, 4, P) + path('M19 95L14 107H27L32 95ZM46 95L41 107H54L59 95ZM73 95L68 107H81L86 95Z', { f: I, w: 1 }),
  'en-office-made-lunch-for-us': () => bean('mom', 23, 113, { w: 34, h: 46, eyes: 'happy', mouth: 'grin' }) + bean('you', 101, 113, { w: 26, h: 44, dir: -1, eyes: 'happy', mouth: 'grin' })
    + thing('fish', 63, 87, .66) + path('M38 102H84') + bubble(6, 5, 108, 47, 98, 98, 65, 1)
    + path('M15 29Q12 20 20 20Q24 12 31 17Q41 17 39 29', { f: P }) + path('M11 29H43Q42 44 31 44H23Q12 44 11 29Z', { f: S }) + arrow(50, 29, 59, 29, 0, Y, 5.5) + bean('you', 73, 43, { w: 20, h: 28 }) + bean('friend', 97, 43, { w: 19, h: 26, dir: -1 }),
  'en-office-cash-for-the-trip': () => pack(18, -1) + bean('you', 39, 113, { w: 40, h: 48, halo: 8, eyes: 'wide' }) + bean('boss', 95, 113, { w: 38, h: 48, dir: -1, mouth: 'small', ey: .76 })
    + arm('M52 97Q63 99 68 90', 1) + bubble(6, 6, 108, 46, 38, 38, 62, 1) + rect(14, 20, 26, 19, 3) + ring(27, 29.5, 4) + arrow(46, 29.5, 54, 29.5, 0, Y, 5) + thing('bus', 74, 29, .56) + ask(100, 40, 30),
  'en-office-go-around-say-names': () => tagged({ who: 'friend', x: 60, y: 61, w: 40, h: 46, mouth: 'open', ey: .83, md: .16 }) + tagged({ who: 'pal', x: 27, y: 113, w: 40, h: 49, ey: .83, md: .16 }) + tagged({ who: 'you', x: 93, y: 113, w: 40, h: 49, dir: -1, eyes: 'wide', mouth: 'small', ey: .81, md: .18 })
    + arrow(88, 26, 101, 53, 7, I) + arrow(67, 101, 54, 101, 0, I) + arrow(19, 53, 32, 26, 7, I),
  'en-office-stuck-in-the-mud': () => bean('you', 21, 111, { w: 36, h: 56, lean: 9, gx: 0, eyes: 'squeeze', mouth: 'flat' }) + group(80, 69, 1, -7, thing('car', 0, 0, 1.18)) + arm('M34 89Q40 90 48 84', 1)
    + path('M6 98Q14 90 24 96Q34 102 44 92Q52 86 62 92Q74 98 86 90Q100 86 114 93V113H6Z', { f: T }) + path('M20 106H34M52 105H80M95 104H104', { w: 4.5 })
    + dot(48, 44, 4.5) + dot(35, 30, 5) + dot(17, 41, 4) + dot(22, 16, 4) + dot(50, 20, 4),
  'en-office-not-everyone-can-read': () => [['vendor', 27, { eyes: 'happy', md: .13 }], ['mom', 66, { eyes: 'wide', lookY: 2, mouth: 'wave', md: .16 }]].map(([w, x, o]) => bean(w, x, 113, { w: 32, h: 64, ey: .76, ...o }) + page(x + 1, 79)).join('') + tick(27, 17, .9) + swirl(67, 18, 1.2)
    + bean('you', 100, 113, { w: 29, h: 47, dir: -1 }),
  'en-office-have-to-drink-this': () => bean('you', 25, 113, { w: 38, h: 56, eyes: 'happy', mouth: 'grin' }) + bean('friend', 86, 113, { w: 36, h: 45, dir: -1, lean: 9, eyes: 'wide', mouth: 'wave' }) + drop(112, 76, true)
    + path('M49 76H67L65 103H51Z', { f: P }) + path('M50 82H66.500L65 103H51Z', { f: S }) + arm('M38 97Q45 100 52 94', 1)
    + bubble(42, 5, 72, 46, 90, 90, 60) + thing('shot', 63, 28, .62) + ask(97, 42, 38, I),
  'en-office-left-in-the-budget': () => bean('boss', 19, 113, { w: 26, h: 47, eyes: 'wide', lookY: 2, mouth: 'open', ey: .76 }) + bean('you', 102, 113, { w: 24, h: 46, dir: -1, brow: 'sorry', ey: .62, mouth: 'flat' })
    + rect(38, 21, 47, 92, 11, P) + rect(41, 9, 41, 12, 4) + path('M48 38H76', { dash: '2 9' }) + [[50, 99], [73, 99]].map(([x, y]) => ring(x, y, 10, S) + txt('$', x, y + 5.5, 16)).join('') + ask(20, 53, 46, I),
  'en-office-rather-not-answer': () => bean('mom', 100, 113, { w: 28, h: 50, dir: -1, eyes: 'shut', mouth: 'sad', ey: .62 }) + bean('you', 69.5, 113, { w: 30, h: 54, dir: -1, brow: 'sorry', ey: .66, mouth: 'flat' })
    + bubble(6, 13, 34, 62, 18, 8, 92) + ask(21.5, 55, 40, I) + arm('M60 100Q49 102 46 92', 1) + group(45, 75, 1, 0, '<g transform="scale(-1 1)">' + stopHand(0, 0, .85, 1) + '</g>'),
  'en-office-mind-sharing-a-room': () => bean('you', 24, 113, { w: 36, h: 46, brow: 'sorry', ey: .62 }) + bean('friend', 65, 113, { w: 31, h: 42, eyes: 'wide', look: 2.5, lookY: 0, mouth: 'small' }) + bean('pal', 99, 113, { w: 31, h: 42, dir: -1, eyes: 'wide', look: 2.5, lookY: 0, mouth: 'small' })
    + bubble(6, 5, 108, 48, 24, 24, 62, 1) + group(5, 3, .9, 0, rect(13, 11, 72, 36, 2, P) + twin(31) + twin(67)) + ask(98, 41, 34),
  'en-office-ok-with-recording': () => bean('friend', 23, 113, { w: 34, h: 42, mouth: 'open' }) + bean('you', 101, 113, { w: 27, h: 44, dir: -1, eyes: 'wide', mouth: 'small' }) + thing('videocam', 64, 91, .72) + dot(58, 91, 6)
    + bubble(6, 6, 108, 47, 23, 23, 60) + bean('mom', 28, 47, { w: 26, h: 29 }) + thumb(60, 30, .85) + ask(93, 44, 40, I),
  'en-office-quotes-three-shops': () => bean('boss', 30, 113, { w: 42, h: 44, mouth: 'open', ey: .76 }) + bean('you', 90, 113, { w: 44, h: 44, dir: -1, eyes: 'wide', lookY: -2, mouth: 'smile' })
    + bubble(5, 6, 110, 52, 30, 30, 65) + group(4.5, 2.5, .92, 0, shop(24.5, '$5') + shop(60, '$6') + shop(95.5, '$4')),
  'en-office-asking-when-back': () => bean('you', 24, 113, { w: 35, h: 46, mouth: 'open' }) + pack(102) + bean('friend', 84, 113, { w: 33, h: 42, dir: -1, halo: 8 }) + arrow(62, 100, 48, 100)
    + bubble(6, 5, 108, 50, 25, 25, 64, 1) + bean('mom', 32, 49, { w: 28, h: 30, mouth: 'open' }) + cal('?', 80, 28, .38, 60),
  'en-office-go-back-one-slide': () => rect(67, 13, 30, 36, 4) + rect(80, 7, 34, 48, 4, P) + path('M88 46H106') + path('M90 43V34M97 43V18M104 43V27', { w: 6 }) + path('M74 22V40', { w: 4 }) + bean('friend', 28, 113, { w: 44, h: 44, mouth: 'open' }) + bean('you', 90, 113, { w: 44, h: 48, dir: -1, eyes: 'wide', lookY: -2, mouth: 'small' })
    + bubble(6, 6, 54, 43, 28, 28, 58) + arrow(34, 28, 15, 28, 0, I, 7) + txt('1', 47, 39, 32),
  'en-office-chart-last-years-results': () => path('M62 88L56 113M100 88L106 113') + rect(42, 11, 72, 78, 6, P) + [[58, 22], [77, 48], [96, 34]].map(([x, h]) => rect(x - 6, 79 - h, 12, h, 1)).join('')
    + lastYear(37, 32, .6, -9) + bean('you', 26, 113, { w: 40, h: 50, eyes: 'happy', mouth: 'grin' }) + arm('M38 95Q48 95 52 87', 1),
  'en-office-thats-all-from-me': () => bean('you', 29, 113, { w: 42, h: 46, lean: 8, eyes: 'shut', mouth: 'smile' }) + path('M65 82V113M56 113H74') + path('M60 72H70L68 85H62Z', { f: P }) + ring(65, 67, 7.5) + thing('clap', 95, 92, .68)
    + bubble(6, 5, 108, 47, 30, 30, 61, 1) + path('M19 18H62M19 29H62M19 40H42', { s: Y }) + tick(88, 30, 1.25, Y, 8),
  'en-office-thank-you-for-visiting': () => thing('school', 35, 35, 1) + bean('you', 34, 113, { w: 54, h: 56, halo: 9, eyes: 'happy', ey: .82, md: .15 }) + sompeah(36, 100, .95) + arm('M95 96Q112 97 110 76') + bean('any', 88, 113, { w: 34, h: 50, dir: -1, mouth: 'grin' }) + thing('hat', 88, 56, .68) + heart(88, 21, 13),
  'en-office-following-up-email': () => bean('any', 86, 113, { w: 48, h: 80, dir: -1, eyes: 'shut', mouth: 'small', ey: .8, md: .13 }) + zzz(90, 21) + rect(57, 68, 57, 45, 5, P) + path('M61 73L80 90Q85.500 94 91 90L110 73')
    + path('M114 84Q101 89 100 98Q92 99 87 113M114 98L93 113', { w: 3.5 }) + bean('you', 24, 113, { w: 35, h: 46, eyes: 'wide', lookY: 0 }) + arm('M35 97H53', 1) + bubble(6, 6, 42, 46, 24, 24, 63, 1) + ask(27, 43, 38),
  'en-office-cant-promise-anything': () => bean('friend', 21, 113, { w: 29, h: 33, mouth: 'sad' }) + bean('you', 52, 113, { w: 28, h: 33 }) + arrow(69, 99, 80, 99, 0, Y, 5) + bean('mom', 101, 113, { w: 26, h: 33, dir: -1, eyes: 'wide', mouth: 'small' }) + bubble(5, 5, 110, 65, 22, 22, 76) + thing('contract', 40, 37.5, .9) + cross(88, 37, 1.35, I, 8.5),
  'en-office-changed-since-last-year': () => group(32, 34, 1, -4, rect(-24, -27, 48, 53, 4, P) + path('M-12 7L-10-6H9L12 7Z', { f: P, w: 4.5 }) + path('M1 5V1', { w: 7 }) + path('M-16-6L-3-19L16-10Z', { f: S, w: 4.5 }) + txt('−365', -.5, 21.5, 14.5)) + thing('school', 87, 35, .88)
    + bean('friend', 24, 113, { w: 34, h: 38, mouth: 'open' }) + path('M58 71H69Q77 71 77 79V98Q77 106 69 106H58Q51 106 50.500 100L44 96L50 91V79Q50 71 58 71Z', { f: P }) + ask(63.5, 99.5, 30, I) + bean('you', 98, 113, { w: 32, h: 42, dir: -1, eyes: 'happy', mouth: 'grin' }),
  'en-office-biggest-challenge': () => ring(85, 39, 30) + path('M73 25L81 31M93 49L100 45M79 53L83 57', { w: 4.5 }) + path('M6 113H42L114 68V113Z', { f: P }) + bean('you', 57, 102, { w: 34, h: 42, lean: 14, eyes: 'squeeze', mouth: 'flat' })
    + bean('friend', 21, 113, { w: 32, h: 42 }) + bubble(6, 6, 38, 41, 20, 20, 60) + ask(25, 40, 36, I) + drop(49, 50),
  'en-office-wont-use-her-name': () => bean('friend', 20, 113, { w: 28, h: 38, mouth: 'open', ey: .76, md: .18 }) + bean('you', 53, 113, { w: 28, h: 40, mouth: 'small' }) + arrow(72, 97, 84, 97, 0, Y, 5) + bean('mom', 102, 113, { w: 24, h: 42, dir: -1, brow: 'sorry', ey: .66, mouth: 'small', md: .15 })
    + bubble(6, 5, 108, 52, 20, 20, 64) + rect(15, 13, 61, 36, 5, P) + bean('mom', 31, 45, { w: 21, h: 23, face: false }) + dot(28.5, 31, 2) + dot(35.5, 31, 2) + path('M50 35q3-9 6 0t6 0t6 0') + cross(94, 31, 1, I, 7),
}
