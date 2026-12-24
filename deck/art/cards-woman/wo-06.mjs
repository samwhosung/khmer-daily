// A woman's drawings, checked round, batch 6 (love): she is `you`, her partner is `him`. Rules: KIT.md, section 9.
import * as K from '../kit.mjs'
const { bean, bubble, thing, path, dot, heart, badge, I, P, S } = K

export default {
  'nobody-looking': () => path('M13 111Q9 74 32 38', { w: 14 }) + path('M13 111Q9 74 32 38', { s: S, w: 5 }) + '<g transform="translate(118 2) scale(-1 1)">' + path('M86 36Q75 26 69 44Q82 42 86 36Q77 14 70 12Q87 10 88 30Q93 8 107 12Q97 20 88 32Q109 22 113 40Q101 36 88 36Q103 40 101 54Q89 48 86 36Z', { f: S }) + '</g>' + bubble(59, 7, 54, 43, 76, 62, 61, 1) + path('M65.500 28Q78 10 90.500 28Q78 46 65.500 28Z', { f: P }) + dot(78, 28, 5) + badge('no', 98, 37, 9) + bean('you', 51, 113, { w: 40, h: 48, eyes: 'happy', mouth: 'grin' }) + bean('him', 94, 113, { w: 38, h: 46, dir: -1, ey: .62, mouth: 'smirk', gx: 0 }),
  'more-than-anything': () => path('M82 88L72 113H92Z', { f: P }) + path('M47 98L111 75', { w: 7 }) + bean('him', 62, 91, { w: 28, h: 34, dir: -1, eyes: 'happy', ey: .62 }) + thing('globe', 94, 54, .62) + heart(62, 34, 15) + bean('you', 24, 113, { w: 36, h: 72, eyes: 'hearts', mouth: 'grin', gx: .01, ey: .72 }),
}
