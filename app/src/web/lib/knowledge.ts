// How well he knows each phrase: the dot on a row, the Started / Known well / Tricky / New filters, "8 of 42
// started", and the numbers on Today and in Stats (countKnown), so they all agree. One answer per phrase, from its own two cards (practice cards don't count).
import { useMemo } from 'react'
import type { Settings, StudyEvent } from '@shared/api'
import { cardId, parseCardId, type Deck, type Note } from '@shared/content'
import { useDeck } from './content'
import { eventLog, recordEvents, undoEvent } from './events'
import { isTricky, useStudyData, type CardState, type StudyData } from './scheduler'

export type Knowledge = 'new' | 'learning' | 'known' | 'tricky'

/** Interval (days) from which a card counts as known well: the scheduler's "mature". */
export const SOLID_DAYS = 21

type States = ReadonlyMap<string, CardState>
type DaySettings = Pick<Settings, 'dayStartsAtHour'>

const phraseCards = (noteId: string, states: States) =>
  (['listen', 'say'] as const).flatMap((kind) => states.get(cardId(noteId, kind)) ?? [])

/**
 * `new`: neither card started. `tricky`: he keeps missing one. `known`: every card is at three weeks
 * or more. Anything else is being learned. A card he hid says nothing, unless all of them are hidden, nor does one his level leaves out.
 */
export function knowledgeOf(noteId: string, states: States, settings: DaySettings): Knowledge {
  const cards = phraseCards(noteId, states)
  if (cards.every((s) => s.phase === 'new')) return 'new'
  const shown = cards.filter((s) => !s.suspended && !s.skipped)
  if (shown.some((s) => isTricky(s, settings))) return 'tricky'
  return (shown.length ? shown : cards).every((s) => s.phase === 'review' && s.scheduledDays >= SOLID_DAYS) ? 'known' : 'learning'
}

export function knowledgeMap(deck: Deck, states: States, settings: DaySettings): Map<string, Knowledge> {
  return new Map(deck.notes.map((n) => [n.id, knowledgeOf(n.id, states, settings)]))
}

const maps = new WeakMap<States, Map<string, Knowledge>>()

/** One map per replay: the title, the tiles and the rows on one screen share it. */
export function knowledgeIn({ deck, states, settings }: Pick<StudyData, 'deck' | 'states' | 'settings'>): ReadonlyMap<string, Knowledge> {
  let m = maps.get(states)
  if (!m) maps.set(states, (m = knowledgeMap(deck, states, settings)))
  return m
}

/** Every phrase's knowledge, or null while the log is loading. */
export function useKnowledge(): ReadonlyMap<string, Knowledge> | null {
  const data = useStudyData()
  return data && knowledgeIn(data)
}

/** How far he is with these phrases. The known and the tricky ones are among the started. */
export interface Progress {
  total: number
  started: number
  known: number
  tricky: number
}

export function countKnown(notes: readonly Note[], knowledge: ReadonlyMap<string, Knowledge> | null): Progress {
  const out = { total: notes.length, started: 0, known: 0, tricky: 0 }
  for (const n of notes) {
    const k = knowledge?.get(n.id) ?? 'new'
    if (k !== 'new') out.started++
    if (k === 'known' || k === 'tricky') out[k]++
  }
  return out
}

/** ...theme by theme, for the tiles and the meters in Stats. */
export function countByTheme(deck: Deck, knowledge: ReadonlyMap<string, Knowledge> | null): Map<string, Progress> {
  const notes = new Map<string, Note[]>(deck.themes.map((t) => [t.id, []]))
  for (const n of deck.notes) notes.get(n.theme)?.push(n)
  return new Map([...notes].map(([theme, list]) => [theme, countKnown(list, knowledge)]))
}

/** ...with all of them: "24 phrases started · 9 known well". Null while the log is loading. */
export function useProgress(): Progress | null {
  const { deck } = useDeck()
  const knowledge = useKnowledge()
  return useMemo(() => (deck && knowledge ? countKnown(deck.notes, knowledge) : null), [deck, knowledge])
}

