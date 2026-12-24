// Search in the phrase book. Everything runs on the phone, on every key: exact matches first
// (English, romanization, Khmer script), then what sounds like it or shares most of its words.
import { courseOf, isDialogue, type Deck, type Lexeme, type Note, type Reply } from '@shared/content'
import { figures, GOES_ON, parseAmount, sayAmount, sayFigures, type SpokenAmount } from './amounts'
import { notesInOrder, notesWithWord } from './content'
import { isOrdinary } from './ordinary'
import { findPlaces, type Place } from './places'
import { compactKhmer, cutMessage, hasKhmer, KHMER, khmerPairs, oneSpelling, wordsOf, type MessagePart } from './khmerText'
import { fold, letters, namesTown, nobody, otherWays, plainEnglish, romanTokens, telling, uncounted, words } from './searchText'
import { soundDistance, soundsOf, type Sounds } from './soundAlike'

/**
 * A block of results. `hits` match (in the chosen theme, if there is one) and `elsewhere` match in
 * the other themes; `sounds` sound like what he typed; `close` share most of its words.
 */
export interface Section {
  kind: 'hits' | 'elsewhere' | 'sounds' | 'close'
  notes: Note[]
}

export interface SearchResult {
  /** No phrase is in two of them. Empty when nothing is even close. */
  sections: Section[]
  /** Whether a phrase matches by its own text or sounds nearly the same, not just by a meaning or by being close. */
  found: boolean
  /** Words that match a one-word search, best first. */
  words: Lexeme[]
  /** The Khmer word he typed, when the deck only has one that is a letter away from it (that's in `words`). */
  meant?: string
  /** A message in Khmer, cut into words, and what he could answer to the phrases closest to it. */
  message?: { parts: MessagePart[]; replies: Reply[] }
  /** A number or price, said in Khmer, and the phrase that is just that (it isn't in the sections too). */
  amount?: { said: SpokenAmount; note?: Note }
  /** The set for that ("angry guest") and the theme or heading called that ("pharmacy"): a row each that opens it, two at most. */
  places?: Place[]
  /** An English word written right that's nowhere in the course ("weed"), as he typed it: nothing to guess at, so it says that it isn't there. */
  missing?: string
}

const NOTHING: SearchResult = { sections: [], found: false, words: [] }

/** Fewer matches than this and the sound-alikes show too. */
const FEW = 5
const MAX_SOUNDS = 8
const MAX_CLOSE = 10
/** For a message: enough to see what it's about, with the answers still in reach. */
const MAX_NEAREST = 4
const MAX_WORDS = 4
/** Words that only sound like it: the first has to be the right one, the rest are in the way. */
const MAX_WORDS_BY_EAR = 2
/** With this many better phrases (or one that matches), the ones that only mention it in their note stay out. */
const ENOUGH_WITHOUT_NOTES = 3
const MAX_REPLIES = 3

// ---------------------------------------------------------------- index

const unique = <T>(list: T[]) => [...new Set(list)]

/** An English title said another way: without what's in brackets, and each side of a slash ("Hi / hello"). */
const otherTitles = (en: string) =>
  /\(| \/ /.test(en)
    ? en
        .replace(/\([^)]*\)/g, '')
        .split(' / ')
        .map((t) => plainEnglish(t).join(' '))
        .filter(Boolean)
    : []

/** A list of words as one string, " how much ", so looking one up is a single fast string search. */
type Hay = string
const hay = (list: string[]): Hay => ` ${unique(list).join(' ')} `
/** What to look for, made once per word: each is looked up in thousands of phrases, and joining strings costs more than searching. */
const needles = new Map<string, { whole: string; start: string }>()
function needle(w: string) {
  let n = needles.get(w)
  if (!n) {
    if (needles.size > 200) needles.clear()
    needles.set(w, (n = { whole: ` ${w} `, start: ` ${w}` }))
  }
  return n
}
const whole = (h: Hay, w: string) => h.includes(needle(w).whole)
const begins = (h: Hay, w: string) => h.includes(needle(w).start)

