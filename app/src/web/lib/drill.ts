// The number drill: hear a price (in English Daily also a clock time or a phone number) and pick it
// from four, or see one and say it. Pure functions (no state, no events, no sync); the screens are
// routes/Drill.tsx and components/play/SayNumbers.tsx. What works out wrong answers here is about money: a time or a phone number brings its own (DrillPrice.wrong).
import { courseOf, DRILL_RATE, ownVoice, type Deck, type DrillPrice, type DrillKind } from '@shared/content'
import { priceWords, rielWords, sayAmount } from './amounts'
import { freshFirst, shuffle, type Rng } from './play/round'

export const DRILL_ROUNDS = 10

/** What a round is about; /drill/<set>. Khmer Daily's deck has prices only. */
export const DRILL_SETS = ['prices', 'times', 'phones'] as const
export type DrillSet = (typeof DRILL_SETS)[number]

export const drillSet = (p: DrillPrice): DrillSet => (p.kind === 'time' ? 'times' : p.kind === 'phone' ? 'phones' : 'prices')
/** The numbers of one set. */
export const drillNumbers = (deck: Deck, set: DrillSet): DrillPrice[] => deck.drill?.prices.filter((p) => drillSet(p) === set) ?? []
/** The sets this deck has. */
export const drillSets = (deck: Deck): DrillSet[] => DRILL_SETS.filter((set) => deck.drill?.prices.some((p) => drillSet(p) === set))

/** Enough different amounts for a round. */
const enough = (prices: readonly DrillPrice[]) => new Set(prices.map((p) => p.value)).size >= DRILL_ROUNDS

/** "Dol-laa" and "riel": he says them himself, nobody has to teach him. */
const OWN_WORDS = ['ដុល្លារ', 'រៀល']

/** The prices made only of words he has met (Met.words), the one people drop at the end included ("muoy poan pram" is a thousand five hundred). */
function metPrices(deck: Deck, met: ReadonlySet<string>): DrillPrice[] {
  const words = new Set([...OWN_WORDS, ...[...met].flatMap((w) => priceWords(w) ?? [])])
  const knows = (km: string) => priceWords(km)?.every((w) => words.has(w)) ?? false
  return drillNumbers(deck, 'prices').filter((p) => knows(p.km) && (p.kind !== 'riel' || knows(rielWords(p.value, false).join(''))))
}

/** Whether Today offers it. In Khmer Daily: once he has met the words of enough amounts. Who learns English reads the figures anyway. */
export const readyDrill = (deck: Deck, met: ReadonlySet<string>): boolean => (courseOf(deck) === 'en' ? drillSets(deck).length > 0 : enough(metPrices(deck, met)))

/** What a round is dealt from: the amounts he has met the words of. All of them for whoever came by the link in Numbers & money with too few. */
export function drillPool(deck: Deck, set: DrillSet, met: ReadonlySet<string>): DrillPrice[] {
  const his = courseOf(deck) === 'km' ? metPrices(deck, met) : []
  return enough(his) ? his : drillNumbers(deck, set)
}

/** 0: up to ten dollars or ten thousand riel, whole; a full hour. 1: more than that. 2: with cents, or riel on top. */
export function step({ kind, value, display }: DrillPrice): 0 | 1 | 2 {
  if (kind === 'phone') return 0
  if (kind === 'time') return value % 60 ? 1 : 0
  if (/[.+]/.test(display) || (kind === 'riel' && value % 1000)) return 2
  return value <= (kind === 'usd' ? 10 * DRILL_RATE : 10_000) ? 0 : 1
}

/** How many easy ones a round begins with, at least. */
const EASY = 3
/** The first `n` of these, a few easy ones always among them, and those first. Not smallest to biggest: that would be a hint. */
function easyFirst(prices: DrillPrice[], n: number): DrillPrice[] {
  const easy = prices.filter((p) => step(p) === 0).slice(0, EASY)
  return [...easy, ...prices.filter((p) => !easy.includes(p))].slice(0, n).sort((a, b) => step(a) - step(b))
}

/** A price said without its last word gets it back: "muoy poan pram roy" for "muoy poan pram" (1,500). Null for the others. */
export function fullForm(deck: Deck, p: DrillPrice): string | null {
  if (p.kind !== 'riel' || !/ប្រាំ(បង)?$/.test(p.km)) return null
  const unit = sayAmount(deck, { kind: 'riel', value: p.value, display: p.display }, false)?.words.at(-1)?.r
  // Only that word is added to what he heard: "meun pram" is short for "meun pram poan". "Bong" isn't part of the price.
  return unit ? `${p.r.replace(/ bong$/, '')} ${unit}` : null
}

