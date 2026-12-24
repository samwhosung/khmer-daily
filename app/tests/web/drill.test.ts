import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DRILL_RATE, type Deck, type DrillKind, type DrillPrice, type PriceKind } from '@shared/content'
import { confusions, dealNumbers, DRILL_ROUNDS, drillNumbers, drillPool, formatPrice, fullForm, makeRounds, pickDistractors, readyDrill, realistic, sayNumbers, step, type PriceOption } from '@web/lib/drill'
import { seeded } from '@web/lib/play/round'

const opt = (value: number, kind: PriceKind): PriceOption => ({ value, kind, display: formatPrice(value, kind) })
const usd = (d: number) => opt(d * DRILL_RATE, 'usd')
const price = (value: number, kind: DrillKind, id = `p${value}${kind}`): DrillPrice => ({
  id,
  value,
  kind,
  display: formatPrice(value, kind),
  km: '',
  r: '',
  spk: 'f',
  ctx: '🛒 vendor',
  audio: `${id}.mp3`,
  audioSlow: `${id}-slow.mp3`,
})

/** A spread of what the deck has: riel from 500 to 100,000, dollars with halves, mixed. */
const samples: PriceOption[] = [
  ...[500, 1000, 1500, 2000, 2500, 3500, 5000, 6000, 9000, 10_000, 12_000, 15_000, 25_000, 45_000, 60_000, 100_000].map((v) => opt(v, 'riel')),
  ...[1, 1.5, 2, 2.5, 3, 4.5, 7.5, 10, 12, 15, 25, 35, 45, 50].map(usd),
  ...[
    [1, 2000],
    [2, 1000],
    [3, 2000],
    [4, 3000],
    [10, 2000],
    [15, 2000],
  ].map(([d, r]) => opt(d * DRILL_RATE + r, 'mixed')),
]

describe('formatPrice', () => {
  it('writes riel, dollars (with cents only for halves) and mixed prices', () => {
    expect(formatPrice(500, 'riel')).toBe('500 riel')
    expect(formatPrice(15_000, 'riel')).toBe('15,000 riel')
    expect(formatPrice(3 * DRILL_RATE, 'usd')).toBe('$3')
    expect(formatPrice(2.5 * DRILL_RATE, 'usd')).toBe('$2.50')
    expect(formatPrice(3 * DRILL_RATE + 2000, 'mixed')).toBe('$3 + 2,000 riel')
  })

  // deck/build.py writes `display`; distractors are formatted here. They must look alike.
  it.skipIf(!existsSync('content/deck.json'))('matches every display the deck build wrote', () => {
    const deck = JSON.parse(readFileSync('content/deck.json', 'utf8')) as Deck
    expect(deck.drill?.prices.length).toBeGreaterThanOrEqual(150)
    for (const p of deck.drill!.prices) {
      expect(formatPrice(p.value, p.kind), p.id).toBe(p.display)
      expect(realistic(p), p.id).toBe(true)
    }
  })
})

