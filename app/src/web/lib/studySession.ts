// The running study session: which card comes next (a small pure layer over the scheduler's queue),
// and the session itself, kept in memory so that leaving /study and coming back keeps his place.
// (lib/session.ts is something else: who is signed in.)
import type { Rating, StudyEvent } from '@shared/api'
import { cardId, isDialogue, parseCardId, type Learner, type Note } from '@shared/content'
import { releaseHeld } from './events'
import { metOn, resetMet, setMet } from './firstLooks'
import { answersLeft } from './pace'
import { dayStart, isPhraseCard, type CardState, type StudyMode } from './scheduler'
import { settingsStore } from './settings'
import { createStore } from './store'

// ---------------------------------------------------------------- the next card (pure)

/** After a first look, this many other cards come before the question, when there are any. */
const LOOK_GAP = 3
/** Never more first looks in a row than this. */
const MAX_LOOKS_IN_A_ROW = 3
/** A card that isn't due yet may come back once this many others were shown since its last answer… */
const EARLY_GAP = 2
/** …or after this long. */
const EARLY_MS = 3 * 60_000

/** What decides whether a card starts with a first look. */
interface LookInfo {
  states: ReadonlyMap<string, CardState>
  getNote: (noteId: string) => Note | undefined
  /** Phrases met with a first look today, and when. */
  met: ReadonlyMap<string, number>
}

/** What `nextStep` needs to know besides the queue. */
export interface Moment extends LookInfo {
  /** Today's answers. */
  answers: readonly { cardId: string; at: number }[]
  now: number
  /** Cards that may come back early (he asked to check them now). */
  early?: ReadonlySet<string>
}

export type NextStep =
  /** Show this card; `look`: a first look at a phrase he has never seen, not a question. */
  | { card: CardState; look: boolean }
  /** Nothing to show now. `waiting`: cards answered a moment ago that come back in a few minutes. */
  | { card: null; waiting: string[] }

/** A phrase he has never answered on either side. Practice cards and conversations introduce themselves. */
function isUnseen(c: CardState, m: LookInfo): boolean {
  if (c.phase !== 'new' || !isPhraseCard(c.card)) return false
  const note = m.getNote(c.card.noteId)
  if (!note || isDialogue(note)) return false
  return (['listen', 'say'] as const).every((kind) => !m.states.get(cardId(note.id, kind))?.history.length)
}

const isTalk = (noteId: string, m: LookInfo): boolean => {
  const note = m.getNote(noteId)
  return !!note && isDialogue(note)
}

/**
 * What an answer is logged as. "I know this one" on hearing a phrase holds for saying it too, once he has shown that he can:
 * his first Got it there is an Easy, or it would come again a few minutes later like a phrase he has just learned.
 */
export function ratingOf(card: CardState, rating: Rating, states: ReadonlyMap<string, CardState>): Rating {
  if (rating !== 3 || card.phase !== 'new' || card.card.kind !== 'say') return rating
  const listen = states.get(cardId(card.card.noteId, 'listen'))
  const knewIt = listen?.lapses === 0 && listen.history.find((h) => h.at === listen.introducedAt)?.rating === 4
  return knewIt ? 4 : 3
}

/** Whether this card starts with a first look. */
const needsLook = (c: CardState, m: LookInfo) => isUnseen(c, m) && !m.met.has(c.card.noteId)

/** What speaks against showing a card now; the higher, the worse. Any of these beats ending the session. */
const Against = { nothing: 0, metJustNow: 1, unmetWords: 2, notDueYet: 3, sameNote: 4, manyLooks: 5 } as const

/**
 * The next card: the first in queue order that has nothing against it, else the least bad. A
 * phrase he has never seen is shown before it's asked (needsLook), and its question waits for a
 * few other cards. A new conversation waits for the new phrases before it: they may teach its words.
 * A card answered a moment ago never comes straight back: then the session ends.
 */
