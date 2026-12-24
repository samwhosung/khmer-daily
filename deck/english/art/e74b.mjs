import * as K from '../../art/kit.mjs'
import * as Q from '../../art/poses.mjs'
const { bean, bubble, thing, arm, ask, burst, music, spark, heart, drop, arrow, thumb, stopHand, group, path, dot, txt, I, Y, P, S, T } = K
const rect = (x, y, w, h, q, f = S, sw = 5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}" stroke-width="${sw}"/>`
const ring = (x, y, q, f = P, sw = 5) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}" stroke-width="${sw}"/>`
const flip = (x, s) => `<g transform="translate(${2 * x} 0) scale(-1 1)">${s}</g>`
// A film clapperboard with a ghost on its slate, 60 wide like thing('clapper')
const spooky = (x, y, k) => group(x, y, k, 0, `<g stroke-width="${5 / k}">` + path('M-27-4H27V25Q27 29 23 29H-23Q-27 29-27 25Z', { f: S }) + path('M-27-4L-29-14L23-28L26-18Z', { f: P }) + '</g>' + path('M-20-16L-12-18L-6-10L-14-8ZM-4-20L4-22L10-14L2-12ZM12-25L20-27L26-18L18-16Z', { f: I, s: 'none' })
  + path('M-10 24V11Q-10 1 0 1T10 11V24L5 20L0 24L-5 20Z', { f: P, w: 3.6 }) + dot(-3.5, 10, 1.9) + dot(3.5, 10, 1.9) + dot(0, 15.5, 2))
const sword = (x, y, a, k = 1) => group(x, y, k, a, path('M-4 10V-18L0-25L4-18V10Z', { f: P, w: 4 }) + path('M-10 11H10M0 12V22', { w: 5.5 }))

