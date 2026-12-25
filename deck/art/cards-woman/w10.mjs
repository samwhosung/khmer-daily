import * as K from '../kit.mjs'
import * as Q from '../poses.mjs'
const { bean, bubble, cloud, thing, arm, ask, heart, path, SIZE, I, Y, P, S } = K
// Conversations that go another way for her. `you` is her, `him` is her partner; his quiff stands about .15 of his height above his head.
const teeth = (x, y) => `<rect x="${x - 9}" y="${y - 5}" width="18" height="10" rx="5" fill="${P}" stroke-width="4"/>` + path(`M${x - 6} ${y}h12`, { w: 2.5 })
const ring = (x, y, q, f) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}"/>`

export default {
  // she twirls in her new dress, and for him the question is a bomb
  'dlg-am-i-fat': () => bubble(46, 5, 42, 36, 60, 55, 50, 1) + ask(67, 35, 32) + bean('you', 35, 100, { ...SIZE.M, ey: .78, md: .17, eyes: 'happy', mouth: 'grin', front: thing('dressworn', 35, 86, .97) }) + bean('him', 102, 113, { w: 27, h: 58, dir: -1, eyes: 'wide', mouth: 'wave', gx: -.02, ey: .74, md: .17 }) + ring(79, 98, 14, S) + path('M72 85L78 81', { w: 9 }) + path('M74 80Q71 76 74 72') + path('M75 53V69M68 57L82 65M82 57L68 65', { w: 4 }),
  'dlg-gf-how-much': () => bubble(7, 7, 80, 42, 25, 25, 57, 1) + heart(34, 28, 15) + ask(65, 43, 40) + bean('you', 27, 113, { w: 36, h: 50, eyes: 'wide', mouth: 'smile' }) + arm('M72 99Q58 92 53 70M92 99Q108 92 113 70') + bean('him', 83, 113, { w: 38, h: 50, dir: -1, eyes: 'happy', mouth: 'grin' }),
  // her "No, I'm fine" says one thing, her face another
  'dlg-gf-sulking': () => bean('you', 34, 113, { w: 46, h: 66, brow: 'mad', mouth: 'sad', gx: 0, ey: .7, md: .18 }) + path('M15 36Q8 30 14 24T13 12M33 32Q26 26 32 20T32 10', { s: Y, w: 5 }) + K.self('M15 90L46 101M53 90L22 101') + bean('him', 96, 113, { w: 34, h: 40, dir: -1, eyes: 'wide', mouth: 'small', ey: .6 }) + bubble(54, 5, 60, 47, 70, 62, 62, 1) + bean('you', 84, 47, { w: 32, h: 35, eyes: 'happy', mouth: 'smile' }),
  // she holds up his phone with the other girl on it
  'dlg-gf-who-likes': () => bean('you', 27, 113, { w: 36, h: 58, brow: 'mad', ey: .62, mouth: 'flat' }) + arm('M40 95Q60 90 62 66', 1) + `<rect x="41" y="5" width="42" height="60" rx="8" fill="${S}"/>` + path('M47 56V32Q47 15 62 15T77 32V56Z', { f: I, w: 3 }) + `<ellipse cx="62" cy="37" rx="10" ry="13" fill="${P}" stroke="none"/>` + path('M52 33Q62 30 65 23Q68 31 72 33', { w: 4 }) + path('M56 38q2.500-3.500 5 0M64 38q2.500-3.500 5 0M59 44q3.500 3.500 7 0', { w: 3 }) + heart(98, 18, 11, S) + heart(107, 42, 9, S) + bean('him', 97, 113, { w: 36, h: 38, dir: -1, ey: .66, eyes: 'wide', mouth: 'none' }) + teeth(96, 101),
  // home from work with an empty battery, his hands on her shoulders
  'dlg-gf-long-day': () => thing('handbag', 20, 96, .54) + bean('you', 59, 113, { w: 40, h: 48, dir: -1, ey: .64, md: .24, eyes: 'shut', mouth: 'wave' }) + bean('him', 97, 113, { w: 32, h: 72, dir: -1, ey: .76, md: .15, eyes: 'happy' }) + arm('M92 80Q82 68 69 77M92 91Q82 86 72 92') + bubble(7, 7, 64, 39, 52, 54, 60, 1) + path('M20 17H54V36H20ZM60 24V29', { w: 4.5 }) + path('M27 24V29', { s: Y, w: 6 }),
  // which shirt for him: the red one or the black one
  'dlg-dress-for-her': () => cloud(60, 37, 1.12, 1) + bean('him', 48, 50, { w: 25, h: 27, ey: .62, md: .24 }) + heart(75, 35, 11) + thing('shirt', 23, 92, .64) + thing('shirt', 97, 92, .64, 0, I) + bean('you', 60, 113, { w: 29, h: 46, eyes: 'wide', mouth: 'wave' }),
  // an old man (glasses, mustache, stick) asks the question everybody asks
  'dlg-old-man-question': () => arm('M48 101Q58 104 63 95') + bean('any', 34, 113, { w: 48, h: 58, mouth: 'none', ey: .72, gx: .06, front: '<circle cx="28" cy="71" r="8" stroke-width="4"/><circle cx="46" cy="71" r="8" stroke-width="4"/>' + path('M37 87C33 83 28 85 27 90C31 94 35 93 37 90C39 93 43 94 47 90C46 85 41 83 37 87Z', { f: I, w: 3 }) }) + path('M63 113V86Q63 79 69 79T74 86', { w: 5.5 }) + bubble(6, 5, 78, 40, 36, 35, 48) + thing('rice', 32, 26, .56) + ask(65, 39, 36, I) + bean('you', 97, 113, { w: 34, h: 50, dir: -1, lean: 4, eyes: 'odd', mouth: 'wave' }) + ask(101, 54, 42),
  'just-friends': () => bubble(6, 6, 42, 37, 26, 25, 50) + heart(27, 24.5, 12, S) + bubble(55, 6, 58, 37, 72, 62, 57, 1) + heart(85, 24.5, 12, S) + path('M74 35.500L96 13.500', { w: 5.5 }) + bean('vendor', 25, 113, { w: 29, h: 44, mouth: 'grin' }) + bean('you', 59, 108, { w: 29, h: 46, dir: -1, mouth: 'open', ey: .78, md: .17 }) + bean('bro', 95, 108, { w: 32, h: 46, dir: -1, mouth: 'smile', ey: .74, md: .17 }) + thing('rice', 75.5, 92, .56) + path('M46 103H113V113H46Z', { f: S }),
}
