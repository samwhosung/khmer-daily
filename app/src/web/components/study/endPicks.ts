// What the end of a session shows (SessionEnd.tsx), worked out from the log. Pure.
import type { Settings } from '@shared/api'
import { cardId, isDialogue, noteAudio, type Deck, type Note } from '@shared/content'
import { getNote } from '../../lib/content'
import { dayStart, isTricky, type CardState } from '../../lib/scheduler'
import { SAY_TODAY, SAY_TODAY_TOPICS } from './sayToday'

/** A phrase to hear once more: a note, or his reply to one. */
export interface EndPhrase {
  km: string
  r: string
  en: string
  audio: string
  /** The note whose drawing it shows, if any. */
  noteId?: string
  /** The line this answers: on its own the answer doesn't say what for. */
  to?: { r: string; audio: string }
}

/** Two of these are the same when he learns the same from them (not by meaning: in English Daily two can share their Khmer). One answer to two lines is two. */
export const phraseKey = (p: EndPhrase): string => (p.to ? `${p.to.r} ${p.r}` : p.r)

/** What a card asked him for, to hear once more: on a reply card his answer, otherwise the phrase itself. */
export function endPhrase(note: Note, kind: CardState['card']['kind']): EndPhrase | null {
  if (isDialogue(note)) return null // a whole conversation isn't one phrase to repeat
  if (kind !== 'reply') return { km: note.km, r: note.r, en: note.en, audio: noteAudio(note, kind).audio, noteId: note.id }
  const reply = note.reply
  return reply?.audio ? { km: reply.km, r: reply.r, en: reply.en, audio: reply.audio, noteId: reply.noteId, to: { r: note.r, audio: note.audio } } : null
}

/** The phrases he missed today, the most missed first, then the latest. */
export function missedToday(deck: Deck, states: Map<string, CardState>, settings: Settings, now: number, max = 3): EndPhrase[] {
  const from = dayStart(now, settings)
  const byPhrase = new Map<string, { phrase: EndPhrase; times: number; last: number }>()
  for (const s of states.values()) {
    if (s.suspended || (s.lastReview ?? 0) < from) continue
    const misses = s.history.filter((h) => h.at >= from && h.rating === 1)
    const note = misses.length ? getNote(deck, s.card.noteId) : undefined
    const phrase = note && endPhrase(note, s.card.kind)
    if (!phrase) continue
    const last = misses[misses.length - 1].at
    // By what he is learning: in English Daily two phrases can share their Khmer meaning.
    const same = byPhrase.get(phrase.r)
    if (same) {
      same.times += misses.length
      same.last = Math.max(same.last, last)
    } else byPhrase.set(phrase.r, { phrase, times: misses.length, last })
  }
  return [...byPhrase.values()]
    .sort((a, b) => b.times - a.times || b.last - a.last)
    .slice(0, max)
    .map((x) => x.phrase)
}

/** A steady shuffle: the same day and id always give the same number. */
function shuffleKey(day: number, id: string): number {
  let h = 2166136261
  for (const ch of `${day}:${id}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  // The last character barely moves the high bits on its own: mix once more.
  h = Math.imul(h ^ (h >>> 15), 2246822507)
  return (h ^ (h >>> 13)) >>> 0
}

/**
 * Up to `max` phrases to try on someone today, from the hand-picked lists. His topics' come first: that's what he learns it
 * for, so there one he got right today will do, on the first day too. Then everyone's: ones he knew well when the day began,
 * so that the choice stays the same all day, unless he misses that very phrase. `before`: what came first the last time
 * (lib/offered.ts): it goes to the end, so that nothing comes first on two days running while there is something else.
 */
export function sayToday(deck: Deck, states: Map<string, CardState>, settings: Settings, now: number, before: readonly string[] = [], max = 3): Note[] {
  const from = dayStart(now, settings)
  const knownWell = (s: CardState | undefined): boolean => {
    if (s?.phase !== 'review') return false
    const today = s.history.find((h) => h.at >= from)
    return !today || today.phase === 'review'
  }
  const rightToday = (s: CardState | undefined): boolean => {
    const last = s?.history.at(-1)
    return !!last && last.at >= from && last.rating > 1
  }
  const pick = (ids: readonly string[], ready: (s: CardState | undefined) => boolean): Note[] =>
    ids
      .flatMap((id) => getNote(deck, id) ?? [])
      .filter((n) => {
        const say = states.get(cardId(n.id, 'say'))
        return n.dir.includes('S') && !n.adult && n.theme !== 'bedroom' && !!say && !say.suspended && !isTricky(say, settings) && ready(say)
      })
      .map((note) => ({ note, key: shuffleKey(from, note.id) }))
      .sort((a, b) => a.key - b.key)
      .map((x) => x.note)
  const either = (s: CardState | undefined): boolean => rightToday(s) || knownWell(s)
  const fresh = (n: Note) => !before.includes(n.id)
  const own = pick((settings.topics ?? []).flatMap((id) => SAY_TODAY_TOPICS[id] ?? []), either)
  const known = pick(SAY_TODAY, knownWell)
  // Only the last one again? Then one of everyone's that they got right today will do, too.
  const everyones = before.length && ![...own, ...known].some(fresh) ? pick(SAY_TODAY, either) : known
  // One of their topics, then everyone's: a topic has only a handful, and the same ones would come every day.
  const [topical, ...more] = own.filter(fresh)
  return [...(topical ? [topical] : []), ...everyones.filter(fresh), ...more, ...[...own, ...everyones].filter((n) => !fresh(n))].slice(0, max)
}
