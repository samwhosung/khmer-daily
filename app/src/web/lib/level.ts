// "Where are you starting?": a per-course starting level that leaves out the early phrases a
// learner already knows (scheduler.ts markSkipped), and the quick check that brings back the
// ones they don't (prioritize events).
import { DEFAULT_SETTINGS, type Settings, type StudyEvent } from '@shared/api'
import { cardId, courseOf, isCourseCard, isDialogue, levelSkips, SAY_LEVEL, type Course, type Deck, type Note } from '@shared/content'
import { seeded } from './play/round'
import { dayStart, startedNotes, type CardState } from './scheduler'
import { APP_COURSE } from './app'
import { settingsStore, updateSettings } from './settings'

export interface LevelOption {
  level: number
  emoji: string
  title: string
  sub: string
}

/** Each course's levels, in its learner's language; which of them a deck has: levelsOf. */
const OPTIONS: Record<Course, LevelOption[]> = {
  km: [
    { level: 0, emoji: '🌱', title: 'New to Khmer', sub: 'Start from hello' },
    { level: 1, emoji: '🙂', title: 'I know the basics', sub: 'Greetings, numbers, ordering food' },
    { level: 2, emoji: '🛵', title: 'I get by day to day', sub: 'Markets, tuk-tuks, small talk' },
    { level: 3, emoji: '💬', title: 'I can hold a conversation', sub: 'Skip the everyday phrases' },
    { level: SAY_LEVEL, emoji: '🗣️', title: 'I understand a lot, I just can’t say it', sub: 'Skip the basics, say it right away' },
  ],
  en: [
    { level: 0, emoji: '🌱', title: 'ទើបចាប់ផ្តើមរៀន', sub: 'ចាប់ពី Hello' },
    { level: 1, emoji: '🙂', title: 'ចេះមូលដ្ឋានខ្លះហើយ', sub: 'សួស្តី អរគុណ លេខ តម្លៃ' },
    { level: 2, emoji: '💬', title: 'និយាយអង់គ្លេសបានខ្លះហើយ', sub: 'រំលងឃ្លាងាយៗ' },
    // For the many who had English at school and never got to speak it.
    { level: SAY_LEVEL, emoji: '🗣️', title: 'យល់ច្រើន តែនិយាយមិនចេញ', sub: 'ធ្លាប់រៀននៅសាលា · រំលងឃ្លាងាយៗ' },
  ],
}

export const levelOptions = (course: Course): LevelOption[] => OPTIONS[course]

/** A level is worth picking only if this many phrases for everyone are still to come. */
const LEFT_MIN = 100

/** The levels to choose from in this deck. An older one has none: then only the choices that don't need them. */
export const levelsOf = (deck: Deck): LevelOption[] =>
  levelOptions(courseOf(deck)).filter(
    ({ level }) => level === 0 || level === SAY_LEVEL || (deck.levels?.some((l) => l.level === level) && deck.notes.filter((n) => !n.topic && !isDialogue(n) && n.band > level).length >= LEFT_MIN),
  )

export const levelOf = (settings: Settings, course: Course = APP_COURSE): number => settings.levels?.[course] ?? 0

export function setLevel(level: number, course: Course = APP_COURSE): void {
  const cur = settingsStore.get().value.levels ?? DEFAULT_SETTINGS.levels
  updateSettings({ levels: { ...cur, [course]: level } })
}

/** The quick check asks what he understands, to see if the phrases a level leaves out are known: only for a level that does. */
export const hasCheck = (level: number): boolean => level > 0 && level !== SAY_LEVEL

/** What a level leaves out for this learner: untouched notes. With `above`, only what it leaves out on top of that level. */
function leftOut(deck: Deck, states: Map<string, CardState>, level: number, above: number): Note[] {
  const started = startedNotes(deck, states)
  return deck.notes.filter((n) => levelSkips(deck, n, level) && !levelSkips(deck, n, above) && !started.has(n.id))
}

/** How many phrases a level would leave out for this learner, on top of what level `above` does. */
export const skipCount = (deck: Deck, states: Map<string, CardState>, level: number, above = 0): number => leftOut(deck, states, level, above).length