// ---------------------------------------------------------------- "Learn these next"

/** How many phrases "Learn 10 of these next" lines up. */
export const LEARN_BATCH = 10

/**
 * The card that brings a phrase nobody has started to the front of the new ones ("Learn it next"),
 * or undefined when it's started, already lined up or hidden.
 */
export function startCard(noteId: string, states: States): string | undefined {
  const cards = phraseCards(noteId, states)
  if (!cards.length || cards[0].suspended || cards.some((s) => s.phase !== 'new' || s.prioritized)) return undefined
  return cards[0].card.id
}

/** The first `n` of these phrases he hasn't met, in study order; ones below his starting level only when no others are left. */
export function nextToLearn(notes: readonly Note[], states: States, n = LEARN_BATCH): string[] {
  const cards = [...notes].sort((a, b) => a.pos - b.pos).flatMap((note) => startCard(note.id, states) ?? [])
  const skipped = (id: string) => !!states.get(id)?.skipped
  return [...cards.filter((id) => !skipped(id)), ...cards.filter(skipped)].slice(0, n)
}

/** The phrases here that his starting level leaves out. In a list they look like any other he hasn't met, so LearnNext says so. */
export const leftOutIn = (notes: readonly Note[], states: States): Note[] =>
  notes.filter((note) => {
    const card = startCard(note.id, states)
    return !!card && !!states.get(card)?.skipped
  })

/** Put these cards in front of the new ones. All at the same moment, so they keep their study order. */
export const lineUp = (cardIds: string[]): Promise<StudyEvent[]> => {
  const at = Date.now()
  return recordEvents(cardIds.map((id) => ({ cardId: id, kind: 'prioritize', at })))
}

/** The phrases here that are lined up and not started. In a list they're marked "next". */
export const waitingIn = (notes: readonly Note[], states: States): string[] =>
  notes.filter((note) => phraseCards(note.id, states).some(isWaiting)).map((note) => note.id)

const isWaiting = (s: CardState) => s.prioritizedAt !== null && s.phase === 'new' && !s.suspended

/**
 * The cards here that "Learn 10 of these next" lined up and he hasn't started. Read from the log, so it still says
 * so (and can be undone) after a reload or on his other phone. One tap's cards share their moment. A phrase
 * he chose on its own ("Learn it next") doesn't count, unless there's nothing left here to line up.
 */
export function linedUp(notes: readonly Note[], states: States): string[] {
  const taps = new Map<number, string[]>()
  for (const note of notes)
    for (const s of phraseCards(note.id, states)) {
      if (!isWaiting(s)) continue
      const tap = taps.get(s.prioritizedAt!)
      if (tap) tap.push(s.card.id)
      else taps.set(s.prioritizedAt!, [s.card.id])
    }
  const latest = [...taps].sort(([a], [b]) => b - a).map(([, ids]) => ids)
  return latest.find((ids) => ids.length > 1) ?? (nextToLearn(notes, states, 1).length ? [] : (latest[0] ?? []))
}

/**
 * Take a lineUp back. An event the server already has can't be removed, so there a `forget` follows it:
 * on a card he hasn't answered since, that only clears its place in front. One he has is left alone.
 */
export async function undoLineUp(cardIds: string[]): Promise<void> {
  const onServer: string[] = []
  // Together, so the screen changes once.
  await Promise.all(
    cardIds.map(async (id) => {
      // On either side of the phrase: which one comes first may have changed since (the starting level).
      const { noteId } = parseCardId(id)
      const own = eventLog.get().events.filter((e) => e.cardId === cardId(noteId, 'listen') || e.cardId === cardId(noteId, 'say'))
      const at = own.findLastIndex((e) => e.kind === 'prioritize')
      if (at < 0 || own.slice(at).some((e) => e.kind === 'review' && e.cardId === own[at].cardId)) return
      if (!(await undoEvent(own[at].id))) onServer.push(own[at].cardId)
    }),
  )
  if (onServer.length) await recordEvents(onServer.map((cardId) => ({ cardId, kind: 'forget' })))
}