export function nextStep(cards: readonly CardState[], m: Moment): NextStep {
  // Everything shown today that matters here: answers, and first looks (which aren't logged).
  const shown = [
    ...m.answers.map((a) => ({ at: a.at, noteId: m.states.get(a.cardId)?.card.noteId, look: false })),
    ...[...m.met].map(([noteId, at]) => ({ at, noteId, look: true })),
  ].sort((a, b) => a.at - b.at)
  const since = (at: number) => shown.filter((s) => s.at > at).length
  const lastNote = shown.at(-1)?.noteId
  const looksInARow = shown.length - 1 - shown.findLastIndex((s) => !s.look)

  const waiting: string[] = []
  let best: { card: CardState; look: boolean; against: number } | null = null
  /** A new phrase stands before this card, and he hasn't been asked about it yet. */
  let phraseBefore = false
  for (const card of cards) {
    const { id, noteId } = card.card
    const early = card.phase !== 'new' && card.phase !== 'review' && card.due! > m.now
    if (early && !m.early?.has(id) && m.now - card.lastReview! < EARLY_MS && since(card.lastReview!) < EARLY_GAP) {
      waiting.push(id)
      continue
    }
    const look = needsLook(card, m)
    const unseen = isUnseen(card, m)
    const talk = card.phase === 'new' && isTalk(noteId, m)
    const metAt = unseen ? m.met.get(noteId) : undefined
    const against =
      look && looksInARow >= MAX_LOOKS_IN_A_ROW
        ? Against.manyLooks
        : noteId === lastNote
          ? Against.sameNote
          : early
            ? Against.notDueYet
            : metAt !== undefined && since(metAt) < LOOK_GAP
              ? Against.metJustNow
              : talk && phraseBefore
                ? Against.unmetWords
                : Against.nothing
    if (against === Against.nothing) return { card, look }
    if (!best || against < best.against) best = { card, look, against }
    phraseBefore ||= unseen
  }
  return best ? { card: best.card, look: best.look } : { card: null, waiting }
}

/** First looks still to come: they move the bar like answers. */
export const looksLeft = (cards: readonly CardState[], m: LookInfo): number => cards.filter((c) => needsLook(c, m)).length

/**
 * Whether the card on screen has changed under him since it came up: answered or reset on another
 * device or on its phrase page, hidden, left out by a new starting level, or gone from the deck.
 */
export function changedElsewhere(shown: CardState, now: CardState | undefined): boolean {
  if (!now || now.lastReview !== shown.lastReview) return true
  return (now.suspended && !shown.suspended) || (now.skipped && !shown.skipped) || (now.buriedUntil !== null && shown.buriedUntil === null)
}

// ---------------------------------------------------------------- the session (in memory)

/** The card on screen. Frozen while shown, so background syncs never swap it out mid-answer. */
export interface ShownCard {
  state: CardState
  note: Note
  /** When it came up: also what tells one showing from the next. */
  shownAt: number
  /** A first look at a new phrase: the answer side, nothing to rate. */
  look: boolean
  /** Whose deck it's from: "baat" stands on no woman's card. */
  learner?: Learner
}

/** One thing done in this session: Undo takes back the last one. */
export interface SessionStep {
  /** The event it logged; '' for a first look, which logs none. */
  eventId: string
  cardId: string
  kind: 'review' | 'bury' | 'suspend' | 'look'
  rating?: Rating
  wasNew: boolean
  durationMs: number
  /** Where the bar stood before it, for Undo. */
  bar?: number
}

/** Where a your-turn conversation is. */
export type TurnStep =
  /** Waiting to play their lines from `at` (autoplay off, or the audio was stopped or blocked). */
  | { mode: 'idle'; at: number }
  /** Their lines `at`..`to`-1 playing. */
  | { mode: 'playing'; at: number; to: number }
  /** His line `at`: say it. */
  | { mode: 'yours'; at: number }
  /** His line `at` shown and playing. */
  | { mode: 'model'; at: number }
  | { mode: 'done' }