/** One amount to say: how it's shown to him, and what else would be right. */
export interface SayNumber {
  id: string
  price: DrillPrice
  also: string[]
}

/** "Bong" and "that comes to" are for hearing: they aren't part of the amount. The build's ids say how each one is said (deck/builder/prices.py, english/numbers.py). */
const AROUND = /-(bong|total)\b/
const OTHER_WAY = /-(riel|short|past|oh)\b/

/** "Riel" at the end is said or left off. */
const bare = (r: string) => r.replace(/ riel$/, '')

/** Each amount once, said in full and in his own voice where there is one. One that the deck only has cut short is left out. */
export function sayNumbers(deck: Deck, prices: readonly DrillPrice[]): SayNumber[] {
  const same = new Map<string, DrillPrice[]>()
  for (const p of prices) if (!AROUND.test(p.id)) same.set(p.display, [...(same.get(p.display) ?? []), p])
  const rank = (p: DrillPrice) => (OTHER_WAY.test(p.id) ? 2 : 0) + (p.spk === ownVoice(deck) ? 0 : 1)
  return [...same.values()].flatMap((ways) => {
    const [price] = ways.filter((p) => !fullForm(deck, p)).sort((a, b) => rank(a) - rank(b))
    if (!price) return []
    const also = new Set([...ways.map((p) => p.r), ...(price.also ?? [])].filter((r) => bare(r) !== bare(price.r)))
    return [{ id: price.id, price, also: [...also].slice(0, 2) }]
  })
}

/** A round of saying them: what hasn't come up lately, easy ones first. */
export function dealNumbers(deck: Deck, prices: readonly DrillPrice[], used: readonly string[], rng: Rng, n = DRILL_ROUNDS): SayNumber[] {
  const by = new Map(sayNumbers(deck, prices).map((x) => [x.price, x]))
  return easyFirst(freshFirst([...by.keys()], used, rng), n).map((p) => by.get(p)!)
}

/** An answer button: an amount (in riel, dollars at DRILL_RATE) and how it's written. */
export interface PriceOption {
  value: number
  kind: DrillKind
  display: string
}

export interface DrillRound {
  price: DrillPrice
  /** Four answers, shuffled; options[answer] is the price. Amounts, or only their text where the deck brings its own (`wrong`). */
  options: (Partial<PriceOption> & Pick<PriceOption, 'display'>)[]
  answer: number
}

const riel = (n: number) => `${n.toLocaleString('en-US')} riel`

/** "2,500 riel", "$3", "$2.50", "$3 + 2,000 riel": the same text deck/build.py writes in `display`. */
export function formatPrice(value: number, kind: DrillKind): string {
  if (kind === 'riel') return riel(value)
  if (kind === 'usd') {
    const d = value / DRILL_RATE
    return Number.isInteger(d) ? `$${d}` : `$${d.toFixed(2)}`
  }
  const d = Math.floor(value / DRILL_RATE)
  return `$${d} + ${riel(value - d * DRILL_RATE)}`
}

const option = (value: number, kind: DrillKind): PriceOption => ({ value, kind, display: formatPrice(value, kind) })
const inRiel = (v: number) => option(v, 'riel')
const inUsd = (dollars: number) => option(Math.round(dollars * DRILL_RATE), 'usd')
const mixed = (dollars: number, rielPart: number) => option(dollars * DRILL_RATE + rielPart, 'mixed')

/**
 * A price someone could actually say at a market: riel in 500s from 500 to 100,000, dollars
 * in halves from $1 to $100, or whole dollars plus 1,000–3,000 riel.
 */
export function realistic(o: PriceOption): boolean {
  if (!Number.isFinite(o.value)) return false
  if (o.kind === 'riel') return o.value >= 500 && o.value <= 100_000 && o.value % 500 === 0
  const d = Math.floor(o.value / DRILL_RATE)
  if (o.kind === 'usd') return o.value % (DRILL_RATE / 2) === 0 && o.value >= DRILL_RATE && d <= 100
  const r = o.value - d * DRILL_RATE
  return d >= 1 && d <= 100 && r >= 1000 && r <= 3000 && r % 1000 === 0
}

export type Slip = 'scale' | 'swap' | 'currency' | 'near'

/**
 * Wrong answers he could really hear instead of `p`, by the kind of slip:
 * - scale: ពាន់ vs ម៉ឺន, ×10 or ÷10 (1,500 / 15,000 riel, $2 / $20)
 * - swap: the same words in another order (មួយ ពាន់ ប្រាំ 1,500 vs ប្រាំមួយ ពាន់ 6,000; $3 + 2,000 vs $2 + 3,000)
 * - currency: riel vs dollars (5,000 riel / $5; ពីរ ដុល្លារ vs ពីរ ម៉ឺន; បី ដុល្លារ ពីរ ពាន់ vs 32,000 riel)
 * - near: a neighbouring amount, or the price with its tail missed
 * Not filtered: some fall outside what's realistic (see pickDistractors).
 */