describe('pickDistractors', () => {
  it('gives three realistic wrong answers, all different amounts from the answer and each other', () => {
    for (const p of samples)
      for (let seed = 1; seed <= 25; seed++) {
        const wrong = pickDistractors(p, seeded(seed))
        expect(wrong, p.display).toHaveLength(3)
        const all = [p, ...wrong]
        expect(new Set(all.map((o) => o.value)).size, p.display).toBe(4)
        expect(new Set(all.map((o) => o.display)).size, p.display).toBe(4)
        for (const o of wrong) {
          expect(realistic(o), `${o.display} for ${p.display}`).toBe(true)
          expect(o.display).toBe(formatPrice(o.value, o.kind))
        }
      }
  })

  it('never offers the same amount said another way ($1.50 is 6,000 riel)', () => {
    const p = opt(6000, 'riel')
    for (let seed = 1; seed <= 50; seed++) {
      const wrong = pickDistractors(p, seeded(seed))
      expect(wrong.map((o) => o.display)).not.toContain('$1.50')
      expect(wrong.map((o) => o.display)).not.toContain('$1 + 2,000 riel')
    }
  })

  it('draws on the classic slips: ពាន់ vs ម៉ឺន, the 1,500 / 6,000 swap, riel vs dollars', () => {
    const offered = (p: PriceOption) => new Set(Array.from({ length: 40 }, (_, s) => pickDistractors(p, seeded(s + 1)).map((o) => o.display)).flat())
    const for1500 = offered(opt(1500, 'riel'))
    expect(for1500).toContain('15,000 riel') // ×10
    expect(for1500).toContain('6,000 riel') // មួយ ពាន់ ប្រាំ vs ប្រាំមួយ ពាន់
    expect(for1500).toContain('$1.50') // riel vs dollars
    expect(offered(opt(20_000, 'riel'))).toContain('2,000 riel')
    expect(offered(usd(2))).toContain('2,000 riel')
    const mixed = offered(opt(3 * DRILL_RATE + 2000, 'mixed'))
    expect(mixed).toContain('$2 + 3,000 riel') // swapped
    expect(mixed).toContain('32,000 riel') // ដុល្លារ heard as ម៉ឺន
  })

  it('stays plausible: within about ten times the answer', () => {
    for (const p of samples)
      for (let seed = 1; seed <= 10; seed++)
        for (const o of pickDistractors(p, seeded(seed))) {
          expect(o.value / p.value, `${o.display} for ${p.display}`).toBeLessThanOrEqual(10)
          expect(p.value / o.value, `${o.display} for ${p.display}`).toBeLessThanOrEqual(10)
        }
  })

  it('the 1,500 / 6,000 swap goes both ways, for ពាន់ and ម៉ឺន', () => {
    expect(confusions(opt(1500, 'riel')).swap.map((o) => o.value)).toEqual([6000])
    expect(confusions(opt(60_000, 'riel')).swap.map((o) => o.value)).toEqual([15_000])
  })
})

describe('makeRounds', () => {
  const prices = [
    ...samples.map((s) => price(s.value, s.kind)),
    price(1500, 'riel', 'again-1500'), // the same amount said another way
    price(6000, 'mixed', 'mixed-6000'), // $1 + 2,000 = 6,000 riel too
  ]

  it('ten rounds of different amounts; the answer is among four options', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rounds = makeRounds(prices, seeded(seed))
      expect(rounds).toHaveLength(DRILL_ROUNDS)
      expect(new Set(rounds.map((r) => r.price.value)).size).toBe(DRILL_ROUNDS)
      for (const r of rounds) {
        expect(r.options).toHaveLength(4)
        expect(r.options[r.answer].display).toBe(r.price.display)
        expect(r.options[r.answer].value).toBe(r.price.value)
        expect(new Set(r.options.map((o) => o.value)).size).toBe(4)
      }
    }
  })

  it('takes the wrong answers the deck brings: a clock time has no amount to work with', () => {
    const time = { ...price(450, 'usd'), kind: 'time' as const, display: '7:30', wrong: ['6:30', '8:30', '7:13'] }
    const [round] = makeRounds([time], seeded(1))
    expect(round.options.map((o) => o.display).sort()).toEqual(['6:30', '7:13', '7:30', '8:30'])
    expect(round.options[round.answer].display).toBe('7:30')
  })

  it('shuffles where the answer sits', () => {
    const at = new Set(Array.from({ length: 10 }, (_, s) => makeRounds(prices, seeded(s + 1)).map((r) => r.answer)).flat())
    expect(at).toEqual(new Set([0, 1, 2, 3]))
  })
})

