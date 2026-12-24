import * as K from '../kit.mjs'
import * as Q from '../poses.mjs'
const { bean, SIZE, thing, bubble } = K, o = {}, M = SIZE.M
const pair = (f) => () => { const q = { ...SIZE.S }, a = { who: 'any', x: 22, y: 60, ...q }, h = { who: 'you', x: 80, y: 112, ...q }; return f(a) + f(h) }
o['hold mug'] = pair((b) => bean(b) + Q.hold(b, 'mug')); o['hold flower'] = pair((b) => bean(b) + Q.hold(b, 'flower', { k: .7 })); o['hold bag'] = pair((b) => bean(b) + Q.hold(b, 'bag', { k: .7, up: .24 }))
o['raise mug'] = pair((b) => bean({ ...b, h: 50 }) + Q.raise({ ...b, h: 50 }, 'mug'))
for (const n of ['call', 'text', 'crossed', 'hips', 'shrug', 'wave', 'up', 'shades']) o[n] = pair((b) => bean(b) + Q[n](b))
o['hat krama, driver'] = () => bean('you', 32, 112, { ...M, hat: 'vendor' }) + bean('you', 90, 112, { ...M, hat: 'driver', dir: -1 })
o['ride you'] = () => Q.ride('you', 60, 113, { helmet: true }); o['ride left'] = () => Q.ride('driver', 60, 113, { dir: -1 }); o['ride two'] = () => Q.ride('you', 62, 113, { pass: 'her', mouth: 'grin' }); o['ride pass you'] = () => Q.ride('friend', 62, 113, { pass: 'you', passFace: { eyes: 'wide', mouth: 'yell' }, helmet: true })
o['stool'] = () => Q.stool('you', 30, 113) + Q.stool('friend', 90, 113, { dir: -1 })
o['lying'] = () => Q.lying('you', 60, 60) + Q.lying('any', 60, 112, { belly: true, dir: -1 })
o['massage'] = () => Q.massage(); o['massage up'] = () => Q.massage({ belly: false, face: { eyes: 'shut', mouth: 'smile' }, press: null }) + Q.hold({ who: 'mass', x: 27, y: 113, w: 40, h: 78 }, 'oil')
o['bed you'] = () => Q.bed('you', { eyes: 'shut' }) + K.zzz(74, 34); o['bed her'] = () => Q.bed('her', { eyes: 'dot' })
o['hammock you'] = () => Q.hammock('you', { eyes: 'shut' }); o['hammock tip'] = () => Q.hammock('her', { tip: 14, mouth: 'grin' })
o['atTable'] = () => Q.atTable({ who: 'you' }, { who: 'her' }, thing('noodles', 60, 67, .56)); o['hug'] = () => Q.hug({ who: 'you', eyes: 'happy' }, { who: 'her', eyes: 'shut' }); o['hug her'] = () => Q.hug({ who: 'her', eyes: 'happy' }, { who: 'you', eyes: 'shut' })
o['door open'] = () => Q.door(70) + bean('you', 66, 113, M); o['door closed'] = () => Q.door(84, false) + bean('you', 30, 113, M)
export default o
