import * as K from '../kit.mjs'
const { bean, bubble, thing, arm, ask, badge, heart, path, dot, txt, I, Y, P, S } = K

export default {
  // the pet name is what's written on his name tag
  'baby': () => bubble(7, 7, 46, 38, 27, 26, 50, 1) + heart(30, 26, 15) + bean('you', 27, 113, { w: 40, h: 58, eyes: 'happy', mouth: 'open' }) + bean('him', 85, 113, { w: 52, h: 90, dir: -1, ey: .8, md: .13, eyes: 'happy', mouth: 'grin', blush: 1 }) + K.group(83, 90, 1, -6, `<rect x="-16" y="-12" width="32" height="25" rx="5" fill="${P}"/>` + path('M-5-13H5', { w: 9 }) + heart(0, 2, 10)),
  'period-hasnt-come': () => `<rect x="25" y="13" width="60" height="50" rx="8" fill="${P}"/>` + path('M25 27V21Q25 13 33 13H77Q85 13 85 21V27Z', { f: S }) + path('M41 7V17M69 7V17') + path('M55 32C43 45 45 57 55 57S67 45 55 32Z', { w: 4, dash: '5 6.500' }) + badge('clock', 92, 52, 17) + bean('you', 32, 113, { w: 44, h: 40, eyes: 'wide', lookY: -2, brow: 'sorry', ey: .58, md: .27, mouth: 'wave' }) + bean('him', 89, 113, { w: 40, h: 33, dir: -1, eyes: 'wide', ey: .58, md: .29, mouth: 'small' }),
  'dlg-phone-missed-calls': () => `<rect x="45" y="34" width="68" height="79" rx="10" fill="${S}"/>` + bean('him', 78, 113, { w: 46, h: 80, dir: -1, brow: 'sorry', ey: .68, md: .17, mouth: 'open' }) + path('M45 96H113V103Q113 113 103 113H55Q45 113 45 103Z', { f: S }) + dot(68, 104.5, 3.5) + dot(99, 97, 14, Y) + txt('17', 99, 103.5, 18, P) + bean('you', 23, 113, { w: 34, h: 54, lean: -5, brow: 'sorry', ey: .62, mouth: 'wave' }) + ask(25, 44, 46, I),
  'gf-said-dont-drink-a-lot': () => bubble(7, 7, 106, 54, 40, 40, 67, 1) + bean('him', 29, 54, { w: 29, h: 35, brow: 'mad', ey: .6, mouth: 'flat' }) + thing('beercrate', 72, 34, .72) + badge('no', 97, 45, 11) + bean('you', 42, 113, { w: 46, h: 43, brow: 'sorry', ey: .6 }) + path('M80 89H100L97 110Q97 113 94 113H86Q83 113 83 110Z', { f: P }) + path('M81.500 99H98.500L97 110Q97 113 94 113H86Q83 113 83 110Z', { f: S }) + arm('M56 101Q68 108 79 102', 1),
}
