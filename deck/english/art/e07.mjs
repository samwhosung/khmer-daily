import * as K from '../../art/kit.mjs'
import * as Q from '../../art/poses.mjs'
const { bean, bubble, thing, arm, arrow, ask, tick, tickDashed, badge, burst, group, path, dot, txt, SIZE, I, Y, P, S } = K
// The front desk (from a to z, top at y) and the bell that stands on it
const desk = (a, z, y) => `<rect x="${a + 4}" y="${y}" width="${z - a - 8}" height="${113 - y}" fill="${S}"/>` + path(`M${a} ${y}H${z}`, { w: 8 })
const bell = (x, y, k = 1) => group(x, y, k, 0, path('M-13-6A13 13 0 0 1 13-6Z', { f: S, w: 5 / k }) + path('M-16-5H16', { w: 6 / k }) + path('M0-20V-24M-4-25H4', { w: 5 / k }))
// A fried egg without the small lines, for a bubble
const egg = (x, y, k) => group(x, y, k, 0, path('M-10-23C0-28 6-21 14-22C27-23 30-9 24-1C20 6 27 13 18 20C9 27 1 19-8 22C-20 26-29 17-24 7C-21 0-28-5-24-14C-21-20-16-20-10-23Z', { f: P, w: 5 / k }) + `<circle cx="2" cy="-2" r="12.500" fill="${S}" stroke-width="${5 / k}"/>`)
// A clock with a question mark for hands · the arrow that turns back (n long) · a guest in a bubble · a key on its hook
const when = (x, y, q, c) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${P}"/>` + ask(x, y + q * .56, q * 1.6, c)
const back = (x, y, c, n = 12) => path(`M${x} ${y}h${n}a8 8 0 0 1 0 16h${1 - n}m7-8l-8 8 8 8`, { s: c, w: 6 })
const mini = (x, y, o) => bean('friend', x, y, { ...SIZE.XS, ...o })
const key = (x, y) => `<circle cx="${x}" cy="${y}" r="6" fill="${S}"/>` + path(`M${x} ${y + 6}v17h6m-6-8h5`)
export default {
  'en-hotel-room-not-ready': () => bubble(7, 7, 106, 47, 29, 29, 62, 1)
    + path('M16 16V46M58 32V46') + `<path d="M16 31H58V40H16Z" fill="${P}"/>` + `<rect x="19" y="18" width="18" height="11" rx="4" transform="rotate(-20 28 24)" fill="${P}"/>` + path('M34 31C36 19 44 24 48 20C56 17 62 24 62 31L64 47L57 43L51 48L45 43L38 46Z', { f: S })
    + tickDashed(86, 31, .56, Y) + badge('clock', 103, 48, 11)
    + bean('you', 28, 113, { ...SIZE.Q, w: 44, brow: 'sorry', ey: .62, mouth: 'wave' }) + bean('friend', 97, 113, { w: 34, h: 41, dir: -1, eyes: 'shut', mouth: 'sad' }) + thing('suitcase', 64, 96, .62),
  'en-hotel-leave-bags-here': () => bean('you', 25, 106, { w: 39, h: 62, mouth: 'grin' }) + desk(6, 44, 88) + arrow(72, 9, 72, 48, 0, Y, 9) + tick(101, 36, .95, Y, 7.5) + thing('suitcase', 72, 88, .86) + thing('suitcase', 103, 97, .58),
  'en-hotel-send-someone': () => { const h = { who: 'you', x: 34, y: 109, w: 46, h: 48, mouth: 'open' }
    return bean(h) + Q.call(h) + desk(6, 114, 100) + bell(92, 96, 1.15) + bubble(7, 7, 106, 46, 34, 34, 58, 1) + bean('bro', 24, 46, { ...SIZE.XS, w: 22, h: 29 }) + thing('wrench', 50, 30, .42) + arrow(68, 30, 80, 30) + `<rect x="88" y="15" width="17" height="30" rx="2" fill="${S}"/>` + dot(100, 31, 2.5) },
  'en-hotel-what-time-breakfast': () => bubble(7, 7, 106, 47, 32, 32, 61) + egg(29, 30.5, .58) + `<circle cx="67" cy="30.5" r="14"/>` + path('M67 22V31L73 34', { w: 4.5 }) + ask(97, 43, 36, I)
    + bean('friend', 26, 113, { w: 40, h: 42, mouth: 'open' }) + bean('you', 98, 113, { w: 32, h: 50, dir: -1, ey: .74 }) + thing('coffee', 64, 95, .62),
  'en-hotel-breakfast-included': () => bean('friend', 28, 113, { w: 42, h: 42, mouth: 'open' }) + bean('you', 91, 110, { w: 48, h: 98, dir: -1, ey: .86, md: .11 }) + path('M66 61L75 53H105L114 61V107Q114 113 108 113H72Q66 113 66 107Z', { f: P }) + bubble(7, 7, 60, 47, 26, 26, 61) + egg(27, 30.5, .54) + ask(54, 42.5, 33, I) + dot(90, 60.5, 3) + thing('bed', 90, 79.5, .54) + txt('$15', 90, 108, 18),
  'en-hotel-bring-it-now': () => `<rect x="77" y="38" width="37" height="75" fill="${S}"/>` + bean('friend', 95, 113, { w: 26, h: 50, dir: -1, mouth: 'grin' }) + path('M7 78H16M4 90H13')
    + arm('M48 92Q72 78 56 50', 1) + bean('you', 36, 113, { w: 40, h: 54, lean: 9, mouth: 'grin' }) + path('M22 46H66', { w: 7 }) + thing('soap', 44, 27, .62),
  'en-hotel-turn-on-hot-water': () => bubble(7, 7, 106, 45, 28, 28, 60) + thing('flame', 28, 29.5, .52) + path('M51 38A12.5 12.5 0 1 1 74 36M65 32L74 38L81 29') + ask(97, 43, 36, I)
    + path('M46 93H86Q86 113 74 113H58Q46 113 46 93Z', { f: S }) + path('M77 92V84Q77 75 69 75T61 84', { w: 8 }) + path('M71 74V66') + path('M63 64H81', { w: 7.5 })
    + arm('M34 95Q48 92 60 67') + bean('friend', 23, 113, { w: 34, h: 43, eyes: 'wide', mouth: 'small' }) + bean('you', 102, 113, { w: 26, h: 42, dir: -1 }),
  'en-hotel-housekeeping': () => thing('cleaningspray', 23, 61, .64) + `<rect x="7" y="80" width="27" height="22" rx="3" fill="${S}"/>` + path('M7 91H34') + dot(13, 110, 4.5) + dot(28, 110, 4.5)
    + arm('M64 92Q76 84 81 65', 1) + bean('you', 56, 113, { w: 33, h: 52, mouth: 'yell' }) + `<rect x="85" y="9" width="29" height="104" rx="2" fill="${S}"/>` + dot(107, 68, 3.5) + txt('12', 99.5, 38, 19) + path('M69 58L62 54M73 50L68 42M79 47V38'),
  'en-hotel-come-back-later': () => `<rect x="7" y="12" width="46" height="101" fill="${P}"/>` + bean('friend', 34, 113, { w: 34, h: 78, eyes: 'none', mouth: 'open', ey: .55, md: .14 }) + path('M27 70q2.500 3 5 0M39 70q2.500 3 5 0', { w: 4.5 }) + path('M17 50H51') + path('M24 45Q35 42 46 45Q48 58 40 58Q36 58 35 54Q34 58 30 58Q22 58 24 45Z', { f: S }) + `<rect x="7" y="12" width="13" height="101" fill="${S}"/>`
    + bubble(59, 7, 55, 44, 70, 59, 64) + `<circle cx="75" cy="28" r="9.500" fill="${P}"/>` + path('M75 22V28L79 30', { w: 4 }) + back(93, 20, '', 7)
    + bean('you', 76, 113, { w: 34, h: 44, dir: -1, lean: 4, eyes: 'wide', mouth: 'small' }) + thing('broom', 105, 92, .62, -45),
  'en-hotel-tuk-tuk-is-here': () => thing('tuktuk', 75, 33, 1) + path('M52 63H114') + badge('yes', 103, 16, 12) + arm('M36 96Q50 92 54 76', 1) + bean('you', 25, 113, { w: 40, h: 54, mouth: 'grin' }) + bean('friend', 74, 113, { w: 31, h: 35, eyes: 'wide', mouth: 'grin', lookY: -3 }) + thing('suitcase', 103, 97, .58),
  'en-hotel-booking-under': () => bubble(7, 7, 106, 49, 28, 28, 62) + thing('bed', 34, 34, .68) + tick(45, 20, .6) + `<rect x="65" y="14" width="40" height="35" rx="5" fill="${S}"/>` + bean('friend', 79, 45, { w: 19, h: 20, face: false }) + dot(76.5, 32, 2) + dot(82.5, 32, 2) + path('M76.5 37.500q3 2.500 6 0', { w: 3 }) + path('M93 26H98M93 35H98', { w: 4.5 })
    + bean('friend', 28, 113, { w: 42, h: 41, eyes: 'happy', mouth: 'grin' }) + thing('suitcase', 63, 96, .62) + bean('you', 96, 113, { w: 36, h: 48, dir: -1 }),
  'en-hotel-give-it-right-back': () => bubble(7, 7, 106, 47, 28, 28, 61, 1) + thing('rabbit', 38, 31, .74) + back(78, 23, Y)
    + bean('you', 27, 113, { w: 42, h: 48 }) + bean('friend', 96, 113, { w: 36, h: 45, dir: -1, brow: 'sorry', ey: .55, mouth: 'wave' }) + thing('passport', 61, 91, .68, 6) + arm('M40 98Q46 101 50 98', 1),
  'en-hotel-front-desk': () => bean('you', 40, 111, { w: 50, h: 62, mouth: 'grin' }) + path('M64 60Q82 72 64 86', { s: P, w: 15 }) + path('M64 60Q82 72 64 86', { w: 8 }) + path('M62 60L66 58M62 86L66 88', { w: 11 }) + desk(6, 114, 98) + bell(96, 94, 1.05) + bubble(7, 7, 44, 32, 30, 36, 45, 1, 11) + ask(29, 34, 30) + path('M64 9H113') + key(78, 17) + key(100, 17),
  'en-hotel-what-time-arrive': () => { const h = { who: 'you', x: 30, y: 113, w: 44, h: 48, mouth: 'open' }
    return bean(h) + Q.call(h) + bubble(7, 7, 106, 47, 31, 31, 61, 1) + mini(22, 46, { w: 22, h: 26 }) + thing('suitcase', 42, 35, .46) + arrow(57, 30, 67, 30) + `<rect x="74" y="13" width="32" height="34" rx="2" fill="${S}"/>` + path('M81 22V39M81 35H99V39', { w: 4 }) + dot(86.5, 29, 2.7) + path('M92 29H98', { w: 5 }) + `<circle cx="89" cy="87" r="25" fill="${P}"/>` + path('M89 69V70M107 87H106M89 105V104M71 87H72', { w: 5 }) + ask(89, 97.5, 29) },
}