export default {
  'en-nice-try': () => path('M75 18V56M94 18V56M62 29H108M62 43H108', { w: 2 }) + path('M58 60V11H111V60', { w: 7 }) + thing('football', 25, 32, .68) + path('M47 32H49M45 20l4-4M45 44l4 4', { w: 4.5 })
    + bean('friend', 95, 111, { w: 36, h: 42, dir: -1, lean: -7, ey: .56, md: .22, brow: 'sorry', mouth: 'sad' }) + bean('you', 27, 113, { w: 42, h: 52, eyes: 'happy', mouth: 'smile' }) + arm('M40 100Q52 108 57 98', 1) + thumb(56, 84, .82, 1),
  'en-how-did-the-game-go': () => bubble(6, 6, 108, 51, 26, 26, 63) + thumb(27, 31, .95) + ask(60, 48, 46, I) + thumb(94, 32, .95, 0, 1)
    + bean('friend', 26, 113, { w: 36, h: 36, mouth: 'open' }) + bean('you', 70, 113, { w: 42, h: 48, dir: -1, ey: .58, md: .22, mouth: 'small', front: path('M54 75H84', { s: P, w: 5.5 }) }) + thing('football', 99, 98, .56) + drop(98, 71, 1),
  'en-we-lost-two-to-one': () => rect(6, 6, 108, 50, 10, S, 6) + txt('1', 24, 47, 45, Y) + thing('football', 59, 31, .58) + txt('2', 95, 47, 45)
    + bean('you', 32, 113, { w: 52, h: 42, ey: .56, md: .24, brow: 'sorry', mouth: 'sad', tear: 1 }) + bean('friend', 90, 113, { w: 34, h: 42, dir: -1, eyes: 'happy', mouth: 'grin' }) + arm('M76 98Q66 92 68 74M104 98Q114 92 112 74'),
  'en-let-me-finish-this-game': () => bubble(7, 7, 62, 50, 30, 28, 62, 1) + thing('gamepad', 38, 25, .62) + rect(17, 42, 42, 8, 4, P, 4) + path('M20 46H47', { s: Y, w: 5 })
    + bean('friend', 95, 113, { w: 36, h: 66, dir: -1, ey: .8, md: .17, eyes: 'wide', look: 0, lookY: -3, mouth: 'flat' }) + thing('rice', 95, 88, .68)
    + bean('you', 27, 113, { w: 42, h: 48, eyes: 'wide', lookY: 3, look: 0, ey: .74, md: .22, mouth: 'small' }) + rect(12, 97, 31, 16, 4, S) + dot(36, 105, 2) + arm('M46 98Q53 102 57 94', 1) + stopHand(56, 82, .7, 1),
  'en-go-for-a-ride': () => path('M79 46a15 15 0 0 1 30 0ZM94 21V15M79 27L75 23M109 27L113 23', { f: S }) + path('M74 46H114') + bean('friend', 35, 68, { w: 34, h: 42, ey: .76, md: .16, gx: -.08, mouth: 'grin' }) + thing('moto', 43, 81, 1.2) + arm('M39 60Q50 63 57 51') + ask(13, 35, 36, I)
    + bean('you', 99, 113, { w: 30, h: 46, dir: -1, eyes: 'happy', mouth: 'grin' }),
  'en-who-sings-this': () => bubble(6, 6, 108, 57, 34, 30, 70, 1) + path('M36 12C48 12 52 22 51 32C50 42 53 57 36 57S19 46 19 34S26 12 36 12Z', { dash: '5 7', w: 4.5 }) + ask(36, 47, 34) + thing('mic', 82, 35, .74)
    + bean('you', 27, 113, { w: 42, h: 40, lean: 6, eyes: 'wide', lookY: -2.5, mouth: 'small' }) + thing('speaker', 93, 92, .74) + music(60, 92, .75),
  'en-turn-it-up': () => rect(66, 7, 47, 106, 8, S) + ring(89.5, 34, 16) + dot(89.5, 34, 6) + ring(89.5, 92, 12) + path('M90 92L97 85', { w: 4.5 }) + path('M58 26Q53 34 58 42M44 17Q34 34 44 51M28 8Q12 34 28 60', {})
    + bean('you', 29, 113, { w: 44, h: 43, eyes: 'happy', mouth: 'grin' }) + arm('M44 100Q60 110 80 97', 1) + arrow(77, 69, 104, 71, 6, Y, 5.5),
  'en-play-an-instrument': () => bubble(7, 7, 106, 44, 28, 25, 59) + thing('guitar', 29, 30, .56) + thing('drum', 65, 29, .6) + ask(96, 43, 40, I) + bean('friend', 21, 113, { w: 31, h: 42, mouth: 'open' })
    + bean('you', 97, 113, { w: 34, h: 54, dir: -1, eyes: 'shut', mouth: 'grin' }) + path('M53 95V89H67V95', { f: P }) + path('M43 113Q44 95 54 95H66Q76 95 77 113Z', { f: S }) + path('M80 80L62 66M80 99L62 82', { w: 4.5 }) + arm('M86 92L79 80M88 104L79 98', 1),
  'en-want-to-dance': () => thing('discoball', 62, 30, .8) + path('M38 98V113H45M26 94L14 108L6 103') + arm('M20 82Q8 80 8 66') + bean('friend', 34, 101, { w: 36, h: 45, lean: -12, eyes: 'happy', mouth: 'grin' }) + ask(16, 38, 36, I) + arm('M46 86Q54 90 62 84L70 79M62 84L72 86') + Q.stool('you', 97, 113, { w: 34, h: 44, dir: -1, eyes: 'wide', mouth: 'open' }),
  'en-just-copy-me': () => { const legs = (x, you) => arm(`M${x + 4} 94V113H${x + 12}M${x - 8} 92L${x - 20} 100L${x - 26} 92`, you)
    return arrow(38, 21, 82, 21, 9) + legs(33, 1) + arm('M22 72Q10 66 13 46M46 74L60 68', 1) + bean('you', 33, 99, { w: 33, h: 58, eyes: 'happy', mouth: 'smile' })
      + legs(88) + arm('M76 76Q65 72 68 54M100 76L114 67') + bean('friend', 88, 99, { w: 36, h: 52, lean: 5, dir: -1, eyes: 'wide', look: 2.5, lookY: 0, mouth: 'wave' }) },
  'en-whats-it-about': () => bubble(6, 6, 108, 50, 24, 22, 64, 1) + heart(27, 32, 15) + sword(60, 32, 42, 1.05) + ask(94, 48, 46) + bean('you', 21, 113, { w: 32, h: 43, eyes: 'odd', mouth: 'open' })
    + bean('friend', 97, 113, { w: 33, h: 44, dir: -1, eyes: 'happy', mouth: 'grin' }) + thing('clapper', 61, 92, .74),
  'en-is-it-scary': () => bean('friend', 84, 113, { w: 48, h: 90, dir: -1, ey: .83, md: .12, eyes: 'happy', mouth: 'grin' }) + spooky(84, 84, 1.04) + bean('you', 25, 113, { w: 40, h: 52, eyes: 'wide', mouth: 'none' }) + thing('pillow', 25, 101, .66) + ask(24, 50, 44),
  'en-english-subtitles': () => rect(6, 6, 108, 65, 8, S, 6) + bean('bro', 42, 40, { w: 27, h: 23, mouth: 'open' }) + path('M66 21q4 6 0 12M75 17q7 10 0 20', { w: 4.5 })
    + `<rect x="13" y="43" width="94" height="22" rx="5" fill="${P}" stroke="none"/>` + path('M20 54H30M41 54H47', { w: 5 }) + ring(65, 54, 8.5, P, 3.5) + path('M56.5 54H73.5M65 45.5Q57 54 65 62.5Q73 54 65 45.5', { w: 2.5 }) + ask(90, 63, 26, I)
    + bean('friend', 32, 113, { w: 40, h: 30, eyes: 'wide', lookY: -3, mouth: 'open', ey: .68, md: .3 }) + bean('you', 88, 113, { w: 40, h: 30, dir: -1, eyes: 'wide', lookY: -3, mouth: 'small', ey: .68, md: .3 }),
  'en-look-great-in-this-one': () => bean('friend', 23, 113, { w: 36, h: 52, eyes: 'happy', mouth: 'grin' }) + thumb(20, 32, .92) + group(66, 44, 1, 4, rect(-22, -36, 44, 72, 8, S) + bean('you', 0, 29, { w: 30, h: 42, mouth: 'grin', eyes: 'happy' }) + spark(-10, -21, 8) + spark(12, -20, 6)) + arm('M36 98Q50 100 52 82') + bean('you', 90, 113, { w: 46, h: 42, dir: -1, blush: 1, halo: 9, gx: 0, mouth: 'smile' }),
  'en-my-eyes-are-closed': () => rect(6, 6, 108, 60, 6, P, 6) + bean('friend', 36, 63, { w: 38, h: 42, eyes: 'wide', mouth: 'grin' }) + bean('you', 84, 63, { w: 38, h: 44, dir: -1, eyes: 'shut', mouth: 'wave' })
    + arm('M36 108Q18 106 34 90M84 108Q104 106 86 90', 1) + bean('you', 60, 113, { w: 52, h: 40, eyes: 'none', mouth: 'open', md: .4 }) + ring(52, 88, 9.5, P, 0) + ring(74, 88, 9.5, P, 0) + dot(53, 85, 4) + dot(73, 85, 4),
  'en-learning-to-swim': () => bean('bro', 95, 109, { w: 36, h: 66, dir: -1, ey: .8, md: .15, eyes: 'happy', mouth: 'grin' }) + bean('you', 34, 108, { w: 42, h: 76, lean: 8, ey: .79, md: .17, mouth: 'small', behind: thing('swimring', 34, 78, 1), front: path('M15 48H52', { w: 5 }) + ring(28, 48, 7.5, P, 4) + ring(45, 48, 7.5, P, 4) + dot(29, 48, 3) + dot(46, 48, 3) + thing('swimringfront', 34, 78, 1) })
    + arm('M88 80Q80 90 72 78') + arm('M52 78Q62 82 72 76', 1) + path('M7 97H113V113H7Z', { f: P, s: 'none' }) + path('M7 98q9-8 18 0t18 0t18 0t18 0t18 0t16 0M25 111q9-8 18 0t18 0t18 0t18 0') + drop(9, 53, 1) + drop(18, 33, 1),
  'en-ill-catch-up': () => path('M78 45L72 58H65M90 45L100 53L106 47') + bean('friend', 86, 48, { w: 32, h: 36, mouth: 'grin', ey: .56, md: .2 }) + bean('you', 25, 113, { w: 38, h: 54, eyes: 'happy', mouth: 'grin' })
    + thing('shoes', 71, 97, .8) + arm('M38 88Q48 78 52 70M9 90Q4 74 13 60', 1) + thumb(19, 44, .8, 1) + path('M69 91Q61 84 53 69M74 94Q80 78 87 85T97 84', { w: 4 }) + dot(101, 111, 3.5, Y) + dot(108, 102, 3.5, Y) + arrow(111, 91, 106, 67, 2),
  'en-can-i-pet-him': () => arm('M100 88Q115 88 112 72', 1) + bean('you', 88, 113, { w: 40, h: 82, dir: -1, ey: .8, md: .16 }) + thing('dog', 62, 87, .9) + path('M51 84Q61 90 72 82') + path('M73 83Q92 96 111 74', { w: 4 })
    + arm('M31 86Q34 52 52 50') + bean('friend', 19, 113, { w: 28, h: 52, mouth: 'grin', eyes: 'wide' }) + ask(24, 46, 44, I),
}
