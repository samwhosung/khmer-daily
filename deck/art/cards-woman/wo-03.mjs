import * as K from '../kit.mjs'
const { bean, bubble, thing, arm, path, SIZE, I, S } = K
// Here `you` is her and `him` is her partner.

export default {
  'gf-taught-you': () => bean('friend', 32, 113, { ...SIZE.Q, h: 37, eyes: 'wink', mouth: 'smirk', md: .28 }) + bean('you', 90, 113, { ...SIZE.Q, dir: -1, eyes: 'away', mouth: 'wave', md: .3, gx: .02, blush: 1 }) + bubble(6, 5, 108, 48, 32, 32, 59) + bean('him', 29, 47, { w: 27, h: 28, mouth: 'grin', ey: .62, md: .22 }) + `<rect x="56" y="13" width="50" height="32" rx="3" fill="${S}"/>` + K.group(81, 29, .42, 0, path('M-30 28V21H30V28ZM-28 17V11H-26V4H-24V-3Q-23-8-20-15Q-17-8-16-3V4H-14V11H-9V-8H-7V-17Q-5-25 0-33Q5-25 7-17V-8H9V11H14V4H16V-3Q17-8 20-15Q23-8 24-3V4H26V11H28V17Z', { f: I, w: 1 })) + arm('M39 37L51 29'),
}