/**
 * Phrases to check a level with: one from each of `n` equal slices of what it skips, so the
 * check covers the whole span (listen-able phrases only, never dialogues or started notes). Only
 * phrases for everyone: a teacher who has never been to a bar isn't a level lower for it.
 * `above`: the level that was just checked, when this one comes after it.
 */
export function checkSample(deck: Deck, states: Map<string, CardState>, level: number, n = 12, seed = Date.now(), above = 0): Note[] {
  const pool = leftOut(deck, states, level, above)
    .filter((x) => x.dir.includes('L') && !x.topic && !isDialogue(x))
    .sort((a, b) => a.pos - b.pos)
  if (pool.length <= n) return pool
  const rnd = seeded(seed)
  const out: Note[] = []
  for (let i = 0; i < n; i++) {
    const from = Math.floor((i * pool.length) / n)
    const to = Math.floor(((i + 1) * pool.length) / n)
    out.push(pool[from + Math.floor(rnd() * (to - from))])
  }
  return out
}

/**
 * What a check's score says about the level: too high below 80% right, too low at 11 of 12 or
 * better, fine in between. A level skips hundreds of phrases, so a few misses in a dozen are many.
 */
export function checkAdvice(knew: number, total: number): 'lower' | 'keep' | 'higher' {
  if (knew < total * 0.8) return 'lower'
  return knew >= (total * 11) / 12 ? 'higher' : 'keep'
}

/** Of `skipped` phrases, about how many he doesn't know, going by the check. */
export const unknownAmong = (skipped: number, missed: number, total: number): number => roughly((skipped * missed) / total)

/** A round number, for a guess. */
export function roughly(n: number): number {
  const step = n >= 200 ? 100 : n >= 20 ? 10 : 1
  return Math.max(1, Math.round(n / step) * step)
}

/** How long Today keeps the starting level in view. */
const LEVEL_DAYS = 3

/** Whether today is one of the first `days` days this app was studied on. */
export function inFirstDays(events: readonly StudyEvent[], settings: Pick<Settings, 'dayStartsAtHour'>, now: number, course: Course = APP_COURSE, days = LEVEL_DAYS): boolean {
  const today = dayStart(now, settings)
  const before = new Set<number>()
  // In time order, so this stops within the first few days of any log.
  for (const e of events) {
    if (e.at >= today) return true
    if (e.kind !== 'review' || !isCourseCard(e.cardId, course)) continue
    before.add(dayStart(e.at, settings))
    if (before.size >= days) return false
  }
  return true
}

/** Among this many, a phrase of his topics is the first one for somebody who knows the basics. */
const FIRST_AMONG = 10

/** Where the course itself begins (hello), whatever his level leaves out and whatever is lined up. Null once he has begun it. */
export function beginning(deck: Deck, states: Map<string, CardState>): Note | null {
  const first = deck.notes.reduce((a, b) => (b.pos < a.pos ? b : a))
  return (['listen', 'say'] as const).some((kind) => states.get(cardId(first.id, kind))?.history.length) ? null : first
}

/**
 * The phrase a new person starts with (components/intro/FirstRun): the first in his own new cards
 * that he both hears and says (or, if he only wants to say them, that he says). One the quick check just
 * found missing comes first, as in a session. Where a level leaves out hello and thank you, one of his
 * `topics` comes first: whoever looks for a job isn't met by a sleeping baby.
 */
export function firstPhrase(deck: Deck, states: Map<string, CardState>, sayOnly = false, topics: readonly string[] = []): Note | null {
  const can: { note: Note; lined: number }[] = []
  let leftOut = false
  for (const note of deck.notes) {
    const listen = states.get(cardId(note.id, 'listen'))
    const say = states.get(cardId(note.id, 'say'))
    const first = sayOnly ? (listen ?? say) : listen
    if (first?.skipped) leftOut = true
    if (!first || !say || first.phase !== 'new' || say.phase !== 'new' || first.skipped || first.suspended) continue
    can.push({ note, lined: first.prioritizedAt ?? 0 })
  }
  can.sort((a, b) => b.lined - a.lined || a.note.pos - b.note.pos)
  const his = leftOut && !can[0]?.lined ? can.slice(0, FIRST_AMONG).find(({ note }) => note.topic && topics.includes(note.topic)) : undefined
  return (his ?? can[0])?.note ?? null
}
