// How the phrasebook lists are cut up: headings inside a long theme, themes inside a filtered list, and
// which rows need an extra line because another one reads the same.
import { isDialogue, situationOf, type Course, type Deck, type Note, type Theme } from '@shared/content'
import { isForHim } from '../../lib/topics'

export interface Section {
  /** null: no heading. */
  label: string | null
  notes: Note[]
}

/** A theme shorter than this is quick to scan as it is. */
const LONG_THEME = 30

/** One section per label: the given ones first, then any other as it turns up. */
const inOrder = (labels: string[], of: (n: Note) => string, notes: Note[]): Section[] => {
  const by = new Map<string, Note[]>(labels.map((l) => [l, []]))
  for (const n of notes) {
    const label = of(n)
    const list = by.get(label)
    if (list) list.push(n)
    else by.set(label, [n])
  }
  return [...by].flatMap(([label, list]) => (list.length ? { label, notes: list } : []))
}

export interface GroupNames {
  phrases: string
  questions: string
  words: string
  more: string
}

/**
 * One theme's sections. The content's own groups (Note.group, in Theme.groups order) when it has them;
 * until then by shape, which at least splits 190 food phrases into things to say, to ask, and names of
 * dishes. The kind that holds the theme's first phrase comes first ("Hello" in Basics is a word).
 */
export function themeSections(notes: Note[], theme: Theme | undefined, course: Course, names: GroupNames): Section[] {
  if (notes.some((n) => n.group)) return inOrder(theme?.groups ?? [], (n) => n.group ?? names.more, notes)
  if (notes.length < LONG_THEME || notes.every(isDialogue)) return [{ label: null, notes }]
  // English cards have no word breakdown: count the words themselves.
  const oneWord = (n: Note) => (course === 'en' ? n.r.split(/\s+/).length : n.words.length) < 2
  const shape = (n: Note) => (n.r.trimEnd().endsWith('?') ? names.questions : oneWord(n) ? names.words : names.phrases)
  // The first kind needs no heading: it only says what he sees, and takes a phrase's room on a small phone.
  return inOrder([], shape, notes).map((s, i) => (i ? s : { ...s, label: null }))
}

/** A list from the whole deck ("Tricky"), cut up by theme. */
export function byTheme(notes: Note[], deck: Deck): Section[] {
  const sections = deck.themes.flatMap((t) => {
    const of = notes.filter((n) => n.theme === t.id)
    return of.length ? { label: `${t.emoji} ${t.label}`, notes: of } : []
  })
  return sections.length > 1 ? sections : [{ label: null, notes }]
}

/** Who says it to him, or whom he says it to: what its card shows above the prompt, else when it's said. */
const lineOf = (n: Note) => (n.dir.includes('L') ? n.lead?.hear : n.lead?.say) ?? situationOf(n)

/**
 * The rows whose meaning another row in the list shares ("I miss you", his and hers), each with the
 * line that tells them apart: what its card shows above the prompt (decisions/0010). With `topics` (his, in a
 * search), so have those of a topic he didn't pick: "Tell me too!" is a teacher's, to two students in the back.
 */
export function lookAlikes(notes: readonly Note[], meaning: (n: Note) => string, topics?: readonly string[]): Map<string, string> {
  const seen = new Map<string, Note[]>()
  for (const n of notes) {
    const key = meaning(n).toLowerCase()
    const list = seen.get(key)
    if (list) list.push(n)
    else seen.set(key, [n])
  }
  const out = new Map(notes.flatMap((n) => (isForHim(n.topic, topics) || !lineOf(n) ? [] : [[n.id, lineOf(n)!]])))
  for (const list of seen.values()) {
    if (list.length < 2) continue
    for (const n of list) {
      const line = lineOf(n) ?? n.ctx
      if (line) out.set(n.id, line)
    }
  }
  return out
}

/** Whose line it is, when it isn't both's: the text's key in `phrases.list`. */
export const whoseLine = (n: Note): 'youSay' | 'youHear' | null => (isDialogue(n) ? null : n.dir === 'S' ? 'youSay' : n.dir === 'L' ? 'youHear' : null)

/** The drawing on a theme's tile: one phrase that stands for it. A theme or a drawing that's missing shows the emoji. */
const KHMER_DAILY_ART: Record<string, string> = {
  basics: 'hello',
  numbers: 'price-1500',
  love: 'miss-you',
  market: 'too-expensive',
  food: 'mango',
  transport: 'hop-on',
  smalltalk: 'whats-your-name',
  friends: 'lets-go-hang-out',
  home: 'its-raining',
  bedroom: 'just-cuddle-tonight',
  drinking: 'cheers',
  massage: 'softer',
  bar: 'play-pool-q',
  reactions: 'so-funny',
  kids: 'lets-play',
  time: 'time-tomorrow',
  family: 'fam-older-sister',
  street: 'come-sit-with-us',
  talk: 'dlg-noodle-order',
  health: 'im-sick',
  phone: 'hello-phone',
  learning: 'learning-khmer',
  emergency: 'call-an-ambulance',
  looks: 'try-on',
  festivals: 'khmer-new-year',
  work: 'work-great-job',
  school: 'class-hello-teacher',
  village: 'come-up-to-the-house',
  renting: 'landlord',
  travel: 'one-ticket-to-siem-reap',
}

/** English Daily's, picked by eye at the tile's size: each says its theme without words. */
const ENGLISH_DAILY_ART: Record<string, string> = {
  basics: 'en-nice-to-meet-you',
  numbers: 'en-its-5-dollars',
  'time-places': 'en-half-past-two',
  me: 'en-live-near-market',
  smalltalk: 'en-from-cambodia',
  phone: 'en-phone-hello',
  help: 'en-are-you-ok',
  health: 'en-have-a-fever',
  transport: 'en-ride-were-here',
  hotel: 'en-hotel-here-key',
  food: 'en-food-iced-coffee',
  shop: 'en-shop-take-it',
  massage: 'en-massage-foot',
  beauty: 'en-hair-short-sides-long-top',
  bar: 'en-bar-cheers',
  house: 'en-house-water-plants',
  tours: 'en-tour-im-your-guide',
  jobs: 'en-job-you-got-the-job',
  office: 'en-office-working-on-it',
  school: 'en-im-student',
  partner: 'en-i-love-you',
  travel: 'en-abroad-where-next',
  friends: 'en-get-coffee-sometime',
  home: 'en-need-to-do-laundry',
  errands: 'en-is-this-on-sale',
  feelings: 'en-im-so-excited',
  opinions: 'en-which-one-should-i-get',
  stories: 'en-story-got-lost-on-the-way',
  cambodia: 'en-kh-angkor-on-our-flag',
  learning: 'en-learning-english',
  talk: 'en-dlg-bargain',
}

export const THEME_ART: Record<Course, Record<string, string>> = { km: KHMER_DAILY_ART, en: ENGLISH_DAILY_ART }
