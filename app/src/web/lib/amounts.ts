// Saying a number in Khmer: "15000", "$5" or "2.50" typed in the search box becomes the words he
// says at a stall. The words follow the deck's price drill (deck/builder/prices.py);
// tests/web/amounts.test.ts checks them against every price in it.
import { ownVoice, ownWord, type Deck, type Lexeme } from '@shared/content'
import { compactKhmer } from './khmerText'

/** An amount as typed: riel, dollars (with cents), or just a number. */
export interface Amount {
  kind: 'riel' | 'usd' | 'number'
  value: number
  /** "15,000 riel", "$2.50", "42". */
  display: string
}

export interface SpokenAmount extends Amount {
  km: string
  r: string
  /** The deck's words in it, in the order they're said. */
  words: Lexeme[]
  /** Said as the nearest amount that can be paid (`display` is that one): $19.99 is about $20. */
  about?: boolean
}

const MAX = 999_999_999
/** Below this a bare number is a count, from here on it's riel (the smallest note is 100). */
const RIEL_FROM = 100

/** Khmer digits work too. */
const latinDigits = (s: string) => s.replace(/[\u17e0-\u17e9]/g, (d) => String(d.charCodeAt(0) - 0x17e0))

const dollars = (value: number) => `$${value.toLocaleString('en-US', { minimumFractionDigits: value % 1 ? 2 : 0, maximumFractionDigits: 2 })}`

/** The amount in a search, if that's all it is (and not a phone number): 15000, 15,000, 15k, 5000 riel, $5, 2.50, 3 dollars, 7. */
export function parseAmount(query: string): Amount | null {
  const m = /^(\$)?\s*(?!0[\d\s])(\d{1,3}(?:[,\s]\d{3})+|\d+)(\.\d{1,2})?\s*(k)?\s*(\$|usd|dollars?|bucks?|riels?|r|៛|រៀល|ដុល្លារ)?$/i.exec(latinDigits(query.trim()))
  if (!m) return null
  const [, sign, whole, cents, thousand, unit = ''] = m
  const value = Math.round((Number(whole.replace(/[,\s]/g, '')) + Number(cents ?? 0)) * (thousand ? 1000 : 1) * 100) / 100
  if (value > MAX) return null
  const riel = /^(r|៛|រៀល)/i.test(unit)
  const usd = !!sign || (!!unit && !riel) || (!!cents && !thousand && !riel)
  if (usd) return { kind: 'usd', value, display: dollars(value) }
  if (value % 1) return null
  // 2026 or 105 can't be paid in riel (no note under 100), so it's just a number.
  if (value >= RIEL_FROM && value % 100 === 0) return { kind: 'riel', value, display: `${value.toLocaleString('en-US')} riel` }
  return riel ? null : { kind: 'number', value, display: value.toLocaleString('en-US') }
}

const DIGITS = ['សូន្យ', 'មួយ', 'ពីរ', 'បី', 'បួន', 'ប្រាំ', 'ប្រាំមួយ', 'ប្រាំពីរ', 'ប្រាំបី', 'ប្រាំបួន']
const TENS = ['', 'ដប់', 'ម្ភៃ', 'សាមសិប', 'សែសិប', 'ហាសិប', 'ហុកសិប', 'ចិតសិប', 'ប៉ែតសិប', 'កៅសិប']
const FIVE = DIGITS[5]
const UNITS: [number, string][] = [[1_000_000, 'លាន'], [100_000, 'សែន'], [10_000, 'ម៉ឺន'], [1000, 'ពាន់'], [100, 'រយ']] // prettier-ignore

/** The words of a whole number, biggest unit first: 25,000 is two ten-thousands, five thousands. */
function numberWords(value: number): string[] {
  if (value < 10) return [DIGITS[value]]
  if (value < 100) return [TENS[Math.floor(value / 10)] + (value % 10 ? DIGITS[value % 10] : '')]
  const words: string[] = []
  let rest = value
  for (const [unit, word] of UNITS) {
    const count = Math.floor(rest / unit)
    rest %= unit
    if (count) words.push(...numberWords(count), word)
  }
  return rest ? [...words, ...numberWords(rest)] : words
}

/** The figures in a Khmer text written out as the phrases have them: ម៉ោង៥ is ម៉ោងប្រាំ, ១៥ដុល្លារ is ដប់ប្រាំដុល្លារ. */
export const sayFigures = (s: string) =>
  latinDigits(s)
    .replace(/(\d),(?=\d{3})/g, '$1')
    .replace(/(^|[^\d:.,])(\d{1,6})(?![\d:.,])/g, (_, before: string, n: string) => before + numberWords(Number(n)).join(''))

/** What can follow a number and make it another one: ប្រាំ is five, ប្រាំមួយ six; ដប់ is ten, ដប់ប្រាំ fifteen. */
export const GOES_ON = DIGITS.slice(1, 6)

const TEENS = 'ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')
const TIES = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')
const ONES = 'one two three four five six seven eight nine'.split(' ')
const IN_WORDS = new RegExp(`\\b(?:(${TEENS.join('|')})|(${TIES.join('|')})(?:[ -]?(${ONES.join('|')}))?)\\b`, 'gi')