export interface StudySession {
  mode: StudyMode
  startedAt: number
  /** The queue's clock: moves when the next card is picked or he comes back, not on every render. */
  clock: number
  /** undefined: pick the next card. null: nothing left, the end screen. */
  shown: ShownCard | null | undefined
  revealed: boolean
  /** He opened a hint on this card: Not yet is the honest answer. */
  hinted: boolean
  /** How far he is in this card's conversation (a your-turn card). */
  turn: TurnStep | null
  steps: SessionStep[]
  /** How far the bar is, 0 to 1. It only moves forward (Undo takes back its step), and it's full once nothing is left. */
  bar: number
  /** Show this card next (an answer just taken back). */
  pinned: string | null
  /** Cards that come back in a few minutes, once the session has ended. */
  waiting: string[]
  /** The waiting cards he chose to check now. */
  early: ReadonlySet<string>
  /** Time spent away from the card on screen, and since when he's away. */
  awayMs: number
  leftAt: number | null
}

/** One session at a time: starting another mode ends it. The address decides the course, so it's per course too. */
export const studySession = createStore<StudySession | null>(null)

const today = () => dayStart(Date.now(), settingsStore.get().value)

export const metToday = (): ReadonlyMap<string, number> => metOn(Date.now(), settingsStore.get().value)

function update(patch: Partial<StudySession>): void {
  const s = studySession.get()
  if (s) studySession.set({ ...s, ...patch })
}

/** 4am has passed since this session began. Read from its clock, so the day never turns while he's looking at a card. */
const isOver = (s: StudySession) => s.startedAt < dayStart(s.clock, settingsStore.get().value)

/** Continue the running session of this mode, or start one. `fresh`: start over in any case. */
export function openSession(mode: StudyMode, { fresh = false } = {}): void {
  const s = studySession.get()
  const now = Date.now()
  if (!fresh && s?.mode === mode && s.startedAt >= today()) return resumeClock()
  studySession.set({
    mode,
    startedAt: now,
    clock: now,
    shown: undefined,
    revealed: false,
    hinted: false,
    turn: null,
    steps: [],
    bar: 0,
    pinned: null,
    waiting: [],
    early: new Set(),
    awayMs: 0,
    leftAt: null,
  })
}

/** He left the study screen: keep his place, or, if he has seen the end, be done with it. */
export function leaveSession(): void {
  releaseHeld()
  if (studySession.get()?.shown === null) studySession.set(null)
  else pauseClock()
}

/** He looked away (another screen, or the phone locked): the time until he's back isn't answer time. */
export function pauseClock(): void {
  const s = studySession.get()
  if (s && s.leftAt === null) update({ leftAt: Date.now() })
}

/** He's back. */
export function resumeClock(): void {
  const s = studySession.get()
  const now = Date.now()
  if (s) update({ clock: now, leftAt: null, awayMs: s.awayMs + (s.leftAt === null ? 0 : now - s.leftAt) })
}

/** Today's answers in this deck, for `nextStep`. */
function answersToday(events: readonly StudyEvent[], states: ReadonlyMap<string, CardState>): StudyEvent[] {
  const from = today()
  const out: StudyEvent[] = []
  for (let i = events.length - 1; i >= 0 && events[i].at >= from; i--)
    if (events[i].kind === 'review' && states.has(events[i].cardId)) out.push(events[i])
  return out
}

/**
 * Answers and first looks done, of those and what's still to come. A Not yet, or cards that arrive meanwhile,
 * make the way longer: then the bar waits instead of going back.
 */
function barAt(s: StudySession, cards: readonly CardState[], m: Moment, finished: boolean): number {
  if (finished) return 1
  const done = s.steps.filter((x) => x.kind === 'review' || x.kind === 'look').length
  const left = answersLeft(cards) + looksLeft(cards, m)
  return Math.max(s.bar, done ? done / (done + left) : 0)
}

