import * as K from '../kit.mjs'
import * as Q from '../poses.mjs'
const { bean, bubble, thing, arm, ask, badge, path, dot, drop, group, music, arrow, clock, I, Y, P, S, r } = K
const flip = (x, s) => `<g transform="translate(${2 * x} 0) scale(-1 1)">${s}</g>`
const rect = (x, y, w, h, q = 3, f = P, e = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"${e}/>`
// a shower head with curls of steam coming down instead of water, 44 x 46 round (x, y)
const hot = (x, y, k = 1) => group(x, y, k, 0, path('M19 20V-8C19-24-3-24-3-13V-9', { w: 7 }) + path('M-20 1C-20-13 14-13 14 1Z', { f: S }) + path('M-14 9q-5 4 0 7t0 6M-3 9q-5 4 0 7t0 6M8 9q-5 4 0 7t0 6', { w: 4 }))
// a monk's calm face stays open at small sizes: thin closed eyes, no mouth
const monk = (x, y, w, h) => { const e = r(y - h * .77), g = w * .2, c = x + w * .04; return bean('monk', x, y, { w, h, face: false }) + path([-g, g].map((u) => `M${r(c + u - 3)} ${e}q3 4 6 0`).join('') + `M${r(c - 3)} ${r(y - h * .62)}h6`, { w: 3.2 }) }
const mom = (x, w, h, o) => ({ who: 'mom', x, y: 113, w, h, dir: -1, ...o })
// an open hand held up: wait, no need. (x, y) is the palm
const halt = (x, y) => path(`M${x} ${y}l-9-7M${x} ${y}l-4.5-13M${x} ${y}l1.5-14.500M${x} ${y}l7-12M${x} ${y}l10-3`, { w: 4.5 }) + dot(x, y - 1, 5.5)
const lidpot = (x) => path(`M${x} 71V76`, { w: 7 }) + path(`M${x - 14} 90H${x + 14}V106Q${x + 14} 113 ${x + 7} 113H${x - 7}Q${x - 14} 113 ${x - 14} 106Z`, { f: S }) + path(`M${x - 14} 90C${x - 12} 73 ${x + 12} 73 ${x + 14} 90Z`, { f: P })
// a sarong with a patterned hem: (x, y) is the middle of the waist
const sarong = (x, y, a, b, h) => path(`M${x - a} ${y}Q${x} ${y + 5} ${x + a} ${y}L${x + b} ${y + h}H${x - b}Z`, { f: S }) + path(`M${x + a * .5} ${y + 2}L${x + a * .2} ${y + h - 10}M${x - b + 1} ${y + h - 10}H${x + b - 1}`, { w: 4 }) + path(`M${x - b + 3} ${y + h - 2}` + `l${r((b - 3) / 3)}-6 ${r((b - 3) / 3)} 6`.repeat(3), { w: 3 })

// a fried egg that stays an egg when it's small: soft white, big yolk
const egg = (x, y) => path(`M${x - 17} ${y + 2}C${x - 19} ${y - 13} ${x - 6} ${y - 18} ${x + 3} ${y - 15}C${x + 15} ${y - 17} ${x + 21} ${y - 6} ${x + 17} ${y + 3}C${x + 18} ${y + 14} ${x + 5} ${y + 18} ${x - 3} ${y + 14}C${x - 12} ${y + 17} ${x - 18} ${y + 11} ${x - 17} ${y + 2}Z`, { f: P }) + `<circle cx="${x + 1}" cy="${y - 1}" r="7.500" fill="${S}" stroke-width="4"/>`
// fingers in both ears: loops outside his body
const earsShut = (a, z, y) => path(`M${a + 5} ${y + 22}Q${a - 17} ${y + 19} ${a + 1} ${y}M${z - 5} ${y + 22}Q${z + 17} ${y + 19} ${z - 1} ${y}`, { s: Y, w: 6.5 })

export default {
  'room-has-hot-water-q': () => bubble(7, 5, 106, 52, 60, 60, 64, 1) + thing('bed', 29, 32, .56) + hot(70, 29, .78) + ask(100, 44, 34)
    + bean('you', 60, 113, { w: 52, h: 46, ey: .84, md: .24, eyes: 'happy', mouth: 'wave' }) + path('M68 98L71 113H86L81 96Z', { f: S }) + path('M71 106L83 105', { w: 4 }) + path('M34 91Q60 100 86 91V101Q60 110 34 101Z', { f: S }) + path('M47 96V104M60 98V106M73 96V104', { w: 4 }) + path('M22 74q-5 5 0 9t0 9M98 74q5 5 0 9t0 9', { w: 5 }),
  'anywhere-fun-around-here-q': () => ask(24, 47, 52) + bean('you', 28, 113, { w: 44, h: 54, eyes: 'happy', mouth: 'grin' }) + path('M84 113C68 88 54 76 54 55A30 30 0 0 1 114 55C114 76 100 88 84 113Z', { f: S, w: 6 }) + `<circle cx="84" cy="54" r="18.500" fill="${P}"/>` + path('M73 51q4-6 8 0M87 51q4-6 8 0', { w: 4.5 }) + `<path d="M75 57H93Q92 69 84 69T75 57Z" fill="${I}" stroke="none"/>` + path('M84 6V15M58 13L63 20M110 13L105 20'),
  'only-fan-rooms-left': () => rect(6, 6, 108, 14, 4, S) + path('M20 20V29Q20 37 28 34M46 20V29Q46 37 54 34M73 20V29') + path('M73 40V74M73 61H63M73 72H62', { w: 6 }) + `<circle cx="73" cy="37" r="8.500" fill="${S}"/>` + path('M80 41L88 47') + `<circle cx="99" cy="55" r="15" fill="${S}"/>`
    + [0, 120, 240].map((a) => `<path transform="translate(99 55) rotate(${a})" d="M0 0C-6-3-9-7-7-10C-3-13 4-13 6-10C7-7 1-6 0 0Z" fill="${I}" stroke="none"/>`).join('')
    + bean('mom', 27, 113, { w: 40, h: 55, brow: 'sorry', ey: .62 }) + arm('M42 92L55 82') + bean('you', 91, 113, { w: 44, h: 33, dir: -1, eyes: 'wide', lookY: -2, mouth: 'sad', md: .38 }) + drop(61, 100),
  'leaving-today-or-staying-longer-q': () => bubble(7, 5, 106, 50, 44, 44, 64) + path('M14 23H19M12 33H17', { w: 4.5 }) + thing('suitcase', 35, 30, .62, 8) + ask(61, 42, 34, I) + thing('moon', 90, 29, .56) + badge('+', 100, 40, 8.5)
    + bean('mom', 32, 113, { w: 40, h: 41, mouth: 'open' }) + bean('you', 86, 113, { w: 46, h: 48, dir: -1, eyes: 'shut', ey: .74, md: .22, mouth: 'yell' }),
  'can-i-check-out-late-q': () => bubble(7, 5, 106, 50, 32, 30, 60, 1) + clock(14, 0, 40, 30, 20) + badge('+', 59, 44, 9) + ask(88, 46, 46)
    + bean('you', 29, 113, { w: 46, h: 48, brow: 'sorry', gx: .01, ey: .66, md: .2 }) + thing('key', 53, 92, .7, -6) + arm('M12 100Q28 116 46 104', 1) + bean(mom(98, 32, 41)) + arm('M89 102Q82 111 75 107'),
  'i-already-booked-online': () => path('M60 24Q79 7 98 24M69 34Q79 25 89 34') + dot(79, 42, 4) + bean('you', 25, 113, { w: 40, h: 66, eyes: 'happy', mouth: 'smile' })
    + rect(49, 52, 60, 45, 5, S) + thing('bed', 76, 77, .68, 0, P) + badge('yes', 101, 59, 13) + path('M48 97H110L114 113H42Z', { f: P }) + path('M70 105H88', { w: 4.5 }),
  'does-that-room-come-with-breakfast-q': () => bubble(7, 5, 106, 52, 45, 45, 63, 1) + thing('bed', 30, 32, .62) + path('M60 26V37M54.5 31.5H65.5', { s: Y, w: 4.5 }) + egg(89, 31)
    + bean('you', 46, 113, { w: 50, h: 46, eyes: 'happy', mouth: 'grin', ey: .74, md: .2 }) + path('M7 72V79Q7 85 13 85T19 79V72M13 72V112', { w: 5 }) + arm('M26 101Q20 104 14 101', 1) + ask(95, 111, 52),
  'you-can-pay-when-you-leave': () => bubble(7, 5, 106, 48, 32, 33, 60) + thing('suitcase', 30, 29, .64) + arrow(49, 29, 66, 29, 0, I) + thing('note', 90, 29, .6)
    + bean('mom', 25, 113, { w: 36, h: 42, eyes: 'happy', mouth: 'grin' }) + arm('M36 102Q50 112 56 96') + halt(57, 92) + bean('you', 95, 113, { w: 40, h: 50, dir: -1, eyes: 'wide', mouth: 'small', ey: .76, md: .18 }) + thing('note', 91, 101, .54, 6),
  'how-do-you-turn-on-the-hot-water-q': () => bubble(7, 5, 106, 52, 30, 28, 62, 1) + hot(42, 29, .88) + ask(86, 48, 48) + bean('you', 29, 113, { w: 40, h: 46, eyes: 'wide', mouth: 'wave', ey: .74, md: .3 }) + path('M7 80q-4 4 0 7t0 7M51 74q4 4 0 7', { w: 4.5 })
    + rect(62, 66, 52, 47, 5, S) + [73, 88, 103].map((x, i) => rect(x - 4.5, 76, 9, 27, 2, P, ' stroke-width="4"') + path(`M${x - 2.5} ${i === 1 ? 81 : 91}h5v7h-5Z`, { f: I, w: 3 })).join('') + arm('M42 101Q54 106 63 95', 1),
  'do-you-have-a-mosquito-net-q': () => bubble(7, 5, 106, 62, 32, 32, 73, 1) + path('M47 11V16M14 37V60M80 46V60') + path('M41 16H53C55 36 74 34 76 50H18C20 34 39 36 41 16Z', { f: P }) + path('M47 17L38 28L47 39L38 50L28 39M47 17L56 28L47 39L56 50L66 39', { w: 3 }) + rect(14, 46, 66, 8, 2, S) + ask(98, 54, 44)
    + bean('you', 34, 113, { w: 52, h: 36, eyes: 'none', mouth: 'wave', md: .42 }) + dot(28, 87, 6.5, P) + dot(46, 87, 6.5, P) + dot(32, 88, 3.2) + dot(43, 88, 3.2) + thing('mosquito', 84, 92, .78),
  'can-i-change-rooms-q': () => bubble(7, 5, 106, 50, 60, 60, 62, 1) + rect(14, 13, 25, 34, 2, S) + rect(63, 13, 25, 34, 2, S) + music(27, 27, .68) + dot(33.5, 40, 2.4) + arrow(45, 30, 57, 30, 0, Y, 6) + path('M76 20A7.500 7.500 0 1 0 83 31A8 8 0 0 1 76 20Z', { f: I, w: 2 }) + dot(82.5, 40, 2.4) + ask(100, 43, 34)
    + music(18, 76, .95) + music(104, 76, .95) + bean('you', 60, 113, { w: 46, h: 46, ey: .62, md: .26, eyes: 'squeeze', mouth: 'wave' }) + earsShut(38, 82, 85),
  'open-the-pots-and-look-q': () => path('M44 88H38M104 88H110') + path('M44 86H104V102Q104 113 93 113H55Q44 113 44 102Z', { f: S }) + group(76, 80, 1, -15, path('M-31 3Q-29-16 0-16T31 3Z', { f: P }) + path('M-6-21H6', { w: 7 })) + path('M92 55Q96 49 92 43M106 62Q110 56 106 50', { w: 4.5 }) + bean('you', 22, 113, { w: 36, h: 58, eyes: 'wide', look: 2, lookY: 1.5, gx: -.06 }) + arm('M34 84Q44 58 68 60', 1) + bubble(6, 6, 74, 38, 24, 24, 50, 1) + path('M12 25Q29 8 46 25Q29 42 12 25Z', { f: P }) + dot(29, 25, 7.5) + ask(62, 39, 32),
  'is-there-meat-in-this-soup-q': () => bubble(7, 5, 106, 56, 32, 30, 67, 1) + path('M15 35C15 48 24 55 33 55H53C62 55 71 48 71 35Z', { f: P }) + `<ellipse cx="43" cy="35" rx="28" ry="9" fill="${S}"/>` + path('M50 26L58 18', { w: 11 }) + `<circle cx="57" cy="15" r="3.500" fill="${P}" stroke-width="4"/><circle cx="61" cy="19" r="3.500" fill="${P}" stroke-width="4"/>` + path('M50 26L58 18', { s: P, w: 4 }) + path('M27 38C25 25 36 18 46 21C54 23 56 31 52 38Z', { f: P }) + path('M34 31Q36 27 40 27', { w: 4 }) + path('M17 36Q23 32 29 36T42 36T55 36T69 36Q66 44 43 44T17 36Z', { f: S, s: S, w: 1 }) + path('M27 36Q33 32 39 36T51 36T61 36', { w: 4 }) + path('M15 35C15 41 27 44 43 44S71 41 71 35') + ask(93, 50, 46)
    + bean('you', 25, 113, { w: 38, h: 42, eyes: 'odd', mouth: 'flat' }) + bean('vendor', 95, 113, { w: 28, h: 38, dir: -1 }) + thing('ladle', 67, 94, .64),
  'stir-fry-just-vegetables-q': () => bubble(7, 5, 106, 56, 34, 34, 67, 1) + thing('carrot', 35, 28, .58, 24) + path('M60 42C46 32 50 18 61 12C73 20 73 34 60 42ZM61 24V38', { f: S }) + path('M70 46L83 38', { w: 7 }) + path('M17 41H74L69 55H22Z', { f: S }) + ask(98, 50, 42)
    + bean('you', 32, 113, { w: 48, h: 42, mouth: 'smile' }) + thing('drumstick', 87, 91, .74) + badge('no', 99, 101, 12),
  'put-the-chili-on-the-side': () => bubble(7, 5, 106, 60, 32, 30, 71, 1) + path('M19 37q1-9 9-7q6-7 13 0q9-1 9 7', { f: P }) + path('M13 38H55C55 50 48 54 42 55V59H26V55C20 54 13 50 13 38Z', { f: S }) + path('M66 50H108Q105 59 95 59H79Q69 59 66 50Z', { f: P }) + thing('chili', 89, 35, .64) + arrow(35, 21, 64, 31, 8)
    + bean('you', 30, 113, { w: 46, h: 37, mouth: 'smile' }) + bean('vendor', 86, 113, { w: 40, h: 33, dir: -1, mouth: 'smile', ey: .6, md: .24 }),
  'water-in-this-bottle-q': () => ask(24, 45, 50) + bean('you', 25, 113, { w: 38, h: 56, mouth: 'open' }) + path('M80 71H112M108 71V113', { w: 6 }) + flip(86, thing('waterjug', 86, 37, 1)) + path('M55 73V83C50 86 48 90 48 95V108Q48 113 53 113H69Q74 113 74 108V95C74 90 72 86 67 83V73Z', { f: P }) + arm('M34 98Q44 108 54 102', 1),
  'eat-eggs-but-not-meat': () => bubble(7, 5, 106, 54, 30, 28, 65, 1) + thing('wholeegg', 33, 31, .66) + badge('yes', 46, 42, 10.5) + thing('drumstick', 83, 31, .64) + badge('no', 96, 42, 10.5)
    + bean('you', 28, 113, { w: 42, h: 44, mouth: 'grin' }) + bean('vendor', 95, 113, { w: 31, h: 38, dir: -1, ey: .6, md: .22, mouth: 'open' }) + arm('M87 104Q78 114 69 106') + thing('wholeegg', 66, 91, .54),
  'only-a-little-meat-in-it': () => bubble(7, 5, 106, 56, 30, 30, 64) + path('M16 27C16 47 30 53 40 54H80C90 53 104 47 104 27Z', { f: P }) + `<ellipse cx="60" cy="26" rx="44" ry="14" fill="${S}"/>` + group(61, 25, .68, 0, thing('drumstick', 0, 0, .55, 12, P))
    + bean('vendor', 32, 113, { w: 36, h: 35, ey: .6, md: .2, mouth: 'open' }) + arm('M46 102Q61 106 62 91M55 86Q62 95 69 86') + bean('you', 94, 113, { w: 40, h: 42, dir: -1, mouth: 'flat' }),
  'borrow-a-sarong-q': () => bubble(7, 5, 106, 61, 30, 28, 72, 1) + thing('pagoda', 70.5, 38, .64) + bean('you', 30, 58, { w: 28, h: 46, ey: .82, md: .13 }) + sarong(30, 31, 13, 15, 27) + ask(101, 49, 36)
    + bean('you', 26, 113, { w: 40, h: 37, brow: 'sorry', ey: .58, md: .22 }) + bean(mom(99, 32, 35, { ey: .62, gx: 0 })) + sarong(64, 84, 12, 14, 29) + arm('M89 105Q83 100 77 91'),
  'can-i-photograph-the-monks-q': () => bean('monk', 98, 102, { w: 29, h: 52, ey: .79, md: .17, gx: .1, mouth: 'small' }) + bean('monk', 71, 105, { w: 36, h: 62, ey: .79, md: .16, mouth: 'small', halo: 9 }) + path('M50 42V29H63M101 29H114V42M50 100V113H63M101 113H114V100', { s: Y }) + ask(26, 50, 52) + [bean, Q.text].map((f) => f({ who: 'you', x: 18, y: 113, w: 27, h: 46, dir: 1, mouth: 'smile' })).join(''),
  'the-monks-are-eating-wait': () => bubble(7, 5, 106, 55, 30, 28, 62) + monk(32, 54, 34, 42) + path('M36 42q2-7 11-7t11 7', { f: P }) + path('M32 42H62Q60 53 53 55H41Q34 53 32 42Z', { f: S }) + thing('hourglass', 89, 33, .68)
    + bean('bro', 27, 113, { w: 42, h: 42, ey: .76, md: .36 }) + path('M20 91q4-5 8-1q4-4 8 1', { w: 5.5 }) + arm('M42 102Q56 112 62 96') + halt(63, 92) + bean('you', 97, 113, { w: 36, h: 42, dir: -1, eyes: 'wide', mouth: 'small' }),
}
