// A message in Khmer script, as people really type it: no spaces, a few typos, stretched vowels,
// emoji. Cuts it into the words the deck knows. Pure functions; nothing leaves the phone.

export const KHMER = /[\u1780-\u17ff]/

/**
 * Khmer without spaces or zero-width characters, so "ស្រួល ណាស់" matches "ស្រួលណាស់". Under another letter
 * ដ and ត look exactly the same, and people type either: both become ត (សួស្ដី is សួស្តី).
 */
export const compactKhmer = (s: string) => s.replace(/[\s\u200b-\u200d\u2060]/g, '').replace(/\u17d2\u178a/g, '\u17d2\u178f')

/** A Khmer character group: a letter with its subscripts, vowel and signs. Words never start or end inside one. */
const GROUP = /[\u1780-\u17b3](?:\u17d2[\u1780-\u17b3]|[\u17b6-\u17d1\u17d3\u17dd])*|\u17d7/gu

/**
 * The same text written one way: some keyboards store a vowel as two halves, or its parts in
 * another order, and a stretched "ណាស់់់" or "បងងងង" is the plain word.
 */
const tidy = (s: string) =>
  compactKhmer(s.normalize('NFC'))
    .replace(/ឣ/g, 'អ')
    .replace(/េ+ី/g, 'ើ')
    .replace(/េ+ា/g, 'ោ')
    .replace(/ំា/g, 'ាំ')
    .replace(/ំុ/g, 'ុំ')
    .replace(/([\u17b6-\u17d1])\1+/g, '$1')
    // Not ទឹកកក (ice), nor កកកុញ (crowded).
    .replace(/([\u1780-\u17b3\u17d7])\1{2,}/g, (run, letter: string) => (run === 'កកក' ? run : letter))

/** Without the small signs that are often left out or swapped (ណាស for ណាស់, ញុាំ for ញ៉ាំ). */
const bare = (s: string) => s.replace(/\u17bb(?=\u17b6)/g, '').replace(/[\u17c9-\u17ce\u17d1]/g, '')

/** Everyday spellings of words the deck writes another way. */
const SPELLINGS: Record<string, string> = {
  អោយ: 'ឲ្យ', ឱ្យ: 'ឲ្យ', ស្រឡាញ់: 'ស្រលាញ់', អ្វី: 'អី', អ៊ីចឹង: 'អញ្ចឹង', អីចឹង: 'អញ្ចឹង', មិច: 'ម៉េច',
  ចា: 'ចាស', ចា៎: 'ចាស', ញុំ: 'ខ្ញុំ', អីឡូវ: 'ឥឡូវ', ឥលូវ: 'ឥឡូវ', លឺ: 'ឮ', រឺ: 'ឬ', ហ្និង: 'ហ្នឹង', ហ្នុង: 'ហ្នឹង',
} // prettier-ignore

/** The same for text there's no word list for (English Daily's meanings): spellings people swap freely, wherever they stand. */
const SWAPPED: [RegExp, string][] = [
  [/អោយ|ឱ្យ/g, 'ឲ្យ'],
  [/ស្រ[ឡល]ាញ់?/g, 'ស្រលាញ់'],
  [/ជំរាប/g, 'ជម្រាប'],
  [/អ្វី/g, 'អី'],
  [/អ៊ីចឹង|អីចឹង|អញ្ចឹង/g, 'អញ្ចឹង'],
  [/ញុ?ាំ|ញ៉ាំ/g, 'ញ៉ាំ'],
  // Two words for "not", two for "eat" (but not the end of ម្ហូប, "food").
  [/មិន/g, 'អត់'],
  [/(^|[^\u17d2])ហូប/g, '$1ញ៉ាំ'],
]

/** A Khmer text for comparing: no spaces, one spelling. Both sides have to go through it. */
export const oneSpelling = (s: string) => SWAPPED.reduce((t, [from, to]) => t.replace(from, to), tidy(s))

/** Shorter words than this are too easily one letter from another word to be guessed from a typo. */
const TYPO_LENGTH = 5

interface Dictionary {
  exact: Set<string>
  /** Without the small signs → the word. */
  loose: Map<string, string>
  /** With one character left out → the word: two words a typo apart meet here. */
  typos: Map<string, string>
  /** The longest word, in character groups. */
  longest: number
}

/** Any list of Khmer words, as the keys. */
type Words = Record<string, unknown>

const dictionaries = new WeakMap<Words, Dictionary>()

function* leaveOneOut(s: string) {
  for (let i = 1; i < s.length; i++) yield s.slice(0, i) + s.slice(i + 1)
}

function dictionary(lexicon: Words): Dictionary {
  let d = dictionaries.get(lexicon)
  if (d) return d
  d = { exact: new Set(), loose: new Map(), typos: new Map(), longest: 1 }
  for (const km of Object.keys(lexicon)) {
    const word = tidy(km)
    d.exact.add(km)
    if (word !== km) d.loose.set(word, km)
    if (!d.loose.has(bare(word))) d.loose.set(bare(word), km)
    if (word.length >= TYPO_LENGTH) for (const s of [word, ...leaveOneOut(word)]) if (!d.typos.has(s)) d.typos.set(s, km)
    d.longest = Math.max(d.longest, word.match(GROUP)?.length ?? 1)
  }
  for (const [spelling, km] of Object.entries(SPELLINGS)) if (lexicon[km] && !lexicon[spelling]) d.loose.set(tidy(spelling), km)
  dictionaries.set(lexicon, d)
  return d
}