/** Without its marks: nobody types the "?" of "how much?", and the phrase that is just what he typed comes first. */
const unmarked = (km: string) => km.replace(/[?!.,។៕៖…«»"()]/g, '')
/** Khmer as it's compared. Khmer Daily's script is written one way by its lexicon. */
const scriptOf = (deck: Deck) => (s: string) => unmarked(courseOf(deck) === 'en' ? oneSpelling(s) : compactKhmer(s))

/** "cows" is about a cow, too ("this" and "news" aren't). */
const oneOf = (w: string) => (/^(?!news|does|this).{2,}[^su]s$/.test(w) ? [w.slice(0, -1)] : [])

/** English Daily writes a number's figures into its meaning, "ដប់ប្រាំ (15)": then "15" finds "fifteen". */
const digits = (km: string): string[] => km.replace(/(\d),(?=\d{3})/g, '$1').match(/\d+/g) ?? []

interface Entry {
  note: Note
  /** English Daily's: `r` is English, not Khmer by ear. */
  english: boolean
  dialogue: boolean
  /** Its English as written, with short forms written out, and of that the words that tell. */
  written: string
  plain: string
  telling: string
  /** How many letters those have. */
  size: number
  /** Those without a number in front: "Two beers, please" is "beers". */
  uncounted?: string
  /** Only ever said to him: when he types "I can't …", what he can say himself comes first. */
  heard: boolean
  /** It says that something isn't so, or is enough: "I can't drink", "no more beer". */
  negative: boolean
  /** One of the emergency phrases. */
  urgent: boolean
  /** Its English said another way ("Hi / hello" is "hi" and "hello"). */
  others: string[]
  /** Its English without the spaces: "goodnight". */
  joined: string
  en: Hay
  /** Romanized words, compacted (no hyphens/apostrophes), plus each hyphenated part. */
  roman: Hay
  romanCompact: string
  kmCompact: string
  /** The Khmer terms of `note.find`, for a search in Khmer, and all of them as one text. */
  kmFind: string[]
  kmFound: string
  /** `note.find`: every term as it's written, with its words trimmed (`stem`), and of those the ones that tell. */
  find: { plain: string; trimmed: string; telling: string }[]
  /** Its English, `find`, and the meanings of its words. */
  meaning: Hay
  /** All of that, the romanization and a dialogue's lines in English (its title is `en`). */
  mixed: Hay
  /** What the note under it says. */
  text: Hay
  /** Not for dialogues: their lines are phrases of their own. */
  sounds?: Sounds
}

interface Index {
  entries: Entry[]
  /** How many entries have an English word (their own, a word's meaning or a `find` term). */
  english: Map<string, number>
  /** The same without the `find` terms. */
  own: Map<string, number>
  /** How many entries have a romanized word. */
  roman: Map<string, number>
  /** How many notes have a Khmer word. */
  khmer: Map<string, number>
  /** The Khmer words it knows, as the keys: the lexicon's, in English Daily what its meanings and search words are made of. */
  khmerWords: Record<string, unknown>
  /** `terms`: what it means, each meaning by itself (in Khmer for English Daily). */
  lexemes: { word: Lexeme; compact: string; terms: string[]; sounds: Sounds }[]
}

/** A corrected phrase says in its note what it was: whoever learned it that way looks for that (deck/khmer/STYLE.md). */
function usedToSay({ note }: Note) {
  const [first, then] = note ?? []
  return first && 't' in first && first.t.startsWith('Corrected in') && then && 'km' in then ? then : undefined
}

const NEGATIVE = /\b(?:not|no|never|without|enough|stop|done)\b/

const indexes = new WeakMap<Deck, Index>()
/** The ones being made a little at a time (`prepareSearch`). */
const underway = new WeakMap<Deck, Generator<undefined, Index>>()

const count = (lists: Iterable<string[]>) => {
  const n = new Map<string, number>()
  for (const list of lists) for (const w of new Set(list)) n.set(w, (n.get(w) ?? 0) + 1)
  return n
}

/** Goes on making a deck's index for as long as `more` says; the index once it's done. */
function advance(deck: Deck, more: () => boolean): Index | undefined {
  const done = indexes.get(deck)
  if (done) return done
  const work = underway.get(deck) ?? build(deck)
  underway.set(deck, work)
  while (more()) {
    const step = work.next()
    if (!step.done) continue
    indexes.set(deck, step.value)
    underway.delete(deck)
    return step.value
  }
}

const index = (deck: Deck) => advance(deck, () => true)!

/** Pauses after every few phrases: all at once takes a slow phone most of a second. */
function* build(deck: Deck): Generator<undefined, Index> {
  const script = scriptOf(deck)
  const inEnglish = courseOf(deck) === 'en'
  const emergency = new Set(deck.emergency?.flatMap((s) => s.notes))
  const texts: { note: Note; written: string[]; plain: string[]; glosses: string[] }[] = []
  for (const note of notesInOrder(deck)) {
    const glosses = [...note.words.flatMap((w) => (KHMER.test(w.g) ? [] : words(w.g))), ...digits(note.km)]
    texts.push({ note, written: words(note.en), plain: plainEnglish(note.en), glosses })
    if (texts.length % 20 === 0) yield
  }
  const ownWords = count(texts.map((t) => [...t.plain, ...t.written, ...t.glosses]))
  yield
  const entries: Entry[] = []
  for (const { note, written, plain, glosses } of texts) {
    const [kmFind, find] = [true, false].map((khmer) => (note.find ?? '').split(',').filter((t) => KHMER.test(t) === khmer))
    const terms = find.map(plainEnglish).filter((t) => t.length)
    const lines = isDialogue(note) ? note.lines : []
    const said = [...plain, ...written, ...plain.flatMap(oneOf)]
    const own = [...said, ...terms.flatMap((t) => [...t, ...t.map((w) => stem(w, ownWords))])]
    const meaning = [...own, ...glosses]
    const before = usedToSay(note)
    const roman = romanTokens(before ? `${note.r} ${before.r}` : note.r)
    const khmerFind = kmFind.map((t) => unmarked(oneSpelling(t)))
    entries.push({
      note,
      english: inEnglish,
      dialogue: lines.length > 0,
      written: written.join(' '),
      plain: plain.join(' '),
      telling: telling(plain).join(' '),
      size: letters(telling(plain)),
      uncounted: uncounted(telling(plain))?.join(' '),
      heard: note.dir === 'L' && !lines.length,
      negative: [plain, ...terms].some((t) => NEGATIVE.test(t.join(' '))),
      urgent: emergency.has(note.id),
      others: otherTitles(note.en),
      joined: written.join(''),
      en: hay(said),
      roman: hay(roman),
      romanCompact: fold(note.r).replace(/[^\p{L}\p{N}]/gu, ''),
      // Khmer per line, so a match can't straddle two. English Daily's conversations have a title in Khmer, too.
      kmCompact: lines.length ? [...(inEnglish ? [note.km] : []), ...lines.map((l) => l.km)].map(script).join('\n') : script(note.km),
      kmFind: before ? [...khmerFind, script(before.km)] : khmerFind,
      kmFound: [...khmerFind, ...(before ? [script(before.km)] : [])].join('\n'),
      find: terms.map((t) => {
        const trimmed = t.map((w) => stem(w, ownWords))
        return { plain: t.join(' '), trimmed: trimmed.join(' '), telling: telling(trimmed).join(' ') }
      }),
      meaning: hay(meaning),
      mixed: hay([...own, ...roman, ...lines.flatMap((l) => plainEnglish(l.en))]),
      text: hay((note.note ?? []).flatMap((s) => ('t' in s ? (KHMER.test(s.t) ? [] : words(s.t)) : 'en' in s ? words(s.en) : []))),
      sounds: lines.length ? undefined : soundsOf(note.r),
    })
    if (entries.length % 20 === 0) yield
  }
  const english = count(entries.map((e) => e.meaning.trim().split(' ')))
  yield
  const romanized = count(entries.map((e) => e.roman.trim().split(' ')))
  yield
  const khmer = count(entries.map((e) => khmerTerms(e.note)))
  yield
  const meanings = Object.values(deck.lexicon).flatMap((l) => (KHMER.test(l.g) ? [oneSpelling(l.g.replace(/\s/g, '/'))] : []))
  const khmerWords = courseOf(deck) === 'en' ? yield* wordsOf([...meanings, ...entries.flatMap((e) => e.kmFind)]) : deck.lexicon
  return {
    entries,
    english,
    own: ownWords,
    roman: romanized,
    khmer,
    khmerWords,
    lexemes: Object.values(deck.lexicon).map((word) => ({
      word,
      compact: fold(word.r).replace(/[^\p{L}\p{N}]/gu, ''),
      terms: word.g.split(/[/,;()?]/).map((t) => (KHMER.test(t) ? oneSpelling(t) : words(t).join(' '))).filter(Boolean),
      sounds: soundsOf(word.r),
    })),
  }
}

// ---------------------------------------------------------------- matching

const isNumber = (q: string) => /^\d/.test(q)

/** Starts with the query; one that ends in a number has all of it ("5" isn't the start of "500 riel"). */
const opens = (text: string, query: string) => text.startsWith(query) && !(/\d$/.test(query) && /^\w/.test(text.slice(query.length)))

/**
 * Every query word must start some word (a number must be one, and so must a word of a letter or
 * two that he has finished: the "I" of "I have a cold" isn't the start of "ice"). 0 if not, else
 * the share of them that are whole words, from HALF up. A conversation is long enough for some word
 * to start with nearly anything, so in one short words have to be whole.
 */
function wordsIn(query: string[], target: Hay, conversation = false): number {
  let exact = 0
  for (const [i, w] of query.entries()) {
    if (whole(target, w)) exact++
    else if (isNumber(w) || (w.length < 3 && i < query.length - 1) || (conversation && query.length > 1 && w.length < 4) || !begins(target, w)) return 0
  }
  return HALF + ((1 - HALF) * exact) / query.length
}
const HALF = 0.5

interface Scored {
  note: Note
  score: number
  /** It has to wait for what he says himself (`saysIt`). */
  heard?: boolean
}

interface Query {
  /** As typed, folded. */
  typed: string[]
  phrase: string
  compact: string
  /** Short forms written out, and of those the words that tell. */
  plain: string
  telling: string[]
  /** How many letters those have. */
  size: number
  /** Everything he typed is English the phrases use: "hot" is hot first, and ហត់ (hot, "tired") after that. */
  english: boolean
}

/** The same, ready to be held against thousands of phrases. */
interface Asked extends Query {
  tells: string
  /** "I'm just looking" is "Just looking". */
  plainly: string
  /** What he types is something to say himself, "I can't …": what others say to him comes after that. */
  saysIt: boolean
  /** How many of its words say what it's about. */
  about: number
}
const ready = (q: Query): Asked => {
  const tells = q.telling.join(' ')
  return { ...q, tells, plainly: nobody(tells), saysIt: SAYS_IT.test(q.plain), about: aboutIn(q.telling) }
}
const SAYS_IT = /^(?:i|my|can not|do not)\b/

/** From here on a phrase is just what he typed ("yes" has two): the one he learns first comes first. */
const JUST_THAT = 90
/** It says all he typed, as whole words: from here up to BEGUN, more the less else it says. */
const SAYS = 60
/** It says that and little else. */
const SAYS_JUST = 24
/** Only the start of a word is there: he may still be typing, so it ranks below what says it. */
const BEGUN = 12
/** It's just what one of its search words says. */
const FOUND = 66
const FOUND_SENTENCE = 80
/** ...and it has that in its own words too. */
const FOUND_TOO = 5
/** From here on it's a match, by what it says or by its search words. */
const STRONG = 40
/** English Daily: it has the English word for what he typed. */
const MEANT = 50
/** ...and its Khmer has it, too: for ទឹក "Water, please" comes before "Where's the restroom?" (បន្ទប់ទឹក). */
const MEANT_TOO = 5
/** One of the emergency phrases. */
const URGENT = 98.9
/** "One coffee": what coffee there is comes right after a phrase that says just that. */
const UNCOUNTED = 3
/** Only its note has a word of the query: not a match, at most something close. */
const NOTE_ONLY = 20
/** The start of a phrase typed without its spaces ("goodmo"); fewer letters are often a word of their own ("then" isn't "The neighbor"). */
const JOINED_FROM = 6

/** How well the query is one of a phrase's search words. Only the start of one ranks below phrases that say all of it. */
function findScore(e: Entry, { tells, plainly, ...q }: Asked): number {
  let score = 0
  for (const t of e.find) {
    // A whole sentence as a search word was put there for just this: "can i take a photo", "im driving".
    if (t.plain === q.plain || t.trimmed === tells) return q.telling.length > 2 || (t.plain === q.plain && q.telling.length > 1 && t.plain.split(' ').length > 2) ? FOUND_SENTENCE : FOUND
    if (t.telling === tells || (t.telling === plainly && plainly.includes(' '))) score = Math.max(score, FOUND - 3)
    else if (opens(t.plain, q.plain)) score = Math.max(score, t.plain[q.plain.length] === ' ' ? 55 : 48)
  }
  return score
}

/** Where a word of the phrase begins, what was typed goes on across its spaces: "somtoh" is som toh, but "sex" isn't in "yes, expensive". */
function joinedInside(e: Entry, compact: string): boolean {
  if (compact.length < (e.english ? JOINED_FROM : 3) || !e.romanCompact.includes(compact)) return false
  const parts = fold(e.note.r).split(/[^\p{L}\p{N}]+/u)
  return parts.some((_, i) => parts.slice(i).join('').startsWith(compact))
}

/** How well a phrase matches: from STRONG on by its own text (`own`) or its search words, below that by its words' meanings, NOTE_ONLY by its note. */
function scoreEntry(e: Entry, q: Asked): { score: number; own?: boolean } {
  const { tells, plainly } = q
  let en = 0
  if (e.written === q.phrase || e.plain === q.plain) en = 100
  else if (e.telling === tells) en = JUST_THAT
  else if (e.telling === plainly) en = JUST_THAT - 2
  else if (e.joined === q.compact || e.others.includes(q.plain)) en = 95
  else if (e.uncounted === tells) en = JUST_THAT - 3
  else {
    const said = wordsIn(q.telling, e.en)
    // "bathroom" is most of "Where's the bathroom?" and little of "I don't dare go to the bathroom by myself".
    if (said) en = SAYS + SAYS_JUST * Math.min(1, q.size / e.size) - (2 * BEGUN) * (1 - said)
    // The start of it, word for word; the longer the start, the more it's on purpose.
    if (opens(e.written, q.phrase) || opens(e.plain, q.plain)) en = Math.max(en, SAYS - BEGUN) + 3
    else if (!said && q.compact.length >= JOINED_FROM && opens(e.joined, q.compact)) en = 80 + (4 * q.compact.length) / e.joined.length
  }

  // Here too, the less else it says the better.
  const most = (SAYS_JUST * q.compact.length) / (2 * (e.romanCompact.length || 1))
  let roman = 0
  if (e.romanCompact === q.compact) roman = 100
  // Two letters begin a lot of phrases: "ot" is a word of ot te, "hi" isn't one of hian te.
  // ...and in English, a few letters begin the first words as they're written: "ihave" is "I have …", but "ass" isn't "as soon as".
  else if (e.romanCompact.startsWith(q.compact) && (e.english ? q.compact.length > 4 || opens(e.written, q.phrase) : q.compact.length > 2 || whole(e.roman, q.compact))) roman = 85 + (4 * q.compact.length) / e.romanCompact.length // "som to": som toh before som toh mok yeut
  else if (begins(e.roman, q.compact)) roman = 66 + most
  else {
    const t = wordsIn(q.typed, e.roman, e.dialogue)
    roman = t ? 45 + 20 * t + most : joinedInside(e, q.compact) ? STRONG : 0
  }
  if (q.english && roman < 100) roman -= SAYS_JUST
  const own = Math.max(en, roman)
  const found = findScore(e, q)
  // In an emergency there's no time to look further down: first, unless something else is word for word what he
  // typed. One word has to be most of the phrase: "boat", "river" and "my child" may be about anything.
  if (e.urgent && (q.about > 1 ? Math.max(en, found) >= SAYS : en >= SAYS && 2 * q.size > e.size)) return { score: URGENT + Math.max(en, found) / 100, own: own > 0 }
  if (own || found) return { score: Math.max(own, found) + (en && en < JUST_THAT && found >= FOUND - 3 ? FOUND_TOO : 0), own: own > 0 }

  // A query mixing romanization and English, e.g. "tuk water"; for a dialogue, also its lines' English.
  const mixed = wordsIn(q.telling, e.mixed, e.dialogue)
  if (mixed) return { score: 50 * mixed, own: q.telling.every((w) => begins(e.en, w) || begins(e.roman, w)) }

  // Its words' meanings, then its note: long words may still be half typed there, short ones match too much.
  const has = (h: Hay, w: string) => (w.length > 3 ? begins(h, w) : whole(h, w))
  let score = 30
  for (const w of q.telling) {
    if (has(e.meaning, w) || has(e.roman, w)) continue
    if (!has(e.text, w)) return { score: 0 }
    score = NOTE_ONLY
  }
  return { score }
}

/** The form he typed ("words") counts a little more than its plain one ("word"). */
const AS_TYPED = 2

/** How well every phrase matches one of these ways to read the query. `missing`: words it must really have, if only in its note. `thing`: the query without its number. */
function scoreAll(ix: Index, missing: string[], number: boolean, ways: Query[], thing?: Asked) {
  const scored: Scored[] = []
  const noted: Scored[] = []
  let byOwnText = false
  const [q, asTyped] = ways.map(ready)
  // Only the words he typed in another form can make the second way find more.
  const forms = asTyped?.telling.filter((w) => !q.telling.includes(w)) ?? []
  for (const e of ix.entries) {
    if (missing.some((w) => !whole(e.mixed, w) && !whole(e.text, w))) continue
    const first = scoreEntry(e, q)
    const second = forms.some((w) => begins(e.meaning, w) || begins(e.mixed, w)) ? scoreEntry(e, asTyped) : undefined
    let { score, own } = second && second.score && second.score + AS_TYPED > first.score ? { ...second, score: second.score + (second.score < SAYS ? 0 : AS_TYPED) } : first
    if (thing) {
      const third = scoreEntry(e, thing)
      // "Two kids" is in "I have two kids" as it stands.
      if (score && e.plain.includes(q.tells)) score += UNCOUNTED + FOUND_TOO
      if (third.score >= STRONG && third.score - UNCOUNTED > score) [score, own] = [third.score - UNCOUNTED, third.own]
    }
    // A number is just that number, not the start of "5 am" or "500 grams".
    if (number && !own && score < FOUND) continue
    if (score > 0) (score === NOTE_ONLY ? noted : scored).push({ note: e.note, score, heard: q.saysIt && e.heard })
    if (own && score >= STRONG && !e.dialogue) byOwnText = true
  }
  return { scored, noted, byOwnText }
}

/** What being among the first phrases to learn is worth: those are the ones people need most. In his order, so his topics count too (lib/plan.ts). */
const EARLY = 10
const LAST = 5000
const early = ({ pos }: Note) => EARLY * Math.max(0, 1 - Math.log(1 + pos / 20) / Math.log(1 + LAST / 20))
/** A conversation isn't what to say: it comes after the phrases, unless its title is just what he typed. */
const TALK = 40

/** ...and so does what he only hears, when he's looking for something to say. */
const HEARD = 40

/** Best score first, the ones he learns early ahead of the others; of two alike, the shorter one. */
const ranked = (scored: Scored[]) =>
  scored
    .map((s) => ({ note: s.note, score: s.score >= JUST_THAT ? s.score + EARLY : Math.min(JUST_THAT + EARLY - 0.1, s.score + early(s.note)) - (isDialogue(s.note) ? TALK : 0) - (s.heard && s.score < JUST_THAT ? HEARD : 0) }))
    .sort((a, b) => b.score - a.score || a.note.pos - b.note.pos)
    .map((s) => s.note)

/** Farther than this isn't the same phrase misheard. */
const SOUNDS_LIKE = 0.22
/** ...nor this, when it could just as well be a slip in an English word ("bathrom"). */
const SOUNDS_THE_SAME = 0.08
/** ...nor this, when a phrase already matches as typed, or he typed a single word: "sopheap" (polite) isn't s'op bong, "I hate you!". */
const SOUNDS_ALSO = 0.12
/** ...and neither is one this much farther than the best. */
const SOUNDS_SPREAD = 0.12
/** Up to here it's the phrase he means, not a guess. */
const SOUNDS_SURE = 0.1

/** One word has less to go by, so it has to be closer. */
const WORD_SOUNDS_LIKE = 0.15
/** ...and this close, it's that word in another spelling ("sralanh", "knhom"). */
const WORD_SURE = 0.06

/** Phrases that sound like the query, closest first, then in study order; `sure` if the first is nearly the same. */
function soundAlikes(ix: Index, query: string, skip: Set<Note>, limit: number): { notes: Note[]; sure: boolean } {
  const typed = soundsOf(query)
  if (typed.codes.length < 2) return { notes: [], sure: false }
  const near: { note: Note; far: number }[] = []
  for (const e of ix.entries) {
    if (!e.sounds || skip.has(e.note)) continue
    const far = soundDistance(typed, e.sounds, limit)
    if (far <= limit) near.push({ note: e.note, far: Math.round(far * 50) })
  }
  near.sort((a, b) => a.far - b.far || a.note.pos - b.note.pos)
  return {
    notes: near.filter((s) => s.far <= near[0].far + SOUNDS_SPREAD * 50).slice(0, MAX_SOUNDS).map((s) => s.note),
    sure: near.length > 0 && near[0].far <= SOUNDS_SURE * 50,
  }
}

/** Rare words say more about a phrase than common ones. */
const weigh = (counts: Map<string, number>, total: number) => (w: string) => Math.log(1 + total / (counts.get(w) || 1))

/** A short word doubles its last letter ("hugging"), so "staring" is from "stare", not "star". */
const DOUBLES = /^[^aeiou]*[aeiou][^aeiouwxy](?:ing|ed)$/

/** "tickets", "eating" or "hugging" as the deck has it, when it only has the plain word. */
function stem(w: string, known: Map<string, number>): string {
  if (w.length < 4 || isNumber(w)) return w
  // "swear words" is about a swear word, too.
  if (known.has(w)) return /[^s]s$/.test(w) && known.has(w.slice(0, -1)) ? w.slice(0, -1) : w
  // "Carrot" is there when the deck has carrots (but not weed when it has weeds to pull).
  const several = w === 'weed' ? undefined : [`${w}s`, `${w}es`].find((s) => known.has(s))
  if (isOrdinary(w) && !w.endsWith('s')) return several ?? w
  const shorter = [DOUBLES.test(w) ? w : w.replace(/(ing|ed|es|s)$/, ''), w.replace(/(ing|ed|es)$/, 'e'), w.replace(/ies$/, 'y'), w.replace(/([^aeiou])\1(ing|ed)$/, '$1')]
  // ...or as the deck has it, when it only has the longer one: "weakness" is in "weaknesses".
  return shorter.find((s) => s !== w && s.length > 2 && known.has(s)) ?? several ?? w
}

/**
 * The word of the deck that a typo is one slip of the thumb away from (the most common one), or itself. `bySound`
 * (English Daily): a short one with a letter missing, too, written the way it sounds ("pik up").
 */
function respell(w: string, known: Map<string, number>, bySound: boolean): string {
  if (known.has(w) || w.length < (bySound ? 3 : 5) || isNumber(w) || isOrdinary(w)) return w
  let best = w
  if (w.length < 5) {
    for (const [k, n] of known) if (k.length === w.length + 1 && k[0] === w[0] && n > (known.get(best) ?? 0) && oneSlip(w, k)) best = k
    return best
  }
  // The first letter is hardly ever the slip: "money" isn't "honey", nor "light" "night".
  const near = (k: string) => (Math.abs(k.length - w.length) <= 1 && oneSlip(w, k)) || single(w) === single(k) || (w.endsWith('e') && oneSlip(`${w}d`, k))
  for (const [k, n] of known) if (k.length > 3 && k[0] === w[0] && Math.abs(k.length - w.length) <= 2 && n > (known.get(best) ?? 0) && near(k)) best = k
  return best
}

/** With every double letter once: "tommorow" is "tomorrow". */
const single = (w: string) => w.replace(/(.)\1/g, '$1')

/** One letter wrong, missing, extra, or two swapped. */
function oneSlip(a: string, b: string): boolean {
  if (a.length > b.length) return oneSlip(b, a)
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1)
  return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
}

/** Words that ask, or stand for somebody: in "how much is delivery", delivery is what it's about. */
const ASKED = new Set('how much many what where when who why can could will would i you we he she me my your have has get got want need like there for with from in on at this that'.split(' '))

const aboutIn = (list: string[]) => list.filter((w) => !ASKED.has(w)).length

const SHARES = 40
/** A close match has this share of the query (by weight). */
const ENOUGH = 0.35

/** Beside romanized words, an English one this short is just as well Khmer by ear: "klian hay", "mian gun". */
const SHORT = 4

/** "I can't drink any more" and "Come on, drink more!" share their words and mean the opposite. */
const OPPOSITE = 0.5

/** The deck's word that a romanized one sounds like ("ket" is kit, "nas" is nah), or itself. */
function rehear(ix: Index, w: string, limit = WORD_SOUNDS_LIKE): string {
  if (w.length < 2 || isNumber(w) || ix.english.has(w) || ix.roman.has(w) || (w.length > SHORT && isOrdinary(w))) return w
  const typed = soundsOf(w)
  let best = w
  let least = limit
  for (const l of ix.lexemes) {
    const far = soundDistance(typed, l.sounds, least)
    if (far < least || (far === least && (ix.roman.get(l.compact) ?? 0) > (ix.roman.get(best) ?? 0))) [best, least] = [l.compact, far]
  }
  return best
}

/** Words spelled just like the deck's romanization, and not English: it isn't an English search. */
const romanWords = (ix: Index, query: string[]) => query.filter((w) => !ix.english.has(w) && ix.roman.has(w))

/** A word in fewer phrases than this (a share of them) says which one he means: tlai does, knyom doesn't. */
const TELLS = 0.03

/**
 * Phrases that have enough of the query's words, rare ones counting most, for when none has them
 * all. For a romanized query, `heard` has its words that are only a guess by ear, and the words of
 * the romanization count too ("tlai na" is close to every tlai). `asTyped` has the trimmed words
 * as he typed them: one phrase may have just that form as a search word. `strict` (English Daily, where
 * everything typed is English): one word in common out of three, or beside one the deck doesn't have, is
 * chance: "sorry for the late reply" isn't "It's late, go to sleep".
 */
function closeMatches(ix: Index, q: Query, query: string[], skip: Set<Note>, asTyped: Map<string, string>, strict: boolean, heard?: Set<string>): Note[] {
  const romanized = heard !== undefined
  const counts = romanized ? new Map(query.map((w) => [w, (ix.english.get(w) ?? 0) + (ix.roman.get(w) ?? 0)])) : ix.english
  const rare = weigh(counts, ix.entries.length)
  // English the deck doesn't have can't help choose: "I'm from Canada" is close to "I'm from America".
  // A romanized word it doesn't have does count against a phrase, or every "nah" would be close.
  const known = unique(query).filter((w) => counts.get(w))
  const all = unique(query).filter((w) => !strict || !ASKED.has(w)).length
  if (strict && all && !known.some((w) => !ASKED.has(w))) return []
  // ...unless it's a word everybody knows: "I have heartburn" isn't close to all that he can have.
  const missing = query.filter((w) => !counts.get(w) && isOrdinary(w))
  if (!known.length || known.length < all / 2 || (strict && all > 1 && known.length === all / 2)) return []
  const worth = (w: string) => (ASKED.has(w) ? 0.3 : 1) * rare(w) ** 2
  // The rarest first: a phrase without them is out after a look or two.
  const weights = known.map((w): [string, number] => [w, worth(w)]).sort((a, b) => b[1] - a[1])
  const most = weights.reduce((sum, [, n]) => sum + n, 0)
  const total = (romanized ? unique(query) : [...known, ...missing]).reduce((sum, w) => sum + worth(w), 0)
  // "I have a fever" is about fever.
  const about = letters(query.filter((w) => !ASKED.has(w))) || q.size
  const alike = (e: Entry) => {
    const [a, b] = romanized ? [q.compact.length, e.romanCompact.length] : [about, e.size]
    return Math.min(a, b) / Math.max(a, b, 1)
  }
  const scored: Scored[] = []
  const saysIt = SAYS_IT.test(q.plain)
  const negative = NEGATIVE.test(q.plain)
  for (const e of ix.entries) {
    // Some line of a conversation has nearly any short word.
    if (skip.has(e.note) || (romanized && e.dialogue)) continue
    let shared = 0
    let certain = 0
    let left = most
    for (const [w, n] of weights) {
      if (shared + left < total * ENOUGH) break
      left -= n
      // In its own words, or only in the meaning of one of them.
      const also = asTyped.get(w)
      const means = whole(e.meaning, w)
      const share = (means && whole(e.en, w)) || (romanized && whole(e.roman, w)) ? n : means || (also && also !== w && whole(e.meaning, also)) ? 0.8 * n : 0
      shared += share
      if (share) certain += heard?.has(w) ? 1 : 2
    }
    // One word that's only a guess is too little.
    if (certain > (strict && all > 2 ? 3 : 1) && shared >= total * ENOUGH)
      scored.push({ note: e.note, score: ((SHARES * shared) / total + SAYS_JUST * alike(e)) * (negative && !e.negative ? OPPOSITE : 1), heard: saysIt && e.heard })
  }
  return ranked(scored).slice(0, MAX_CLOSE)
}

/**
 * Words for a one-word search, by romanization or meaning: the ones that are just that, else the
 * ones it begins, the most used first; else (`byEar`) the ones that sound like it, closest first.
 */
function findWords(deck: Deck, ix: Index, q: Query, byEar: boolean, absent: boolean): Lexeme[] {
  const w = q.typed[0]
  if (q.typed.length !== 1 || w.length < 2 || isNumber(w)) return []
  const uses = (l: Lexeme) => notesWithWord(deck, l.km).length
  const tests: ((l: Index['lexemes'][number]) => boolean)[] = [
    (l) => l.compact === w || l.terms.includes(w),
    // English Daily has entries of several words: "ass" doesn't begin "as soon as".
    (l) => w.length > 2 && ((courseOf(deck) === 'en' ? begins(` ${fold(l.word.r)}`, w) : l.compact.startsWith(w)) || l.terms.some((t) => begins(` ${t}`, w))),
  ]
  // A word that phrases have isn't the start of another, nor is one that the app says it doesn't have.
  if (absent || ix.english.has(w) || ix.roman.has(w)) tests.pop()
  for (const test of tests) {
    const found = ix.lexemes.filter(test).map((l) => l.word)
    if (found.length) return found.sort((a, b) => uses(b) - uses(a)).slice(0, MAX_WORDS)
  }
  if (!byEar) return []
  const typed = soundsOf(w)
  return ix.lexemes
    .map(({ word, sounds }) => ({ word, far: soundDistance(typed, sounds, WORD_SOUNDS_LIKE) }))
    .filter((l) => l.far <= WORD_SOUNDS_LIKE)
    .sort((a, b) => a.far - b.far || uses(b.word) - uses(a.word))
    .slice(0, MAX_WORDS_BY_EAR)
    .map((l) => l.word)
}

// ---------------------------------------------------------------- Khmer script

/** What a Khmer message is compared by: a phrase's words. */
const khmerTerms = (note: Note) => (note.words.length ? note.words.map((w) => w.km) : isDialogue(note) ? [] : [note.km.replace(/[?!.។ ]/g, '')])

/** How alike two Khmer texts have to be (1 = the same words), and to answer one like the other. */
const CLOSE_WORDS = 0.4
const ANSWERS = 0.6

/** Phrases that share the most with a Khmer text, words in the same order counting extra; best first. */
function closestKhmer(ix: Index, terms: string[], least: number): Scored[] {
  const weight = weigh(ix.khmer, ix.entries.length)
  const sum = (list: Iterable<string>) => [...list].reduce((s, w) => s + weight(w), 0)
  const query = new Set(terms)
  const pairs = new Set(terms.slice(1).map((w, i) => `${terms[i]} ${w}`))
  const whole = sum(query)
  return ix.entries
    .map(({ note }) => {
      const own = khmerTerms(note)
      const shared = new Set(own.filter((w) => query.has(w)))
      if (!shared.size) return { note, score: 0 }
      const inOrder = own.slice(1).filter((w, i) => pairs.has(`${own[i]} ${w}`)).length
      return { note, score: (2 * sum(shared)) / (whole + sum(new Set(own))) + (0.3 * inOrder) / Math.max(1, pairs.size, own.length - 1) }
    })
    .filter((s) => s.score >= least)
    .sort((a, b) => b.score - a.score || a.note.pos - b.note.pos)
}

/** English Daily: the English words that mean what he typed, exactly or (from two letters on) as he's typing it; the most used first. */
function wordsMeaning(deck: Deck, ix: Index, q: string): Lexeme[] {
  const uses = (l: Lexeme) => notesWithWord(deck, l.km).length
  for (const test of [(t: string) => t === q, (t: string) => khmerPairs(q).length > 0 && t.startsWith(q)]) {
    const found = ix.lexemes.filter((l) => l.terms.some(test)).map((l) => l.word)
    if (found.length) return found.sort((a, b) => uses(b) - uses(a)).slice(0, MAX_WORDS)
  }
  return []
}

/** English Daily: the phrases with an English word that means just this: ទំហំ is "size", however "What size?" says it in Khmer. */
const inPhrases = (deck: Deck, ix: Index, term: string) => new Set(ix.lexemes.flatMap((l) => (l.terms.includes(term) ? notesWithWord(deck, l.word.km) : [])))

/** What a Khmer sentence can go without: who it's said to at the start, the ទេ or អត់ of a question at the end. */
const politeless = (s: string) => s.replace(/^(?:តើ)?(?:អ្នក|បង|លោក)?(?=.{4})/, '').replace(/^(.{3,})(?:ទេ|អត់)$/, '$1')

/** A phrase with this share of a Khmer sentence's words (the rare ones counting most) is about the same thing. */
const MOST_WORDS = 0.55
/** ...and with this share it has at least the word that says the most. */
const SOME_WORDS = 0.25
/** A word among its search words says a little less than one in its meaning. */
const HIDDEN = 0.85

/**
 * English Daily: phrases by the words of a Khmer sentence, for when no phrase has it as it stands
 * (ភ្ញៀវត្អូញត្អែរ, "a customer complains"): with all of its words, or with most of them; `some` have at
 * least one, and first those that have two in a row.
 */
function byKhmerWords(deck: Deck, ix: Index, raw: string): { all: Scored[]; most: Scored[]; some: Scored[] } {
  const terms = unique(cutMessage(politeless(oneSpelling(raw)), ix.khmerWords).flatMap((p) => (KHMER.test(p.text) ? [oneSpelling(p.km ?? p.text)] : [])))
  if (terms.length < 2) return { all: [], most: [], some: [] }
  const inEnglish = terms.map((t) => inPhrases(deck, ix, t))
  const has = ix.entries.map((e) => terms.map((t, i) => (hasKhmer(e.kmCompact, t) ? 1 : hasKhmer(e.kmFound, t) || inEnglish[i].has(e.note) ? HIDDEN : 0)))
  const weights = terms.map((_, i) => Math.log(1 + ix.entries.length / (1 + has.reduce((n, h) => n + (h[i] ? 1 : 0), 0))) ** 2)
  const total = weights.reduce((a, b) => a + b, 0)
  const all: Scored[] = []
  const most: Scored[] = []
  const some: Scored[] = []
  const pairs = terms.slice(1).map((t, i) => terms[i] + t)
  ix.entries.forEach((e, n) => {
    const share = has[n].reduce<number>((sum, h, i) => sum + h * weights[i], 0) / total
    if (!share) return
    const said = terms.reduce((sum, t, i) => sum + (has[n][i] === 1 ? t.length : 0), 0)
    if (share < MOST_WORDS) {
      const inRow = pairs.some((p) => hasKhmer(e.kmCompact, p))
      if (!e.dialogue && (inRow || share >= SOME_WORDS)) some.push({ note: e.note, score: SHARES * share + (inRow ? SHARES : 0) + SAYS_JUST * Math.min(1, said / e.kmCompact.length) })
      return
    }
    const list = has[n].every(Boolean) ? all : most
    list.push({ note: e.note, score: (SAYS - 5) * share + SAYS_JUST * Math.min(1, said / e.kmCompact.length) })
  })
  return { all, most, some }
}

function searchKhmer(deck: Deck, ix: Index, raw: string): { scored: Scored[]; close: Note[]; words: Lexeme[]; meant?: string; message?: SearchResult['message'] } {
  const english = courseOf(deck) === 'en'
  const script = scriptOf(deck)
  const q = script(raw)
  if (!q) return { scored: [], close: [], words: [] }
  const scoreOf = (e: Entry, q: string) => {
    const own = e.kmCompact === q ? 100 : hasKhmer(e.kmCompact, q) ? SAYS + (SAYS_JUST * q.length) / e.kmCompact.length : hasKhmer(e.kmCompact, q, true) ? SAYS - BEGUN : 0
    const found = e.kmFind.includes(q) ? FOUND + (own ? FOUND_TOO : 0) : hasKhmer(e.kmFound, q) ? 52 : e.kmFind.some((t) => t.startsWith(q)) ? 45 : 0
    return Math.max(own, found)
  }
  // "You" and "do …?" are said or left out: អ្នកមកពីណា is មកពីណា.
  const short = politeless(q)
  // ម៉ោង៥ is written out in the phrases, ម៉ោងប្រាំ.
  // (In Khmer Daily a number by itself is an amount.)
  const spelled = english || /[\u1780-\u17b3]/.test(raw) ? script(sayFigures(raw)) : q
  const scored = ix.entries.flatMap((e) => {
    const score = Math.max(scoreOf(e, q), short && short !== q ? scoreOf(e, short) - 2 : 0, spelled !== q && !GOES_ON.some((n) => e.kmCompact.includes(spelled + n)) ? scoreOf(e, spelled) : 0)
    return score > 0 ? [{ note: e.note, score }] : []
  })
  if (english) {
    const { all, most, some } = byKhmerWords(deck, ix, scored.length ? raw : sayFigures(raw))
    const byNote = new Map(scored.map((s) => [s.note, s.score]))
    for (const note of inPhrases(deck, ix, q)) byNote.set(note, Math.max(MEANT, (byNote.get(note) ?? 0) + MEANT_TOO))
    for (const { note, score } of all) byNote.set(note, Math.max(score, byNote.get(note) ?? 0))
    const hits = [...byNote].map(([note, score]) => ({ note, score }))
    const enough = hits.filter((s) => !isDialogue(s.note)).length >= ENOUGH_WITHOUT_NOTES
    const close = enough ? [] : ranked((most.length || hits.length ? most : some).filter((s) => !byNote.has(s.note))).slice(0, MAX_CLOSE)
    return { scored: hits, close, words: wordsMeaning(deck, ix, q) }
  }
  const parts = cutMessage(raw, deck.lexicon)
  if (parts.length < 2) return { scored, close: [], words: parts[0]?.km ? [deck.lexicon[parts[0].km]] : [], meant: parts[0]?.typo && !scored.length ? parts[0].text : undefined }

  // Longer than one word: a message someone sent him.
  const nearest = closestKhmer(ix, parts.flatMap((p) => p.km ?? []), CLOSE_WORDS).slice(0, MAX_NEAREST)
  const found = new Set(scored.map((s) => s.note))
  const replies = new Map<string, Reply>()
  for (const { note, score } of nearest) {
    if (score < ANSWERS || score < nearest[0].score * 0.75 || replies.size === MAX_REPLIES) break
    if (note.reply && note.reply.by !== 'them') replies.set(note.reply.km, note.reply)
  }
  return { scored, close: nearest.map((s) => s.note).filter((n) => !found.has(n)), words: [], message: { parts, replies: [...replies.values()] } }
}

// ---------------------------------------------------------------- the search

/** The word of the search as he typed it: "Weed" for weed. */
const asked = (raw: string, word: string) => raw.split(/[^\p{L}\p{M}\p{N}'’-]+/u).find((w) => fold(w) === word) ?? word

/** Makes the index ahead of the first key, a little whenever the phone has nothing else to do. Typing sooner finishes it at once. */
export function prepareSearch(deck: Deck) {
  // Safari has no requestIdleCallback.
  const later = (f: () => void) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(f) : setTimeout(f, 30))
  const slice = () => {
    const until = performance.now() + 10
    if (!advance(deck, () => performance.now() < until)) later(slice)
  }
  later(slice)
}

/**
 * What some guests ask a masseuse for. English Daily has refusals for it (their `find:`), whatever else is
 * typed around it. No guesses here: "I'd love to!" is close to "happy ending", and reads like a yes.
 */
const RUDE = /\b(?:sex|happy end(?:ing)?|boom boom|(?:blow|hand) ?job)|(?:ផ្លូវ|រួម)ភេទ/i

/** "I'm 63", "i am sixty three", "27 years old": the phrase for one's age says how to put in one's own. A child's age isn't his. */
function ownAge(raw: string): boolean {
  const [, a, b] = /^(?:i ?['’]?a?m|my age is) (\d\d)(?: years? old)?$|^(\d\d) years? old$/i.exec(figures(raw)) ?? []
  return Number(a ?? b ?? 0) >= 18
}

/** "Hi, how much is this?" isn't about saying hi. Followed by two words at least: "Hello sir" is. */
const GREETING = /^(?:(?:hi|hello|hey|sis|bro|sir|madam|good (?:morning|afternoon|evening))[\s,.!]+)+(?=\S+\s+\S)/i

/** English Daily: what a customer's message is about, when no phrase has it with its greeting, its town or its figures. */
function asksFor(deck: Deck, raw: string): Note[] {
  // Phones put a zero-width space between Khmer words, also inside a town's name.
  const message = raw.replace(/\u200b/g, '').replace(GREETING, '')
  const shorter = message !== raw
  // "How much to" says nothing any more.
  const ways = otherWays(message).filter((way) => KHMER.test(way) || aboutIn(telling(plainEnglish(way))))
  const results = [...(shorter ? [message] : []), ...ways].map((way) => ({ way, ...search(deck, way, null, true) }))
  const of = (kind: Section['kind'], sections: Section[] = []) => sections.find((s) => s.kind === kind)?.notes ?? []
  const hits = results.flatMap((r) => (r.found ? of('hits', r.sections) : []))
  // "Hi, can you deliver to Kampot tomorrow?": no phrase says all of that, but some come close once the town is gone.
  return hits.length || !(shorter || namesTown(message)) ? hits : of('close', results.find((r) => !namesTown(r.way))?.sections)
}

/** Everything for one query, in the order it shows. `theme` only decides what comes first. `again`: it's one of `otherWays`, which have no others. */
export function search(deck: Deck, query: string, theme?: string | null, again = false): SearchResult {
  const inEnglish = courseOf(deck) === 'en'
  const rude = inEnglish && RUDE.exec(query)?.[0].toLowerCase()
  let raw = query.trim()
  if (rude) raw = KHMER.test(rude) ? 'sex' : rude
  else if (ownAge(raw)) raw = inEnglish ? "I'm twenty-five" : 'my age'
  const ix = index(deck)
  const sections: Section[] = []
  const add = (kind: Section['kind'], notes: Note[]) => notes.length && sections.push({ kind, notes })
  const typedAmount = courseOf(deck) === 'km' ? parseAmount(figures(raw)) : null
  const said = typedAmount && sayAmount(deck, typedAmount)
  const amount = said ? { said, note: ix.entries.find((e) => !e.dialogue && e.kmCompact === said.km)?.note } : undefined
  const addHits = (scored: Scored[]) => {
    const hits = ranked(scored).filter((n) => n !== amount?.note)
    if (!theme) return add('hits', hits)
    add('hits', hits.filter((n) => n.theme === theme))
    add('elsewhere', hits.filter((n) => n.theme !== theme))
  }

  const placesFor = (name: string, phrase: boolean) => {
    const places = findPlaces(deck, name, phrase).filter((p) => p.group || !p.theme || p.theme.id !== theme)
    return places.length ? places : undefined
  }

  if (KHMER.test(raw)) {
    const { scored, close, words, meant, message } = searchKhmer(deck, ix, raw)
    addHits(scored)
    add('close', inEnglish && !again && !scored.length ? unique([...asksFor(deck, raw), ...close]).slice(0, MAX_CLOSE) : close)
    return { sections, found: scored.length > 0, words, meant, message, amount, places: placesFor(raw, scored.some((s) => s.score >= JUST_THAT)) }
  }

  const typed = words(raw)
  if (!typed.length) return NOTHING
  const english = plainEnglish(raw)
  const q: Query = {
    typed,
    phrase: typed.join(' '),
    compact: typed.join(''),
    plain: english.join(' '),
    telling: telling(english),
    size: letters(telling(english)),
    english: english.every((w) => ix.own.has(w)),
  }
  // "tickets" finds every "ticket", and just as well the one phrase that has "tickets" as a search word.
  const trimmed = q.telling.map((w) => stem(stem(w, ix.own), ix.english))
  const asTyped = trimmed.join(' ') === q.telling.join(' ') ? undefined : { ...q }
  const forms = new Map(trimmed.map((w, i) => [w, q.telling[i]]))
  q.telling = trimmed
  // An English word that isn't in the course: only what does have it counts, not what begins with it ("weeds" for "weed").
  const inKhmer = courseOf(deck) === 'km' && romanWords(ix, q.telling).length > 0
  const missing = q.telling.filter((w) => !ix.english.has(w) && !ix.roman.has(w) && !(inKhmer && w.length <= SHORT) && isOrdinary(w))
  // It may still come up in a conversation or a note.
  const nowhere = missing.find((w) => !ix.entries.some((e) => whole(e.mixed, w) || whole(e.text, w)))
  const absent = nowhere && asked(raw, forms.get(nowhere) ?? nowhere)
  const things = uncounted(q.telling)
  const thing = things && ready({ ...q, typed: things, phrase: things.join(' '), compact: things.join(''), plain: things.join(' '), telling: things, size: letters(things) })
  const { scored, noted, byOwnText } = scoreAll(ix, missing, typedAmount !== null, asTyped ? [q, asTyped] : [q], thing)
  const hits = new Set(scored.map((s) => s.note))
  const phrases = scored.filter((s) => s.score >= STRONG && !isDialogue(s.note))
  const good = phrases.length
  const best = phrases.reduce((most, s) => Math.max(most, s.score), 0)
  // Plain English isn't misheard Khmer: no sound-alikes when every word is English, in the deck or not.
  const byEar = courseOf(deck) === 'km' && good < FEW && !missing.length && !q.telling.every((w) => ix.english.has(w))
  const spelled = good && !byEar ? q.telling : q.telling.map((w) => (ix.roman.has(w) ? w : respell(w, ix.english, courseOf(deck) === 'en')))
  const limit = spelled.every((w) => ix.english.has(w)) ? SOUNDS_THE_SAME : good || typed.length === 1 ? SOUNDS_ALSO : SOUNDS_LIKE
  const heard = byEar ? soundAlikes(ix, raw, hits, limit) : { notes: [], sure: false }
  // Unless a phrase sounds nearly the same, the words he did spell like the deck count too.
  const roman = heard.sure ? [] : romanWords(ix, spelled)
  const terms = roman.length ? spelled.map((w) => rehear(ix, w)) : spelled
  // ...and phrases with a telling one ("tlai na") come before those that only sound a bit like it all.
  const wordsFirst = roman.some((w) => ix.roman.get(w)! < TELLS * ix.entries.length)
  const guessed = roman.length ? new Set(terms.filter((w) => !spelled.includes(w))) : undefined
  // A phrase found by its search words is the best answer, not the only one: what comes close shows too.
  // Two words by ear are easily one wrong ("tlai na" for "tlai pek"): a few that have both aren't enough.
  const few = roman.length ? FEW : ENOUGH_WITHOUT_NOTES
  const enough = byOwnText && (good >= few || (q.telling.length < 3 && !(roman.length && q.telling.length > 1)))
  const close = enough || rude ? [] : closeMatches(ix, q, terms, wordsFirst ? hits : new Set([...hits, ...heard.notes]), forms, courseOf(deck) === 'en', guessed)
  if (rude) spelled.splice(0, Infinity, ...q.telling)
  // A slip put right is worth as much as the word itself: what "toilet" finds comes first for "tolet".
  if (!good && !roman.length && spelled.some((w, i) => w !== q.telling[i])) {
    const meant = { ...q, typed: spelled, phrase: spelled.join(' '), compact: spelled.join(''), plain: spelled.join(' '), telling: spelled, size: letters(spelled) }
    const found = ranked(scoreAll(ix, [], false, [meant]).scored.filter((s) => s.score >= STRONG && !hits.has(s.note) && !heard.notes.includes(s.note)))
    close.splice(0, Infinity, ...unique([...found, ...close]).slice(0, MAX_CLOSE))
  }
  // Still nothing, and every word is one of the deck's in another spelling: "knhom sralanh".
  if (byEar && spelled.length > 1 && !hits.size && !heard.notes.length && !close.length) {
    const guess = spelled.map((w) => rehear(ix, w, WORD_SURE))
    if (guess.every((w) => ix.roman.has(w))) close.push(...closeMatches(ix, q, guess, hits, forms, false, new Set()))
  }
  // A word nobody knows doesn't empty the list: "shellfish allergy" shows what there is about allergies. With
  // more of those than of the others, it's about something else.
  if (!rude && !hits.size && !heard.notes.length && !close.length) {
    const known = terms.filter((w) => ix.english.has(w))
    if (known.length < terms.length && aboutIn(known) && 2 * aboutIn(known) >= aboutIn(terms)) close.push(...closeMatches(ix, { ...q, size: letters(known) }, known, hits, forms, false))
  }
  // "Do you ship to Kampot?": what there is about shipping comes before what there is about Kampot.
  if (inEnglish && !again && !good && !rude) close.unshift(...asksFor(deck, raw).filter((n) => !hits.has(n)))
  close.splice(0, Infinity, ...unique(close).slice(0, MAX_CLOSE))
  const sounds = heard.notes.filter((n) => !close.includes(n))
  if (!good && hits.size + close.length + sounds.length < ENOUGH_WITHOUT_NOTES) close.push(...ranked(noted).filter((n) => !close.includes(n) && !sounds.includes(n)))
  // With hardly a phrase that says it, a conversation where it comes up is no better than what's close.
  const talk = good < few && close.length ? scored.filter((s) => isDialogue(s.note) && (roman.length || s.score < SAYS)) : []
  addHits(scored.filter((s) => !talk.includes(s)))
  close.push(...ranked(talk))
  // "pon man" is pon-maan? to the ear; as typed it only begins some words here and there.
  if (heard.sure && best < SAYS && sounds.length) sections.unshift({ kind: 'sounds', notes: sounds })
  else if (!wordsFirst) add('sounds', sounds)
  add('close', close)
  if (wordsFirst) add('sounds', sounds)
  const found = findWords(deck, ix, q, byEar, !!absent)
  return { sections, found: heard.sure || scored.some((s) => s.score >= STRONG), words: found, amount, places: placesFor(raw, best >= JUST_THAT), missing: found.length ? undefined : absent }
}

/** Every phrase of a result, in screen order. */
export const resultNotes = (r: Pick<SearchResult, 'sections'>): Note[] => r.sections.flatMap((s) => s.notes)
