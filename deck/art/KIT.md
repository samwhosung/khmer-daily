# Beans: how to draw a card

Every phrase gets one small drawing. It must be readable in one second at 44 px, with the caption covered, and it must not fit a neighbouring phrase just as well. Super minimal: decide the one thing the learner should see, then remove everything that doesn't serve it.

Code: `kit.mjs` (cast, faces, bubbles, signs), `poses.mjs` (riding, sitting, phoning, holding …), `things/*.mjs` (objects, described in `THINGS.md`), `cards/*.mjs` (the drawings), `sheet.mjs` (look at them), `build.mjs` (checks, writes `app/content/art.json`).

## 1. The colour rule
- **The solid orange bean is always the learner, whoever that is:** a woman or a man, 20 to 75. No hair, no beard, nothing that makes the bean one or the other (a helmet, an apron or a hat for the scene is fine). Nobody else is ever solid orange, and the learner is never outlined. In this file and in the code "he", "him" and `you` mean that bean.
- Whatever the learner says, thinks or does is orange too: bubble, arm, arrow, "?". What others say is ink (black).
- **With a bean in the picture, orange means the learner**, so objects use the pale fill (`S`). **Without beans, the object itself wears the orange** (`Y`) on its main surface.
- Only these colours exist: `I` ink, `Y` you, `P` paper (background), `S` soft peach, `T` tint (cloth, other people's hands). Ink turns white in dark mode, so never rely on "black" meaning night.
- **Black things and the dark** (a black shirt, a storm cloud, a cave), only where that is the point, are filled with `BLACK`, the one fixed colour, which stays dark in dark mode; always with an ink outline, and lines on it with `onBlack(path)`. Not for black beside white (two shirts): there ink next to paper shows both in either mode, while next to `BLACK` paper would be dark too.

## 2. Who is in the picture
Look at who says it (the listen line) and at `dir` (S or LS = he says it, L = he only hears it).
- **He says it** → he acts or speaks (orange bubble), the other person reacts. **Someone says it to him** (dir L) → they speak (ink bubble), he reacts.
- **"Anyone" / "either of you"**: if he can say it, he's the speaker. A statement about a situation (it's raining, the power's out, snake!) → him in that situation.
- **The same phrase exists as his line and hers** (I miss you / I miss you): the one speaking has the bubble or cloud. Never the same drawing twice.
- **A thing, food, place, number, time, colour** → no bean at all: one big object (or sign), filling the square.
- **A person word** (mom, older sister) → that person big, him small beside them, the *relationship* acted out.
- At most two beans. "They" is an ear at the wall, a door, or small beans in a bubble. The listener's face is where the joke is.

Cast: `you` · `her` (the learner's girlfriend: one long fall of hair down her back) · `him` (a woman learner's boyfriend: one solid quiff; the build puts him in by itself, see 9) · `mom` `gran` `dad` `gramps` `sis` `bro` · `kid` `girl` `baby` · `friend` `pal` (buddies) · `vendor` (checked krama) · `mass` (masseuse, bob on both sides) · `host` (bar staff, flower) · `waiter` (bow tie) · `driver` (cap) · `police` (cap with star) · `doc` (cross) · `boss` (tie) · `monk` (robe) · `any` (a stranger, nothing). Unknown "anyone" = `any`.

Everyday life has the same faces in new jobs. `her` only where the phrase is about love:
| in the phrase | bean |
|---|---|
| host mother, landlady, auntie, cook, cleaner | `mom` · an old lady `gran` |
| host father, landlord, uncle, neighbor | `dad` · an old man, village chief, achar `gramps` |
| nanny, young woman, colleague, Khmer teacher (woman) | `sis` · young man, colleague (man), repairman `bro` with the tool |
| pupils | `kid`, `girl`, two at most for a whole class |
| your own staff, café staff `waiter` · headmaster, official `boss` · guard `driver` · nurse, pharmacist `doc` · hairdresser `sis` with scissors |

## 3. Signs: one meaning each
| sign | means |
|---|---|
| `ask` "?" | a question. In the asker's bubble, next to a picture of the topic |
| `bang` "!" | alarm, too much, watch out. Not for ordinary cheer |
| badge `yes` ✓ / `no` ✗ | yes, have, done, allowed / no, not, none, don't, broken |
| `tickDashed` + badge `clock` | not yet |
| `tick` in a box | already, done |
| badge `more` (loop) | again, one more time. **One more thing** = badge `+` |
| badge `-` | less, minus, without |
| `clock(h,m)` | a clock time, with the real time on it. Small clock beside something = later, still, wait |
| `cal('+1')` | tomorrow; `−1` yesterday, `+7` next week, `−7` last week, a tick = today |
| hourglass | waiting, takes long |
| turtle / rabbit | slow / fast |
| `heart` | love, like. His orange, others' `S` with an outline |
| `spark` | beautiful, new, clean, great |
| `burst` | a sound or a bump: clink, knock, slam |
| `bolt` | anger. Electricity is a plug or a bulb |
| `drop` | rain, sweat, effort, nerves. `tear` for crying |
| `swirl` | dizzy, drunk, confused |
| `zzz` | asleep, sleepy |
| `music` | song, music |
| `steam` / `snow` | hot / cold |
| tangle in a bubble | talk he can't follow |
| bulb | an idea, I know, I get it. With ✗: I don't know |
| map pin | a place. With "?": where. Pin on him: here |
| tag with a number | a price. With "?": how much |
| three towers (`wat`) | Khmer, Cambodia. A globe = foreign, abroad |
| cloud | what someone wants, thinks or dreams. Bubble = what they say |
| arrow | movement and direction, orange when it's his |
| thumb / `stopHand` | good, OK / stop, enough, no need |
| `sompeah` | polite hello, thank you, sorry to elders and monks |
No letters or words, ever. Digits, ? ! + − × ½ and $ are fine. Big numbers take a comma (10,000). A price under an object: `priceTag('2,000')`. No flags, logos or real people.

## 4. Look-alikes
Phrases that get mixed up share one scene and differ in one clear thing: "I'm going" standing up, "I'm on my way" on the moto, "I have to go" pointing at the clock. Check every neighbour you're given. If two drawings could swap captions, change one.

## 5. Sizes and places
Grid 120 × 120. Ink stays inside 4…116, and the picture touches at least three sides of that square. Ground is y = 113.
- `SIZE.M` 44×60 normal, `Q` 46×48 squat (under a bubble), `L` 52×80 the subject or an elder, `S` 36×46 child or on a moto, `XS` 28×33 inside a bubble. Beans are roundish: never taller than 1.6 × their width.
- Two beans: x ≈ 30 and 88, facing each other (`dir: 1` looks right, `-1` left). A prop between them: 26 and 94.
- One bean and a prop: bean at x ≈ 36, prop centred near 88, 60.
- Hair needs room: `her`, `sis`, `host` and `girl` stick out about 12 behind their back.
- Full-width bubble: `bubble(7, 7, 106, 42, tailX, tipX, tipY, you)`, two slots at x ≈ 36 and 84, y ≈ 28. The tip ends 2–4 above the speaker's head (a bun, krama or cap is 6–14 taller). Small bubble: `bubble(7, 7, 60, 42, …)`.
- A relation in a bubble: XS bean, sign, XS bean at x ≈ 30, 60, 90.
- One idea per bubble, two at most. A bubble is for a topic that can't be shown; otherwise show the thing itself.
- Badge in a corner: `badge('yes', 90, 90)` over an object. Leave that corner of the object plain.
- Strokes: 5 everywhere (6 on a thing that fills the card), 4.5 for faces and small detail, his arm 6.5. Gaps between lines at least 5. Parts either overlap clearly (8+) or stay 3+ apart, never just touch.
- Painting order: far person, arms, body, his body, his arm, held prop, bubble, bubble content. `halo: 9` puts a clean gap round a bean in front of something.
- No arms unless the gesture carries the meaning. An arm starts inside the body and ends round. HIS arm across his own body: `self()`. Hands (`palm`, `thumb`, `stopHand`, `sompeah`) only when the hand is the point.
- Faces: one eye set, one mouth, a brow only for mad or sorry. Don't smile by default. With `brow`, use `ey: .62`.
- Body: wide = full or fat, `lean` 5–15 = tipsy, curious, shocked. Fallen or knocked over: rotate him up to 90. Asleep: upright bean, `eyes: 'shut'`, `zzz`, or a bed with just his head on the pillow.

## 5b. Poses: use these, don't redraw them
`import * as Q from '../poses.mjs'`. They work on a bean written as an object, so the pose knows where he stands:
```js
'cheers-uncle': () => { const h = { who: 'you', x: 30, y: 113, ...SIZE.M, mouth: 'grin' }, u = { who: 'gramps', x: 90, y: 113, ...SIZE.M, dir: -1 }
  return bean(u) + raise(u, 'mug') + bean(h) + raise(h, 'mug') },
```
| on top of a bean | whole scenes |
|---|---|
| `hold(b, 'mug', { k, rot, out, up })` in front of him | `ride('you', 60, 113, { helmet, dir, pass: 'her', passFace })` on a moto |
| `raise(b, 'mug')` held up high | `stool('you', x, 113)` sitting on a low stool |
| `call(b)` phone at the ear, `text(b)` looking at it | `atTable({ who: 'you' }, { who: 'her' }, thing('noodles', 60, 67, .56))` |
| `crossed(b)` `hips(b)` `shrug(b)` `wave(b)` `up(b)` arms | `bed('you', { eyes: 'shut' })` one head on the pillow; the top half stays free |
| `point(b, x, y)` straight arm, `reach(b, x, y, bend)` soft arm | `hammock('you', { tip: 14 })` |
| `shades(b)` sunglasses | `massage({ belly, press: [66, 50] })` him on the table, `mass` beside it |
| `bean({ ...b, hat: 'vendor' })` krama on his head (also `driver`, `police`, `doc`, `boss`, `waiter`) | `lying('you', x, y, { belly })`, `hug(a, b)`, `door(x, open)` |

See them all: `node sheet.mjs out.png cards/_poses.mjs`. Anything they don't cover you draw yourself with `arm`, `self`, `path`.

## 6. Things
An object lives in a 60 × 60 box centred on 0,0, as one string: one closed outline, one coloured surface (`fill="FILL"`), at most three inner lines, everything else `fill="var(--paper)"` or solid ink. No stroke attributes except `sw="4.5"` for fine lines. A detail drawn ON the coloured surface uses `CONTRAST` (`stroke="CONTRAST"`): it becomes paper on orange and ink on pale. Gaps of 8 or more between lines, so it survives at half size. Round corners. It must be recognisable by outline alone: pick the view everybody knows (side view of a moto, front view of a house).
Use: `thing('mug', x, y, scale, rotation, fill)`. Alone on a card: scale 1.7, fill `Y`, plus the detail that makes it unmistakable. In a hand or bubble: scale .62–.8, fill `S`; never under .6. What each object means, which way it faces and which need more room: `THINGS.md`.
Animals: outline, `FILL` body, one dot eye, no bean face.

## 7. Never
- **Nothing sexual, in any form**: no undressing, underwear, body parts, suggestive poses or shapes, no fruit or vegetable jokes, never two beans in a bed or on top of each other. A naughty phrase gets a clean everyday picture: a lamp, the moon, a closed door, a clock, a turtle for "slower", a feather for "gently", a heart. Hugging, holding hands and a kiss on the cheek with a heart between them are fine.
- Kids are never in a picture about love, bars or drinking.
- Respect: monks calm and never touched by a woman or joked about; no Buddha or king; nobody's feet or hand on an elder's head.
- Nobody is mocked for their body, skin or poverty.
- No blood or wounds: a plaster, a bandage, a thermometer.
- Nothing that forms a letter, a rude hand sign or a rude shape by accident. Long rounded sticks near a body are the usual mistake.

## 8. Drawing a batch
One file per batch in `cards/`, one line per card, ids exactly as in the deck:
```js
import * as K from '../kit.mjs'
const { bean, bubble, thing, arm, ask, badge, SIZE, S, Y } = K
export default {
  'eaten-yet': () => bean('any', 32, 113, { ...SIZE.Q, mouth: 'open' }) + bean('you', 88, 113, { ...SIZE.Q, dir: -1, mouth: 'grin' }) + bubble(7, 7, 106, 44, 34, 34, 61) + thing('rice', 38, 29, .62) + ask(84, 43, 40, K.I),
}
```
Look, always: `node sheet.mjs <out.png> cards/NN.mjs` (big), then with `--thumbs` (44 px, light and dark). Fix every LINT line it prints. Under 1,400 characters is normal, 2,600 is the limit.
Before you're done: cover the captions and ask what else each picture could mean. Then ask what a teenager would laugh at.

## 9. For a woman
The deck has two sides (decisions/0016): a woman gets some phrases with other words, and the partner's lines the other way round. Her drawings are the same ones, except:
- **By itself:** where a phrase is about the partner, or its text swaps "her" for "him", the build draws the same picture with `him` in place of `her` (`art-woman.json` holds only what differs). `bean('her', …)` in a card about love is right as it is.
- **Places traded:** where the couple's line changes sides (he says what she'd hear), the build trades their places: `you` becomes `him`, `her` becomes `you`, and bubbles, clouds, `arm` and `self` change color with them. A color written into the card by hand (`Y`, `I`, `path(…)`) stays, so use the helpers' last argument (`bubble(…, 1)`, `arm(…, 1)`) for what belongs to the learner.
- **By hand:** where that gives a wrong or muddled picture, or a woman's phrase shows another scene, draw it again in `cards-woman/`, same id. There `you` is her and `him` is her partner, and nothing is traded.
Look at both: `node sheet.mjs out.png <ids>` and the same with `--woman`.

## 10. For Say English
Its learner is Khmer: the driver, the waiter, the vendor, the nurse, the student; the others are foreigners (`friend`). Most of its drawings are Say Khmer's: `art: <id>` on the English phrase where the orange bean is still the one who learns (or nobody has a role), and in `english/art/*.mjs` `traded(cards['<id>'], 'driver')` where the two have to trade places: whoever was the driver is now orange, cap and all, and a foreigner stands where the learner was; bubbles, arms and question marks change hands with them. `traded(card)` without a name trades the couple. Only what fits neither way is drawn new.
