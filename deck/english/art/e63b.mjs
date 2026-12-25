import * as K from '../../art/kit.mjs'
import * as Q from '../../art/poses.mjs'
const { bean, bubble, thing, arm, ask, bang, badge, path, dot, drop, group, tick, txt, thumb, sompeah, I, Y, P, S } = K
const rect = (x, y, w, h, q, f = P, w2 = 5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}" stroke-width="${w2}"/>`
const TIE = 'M-3-10H3L5 6L0 11L-5 6Z'

export default {
  'en-thank-you-for-being-so-patient': () => rect(7, 7, 106, 42, 6, S, 6) + [22, 42, 62].map((x) => K.cross(x, 28, .6, I, 5)).join('') + tick(91, 29, 1.05, Y, 7.5)
    + bean('friend', 82, 113, { w: 44, h: 48, dir: -1, eyes: 'shut', ey: .66, md: .24 }) + `<circle cx="72.500" cy="81.500" r="8" stroke-width="3.500"/><circle cx="88.500" cy="81.500" r="8" stroke-width="3.500"/>` + arm('M98 99Q109 98 109 86') + path('M107 92L113 60', { w: 4 })
    + bean('you', 31, 113, { w: 46, h: 54, eyes: 'happy', ey: .72, mouth: 'grin' }) + sompeah(34, 100, .74),
  'en-dont-give-up': () => { const h = { who: 'you', x: 30, y: 113, w: 46, h: 58, brow: 'mad', ey: .62, mouth: 'grin' }
    return path('M61 104V10') + path('M61 10C76 2 92 20 113 11V45C92 54 76 36 61 45Z', { f: P }) + badge('no', 87, 28, 15) + bean('friend', 90, 113, { w: 42, h: 44, dir: -1, lean: 5, brow: 'sorry', ey: .6, mouth: 'sad' }) + arm('M72 98Q66 100 61 92') + bean(h) + arm('M16 80Q5 66 16 48', 1) + path('M8 28Q8 22 13 23Q17 18 21 22Q26 19 28 24Q33 23 33 30V40Q32 47 25 48H15Q8 47 8 40Z', { f: Y, w: 1, s: Y }) + path('M15 24V33M21.500 23V33M28 25V33M10 39H22', { s: P, w: 3 }) },
  'en-you-did-your-best': () => rect(7, 7, 106, 44, 8, S, 6) + txt('0', 26, 43, 40) + thing('football', 60, 29, .55, 0, P) + txt('3', 94, 43, 40)
    + bean('friend', 96, 113, { w: 36, h: 44, dir: -1, brow: 'sorry', ey: .6, mouth: 'sad' }) + bean('you', 25, 113, { w: 40, h: 50, eyes: 'happy' }) + thumb(60, 88, .85, 1),
  'en-come-on-ill-buy-you-coffee': () => bubble(7, 7, 106, 47, 30, 26, 63, 1) + thing('coffee', 36, 29, .6) + thing('note', 82, 30, .72)
    + bean('friend', 92, 113, { w: 40, h: 44, dir: -1, lean: -10, brow: 'sorry', ey: .6, mouth: 'sad' }) + bean('you', 36, 113, { w: 44, h: 46, dir: -1, lean: -12, mouth: 'grin' }) + arm('M46 98Q60 108 76 102', 1),
  'en-i-hope-it-goes-well': () => path('M47 49a13 13 0 0 1-1-26a17 17 0 0 1 28-12a15 15 0 0 1 25 5a16.500 16.500 0 0 1 0 33Z', { f: P, s: Y }) + dot(33, 52, 3.5, Y) + thing('scissors', 63, 31, .56, 90) + tick(96, 32, .8, Y)
    + path('M46 62V104M114 80V104') + dot(52, 109, 5) + dot(108, 109, 5) + rect(46, 92, 68, 9, 3) + Q.lying('any', 80, 91, { w: 32, h: 56 }) + path('M88 92V74Q88 62 99 62H101Q113 63 113 78V92Z', { f: S }) + path('M100.500 72V86M93.500 79H107.500')
    + bean('you', 22, 113, { w: 34, h: 56, brow: 'sorry', ey: .7, md: .17 }) + sompeah(25, 101, .64),
  'en-you-scared-me': () => { const claw = (x) => path(`M${x - 6} 47L${x - 4} 58H${x + 4}L${x + 6} 47M${x} 45V58`, { w: 4.5 })
    return path('M20 75Q16 66 21 55Q23 63 30 67ZM43 75Q47 66 42 55Q40 63 33 67Z', { f: I, w: 3 }) + bean('any', 31.5, 113, { w: 36, h: 47, brow: 'mad', ey: .58, mouth: 'grin' }) + arm('M16 98Q4 86 9 60M47 98Q59 86 55 60') + claw(10) + claw(54)
      + `<ellipse cx="89" cy="110" rx="20" ry="4" fill="${I}" stroke="none"/>` + path('M79 92V99M89 94V101M99 92V99', { s: Y }) + bean('you', 88, 84, { w: 44, h: 58, eyes: 'wide', mouth: 'yell' }) + bang(110, 30, 34) },
  'en-i-lost-my-job': () => rect(72, 7, 41, 106, 4, S) + thing('briefcase', 92.5, 29, .47, 0, P) + dot(104, 72, 3.5) + bean('you', 70, 113, { w: 42, h: 60, dir: -1, halo: 10, brow: 'sorry', ey: .66, mouth: 'sad' }) + group(62, 101, 1, 0, path(TIE, { f: I, w: 3 }))
    + path('M27 78C27 66 28 58 27 50M27 56C24 38 12 32 7 34C8 48 16 56 27 56C28 40 38 32 47 34C46 48 38 56 27 56', { f: S }) + path('M7 76H47V108H7Z', { f: S }) + path('M20 88H34') + arm('M60 92Q56 106 44 100', 1),
  'en-im-so-jealous': () => rect(56, 7, 58, 50, 5) + path('M62 48H108') + path('M73 46Q78 36 75 26M75 26Q70 15 64 24M75 26Q81 14 87 23M75 26Q66 24 65 35M75 26Q83 25 84 34', { w: 4.5 }) + bean('you', 99, 48, { w: 19, h: 23, dir: -1 })
    + bean('friend', 29, 94, { w: 44, h: 66, eyes: 'wide', look: 3, lookY: -1, md: .19, mouth: 'sad' }) + thing('paperstack', 31, 90, .8) + bean('you', 87, 113, { w: 42, h: 42, dir: -1, eyes: 'happy', mouth: 'grin' }) + arm('M70 96Q58 82 64 60M103 94Q114 82 107 60', 1),
  'en-you-made-my-day': () => `<circle cx="74" cy="52" r="33" fill="${S}"/>` + path('M74 11V6M51 17L48 12M34 33L29 30M97 17L100 12M112 33L114 32') + bean('friend', 76, 113, { w: 48, h: 58, dir: -1, halo: 8, eyes: 'happy', ey: .74, blush: 1 }) + thing('mango', 52, 97, .6) + arm('M88 92Q84 108 66 106') + bean('you', 19, 113, { w: 28, h: 42 }),
  'en-that-means-a-lot-to-me': () => bean('friend', 40, 113, { w: 62, h: 90, eyes: 'happy', ey: .8, md: .14 }) + drop(58, 53, 1) + bean('you', 100, 113, { w: 28, h: 46, dir: -1 })
    + path('M30 66H54Q64 66 64 76V80L79 86L64 91V92Q64 102 54 102H30Q20 102 20 92V76Q20 66 30 66Z', { f: P, s: Y }) + thumb(41, 82, .74, 1) + arm('M12 80Q12 102 32 98M69 97Q64 108 50 100'),
  'en-can-i-give-you-a-hug': () => bubble(7, 7, 106, 49, 34, 36, 61) + bean('you', 62, 49, { w: 25, h: 29, dir: -1, eyes: 'happy', ey: .74 }) + bean('friend', 34, 49, { w: 27, h: 29, eyes: 'happy', ey: .74 }) + arm('M40 43Q51 48 64 42') + ask(94, 46, 40, I)
    + bean('friend', 38, 113, { w: 38, h: 42, brow: 'sorry', ey: .6 }) + arm('M23 97Q12 96 7 86M53 97Q66 96 73 86') + bean('you', 98, 113, { w: 32, h: 44, dir: -1, brow: 'sorry', ey: .62, mouth: 'sad' }),
  'en-sorry-i-yelled-at-you': () => { const h = { who: 'you', x: 92, y: 113, w: 42, h: 50, dir: 1, brow: 'sorry', ey: .64, mouth: 'sad' }
    return bubble(7, 7, 106, 46, 30, 30, 61) + thing('megaphone', 40, 29, .7) + bean('you', 88, 47, { w: 28, h: 33, dir: -1, lean: 14, mouth: 'open' })
      + bean('friend', 30, 113, { w: 46, h: 40, brow: 'sorry', ey: .58, mouth: 'wave' }) + drop(63, 80, 1) + bean(h) },
  'en-take-as-much-time-as-you-need': () => bubble(7, 7, 106, 49, 34, 32, 60) + thing('house', 29, 31, .54) + rect(52, 20, 54, 28, 5) + path('M52 24H106', { w: 8 }) + path('M65 15V20M93 15V20') + txt('1', 60, 43, 15) + txt('2', 71.5, 43, 15) + txt('3', 84, 43, 15) + dot(93, 41, 1.8) + dot(98.5, 41, 1.8)
    + bean('boss', 32, 113, { w: 46, h: 47, brow: 'sorry', ey: .64 }) + bean('you', 90, 113, { w: 40, h: 48, dir: -1, brow: 'sorry', ey: .64, mouth: 'sad' }) + arm('M48 98Q62 108 80 101'),
  'en-i-owe-you-an-apology': () => bubble(7, 7, 106, 40, 56, 54, 51) + bean('boss', 36, 43, { w: 28, h: 31, face: false }) + dot(32, 20, 3) + dot(42, 20, 3) + path('M34.500 26.500h5', { w: 4 }) + badge('no', 80, 27, 15)
    + path('M23 95Q21 75 40 75L54 77', { w: 37 }) + path('M23 95Q21 75 40 75L54 77', { s: P, w: 27 }) + path('M41 57Q58 57 66 64Q73 71 71 82', { w: 8 }) + group(54, 76, 1, 42, K.face({ who: 'any', x: 0, y: 30, w: 34, h: 42, dir: 1, mouth: 'sad' })) + path('M46 93h7l3 13-6.500 6-6.500-6Z', { f: I, w: 3 })
    + bean('you', 98, 113, { w: 32, h: 52, dir: -1, eyes: 'wide', mouth: 'small' }),
  'en-how-can-i-make-it-up-to-you': () => ask(24, 42, 44, I) + bean('friend', 22, 113, { w: 34, h: 50, brow: 'sorry', ey: .62, mouth: 'wave' }) + bean('you', 97, 113, { w: 38, h: 62, dir: 1, brow: 'mad', ey: .62, mouth: 'flat' }) + thing('partyhat', 97, 34, .72, 6)
    + path('M59 74V69') + path('M59 60q-5-5 0-10t0-10', { w: 4.5 }) + rect(45, 75, 28, 23, 4, S) + path('M45 85q4.500 6 9 0t9.500 0t9.500 0', { w: 4.5 }) + path('M32 101H72'),
  'en-dont-be-so-hard-on-yourself': () => `<ellipse cx="97" cy="51" rx="18" ry="44" fill="${S}" stroke-width="6"/>` + bean('you', 97, 82, { w: 25, h: 44, dir: -1, brow: 'sorry', ey: .66, mouth: 'sad' }) + path('M97 98V113M84 113H110')
    + bean('you', 50, 113, { w: 38, h: 64, gx: 0, brow: 'mad', ey: .66, mouth: 'open' }) + arm('M62 94Q71 92 75 80', 1) + bean('friend', 16, 113, { w: 23, h: 46 }) + arm('M22 98Q32 104 42 95'),
  'en-should-i-wear-black': () => ask(24, 48, 42, I) + bean('friend', 25, 113, { w: 38, h: 46, eyes: 'wide', lookY: -2, mouth: 'small' }) + path('M72 18V15Q72 7 79 8') + thing('shirt', 72, 40, .88, 0, K.BLACK) + arm('M38 91Q51 87 57 66') + bean('you', 105, 113, { w: 23, h: 36, dir: -1, mouth: 'small' }) + path('M67 101L61 87M73 101V85M79 101L85 87M69 78q-4-3 0-7M81 78q-4-3 0-7', { w: 4.5 }) + path('M59 101H87Q87 113 77 113H69Q59 113 59 101Z', { f: S }),
}