/** Put the next card on screen, or end the session. `cards`: today's queue as it is now. */
export function showNext(cards: readonly CardState[], events: readonly StudyEvent[], states: Moment['states'], getNote: Moment['getNote'], learner?: Learner): void {
  const s = studySession.get()
  if (!s) return
  if (isOver(s)) return openSession(s.mode, { fresh: true }) // the new day's queue picks the card
  const now = Date.now()
  const pinned = s.pinned ? states.get(s.pinned) : undefined
  const m: Moment = { states, getNote, met: metToday(), answers: answersToday(events, states), now, early: s.early }
  // Taken back: an answer comes back as its question (he has met the phrase), a skipped first look as the look.
  let step: NextStep = pinned ? { card: pinned, look: needsLook(pinned, m) } : nextStep(cards, m)
  // Nothing but waiting cards and he has only just pressed Start: then those are what he came for.
  let early = s.early
  if (!step.card && step.waiting.length && !s.steps.length) {
    early = new Set(step.waiting)
    step = nextStep(cards, { ...m, early })
  }
  const note = step.card ? getNote(step.card.card.noteId) : undefined
  // Still away (the card before was answered on another device meanwhile): away from this one since now.
  const leftAt = s.leftAt === null ? null : now
  const base = { bar: barAt(s, cards, m, !step.card && !step.waiting.length), revealed: false, hinted: false, turn: null, pinned: null, awayMs: 0, leftAt, waiting: step.card ? [] : step.waiting }
  if (!step.card || !note) return update({ ...base, shown: null })
  const { id } = step.card.card
  // Once: after another answer it waits again.
  update({ ...base, early: new Set([...early].filter((e) => e !== id)), shown: { state: step.card, note, look: step.look, shownAt: now, learner } })
}

/** Done with the card on screen: pick the next one, or bring back `pinned`. */
export const advance = (pinned: string | null = null): void => update({ shown: undefined, revealed: false, pinned, clock: Date.now() })

/**
 * Whether what's on screen still stands. A new day starts a new session (also after the end
 * screen), a card that changed under him makes way for the next one, and one from the other yes's deck for the same one in his.
 */
export function checkShown(states: Moment['states'], learner?: Learner): void {
  const s = studySession.get()
  if (!s) return
  if (isOver(s)) openSession(s.mode, { fresh: true })
  else if (s.shown && changedElsewhere(s.shown.state, states.get(s.shown.state.card.id))) advance()
  else if (s.shown && s.shown.learner !== learner) advance(s.shown.state.card.id)
}

export const revealCard = (): void => update({ revealed: true })
export const markHinted = (): void => update({ hinted: true })
export const keepTurn = (turn: TurnStep): void => update({ turn })

/** Next, after a first look: he has met the phrase. Nothing is logged. */
export function endLook(): void {
  const s = studySession.get()
  if (!s?.shown?.look) return
  setMet(s.shown.note.id, Date.now(), Date.now(), settingsStore.get().value)
  addStep({ eventId: '', cardId: s.shown.state.card.id, kind: 'look', wasNew: true, durationMs: answerTime(s, Date.now()) })
  advance()
}

/** Next, taken back (a tap too fast): the first look again, no answer touched. */
export function undoLook(): void {
  const s = studySession.get()
  const last = s?.steps.at(-1)
  if (!s || last?.kind !== 'look') return
  setMet(parseCardId(last.cardId).noteId, null, Date.now(), settingsStore.get().value)
  dropStep()
  advance(last.cardId)
}

/** Add a step (an answer, a skip, a first look) or take back the last one. */
export function addStep(step: SessionStep): void {
  const s = studySession.get()
  if (s) update({ steps: [...s.steps, { ...step, bar: s.bar }] })
}
export function dropStep(): void {
  const s = studySession.get()
  if (s) update({ steps: s.steps.slice(0, -1), bar: s.steps.at(-1)?.bar ?? 0 })
}

/** The end's "Check them now": the waiting cards may come back early after all. */
export function checkWaiting(): void {
  update({ early: new Set(studySession.get()?.waiting) })
  advance()
}

/** Like Anki: thinking time beyond this is probably the phone lying on the table. */
const MAX_ANSWER_MS = 60_000
/** A your-turn dialogue plays for a minute or two before it's answered. */
const MAX_TURN_MS = 300_000

/** How long he took over the card on screen, without the time he was away from it. */
export function answerTime(s: StudySession, now: number): number {
  if (!s.shown) return 0
  // Never below zero: the phone's clock can jump back while the card is up.
  return Math.max(0, Math.min(now - s.shown.shownAt - s.awayMs, s.shown.state.card.kind === 'turn' ? MAX_TURN_MS : MAX_ANSWER_MS))
}

/** Tests only: a fresh app. */
export function resetStudySession(): void {
  studySession.set(null)
  resetMet()
}