describe('beside the rounds', () => {
  const deck: Deck = existsSync('content/deck.json') ? JSON.parse(readFileSync('content/deck.json', 'utf8')) : null

  const ONE_TO_FIVE = ['មួយ', 'ពីរ', 'បី', 'បួន', 'ប្រាំ']
  const shown = (words: string[]) => new Set(drillPool(deck, 'prices', new Set(words)).map((p) => p.display))

  it.runIf(deck)('Today offers it from ten amounts on that he has met the words of, and only where there is something to hear', () => {
    expect(readyDrill(deck, new Set(ONE_TO_FIVE))).toBe(false)
    expect(readyDrill(deck, new Set([...ONE_TO_FIVE, 'ពាន់']))).toBe(true)
    expect(readyDrill({ ...deck, drill: undefined }, new Set(Object.keys(deck.lexicon)))).toBe(false)
    // Who learns English reads the figures: from the start.
    expect(readyDrill({ ...deck, course: 'en' }, new Set())).toBe(true)
  })

  it.runIf(deck)('asks only amounts he has met the words of; everything when that’s too few for a round', () => {
    const few = shown([...ONE_TO_FIVE, 'ពាន់'])
    expect(few).toContain('5,000 riel')
    expect(few).toContain('$3')
    // "Pi poan pram" is made of words he knows, but not the hundred that's left out.
    for (const not of ['2,500 riel', '6,000 riel', '10,000 riel', '$10', '$1.50']) expect(few).not.toContain(not)
    expect(shown([...ONE_TO_FIVE, 'ពាន់', 'រយ'])).toContain('2,500 riel')
    // Twelve is ten and two, met as one word or as two.
    for (const twelve of [['ដប់'], ['ដប់ពីរ']]) expect(shown([...ONE_TO_FIVE, 'ពាន់', ...twelve])).toContain('$12')
    expect(shown(ONE_TO_FIVE).size).toBe(new Set(drillNumbers(deck, 'prices').map((p) => p.display)).size)
    // With so little there are still ten rounds of four answers.
    const rounds = makeRounds(drillPool(deck, 'prices', new Set([...ONE_TO_FIVE, 'ពាន់'])), seeded(5))
    expect(rounds).toHaveLength(DRILL_ROUNDS)
    for (const r of rounds) expect(new Set(r.options.map((o) => o.display)).size).toBe(4)
  })

  it('a round begins with small whole amounts', () => {
    const all = [...samples.map((s) => price(s.value, s.kind)), price(6 * DRILL_RATE, 'usd')]
    for (let seed = 1; seed <= 20; seed++) {
      const steps = makeRounds(all, seeded(seed)).map((r) => step(r.price))
      expect(steps.slice(0, 3)).toEqual([0, 0, 0])
      expect(steps).toEqual([...steps].sort())
    }
    expect([price(450, 'time'), price(60, 'time')].map(step)).toEqual([1, 0])
  })

  it.runIf(deck)('to say: every amount once, in full, in his own voice, with what else is right', () => {
    const says = new Map(sayNumbers(deck, drillNumbers(deck, 'prices')).map((x) => [x.price.display, x]))
    const said = (display: string) => [says.get(display)?.price.r, says.get(display)?.also]
    expect(said('6,000 riel')).toEqual(['pram-muoy poan', []])
    expect(said('2,500 riel')).toEqual(['pi poan pram roy', ['pi poan pram']])
    expect(said('100,000 riel')).toEqual(['muoy saen', ['dop meun']])
    expect(says.get('$2')?.price.spk).toBe('m')
    for (const { price: p } of says.values()) {
      expect(fullForm(deck, p), p.id).toBeNull()
      expect(p.km, p.id).not.toMatch(/^អស់|បង$/)
    }
    expect(says.size).toBeGreaterThanOrEqual(65)
  })

  it.runIf(deck)('a round to say: ten different amounts, easy ones first, none that came up lately while there are others', () => {
    const prices = drillNumbers(deck, 'prices')
    const first = dealNumbers(deck, prices, [], seeded(1))
    const next = dealNumbers(deck, prices, first.map((x) => x.id), seeded(1))
    expect(new Set([...first, ...next].map((x) => x.price.display)).size).toBe(2 * DRILL_ROUNDS)
    expect(first.slice(0, 3).map((x) => step(x.price))).toEqual([0, 0, 0])
  })

  it.runIf(deck)('a price said without its last word gets it back; the others are whole', () => {
    const full = (display: string, end: RegExp) => deck.drill!.prices.filter((p) => p.display === display && end.test(p.km)).map((p) => fullForm(deck, p))
    expect(new Set(full('1,500 riel', /ប្រាំ(បង)?$/))).toEqual(new Set(['muoy poan pram roy', 'awh muoy poan pram roy']))
    expect(new Set(full('25,000 riel', /ប្រាំ(បង)?$/))).toEqual(new Set(['pi meun pram poan']))
    // Only the last word is missing from what he hears, so only that comes back: no "muoy" that nobody said, and no "bong".
    expect(new Set(full('15,000 riel', /ប្រាំ(បង)?$/))).toEqual(new Set(['muoy meun pram poan', 'meun pram poan']))
    for (const whole of ['500 riel', '5,000 riel', '$5', '$1 + 2,000 riel']) expect(new Set(full(whole, /./))).toEqual(new Set([null]))
  })
})