export function confusions(p: PriceOption): Record<Slip, PriceOption[]> {
  const v = p.value
  if (p.kind === 'riel') {
    const swap: PriceOption[] = []
    for (const unit of [1000, 10_000]) {
      const lead = Math.floor(v / unit)
      const rest = v - lead * unit
      if (lead >= 1 && lead <= 4 && rest === unit / 2) swap.push(inRiel((lead + 5) * unit)) // 1,500 → 6,000
      if (lead >= 6 && lead <= 9 && rest === 0) swap.push(inRiel((lead - 5) * unit + unit / 2)) // 6,000 → 1,500
    }
    const [step, far] = v < 10_000 ? [500, 1000] : [1000, 5000]
    return {
      scale: [inRiel(v * 10), inRiel(v / 10)],
      swap,
      currency: [inUsd(v / 1000), inUsd(v / 10_000)],
      near: [inRiel(v + step), inRiel(v - step), inRiel(v + far), inRiel(v - far)],
    }
  }
  if (p.kind === 'usd') {
    const d = v / DRILL_RATE
    const step = d < 10 ? 0.5 : 5
    return {
      scale: [inUsd(d * 10), inUsd(d / 10)],
      swap: Number.isInteger(d) ? [] : [inUsd(Math.floor(d)), mixed(Math.floor(d), 1000)], // dropped or misheard កន្លះ
      currency: [inRiel(d * 1000), inRiel(d * 10_000)],
      near: [inUsd(d + step), inUsd(d - step), inUsd(d + 1), inUsd(d - 1)],
    }
  }
  const d = Math.floor(v / DRILL_RATE)
  const r = v - d * DRILL_RATE
  return {
    scale: [],
    swap: [mixed(r / 1000, d * 1000)],
    currency: [inRiel(d * 10_000 + r)],
    near: [inUsd(d), mixed(d, r + 1000), mixed(d, r - 1000), mixed(d + 1, r), mixed(d - 1, r)],
  }
}

/** Plain neighbours in the same currency, further and further out: the fallback when the slips run dry. */
function* neighbours(p: PriceOption): Generator<PriceOption> {
  const d = Math.floor(p.value / DRILL_RATE)
  for (let k = 1; k < 400; k++) {
    if (p.kind === 'riel') yield* [inRiel(p.value + k * 500), inRiel(p.value - k * 500)]
    else if (p.kind === 'usd') yield* [inUsd(p.value / DRILL_RATE + k * 0.5), inUsd(p.value / DRILL_RATE - k * 0.5)]
    else yield* [mixed(d + k, p.value - d * DRILL_RATE), mixed(d - k, p.value - d * DRILL_RATE)]
  }
}

/**
 * `n` wrong answers for `p`: realistic, each a different kind of slip where possible, and
 * never the same amount as the answer or each other (6,000 riel and $1.50 would both be right).
 */
export function pickDistractors(p: PriceOption, rng: Rng = Math.random, n = 3): PriceOption[] {
  const values = new Set([p.value])
  const texts = new Set([p.display])
  const out: PriceOption[] = []
  const take = (o: PriceOption) => {
    if (!realistic(o) || values.has(o.value) || texts.has(o.display)) return false
    values.add(o.value)
    texts.add(o.display)
    out.push(o)
    return true
  }
  // One from each kind of slip in turn, in a random order.
  const pools = shuffle(Object.values(confusions(p)), rng).map((pool) => shuffle(pool, rng))
  while (out.length < n && pools.some((pool) => pool.length)) {
    for (const pool of pools) {
      while (pool.length && !take(pool.shift()!));
      if (out.length === n) break
    }
  }
  for (const o of neighbours(p)) {
    if (out.length === n) break
    take(o)
  }
  return out
}

/** `n` rounds from different amounts, easy ones first, each with the price and three distractors in a random order. */
export function makeRounds(prices: DrillPrice[], rng: Rng = Math.random, n = DRILL_ROUNDS): DrillRound[] {
  const seen = new Set<number>()
  const picked = shuffle(prices, rng).filter((p) => !seen.has(p.value) && seen.add(p.value))
  return easyFirst(picked, n).map((price) => {
    const right: PriceOption = { value: price.value, kind: price.kind, display: price.display }
    const options: DrillRound['options'] = shuffle([right, ...(price.wrong?.map((display) => ({ display })) ?? pickDistractors(right, rng))], rng)
    return { price, options, answer: options.indexOf(right) }
  })
}
