// "Check phrases": what a Khmer speaker is asked about, in order (pure; tests/web/checkQueue.test.ts). On a
// recorder's link the phone works it out, for /help the server does (server/routes/help.ts), which mixes in only the
// questions with other ways to choose from, and few that weigh on people (`mixed`). First our open questions, then the Emergency page's phrases (somebody holds that page out to a nurse), then every phrase as
// new people meet them: everyone's, then the topics', and bedroom talk and swearing last, only for a link that
// allows them.
import { normKey } from './api'
import { type Asked, checkKey, checkLines, type CheckLine, textHash, type CheckQuestion, type CheckState } from './checks'
import type { Course, Deck, Note } from './content'

/** The parts of a deck that say what is asked. */
export type CheckNote = Pick<Note, 'id' | 'pos' | 'theme' | 'dir' | 'km' | 'en' | 'ctx' | 'topic' | 'adult' | 'audio'> & { reply?: CheckLine & { noteId?: string }; lines?: CheckLine[] }
export type CheckDeck = Pick<Deck, 'emergency'> & { notes: readonly CheckNote[] }

export interface CheckItem {
  key: string
  noteId: string
  lines: CheckLine[]
  /** Who says it, where; and in Khmer, where Khmer Daily's English line has that (deck/situations.tsv). */
  ctx?: string
  ctxKm?: string
  /** A conversation's title. */
  title?: string
  /** Whose Khmer Daily has it in these words, when a man's and a woman's Khmer differ; `heard`: others say it to them. */
  learner?: 'man' | 'woman'
  heard?: boolean
  /** Death, an accident, illness, theft: /help doesn't ask for many of those in a row. */
  grave?: boolean
  /** What we'd like to know about it, or the situation; and in Khmer. */
  ask?: string
  askKm?: string
  /** "Which one do people say?": other ways to choose from, beside ours. */
  or?: string[]
  /** Other ways, shown to whoever says ours isn't right. */
  ways?: string[]
  /** How others would say it, the whole text: shown to a helper we know, who then decides. */
  others?: string[]
}

/** GET /api/rec/:token/pile: the next texts for somebody on /help. */
export interface HelpPile {
  items: CheckItem[]
  mine: CheckState['mine']
}

/** The whole text of an item, as the server gets it. */
export const textOf = (lines: CheckItem['lines']) => ({ km: lines.map((l) => l.km).join('\n'), en: lines.map((l) => l.en).join('\n') })

const keyOf = (noteId: string, lines: CheckItem['lines'], ask?: string) => {
  const { km, en } = textOf(lines)
  return checkKey(noteId, textHash(km, en, ask))
}
const itemOf = (item: Omit<CheckItem, 'key'>): CheckItem => ({ ...item, key: keyOf(item.noteId, item.lines, item.ask) })

/** Heavy, whatever theme it is in. In English, which both courses' texts have. */
const GRAVE = /\b(die[sd]?|dead|death|dying|passed away|funeral|cremat\w*|accident|crash\w*|ambulance|police|hospital|emergency|bleed\w*|blood|chok(?:e|ing)|drown\w*|faint\w*|unconscious|breath(?:e|ing)|on fire|a fire|stole|stolen|steal\w*|thief|robbed|hit me|attack\w*|snake|broken wire)\b/i
const GRAVE_THEMES = new Set(['emergency', 'health', 'help'])
const isGrave = (...texts: (string | undefined)[]) => texts.some((t) => t && GRAVE.test(t))

function noteItem(note: CheckNote, learner?: CheckItem['learner'], ways?: string[], when: Asked['when'] = {}): CheckItem {
  const talk = !!note.lines?.length
  const lines = checkLines(note).map((l) => ({ km: l.km, en: l.en, audio: l.audio, ...(talk && l.who && { who: l.who }) }))
  return itemOf({ noteId: note.id, lines, ctx: note.ctx, ...(note.ctx && Object.hasOwn(when, note.ctx) && { ctxKm: when[note.ctx] }), ...(talk && { title: note.en }), ...(learner && { learner, ...(note.dir === 'L' && { heard: true }) }), ...(ways?.length && !talk && { ways }) })
}

