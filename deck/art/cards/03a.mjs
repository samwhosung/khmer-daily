import * as K from '../kit.mjs'
import * as Q from '../poses.mjs'
const { bean, bubble, arm, ask, cal, arrow, path, dot, group, tick, txt, I, Y, P, S } = K
// The week walk: Monday to Friday, a gap, the weekend. Today is the orange dot, the weekend is an empty hammock over dots 6 and 7.
const DAYS = [10, 24, 38, 52, 66, 89, 104]
const week = (n) => DAYS.map((x, i) => i === n - 1 ? dot(x, 107, 7.5, Y) : dot(x, 107, 4.2)).join('')
const rest = path('M73 62V95M115 62V95') + path('M73 66Q80 78 94 78T115 66Q112 92 94 92T73 66Z', { f: S })
const sunrise = (x, n) => path(`M${x - 15} 111V104A15 15 0 0 1 ${x + 15} 104V111Z`, { f: S }) + txt(n, x, 107, 20) + path(`M${x} 81V76M${x - 13} 85L${x - 16} 80.5M${x + 13} 85L${x + 16} 80.5`)

export default {
  'last-week': () => cal('−7', 63, 74, .77, 56) + arrow(109, 34, 12, 36, -23, I, 8.5),
  'day-before-yesterday': () => cal('−1', 91, 32, .48) + `<rect x="3" y="45" width="77" height="72" rx="12" fill="${P}" stroke="none"/>` + cal('−2', 41, 79.5, .67, 54) + arrow(60, 17, 24, 36, -12, I, 7),
  'next-month': () => cal('+30', 60, 61, 1.02, 45),
  'time-sometimes': () => `<rect x="42.500" y="39" width="35" height="25" fill="${Y}" stroke="none"/><rect x="77" y="89" width="34" height="24" rx="8" fill="${Y}" stroke="none"/>` + `<rect x="8" y="16" width="104" height="97" rx="13" stroke-width="6"/>` + path('M36 7V25M84 7V25', { w: 6 }) + path('M8 38H112', { w: 6 }) + path('M8 63.500H112M8 88.500H112M42.500 38V113M77.500 38V113', { w: 4.5 }) + tick(60, 51, .75, P, 5.5) + tick(94, 101, .75, P, 5.5),
  'time-always': () => `<circle cx="60" cy="60" r="52" fill="${Y}" stroke-width="7"/>` + path([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => { const a = i * Math.PI / 6, q = i % 3 ? 42 : 39; return `M${K.r(60 + q * Math.sin(a))} ${K.r(60 - q * Math.cos(a))}L${K.r(60 + 42 * Math.sin(a))} ${K.r(60 - 42 * Math.cos(a))}` }).join(''), { s: P, w: 5 }) + path('M60 60C52 50 48 47 43 47C27 47 27 73 43 73C48 73 52 70 60 60S72 47 77 47C93 47 93 73 77 73C72 73 68 70 60 60Z', { s: P, w: 8.5 }),
  'time-never': () => bean('friend', 29, 113, { w: 46, h: 42, eyes: 'wide', mouth: 'yell', ey: .74, md: .28 }) + bean('you', 90, 113, { w: 48, h: 46, dir: -1, eyes: 'shut', mouth: 'flat' }) + bubble(20, 6, 94, 50, 90, 90, 63, 1) + txt('0×', 67, 48, 48, Y),
  'before-back-then': () => bean('you', 27, 113, { w: 46, h: 72, eyes: 'shut', mouth: 'smile', gx: -.05, ey: .74 }) + group(79, 46, 1, 7, `<rect x="-32" y="-38" width="64" height="78" rx="4" fill="${P}"/>` + path('M-32 25H32', { w: 4.5 }) + path('M14-4Q14 6 6 12', { w: 4 }) + `<ellipse cx="14" cy="-17" rx="10" ry="12" fill="${S}" stroke-width="4.5"/>` + bean('you', -11, 22, { w: 28, h: 32, mouth: 'grin', ey: .68, md: .24 })) + arm('M38 100Q58 107 66 86', 1),
  'later-another-time': () => bean('driver', 30, 113, { w: 43, h: 47, mouth: 'open' }) + bean('you', 89, 113, { w: 43, h: 47, dir: -1, lean: 8, eyes: 'happy', mouth: 'grin' }) + bubble(7, 6, 106, 42, 88, 91, 60, 1) + `<circle cx="34" cy="27" r="14.500" fill="${P}"/>` + path('M34 18V27L40 31', { w: 4.5 }) + arrow(60, 27, 97, 27, 0, Y, 7.5),
  'what-day-today': () => '<g stroke-width="5.700">' + group(7, -9, .88, 0, Q.hammock('you', { x: 57, y: 95, w: 46, h: 72, eyes: 'wide', mouth: 'small' })) + '</g>' + ask(83, 42, 48) + week(0),
  monday: () => rest + bean('you', 36, 96, { w: 62, h: 36, eyes: 'shut', mouth: 'flat', gx: 0, ey: .56, md: .24 }) + week(1),
  tuesday: () => rest + bean('you', 28, 95, { w: 46, h: 62, lean: 6, eyes: 'away', mouth: 'flat' }) + week(2),
  wednesday: () => rest + path('M7 93C16 93 20 71 36 71S55 93 64 93Z', { f: S }) + bean('you', 37, 69, { w: 46, h: 60, mouth: 'smile' }) + week(3),
  thursday: () => rest + bean('you', 27, 95, { w: 42, h: 72, lean: 20, eyes: 'wide', mouth: 'open' }) + arm('M38 82Q58 84 66 66', 1) + week(4),
  friday: () => rest + [bean, Q.up].map((f) => f({ who: 'you', x: 82, y: 58, w: 42, h: 44, eyes: 'happy', mouth: 'grin' })).join('') + path('M12 92Q14 58 40 40M30 92Q32 70 50 56') + week(5),
  'in-two-days': () => bean('you', 19, 109, { w: 30, h: 48, mouth: 'smile' }) + sunrise(57, 1) + sunrise(98, 2) + K.ground(111) + path('M19 49C19 14 57 14 57 58C57 14 98 14 98 61M86 48L98 61L110 48', { s: Y, w: 7.5 }),
}