/** English numbers from ten to ninety-nine in figures: "sixty-five" is 65. The small ones are words of many phrases. */
export const figures = (s: string) =>
  s.replace(IN_WORDS, (_, teen?: string, ty?: string, one?: string) =>
    String(teen ? 10 + TEENS.indexOf(teen.toLowerCase()) : 20 + 10 * TIES.indexOf(ty!.toLowerCase()) + (one ? 1 + ONES.indexOf(one.toLowerCase()) : 0)),
  )

/**
 * Riel the way it's said at a stall: after a final five the unit is dropped when it's the next one
 * down, so 2,500 is "two thousand five". Only X,500 and X5,000, like the drill.
 */
export function rielWords(value: number, colloquial = true): string[] {
  const words = numberWords(value)
  const short = words.length === 4 && words[2] === FIVE && ['ម៉ឺន,ពាន់', 'ពាន់,រយ'].includes(`${words[1]},${words[3]}`)
  return colloquial && short ? words.slice(0, 3) : words
}

/** Every word a price of the drill is made of. Six is a word of its own ("five-one"), so the longer ones come first. */
const PRICE_WORD = new RegExp([...DIGITS, ...TENS.slice(1), ...UNITS.map(([, word]) => word), 'ដុល្លារ', 'កន្លះ', 'រៀល', 'អស់', 'បង'].sort((a, b) => b.length - a.length).join('|'), 'g')

/** The words of a price said in Khmer, twelve as ten and two; null if there's anything else in it. */
export function priceWords(km: string): string[] | null {
  const words = km.match(PRICE_WORD) ?? []
  return words.length && words.join('') === km ? words : null
}

/** Riel in one US cent, as change is given (4,000 to the dollar). */
const RIEL_PER_CENT = 40

/** A dollar price as it's paid: the smallest note is 100 riel, so $19.99 is $20, and a price is never nothing. */
const payable = (value: number) => (value && Math.max(1, Math.round((value * 100 * RIEL_PER_CENT) / 100))) / RIEL_PER_CENT

/** Dollars: a half is "kon-lah"; other cents are paid in riel, so $2.25 is two dollars, one thousand. */
function dollarWords(value: number): string[] {
  const whole = Math.floor(value)
  const riel = Math.round((value - whole) * 100 * RIEL_PER_CENT)
  const words = whole || !riel ? [...numberWords(whole), 'ដុល្លារ'] : []
  if (!riel) return words
  return whole && riel === 50 * RIEL_PER_CENT ? [...words, 'កន្លះ'] : [...words, ...rielWords(riel)]
}

/** A word of the deck, or a number like twenty-three as its two halves. */
function lexemes(lexicon: Deck['lexicon'], km: string): Lexeme[] | null {
  if (lexicon[km]) return [lexicon[km]]
  const tens = TENS.find((t) => t && km.startsWith(t))
  const ones = tens && km.slice(tens.length)
  return tens && ones && lexicon[tens] && lexicon[ones] ? [lexicon[tens], lexicon[ones]] : null
}

/** How an amount is said, from the deck's own words; null if a word is missing. */
export function sayAmount(deck: Deck, amount: Amount, colloquial = true): SpokenAmount | null {
  const { kind } = amount
  const value = kind === 'usd' ? payable(amount.value) : amount.value
  const about = value !== amount.value
  const spoken = kind === 'usd' ? dollarWords(value) : kind === 'riel' ? rielWords(value, colloquial) : numberWords(value)
  const parts = spoken.map((km) => lexemes(deck.lexicon, km))
  if (!parts.every((p) => p !== null)) return null
  return { ...amount, ...(about && { about, display: dollars(value) }), km: parts.map((p) => p.map((w) => w.km).join('')).join(''), r: parts.map((p) => p.map((w) => w.r).join('-')).join(' '), words: parts.flat() }
}

/** Clips that already say exactly this: the learner's own voice first (a phrase, then the price drill), then the drill's other one. */
export function amountClips(deck: Deck, said: SpokenAmount): { audio: string; slow: string } | null {
  const same = (x: { km: string }) => compactKhmer(x.km) === said.km
  const note = deck.notes.find((n) => same(n) && n.sayAudio) ?? deck.notes.find(same)
  if (said.words.length === 1) {
    const audio = ownWord(deck, said.words[0])
    if (audio) return { audio, slow: note?.sayAudioSlow ?? note?.audioSlow ?? audio }
  }
  if (note?.sayAudio) return { audio: note.sayAudio, slow: note.sayAudioSlow ?? note.audioSlow }
  const prices = deck.drill?.prices.filter(same) ?? []
  const price = prices.find((p) => p.spk === ownVoice(deck)) ?? prices[0]
  return price ? { audio: price.audio, slow: price.audioSlow } : null
}

/** The clips of its words one by one, in the learner's own voice, to be joined (lib/joinClips.ts). */
export const amountWordClips = (deck: Deck, said: SpokenAmount): string[] => said.words.flatMap((w) => ownWord(deck, w) ?? [])