/** A bit of a message: a word of the deck, or (no `km`) something it doesn't know, as written. */
export interface MessagePart {
  text: string
  km?: string
  /** `km` is only a guess: a letter away from what's written. */
  typo?: boolean
}

// Cutting costs: fewest unknown groups first, then fewest (so longest) words, exact spelling preferred.
const COST = { exact: 1, loose: 1.2, typo: 2.2, unknown: 3 }

/** Cut one unbroken run of Khmer into words. */
function cut(run: string, d: Dictionary): MessagePart[] {
  const groups = run.match(GROUP) ?? []
  const n = groups.length
  const best: { cost: number; from: number; km?: string; typo?: boolean }[] = [{ cost: 0, from: 0 }]
  for (let end = 1; end <= n; end++) {
    best[end] = { cost: best[end - 1].cost + COST.unknown, from: end - 1 }
    let text = ''
    for (let from = end - 1; from >= 0 && end - from <= d.longest + 1; from--) {
      text = groups[from] + text
      const offer = (km: string | undefined, price: number) => {
        const cost = best[from].cost + price
        if (km && cost < best[end].cost) best[end] = { cost, from, km, ...(price === COST.typo && { typo: true }) }
      }
      if (d.exact.has(text)) offer(text, COST.exact)
      else if (d.loose.has(text) || d.loose.has(bare(text))) offer(d.loose.get(text) ?? d.loose.get(bare(text)), COST.loose)
      else if (text.length >= TYPO_LENGTH) for (const s of [text, ...leaveOneOut(text)]) offer(d.typos.get(s), COST.typo)
    }
  }
  const parts: MessagePart[] = []
  for (let end = n; end > 0; end = best[end].from) {
    const { from, km, typo } = best[end]
    const text = groups.slice(from, end).join('')
    if (!km && parts[0] && !parts[0].km) parts[0].text = text + parts[0].text
    else parts.unshift({ text, km, ...(typo && { typo }) })
  }
  // ៗ says the word before it twice: nothing to explain.
  return parts.filter((p, i) => !(i > 0 && /^ៗ+$/.test(p.text)))
}

/** A message as a row of words. Punctuation and emoji are left out; other scripts stay as they are. */
export function cutMessage(message: string, lexicon: Words): MessagePart[] {
  const d = dictionary(lexicon)
  return [...message.matchAll(/[\u1780-\u17d3\u17d7\u17dd\s\u200b-\u200d]+|[\p{L}\p{M}\p{N}'’]+/gu)].flatMap(([bit]) =>
    KHMER.test(bit) ? cut(tidy(bit), d) : bit.trim() ? [{ text: bit }] : [],
  )
}

/** Pairs of neighbouring character groups: compares Khmer texts when there's no word list (English Daily). */
export function khmerPairs(s: string): string[] {
  const groups = oneSpelling(s).match(GROUP) ?? []
  return groups.slice(1).map((g, i) => groups[i] + g)
}

/** Letter groups of the longest word there is; what's longer is more than one. */
const LONGEST_WORD = 8

/**
 * The words that a list of Khmer terms is made of, for a course without a Khmer word list (English
 * Daily's meanings): every term that can't be put together from shorter ones. Pauses now and then.
 */
export function* wordsOf(terms: Iterable<string>): Generator<undefined, Words> {
  const list = new Set<string>()
  for (const t of terms) for (const w of t.split(/[^\u1780-\u17d3\u17d7\u17dd]+/)) if (w) list.add(w)
  yield
  const found: Words = {}
  const madeUp = (groups: string[]): boolean => {
    const upTo = [true]
    for (let end = 1; end <= groups.length; end++) {
      let text = ''
      upTo[end] = false
      for (let from = end - 1; from >= 0 && !upTo[end]; from--) {
        text = groups[from] + text
        upTo[end] = upTo[from] && Object.hasOwn(found, text)
      }
    }
    return upTo[groups.length]
  }
  let done = 0
  const cutUp = [...list].map((w) => ({ w, groups: w.match(GROUP) ?? [] })).filter((x) => x.groups.length && x.groups.length <= LONGEST_WORD)
  for (const { w, groups } of cutUp.sort((a, b) => a.groups.length - b.groups.length)) {
    if (!madeUp(groups)) found[w] = true
    if (++done % 100 === 0) yield
  }
  return found
}

/**
 * Whether a Khmer text has the word: its letters, not the start or the middle of a longer letter group
 * (រាំ, "dance", isn't in ប្រាំ, "five"). Both in one spelling. `typing`: the start of a group will do.
 */
export function hasKhmer(text: string, word: string, typing = false): boolean {
  for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1))
    if ((typing || !/[\u17b6-\u17d3\u17dd]/.test(text[at + word.length] ?? '')) && text[at - 1] !== '\u17d2') return true
  return false
}