/** `decks`: the course's deck; for Khmer Daily the man's, then the woman's. */
export function buildCheckItems(course: Course, decks: readonly CheckDeck[], questions: readonly CheckQuestion[], adult: boolean, ways: Asked['ways'] = {}, when: Asked['when'] = {}): CheckItem[] {
  const [first, hers] = decks
  const notes = new Map(first.notes.map((n) => [n.id, n]))
  const herNotes = new Map(hers?.notes.map((n) => [n.id, n]))
  // Hers comes right after his, at his place in the order.
  const all = [...first.notes, ...[...herNotes.values()].filter((n) => !notes.has(n.id))]
  const urgent = new Map((first.emergency ?? []).flatMap((s) => s.notes).map((id, i) => [id, i]))
  const part = (n: CheckNote) => (n.adult ? 3 : urgent.has(n.id) ? 0 : n.topic ? 2 : 1)
  all.sort((a, b) => part(a) - part(b) || (part(a) ? a.pos - b.pos : urgent.get(a.id)! - urgent.get(b.id)!))

  const byNote = new Map<string, CheckItem[]>()
  for (const n of all) {
    if (n.adult && !adult) continue
    const his = notes.get(n.id)
    const her = herNotes.get(n.id)
    // Where only the English differs (girlfriend, boyfriend), his is enough: it's the same Khmer (counts in deck/tools/checked.py).
    const same = !his || !her || textOf(checkLines(his)).km === textOf(checkLines(her)).km
    // The other ways are written for his words: "Do you have a wife?" is no other way to ask her about a husband.
    const items = same ? [noteItem(n, undefined, ways[n.id], when)] : [noteItem(his, 'man', ways[n.id], when), noteItem(her, 'woman', undefined, when)]
    const heavy = urgent.has(n.id) || GRAVE_THEMES.has(n.theme)
    byNote.set(n.id, items.map((i) => (heavy || isGrave(textOf(i.lines).en, i.title) ? { ...i, grave: true } : i)))
  }

  const asked = questions.flatMap(({ id, km, en = '', ask, askKm, or, course: of }) => {
    if (id) {
      const item = byNote.get(id)?.[0] // none: the other app's, or not for this link
      return item ? [itemOf({ ...item, ...(isGrave(ask) && { grave: true }), ask, askKm, ...(or?.length && !item.title && { or }) })] : []
    }
    return km && (of ?? 'km') === course ? [itemOf({ noteId: `${of ? 'en-' : ''}q-${textHash(km, en)}`, lines: [{ km, en }], ...(isGrave(en, ask) && { grave: true }), ask, askKm, ...(or?.length && { or }) })] : []
  })
  // With a question it's asked once, not a second time without.
  const withQuestion = new Set(asked.map((i) => keyOf(i.noteId, i.lines)))
  return [...asked, ...[...byNote.values()].flat().filter((i) => !withQuestion.has(i.key))]
}

/**
 * What's left for this person: nothing they have answered ("not sure" too), nothing that is settled. First what
 * somebody would say differently (`said`), so that it's soon known whose word stands.
 */
export function leftToCheck(items: readonly CheckItem[], { mine, checked, said = {} }: Pick<CheckState, 'mine' | 'checked' | 'said'>): CheckItem[] {
  const done = new Set([...checked, ...Object.keys(mine)])
  const left = items.filter((i) => !done.has(i.key))
  const disputed = left.filter((i) => said[i.key]).map((i) => ({ ...i, others: said[i.key] }))
  return [...disputed, ...left.filter((i) => !said[i.key])]
}

/** Where a grave one may stand in every ten: never first, three at most. */
const GRAVE_AT = new Set([3, 6, 9])

/**
 * For /help: `n` of what is left, about every second one a question with other ways to choose from, and mostly everyday
 * things: they come to help for a minute. The most important of each kind, which `shuffle` spreads over that kind's
 * places: everybody gets the same ones, in another order.
 */
export function mixed(left: readonly CheckItem[], n: number, shuffle: (items: CheckItem[]) => CheckItem[]): CheckItem[] {
  // Questions, phrases, grave questions, grave phrases.
  const kindOf = (i: CheckItem) => (i.or ? 0 : 1) + (i.grave ? 2 : 0)
  const byKind = (items: readonly CheckItem[]) => [0, 1, 2, 3].map((k) => items.filter((i) => kindOf(i) === k))
  const waiting = byKind(left)
  const chosen: CheckItem[] = []
  while (chosen.length < Math.min(n, left.length)) {
    const one = chosen.length % 2
    // Too few of one kind: the next best, a grave one in another's place only when nothing else is left.
    const order = GRAVE_AT.has(chosen.length % 10) ? [one + 2, one, 3 - one, 1 - one] : [one, 1 - one, one + 2, 3 - one]
    chosen.push(waiting[order.find((k) => waiting[k].length)!].shift()!)
  }
  const spread = byKind(chosen).map(shuffle)
  return chosen.map((i) => spread[kindOf(i)].shift()!)
}

// ---------------------------------------------------------------- what there is to tap

/** A sentence on a button. */
export interface Way {
  km: string
  /** What an answer with it says: the whole text, its other lines as they are. Ours has none. */
  theirs?: string
}
/** The same sentence, whatever stands at its end. */
export const sentence = (text: string) => normKey(text).replace(/[?!.,។៕…"'“”()]/g, '')

/** The other ways to say its first line: what others suggested (helpers we know see that), then ours to choose from. */
export function otherWays(item: CheckItem): Way[] {
  const rest = item.lines.slice(1).map((l) => `\n${l.km}`).join('')
  const seen = new Set([sentence(item.lines[0].km)])
  const all = [...(item.others ?? []).map((o) => (rest && o.endsWith(rest) ? o.slice(0, -rest.length) : o)), ...(item.or ?? item.ways ?? [])]
  return all.flatMap((km) => {
    const it = sentence(km)
    if (seen.has(it)) return []
    seen.add(it)
    return [{ km, theirs: km + rest }]
  })
}

/** "Which one do people say?": ours among the others. The order is each question's own, so ours isn't always the first, and nothing tells which it is. */
export function choices(item: CheckItem): Way[] {
  const place = (w: Way) => textHash(w.km, item.key)
  return [{ km: item.lines[0].km }, ...otherWays(item)].sort((a, b) => (place(a) < place(b) ? -1 : 1))
}
