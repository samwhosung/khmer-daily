// FSRS replay + queue building + stats. Pure functions first, React hooks at the bottom.
import { useEffect, useMemo, useState } from 'react'
import {
  createEmptyCard,
  fsrs,
  GenSeedStrategyWithCardId,
  State,
  StrategyMode,
  type Card as FsrsCard,
  type FSRS,
  type Grade,
} from 'ts-fsrs'
import {
  cardId,
  courseOf,
  deckCards,
  isPracticeKind,
  levelSkips,
  levelStart,
  parseCardId,
  practicePrereqs,
  SAY_LEVEL,
  type CardRef,
  type Deck,
  type Note,
} from '@shared/content'
import type { Rating, Settings, StudyEvent } from '@shared/api'
import { useDeck } from './content'
import { activityOf, catchUpGoal, DAY_MOVE_FROM, dayStart, daysBefore, lastDays, nextDayStart, practiceMs, streakOf, usualDay, type DayActivity, type Streak } from './day'
import { compareEvents, useEventLog, type EventLog } from './events'
import { metOn } from './firstLooks'
import { liftedDay } from './lift'
import { fullDayGoal, mostNew, newToday, roomFor } from './minutes'
import { answersLeft, estimateMinutes } from './pace'
import { pickPractice, turnIsDue, type PracticeCandidate } from './practice'
import { useSettings } from './settings'
import { useStore } from './store'
import { isForHim } from './topics'
import { phrasesIn, total, workLeft, type Work } from './work'

export { dayStart, nextDayStart } from './day'

export type CardPhase = 'new' | 'learning' | 'review' | 'relearning'

/** One answer, with the phase the card was in when it was answered. */
export interface ReviewEntry {
  at: number
  rating: Rating
  phase: CardPhase
  durationMs: number
}

export interface CardState {
  card: CardRef
  phase: CardPhase
  suspended: boolean
  /** When it was suspended, else null. */
  suspendedAt: number | null
  /** Buried until this ms epoch (next day boundary), else null. */
  buriedUntil: number | null
  /** ms epoch; null for new cards. */
  due: number | null
  stability: number
  difficulty: number
  reps: number
  lapses: number
  lastReview: number | null
  /** Set by a 'prioritize' event: new card jumps the new queue. */
  prioritized: boolean
  /**
   * Left out of the new queue by the starting level: the note sits before the level's cutoff
   * and none of its cards has been started or prioritized. Never set on a card with history.
   */
  skipped: boolean
  /** When it was prioritized (latest first in the new queue). */
  prioritizedAt: number | null
  /** First answer since the card was last new: what the daily new limit counts. */
  introducedAt: number | null
  /** That first answer came because he had lined the card up, not in his normal order. */
  introducedLinedUp: boolean
  /** FSRS internals, needed to preview the next intervals. */
  learningStep: number
  scheduledDays: number
  /** Every answer since the deck began, oldest first (forget keeps history). */
  history: ReviewEntry[]
}

export interface QueueCounts {
  /** New phrase cards (listen and say). */
  new: number
  learning: number
  review: number
  /** New practice cards (reply, scene, turn: decisions/0009), on their own daily limit. */
  practice: number
}

export interface Queue {
  /** Ordered cards for this session (learning cards may be re-inserted as they come due). */
  cards: CardState[]
  counts: QueueCounts
  catchUp: CatchUp | null
}

/**
 * Set on a catch-up day (day.ts catchUpGoal): too many reviews waiting, so no new cards. And on a full day,
 * for someone with minutes (minutes.ts fullDayGoal): as many reviews as fit, and one new card.
 */
export interface CatchUp {
  /** Reviews to do today; null once he chose to do them all (lift.ts). */
  goal: number | null
  /** Every review still waiting, also beyond the goal and his daily maximum. */
  all: number
}

/** 'extra' = more new phrases beyond today's; 'practice' = more practice cards beyond today's. */
export type StudyMode = 'normal' | 'listen' | 'say' | 'extra' | 'practice'

/** Learning cards due this soon count as due, so the session doesn't end in an idle wait. */
const LEARN_AHEAD_MS = 20 * 60_000
/** New cards per "extra practice" session, on top of today's limit. */
export const EXTRA_NEW_BATCH = 5
/** "Almost done" on Today: this many answers left at most. */
const ALMOST = 3
/** Answers older than this don't count as "the card before" for the sibling rule. */
const BACK_TO_BACK_MS = 30 * 60_000
/** Anki's convention: a card is mature once its interval reaches 21 days. */
const MATURE_DAYS = 21
/**
 * A practice card waits until the cards it builds on were introduced this many study days ago:
 * a second cue helps once a phrase is learned and gets in the way before (decisions/0009).
 */
export const PRACTICE_SETTLE_DAYS = 3
/** A your-turn dialogue takes a minute or two: at most this many new ones a day. */
export const MAX_NEW_TURNS = 2
/** "Practise more" on the done screens: this many practice cards on top of today's. */
export const EXTRA_PRACTICE_BATCH = 5
/** No new practice cards until he has studied on this many days: a newcomer meets phrases first. */
const PRACTICE_AFTER_DAYS = 3
/** "I know this one" on a new phrase takes no place of the day's new ones, up to this many a day: each still comes back in a week or two. */
const KNEW_MOST = 20
/** A phrase missed in this many days is a hard one for practice; one met this long ago can be an easy one. */
const MISSED_LATELY_DAYS = 14
const LONG_KNOWN_DAYS = 30
/** Below this chance of still knowing it, a card counts as already lost when catching up. */
const RECOVERABLE = 0.5

/** A note's own cards (listen, say): what "phrases", themes and the new-card limit count. */
export const isPhraseCard = (c: CardRef) => !isPracticeKind(c.kind)

// ---------------------------------------------------------------- how well he knows a card

/** Of the last TRICKY_WINDOW answers, this many misses make a phrase "tricky". */
const TRICKY_MISSES = 3
const TRICKY_WINDOW = 8

/**
 * A phrase he keeps missing: 3 of its last 8 answers were Not yet, leaving out the day he met it
 * (misses are normal then). One definition for the help on study cards, the phrase page, the
 * "Tricky" filter and the session end. Derived from the log, so it heals by itself.
 */
export function isTricky(s: CardState, settings: Pick<Settings, 'dayStartsAtHour'>): boolean {
  if (s.introducedAt === null) return false
  const from = nextDayStart(s.introducedAt, settings)
  return s.history.filter((h) => h.at >= from).slice(-TRICKY_WINDOW).filter((h) => h.rating === 1).length >= TRICKY_MISSES
}

/** Known well: its interval has reached MATURE_DAYS, and he doesn't keep missing it. */
export function isKnownWell(s: CardState, settings: Pick<Settings, 'dayStartsAtHour'>): boolean {
  return s.phase === 'review' && s.scheduledDays >= MATURE_DAYS && !isTricky(s, settings)
}

// ---------------------------------------------------------------- replay

const PHASES: CardPhase[] = ['new', 'learning', 'review', 'relearning']

type SeededCard = FsrsCard & { cid: string }

const schedulers = new Map<string, FSRS>()

/**
 * Phrase cards learn in steps (1 and 10 minutes, then days). Practice cards have no same-day
 * steps: a second try minutes later would be an echo, not a retrieval from the situation, and
 * a dialogue takes a minute to play. Got it on a new one = 2 days, Not yet = tomorrow.
 */
function scheduler(retention: number, practice = false): FSRS {
  const key = `${retention}|${practice}`
  let f = schedulers.get(key)
  if (!f) {
    f = fsrs({
      request_retention: retention,
      enable_fuzz: true,
      learning_steps: practice ? [] : ['1m', '10m'],
      relearning_steps: practice ? [] : ['10m'],
    })
      // Fuzz seeded by card id + reps (not the clock), so replay is deterministic and previews match answers.
      .useStrategy(StrategyMode.SEED, GenSeedStrategyWithCardId('cid'))
    schedulers.set(key, f)
  }
  return f
}

const emptyCard = (id: string): SeededCard => ({ ...createEmptyCard(0), cid: id })

/**
 * ts-fsrs counts days by the UTC date. In Cambodia that changes at 7 in the morning: an answer at 6:55 and one at 7:05
 * were a day apart, and 7:30 today and 6:50 tomorrow the same day. Moved by three hours it changes at 4 am there, when
 * the study day does. A fixed move, not the phone's time zone, so that every phone replays the log to the same result;
 * answers from before it came (DAY_MOVE_FROM, lib/day.ts) count the way they did.
 */
const DAY_MOVE = 3 * 3600_000

function answered(f: FSRS, card: SeededCard, at: number, rating: Grade): SeededCard {
  const move = at < DAY_MOVE_FROM ? 0 : DAY_MOVE
  const by = (date: Date, ms: number) => new Date(date.getTime() + ms)
  const next = f.next({ ...card, last_review: card.last_review && by(card.last_review, move) }, at + move, rating).card as SeededCard
  return { ...next, due: by(next.due, -move), last_review: new Date(at) }
}

function replay(card: CardRef, events: StudyEvent[], settings: Settings): CardState {
  const f = scheduler(settings.desiredRetention, isPracticeKind(card.kind))
  let fc = emptyCard(card.id)
  let suspendedAt: number | null = null
  let buriedUntil: number | null = null
  let prioritizedAt: number | null = null
  let introducedAt: number | null = null
  let introducedLinedUp = false
  const history: ReviewEntry[] = []
  for (const e of events) {
    switch (e.kind) {
      case 'review': {
        if (!e.rating) break
        const phase = PHASES[fc.state]
        fc = answered(f, fc, e.at, e.rating as Grade)
        if (phase === 'new') {
          introducedAt = e.at
          introducedLinedUp = prioritizedAt !== null
          prioritizedAt = null
        }
        buriedUntil = null
        history.push({ at: e.at, rating: e.rating, phase, durationMs: e.durationMs ?? 0 })
        break
      }
      case 'forget':
        fc = emptyCard(card.id)
        introducedAt = null
        prioritizedAt = null
        break
      case 'suspend':
        suspendedAt ??= e.at
        break
      case 'unsuspend':
        suspendedAt = null
        break
      case 'bury':
        buriedUntil = nextDayStart(e.at, settings)
        break
      case 'prioritize':
        if (fc.state === State.New) prioritizedAt = e.at
        break
    }
  }
  const phase = PHASES[fc.state]
  return {
    card,
    phase,
    suspended: suspendedAt !== null,
    suspendedAt,
    buriedUntil,
    due: phase === 'new' ? null : fc.due.getTime(),
    stability: fc.stability,
    difficulty: fc.difficulty,
    reps: fc.reps,
    lapses: fc.lapses,
    lastReview: fc.last_review?.getTime() ?? null,
    prioritized: prioritizedAt !== null,
    skipped: false,
    prioritizedAt,
    introducedAt,
    introducedLinedUp,
    learningStep: fc.learning_steps,
    scheduledDays: fc.scheduled_days,
    history,
  }
}

/** The course a deck teaches, for per-course settings ('km' until a deck says otherwise). */
export const deckCourse = (deck: Deck): string => deck.course ?? 'km'

const cardsCache = new WeakMap<Deck, CardRef[]>()

/** deckCards(deck), computed once per deck so CardRefs keep their identity. */
function cardsOf(deck: Deck): CardRef[] {
  let cards = cardsCache.get(deck)
  if (!cards) cardsCache.set(deck, (cards = deckCards(deck)))
  return cards
}

/**
 * Per-card replay cache: a card is only replayed when its own events change
 * (compared by reference; the event log never mutates events).
 */
let replayCache = new Map<string, { card: CardRef; events: StudyEvent[]; key: string; state: CardState }>()

const sameRefs = (a: StudyEvent[], b: StudyEvent[]) => a.length === b.length && a.every((e, i) => e === b[i])

/** Replays the event log into a state per card in the deck. */
export function computeStates(deck: Deck, events: StudyEvent[], settings: Settings, now: number): Map<string, CardState> {
  const byCard = new Map<string, StudyEvent[]>()
  for (const e of events) {
    const list = byCard.get(e.cardId)
    if (list) list.push(e)
    else byCard.set(e.cardId, [e])
  }
  const key = `${settings.desiredRetention}|${settings.dayStartsAtHour}`
  const nextCache: typeof replayCache = new Map()
  const out = new Map<string, CardState>()
  for (const card of cardsOf(deck)) {
    const list = byCard.get(card.id) ?? []
    if (list.some((e, i) => i > 0 && compareEvents(list[i - 1], e) > 0)) list.sort(compareEvents)
    const hit = replayCache.get(card.id)
    const state = hit && hit.card === card && hit.key === key && sameRefs(hit.events, list) ? hit.state : replay(card, list, settings)
    nextCache.set(card.id, { card, events: list, key, state })
    out.set(card.id, state.buriedUntil !== null && state.buriedUntil <= now ? { ...state, buriedUntil: null } : state)
  }
  replayCache = nextCache
  const level = settings.levels?.[deckCourse(deck)] ?? 0
  if (level === SAY_LEVEL) dropListening(out)
  followSay(out)
  markSkipped(deck, out, level)
  return out
}

/**
 * For someone who understands and can't say it: a phrase he hears and says has only its say card, in the
 * place its listen card had, as if it were one he only says. So nothing else has to know about the choice: games,
 * Known, Stats and conversations go by the cards that are there. A listen card he has begun stays, and so does one
 * he hid or put off, which holds its say card back (waitingForListen).
 */
function dropListening(states: Map<string, CardState>): void {
  for (const listen of states.values()) {
    if (listen.card.kind !== 'listen' || listen.phase !== 'new' || listen.history.length || listen.suspended || listen.buriedUntil !== null) continue
    const say = states.get(cardId(listen.card.noteId, 'say'))
    if (!say) continue
    states.delete(listen.card.id)
    const at = say.phase === 'new' ? Math.max(say.prioritizedAt ?? 0, listen.prioritizedAt ?? 0) : 0
    states.set(say.card.id, { ...say, card: { ...say.card, order: listen.card.order }, ...(at && { prioritized: true, prioritizedAt: at }) })
  }
}

/**
 * What he wished for a phrase while its say card was the only one, now that its listen card is back and comes first:
 * "Learn it next" moves over to it, and a phrase he hid stays away on both sides.
 */
function followSay(states: Map<string, CardState>): void {
  for (const s of states.values()) {
    if (s.card.kind !== 'say' || !(s.prioritized || s.suspended)) continue
    const listen = states.get(cardId(s.card.noteId, 'listen'))
    if (!listen || listen.phase !== 'new' || listen.history.length || listen.suspended) continue
    if (s.suspended) {
      states.set(listen.card.id, { ...listen, suspended: true, suspendedAt: s.suspendedAt })
      continue
    }
    states.set(listen.card.id, { ...listen, prioritized: true, prioritizedAt: Math.max(s.prioritizedAt!, listen.prioritizedAt ?? 0) })
    states.set(s.card.id, { ...s, prioritized: false, prioritizedAt: null })
  }
}

/**
 * The notes a level never leaves out: with a phrase card started or lined up, or whose situation he missed the last
 * time. Then he doesn't know the phrase after all, and it comes like any new one (of a reply: also the phrase to answer with).
 */
export function startedNotes(deck: Deck, states: Map<string, CardState>): Set<string> {
  const out = new Set<string>()
  for (const s of states.values()) {
    if (isPhraseCard(s.card)) {
      if (s.phase !== 'new' || s.prioritized) out.add(s.card.noteId)
    } else if (s.history.at(-1)?.rating === 1) for (const id of s.card.kind === 'reply' ? practiceNotes(deck, s) : [s.card.noteId]) out.add(id)
  }
  return out
}

/**
 * Flag the new phrase cards the starting level leaves out (whole notes, never one with progress).
 * Practice cards are never skipped: a note the level leaves out counts as known, which is when
 * practising it in situations makes sense. Only a missed one brings the note's phrase cards (startedNotes).
 * Of a phrase he says already (at "I just can't say it", before he changed the level) the listen card he never
 * got is left out too: saying it is the harder half.
 */
function markSkipped(deck: Deck, states: Map<string, CardState>, level: number): void {
  if (level <= 0) return
  const started = startedNotes(deck, states)
  const saidAlready = (s: CardState) => s.card.kind === 'listen' && !s.history.length && !s.prioritized && (states.get(cardId(s.card.noteId, 'say'))?.phase ?? 'new') !== 'new'
  for (const [id, s] of states) {
    if (!isPhraseCard(s.card) || s.phase !== 'new' || (started.has(s.card.noteId) && !saidAlready(s))) continue
    const note = noteOf(deck, s.card.noteId)
    if (note && levelSkips(deck, note, level)) states.set(id, { ...s, skipped: true })
  }
}

// ---------------------------------------------------------------- queue

const isBuried = (s: CardState, now: number) => s.buriedUntil !== null && s.buriedUntil > now

/**
 * A say card waits until its listen sibling was introduced on an earlier day: minutes later it would be an echo, and
 * the day would grow while he works. A phrase he hid before ever answering it stays away on both sides.
 */
function waitingForListen(s: CardState, states: Map<string, CardState>, today: number): boolean {
  if (s.card.kind !== 'say') return false
  const listen = states.get(cardId(s.card.noteId, 'listen'))
  return !!listen && (listen.phase === 'new' || (listen.introducedAt ?? 0) >= today)
}

const noteIndex = new WeakMap<Deck, Map<string, Note>>()

function noteOf(deck: Deck, id: string): Note | undefined {
  let m = noteIndex.get(deck)
  if (!m) noteIndex.set(deck, (m = new Map(deck.notes.map((n) => [n.id, n]))))
  return m.get(id)
}

/**
 * Whether a new practice card's prerequisites have settled: each is in review (not new, not
 * relearning a lapse) and was introduced before `settledBefore` (PRACTICE_SETTLE_DAYS study
 * days ago), or the starting level counts it as known. A suspended prerequisite counts as
 * settled once it was learned (he hid it, not the practice card). One missing from the deck
 * doesn't hold it back. One he knew all along ("I know this one") rests until it has come back
 * itself, as its menu says, so nothing else asks for it before, unless he lines that up. Hidden
 * since, it never comes back itself: then there's nothing to wait for.
 */
function practiceReady(deck: Deck, s: CardState, states: Map<string, CardState>, settledBefore: number, topics: Settings['topics']): boolean {
  const note = noteOf(deck, s.card.noteId)
  if (!note || !isPracticeKind(s.card.kind)) return false
  // A topic he didn't pick: its phrases can still come (or came before he picked), its scenes don't, unless he lined one up.
  if (!s.prioritized && !isForHim(note.topic, topics)) return false
  return practicePrereqs(note, s.card.kind, (id) => noteOf(deck, id)).every((id) => {
    const p = builtOn(id, states)
    if (!p || p.skipped) return true
    const resting = !p.suspended && p.history.length === 1 && p.history[0].rating === 4
    return p.phase === 'review' && p.introducedAt !== null && p.introducedAt < settledBefore && (!resting || s.prioritized)
  })
}

/**
 * The notes a practice card shares its answer with: its own, its reply's phrase, a dialogue's
 * linked phrases. It isn't shown on a day one of them is studied, or one would give the other away.
 */
function practiceNotes(deck: Deck, s: CardState): string[] {
  const note = noteOf(deck, s.card.noteId)
  const out = [s.card.noteId]
  if (s.card.kind === 'reply' && note?.reply?.noteId) out.push(note.reply.noteId)
  if (s.card.kind === 'turn') for (const l of note?.lines ?? []) if (l.you && l.noteId) out.push(l.noteId)
  return out
}

/** The card a practice card builds on: for one that asks for its listen card where he only says the phrase, the say card. */
const builtOn = (id: string, states: Map<string, CardState>): CardState | undefined => states.get(id) ?? states.get(cardId(parseCardId(id).noteId, 'say'))

/** What practice.ts needs to know about a ready card. Phrases his level skipped are neither hard nor easy. */
function practiceCandidate(deck: Deck, state: CardState, states: Map<string, CardState>, settings: Settings, today: number): PracticeCandidate {
  const note = noteOf(deck, state.card.noteId)!
  const sources = isPracticeKind(state.card.kind) ? practicePrereqs(note, state.card.kind, (id) => noteOf(deck, id)).map((id) => builtOn(id, states)) : []
  const learned = sources.filter((p): p is CardState => !!p && p.introducedAt !== null)
  const lately = daysBefore(today, MISSED_LATELY_DAYS, settings)
  const longAgo = daysBefore(today, LONG_KNOWN_DAYS, settings)
  return {
    state,
    theme: note.theme,
    // Misses on the day he met a phrase are normal (as in isTricky).
    hard: learned.some((p) => {
      const from = Math.max(lately, nextDayStart(p.introducedAt!, settings))
      return isTricky(p, settings) || p.history.some((h) => h.rating === 1 && h.at >= from)
    }),
    easy: learned.length > 0 && learned.length === sources.length && learned.every((p) => p.introducedAt! < longAgo && isKnownWell(p, settings)),
    notes: practiceNotes(deck, state),
  }
}

/** Spread `extra` evenly through `cards` (both keep their order). */
function spread<T>(cards: T[], extra: T[]): T[] {
  if (!extra.length) return cards
  const out: T[] = []
  const step = (cards.length + 1) / (extra.length + 1)
  let e = 0
  cards.forEach((c, i) => {
    while (e < extra.length && (e + 1) * step <= i + 1) out.push(extra[e++])
    out.push(c)
  })
  return [...out, ...extra.slice(e)]
}

/** About one new card per 3 reviews; `sinceNew` = answers since the last new card. */
function interleave(reviews: CardState[], news: CardState[], sinceNew: number): CardState[] {
  if (!news.length || !reviews.length) return [...reviews, ...news]
  const gap = Math.max(1, Math.min(3, Math.floor(reviews.length / news.length)))
  const out: CardState[] = []
  let r = 0
  let n = 0
  let run = sinceNew
  while (r < reviews.length || n < news.length) {
    if (n < news.length && (run >= gap || r === reviews.length)) {
      out.push(news[n++])
      run = 0
    } else {
      out.push(reviews[r++])
      run++
    }
  }
  return out
}

/** Never two cards of the same note in a row (including the card just answered), when avoidable. */
function separateSiblings(cards: CardState[], lastNoteId: string | null): CardState[] {
  const out = [...cards]
  for (let i = 0; i < out.length; i++) {
    const prev = i === 0 ? lastNoteId : out[i - 1].card.noteId
    if (out[i].card.noteId !== prev) continue
    const j = out.findIndex((c, k) => k > i && c.card.noteId !== prev)
    if (j < 0) break
    out.splice(i, 0, ...out.splice(j, 1))
  }
  return out
}

/** The note answered just before now, if recent enough to count as back to back. */
function lastReviewedNote(events: StudyEvent[], now: number): string | null {
  let last: StudyEvent | null = null
  for (const e of events) if (e.kind === 'review' && (!last || compareEvents(e, last) > 0)) last = e
  return last && now - last.at < BACK_TO_BACK_MS ? parseCardId(last.cardId).noteId : null
}

export interface QueueOptions {
  /** Extra mode: when this session started, so its extra new cards are counted once. */
  sessionStart?: number
  /** Catch-up day: no goal and no daily maximum, all of it. Default: whether he chose that today on this device (lift.ts). */
  doAll?: boolean
}

/**
 * Catching up, the order worth doing: first the cards that lose the most by waiting one more day.
 * Those are the young ones, sliding fast but not gone; a phrase known for months barely changes in
 * a day, so it can wait. One he has probably forgotten already comes last: it has to be learned
 * again either way, today or next week. Measured at the start of the day, so the order holds all day.
 */
function byWorthSaving(cards: CardState[], settings: Settings, today: number): CardState[] {
  const f = scheduler(settings.desiredRetention)
  const worth = new Map(
    cards.map((s) => {
      const days = Math.max(0, today - (s.lastReview ?? today)) / 86_400_000
      const known = f.forgetting_curve(days, s.stability)
      const loss = known - f.forgetting_curve(days + 1, s.stability)
      return [s, known >= RECOVERABLE ? loss : known - 1] // always below any loss
    }),
  )
  return [...cards].sort((a, b) => worth.get(b)! - worth.get(a)! || a.card.order - b.card.order)
}

/** In a day full of what he lined up, this many places stay for saying what he has long heard. */
const SAY_PLACES = 2

interface NewToday {
  /** How many more new cards today (or in this extra session). */
  limit: number
  introducedToday: number
  today: number
  /** Cards he has had a first look at today but not answered. */
  looked: ReadonlySet<CardState>
  /** Saying a phrase comes once this many more were heard after it. */
  gap: number
  /** Places for saying while phrases are lined up. */
  says: number
}

/**
 * Today's new phrase cards out of `news`: the ones he has had a first look at today, then what he lined up, then his
 * normal order.
 *
 * In his normal order, saying a phrase comes once `gap` more were heard after it, oldest first, before anything he
 * hasn't begun. The deck's order puts it at the same distance (sayDelay), but by position, and those move with a new
 * deck or other topics: a phrase begun last week would wait for months.
 *
 * While phrases are lined up, every third new phrase is still the next one of his normal order: else whoever lines up
 * his own things for a week isn't taught "no" and "sorry". And up to `says` places are for phrases it's time to say.
 * Counted from the days before, so that at two new ones a day the basics get their turn as well.
 *
 * All of it is worked out for the whole day ahead: each phrase he hears today makes one more ready to be said. So how
 * many are new and how many are said for the first time is known when the day begins, and stays so in whatever order
 * they come.
 */
function pickNew(news: CardState[], states: Map<string, CardState>, o: NewToday): CardState[] {
  if (o.limit <= 0) return []
  const byOrder = (a: CardState, b: CardState) => a.card.order - b.card.order
  const byWish = (a: CardState, b: CardState) => (b.prioritizedAt ?? -1) - (a.prioritizedAt ?? -1) || byOrder(a, b)
  /** When he first heard the phrase of a say card; Infinity if he never did, and for every other card. */
  const heardAt = (s: CardState) => (s.card.kind === 'say' && states.get(cardId(s.card.noteId, 'listen'))?.introducedAt) || Infinity
  /** When each phrase was first heard, latest first. */
  const heard: number[] = []
  for (const s of states.values()) if (s.card.kind === 'listen' && s.introducedAt !== null) heard.push(s.introducedAt)
  heard.sort((a, b) => b - a)
  /** Whether it's time to say it once these were heard today, on top of `heard`. */
  const ripe = (s: CardState, today: Iterable<CardState>) => {
    const more = [...today].filter((x) => x.card.kind === 'listen').length
    return more > o.gap || heardAt(s) <= (heard[o.gap - more] ?? -1)
  }

  const looked = news.filter((s) => o.looked.has(s)).sort(byWish).slice(0, o.limit)
  const linedUp = news.filter((s) => s.prioritized && !looked.includes(s)).sort(byWish)
  const others = news.filter((s) => !s.prioritized && !looked.includes(s)).sort(byOrder)
  // Listen cards of phrases he says already, back since he changed from "I just can't say it": at most every third new
  // card of the day goes to them, or for a week or more he'd be asked what "hello" means and meet nothing new.
  const saidAt = (s: CardState) => (s.card.kind === 'listen' && states.get(cardId(s.card.noteId, 'say'))?.introducedAt) || Infinity
  const known = others.filter((s) => saidAt(s) < Infinity)
  const knownToday = [...states.values()].filter((s) => s.introducedAt !== null && s.introducedAt >= o.today && saidAt(s) < s.introducedAt).length
  const share = Math.max(0, Math.floor((o.introducedToday + o.limit) / 3) - knownToday)
  const basics = [...known.slice(0, share), ...others.filter((s) => heardAt(s) === Infinity && saidAt(s) === Infinity), ...known.slice(share)]
  const says = others.filter((s) => heardAt(s) < Infinity).sort((a, b) => heardAt(a) - heardAt(b) || byOrder(a, b))

  // The phrases he has begun: how many lined-up ones in a row when today began, and how many of each today.
  const all = [...states.values()].filter((s) => s.introducedAt !== null && isPhraseCard(s.card))
  const begun = all.filter((s) => heardAt(s) === Infinity).sort((a, b) => a.introducedAt! - b.introducedAt!)
  const earlier = begun.filter((s) => s.introducedAt! < o.today)

  const picked = new Set(looked)
  // A day that began with lined-up phrases keeps its plan after the last of them.
  if ([...linedUp, ...looked].some((s) => s.prioritized) || begun.slice(earlier.length).some((s) => s.introducedLinedUp)) {
    const places = o.limit - looked.length
    const saidToday = all.filter((s) => heardAt(s) < Infinity && s.introducedAt! >= o.today).length
    const run = Math.min(2, earlier.length - 1 - earlier.findLastIndex((s) => !s.introducedLinedUp))
    const isBasic = (n: number) => (run + n) % 3 === 2
    const forSaying = Math.min(o.says, Math.round((o.introducedToday + o.limit) / 3))
    // Said beyond those places, once the lined-up ones ran out: that took nothing from the phrases to begin.
    const beyond = forSaying && Math.max(0, saidToday - forSaying)
    const had = begun.slice(earlier.length).filter((s) => !s.introducedLinedUp).length + looked.filter((s) => !s.prioritized).length
    /** The next `n` phrases he hasn't begun. */
    const begin = (n: number): CardState[] => {
      const first = begun.length - earlier.length + looked.length
      const wanted = Array.from({ length: first + n + beyond }, (_, i) => i).filter(isBasic).length
      const basicsLeft = basics.slice(0, Math.min(n, Math.max(0, wanted - had)))
      const linedLeft = linedUp.slice(0, n - basicsLeft.length)
      const out: CardState[] = []
      for (let i = first; basicsLeft.length || linedLeft.length; i++) out.push((basicsLeft.length && (isBasic(i) || !linedLeft.length) ? basicsLeft : linedLeft).shift()!)
      return out
    }
    // As many to say as have their turn beside that many new ones.
    const time = (n: number) => says.filter((s) => ripe(s, [...looked, ...begin(places - n)]))
    let n = Math.min(places, Math.max(0, forSaying - saidToday))
    while (n > 0 && time(n).length < n) n--
    for (const s of [...begin(places - n), ...time(n).slice(0, n)]) picked.add(s)
  }

  // Begun but not ripe yet waits for the rest, whatever its place: places move overnight with what he has met (lib/plan.ts).
  const rest = [...basics, ...says]
  let y = 0
  for (let r = 0; picked.size < o.limit && r < rest.length; ) {
    while (y < says.length && picked.has(says[y])) y++
    picked.add(y < says.length && ripe(says[y], picked) ? says[y] : rest[r++])
  }
  return [...picked]
}

/** Today's queue. 'extra' = more new phrases beyond today's limit; 'practice' = more practice cards. */
export function buildQueue(
  deck: Deck,
  states: Map<string, CardState>,
  events: StudyEvent[],
  settings: Settings,
  now: number,
  mode: StudyMode = 'normal',
  opts: QueueOptions = {},
): Queue {
  const today = dayStart(now, settings)
  const tomorrow = nextDayStart(now, settings)
  const kindOk = (c: CardRef) => (mode === 'listen' ? c.kind === 'listen' : mode === 'say' ? c.kind === 'say' : mode === 'practice' ? !isPhraseCard(c) : true)

  const learningNow: CardState[] = []
  const learningSoon: CardState[] = []
  const reviews: CardState[] = []
  const practiceReviews: CardState[] = []
  const news: CardState[] = []
  const practiceNews: CardState[] = []
  const answersToday: ReviewEntry[] = []
  /** Notes with a card answered today: a practice card waits for a day its siblings aren't studied. */
  const touched = new Set<string>()
  let introducedToday = 0
  /** Of those, the ones he knew at first sight. */
  let knewToday = 0
  let practiceToday = 0
  let turnsToday = 0
  let practiceBefore = 0
  let turnsBefore = 0
  /** Reviews that were due when the day began, not counting the ones already answered. */
  let stillDue = 0
  /** New practice cards started today (in practice mode: this session), by theme. */
  const practiceThemes = new Map<string, number>()
  let introducedThisSession = 0
  let practiceThisSession = 0
  for (const card of cardsOf(deck)) {
    const s = states.get(card.id)
    if (!s) continue
    const phrase = isPhraseCard(card)
    // From after today: the phone's clock was ahead for a while. They don't use up today's new ones.
    const ahead = s.introducedAt !== null && s.introducedAt >= tomorrow
    if (s.introducedAt !== null && s.introducedAt >= today && !ahead) {
      if (phrase) {
        introducedToday++
        if (s.history.find((h) => h.at === s.introducedAt)?.rating === 4) knewToday++
      }
      else practiceToday++
      if (card.kind === 'turn') turnsToday++
    } else if (s.introducedAt !== null && !phrase) {
      practiceBefore++
      if (card.kind === 'turn') turnsBefore++
    }
    if (!phrase && s.introducedAt !== null && s.introducedAt >= (mode === 'practice' ? (opts.sessionStart ?? today) : today)) {
      const theme = noteOf(deck, card.noteId)?.theme ?? ''
      practiceThemes.set(theme, (practiceThemes.get(theme) ?? 0) + 1)
    }
    if (s.introducedAt !== null && !ahead && opts.sessionStart !== undefined && s.introducedAt >= opts.sessionStart) {
      if (phrase) introducedThisSession++
      else practiceThisSession++
    }
    for (let i = s.history.length - 1; i >= 0 && s.history[i].at >= today; i--) answersToday.push(s.history[i])
    // A practice card answered today also marks the phrases it shares its answer with.
    if (s.history.length && s.history[s.history.length - 1].at >= today)
      for (const n of phrase ? [card.noteId] : practiceNotes(deck, s)) touched.add(n)

    // Ones he buried or suspended today count: putting a card away doesn't end a catch-up day.
    if ((!s.suspended || s.suspendedAt! >= today) && s.phase === 'review' && s.due! < tomorrow) stillDue++
    if (s.suspended || isBuried(s, now) || !kindOk(s.card)) continue
    if (s.phase === 'new') {
      if (!phrase) practiceNews.push(s)
      else if (!s.skipped && !waitingForListen(s, states, today)) news.push(s)
    } else if (s.phase === 'review') {
      if (s.due! < tomorrow) (phrase ? reviews : practiceReviews).push(s)
    } else if (s.due! <= now) learningNow.push(s)
    else if (s.due! <= now + LEARN_AHEAD_MS) learningSoon.push(s)
  }

  introducedToday -= Math.min(knewToday, KNEW_MOST)

  const byDue = (a: CardState, b: CardState) => a.due! - b.due! || a.card.order - b.card.order
  const practiceMode = mode === 'practice'

  // Back after some days off, a pile of reviews is waiting: a goal for today, and nothing new on top. With
  // minutes, a day that asks for far more than fits.
  const activity = activityOf(events, settings, courseOf(deck))
  const reviewsDoneToday = answersToday.filter((h) => h.phase === 'review').length
  // The same all day: an answer moves a card from one to the other.
  const due = stillDue + reviewsDoneToday
  const room = roomFor(settings, activity, today)
  const wanted = practiceMode ? null : room === null ? catchUpGoal(due, usualDay(activity, today)) : fullDayGoal(due, roomFor(settings, activity, today, true)!)
  const catchingUp = wanted !== null
  const goal = catchingUp ? Math.min(wanted, settings.maxReviewsPerDay) : null
  const doAll = catchingUp && (opts.doAll ?? liftedDay.get() === today)

  // Phrase cards. Practice mode is only practice cards: today's phrases are done or waiting.
  const newLimit = practiceMode
    ? 0
    : mode === 'extra'
      ? Math.max(0, EXTRA_NEW_BATCH - introducedThisSession)
      : Math.max(0, (catchingUp ? (room === null ? 0 : 1) : newToday(settings, due, room)) - introducedToday)
  // Saying a phrase comes after about a day's worth of new cards for someone with minutes: 15 phrases (sayDelay) are a
  // day at 15 a day, but a week or more at 7. Someone who only wants to say them has nothing to wait for.
  const gap = settings.levels?.[deckCourse(deck)] === SAY_LEVEL ? 0 : room === null ? deck.sayDelay : mostNew(settings)
  // A phrase he has had a first look at today is asked today, or it would come back as new tomorrow.
  const looks = metOn(now, settings)
  const looked = new Set(news.filter((s) => looks.has(s.card.noteId) && (s.card.kind === 'listen' || !states.get(cardId(s.card.noteId, 'listen'))?.history.length)))
  const newCards = pickNew(news, states, { limit: newLimit, introducedToday, today, looked, gap, says: mode === 'extra' ? 0 : SAY_PLACES })
  if (practiceMode) learningNow.length = learningSoon.length = reviews.length = practiceReviews.length = 0
  for (const c of [...learningNow, ...learningSoon, ...reviews, ...newCards]) touched.add(c.card.noteId)

  // A practice review waits while a sibling is studied today (one would give the other away),
  // a phrase card or another practice card: checked one at a time, oldest due first.
  const practiceDue: CardState[] = []
  for (const s of practiceReviews.sort(byDue)) {
    const notes = practiceNotes(deck, s)
    if (notes.some((n) => touched.has(n))) continue
    practiceDue.push(s)
    notes.forEach((n) => touched.add(n))
  }

  learningNow.sort(byDue)
  learningSoon.sort(byDue)
  const waiting = [...reviews, ...practiceDue]
  // "Do all" means all of them: he asked for it, so the daily maximum doesn't hold them back either.
  const reviewsToday = doAll ? Infinity : Math.min(settings.maxReviewsPerDay, goal ?? Infinity)
  const dueReviews = (catchingUp ? byWorthSaving(waiting, settings, today) : waiting.sort(byDue)).slice(0, Math.max(0, reviewsToday - reviewsDoneToday))

  // New practice cards: their own daily limit (none in extra mode or on a catch-up day; a batch in
  // practice mode), only once what they build on has settled, never on a day their siblings are
  // studied, and at most MAX_NEW_TURNS dialogues a day. Which ones: practice.ts.
  const practiceLimit = practiceMode
    ? Math.max(0, EXTRA_PRACTICE_BATCH - practiceThisSession)
    : mode === 'extra' || catchingUp
      ? 0
      : Math.max(0, (settings.practicePerDay ?? 0) - practiceToday)
  const daysStudied = [...activity.keys()].filter((d) => d < today).length
  let practice: CardState[] = []
  if (practiceLimit > 0 && practiceNews.length && daysStudied >= PRACTICE_AFTER_DAYS) {
    const settledBefore = daysBefore(today, PRACTICE_SETTLE_DAYS - 1, settings)
    practice = pickPractice(
      practiceNews.filter((s) => practiceReady(deck, s, states, settledBefore, settings.topics)).map((s) => practiceCandidate(deck, s, states, settings, today)),
      {
        limit: practiceLimit,
        turnsLeft: MAX_NEW_TURNS - turnsToday,
        turnDue: turnsToday === 0 && turnIsDue(practiceBefore, turnsBefore),
        themes: practiceThemes,
        touched,
        start: levelStart(deck, settings.levels?.[deckCourse(deck)] ?? 0),
      },
    )
  }

  answersToday.sort((a, b) => b.at - a.at)
  const lastNew = answersToday.findIndex((h) => h.phase === 'new')
  const sinceNew = lastNew < 0 ? answersToday.length : lastNew

  const fresh = spread(newCards, practice)
  const cards = separateSiblings([...learningNow, ...interleave(dueReviews, fresh, sinceNew), ...learningSoon], lastReviewedNote(events, now))
  return {
    cards,
    counts: { new: newCards.length, learning: learningNow.length + learningSoon.length, review: dueReviews.length, practice: practice.length },
    catchUp: catchingUp ? { goal: doAll ? null : goal, all: waiting.length } : null,
  }
}

/** Tomorrow's session as it will stand when the day begins, if he does nothing more today. */
export function tomorrowsQueue(deck: Deck, events: StudyEvent[], settings: Settings, now: number): { states: Map<string, CardState>; queue: Queue } {
  const tomorrow = nextDayStart(now, settings)
  const states = computeStates(deck, events, settings, tomorrow)
  return { states, queue: buildQueue(deck, states, events, settings, tomorrow) }
}

// ---------------------------------------------------------------- summaries

export interface TodaySummary {
  counts: QueueCounts
  catchUp: CatchUp | null
  /** What's left of today, in phrases: the end of the session says the same (lib/work.ts). */
  work: Work
  /** Only phrases he has already had today are left, this many. Each comes once more, one missed at its first question twice. Else 0. */
  onceMore: number
  /** At most ALMOST answers are left of those. */
  almost: boolean
  /** On a catch-up day with a goal: how many it would be with all of them ("Do all 104"), and how many wait until tomorrow. */
  everything: number
  /** Nothing left today: how many "Learn 5 more" would bring. */
  extra: number
  /** Rough time for what's left today, at his own pace. */
  minutes: number
  streak: Streak
  studiedToday: boolean
  /** He has answered something on an earlier day. */
  studiedBefore: boolean
  /** The last 7 days, oldest first. */
  week: { day: number; minutes: number }[]
  /** Phrase cards he has started. */
  totalSeen: number
  /** Notes with a card in today's session: the greeting stays off them (openers.ts). */
  waiting: ReadonlySet<string>
}

export function todaySummary(deck: Deck, states: Map<string, CardState>, log: EventLog, settings: Settings, now: number): TodaySummary {
  const days = activityOf(log.events, settings, courseOf(deck))
  const today = dayStart(now, settings)
  const queue = buildQueue(deck, states, log.events, settings, now)
  const { cards, catchUp } = queue
  let totalSeen = 0
  for (const s of states.values()) if (isPhraseCard(s.card) && s.phase !== 'new') totalSeen++
  const repeats = cards.every((s) => (s.phase === 'learning' || s.phase === 'relearning') && s.lastReview! >= today)
  const all = catchUp && catchUp.goal !== null ? total(workLeft(buildQueue(deck, states, log.events, settings, now, 'normal', { doAll: true }).cards, states)) : 0
  return {
    counts: queue.counts,
    catchUp,
    work: workLeft(cards, states),
    onceMore: repeats ? phrasesIn(cards.map((s) => s.card)) : 0,
    almost: repeats && answersLeft(cards) <= ALMOST,
    everything: all,
    extra: cards.length ? 0 : buildQueue(deck, states, log.events, settings, now, 'extra', { sessionStart: now }).counts.new,
    minutes: estimateMinutes(deck, states, cards, settings, now),
    streak: streakOf(days, settings, now),
    studiedToday: days.has(today),
    studiedBefore: [...days.keys()].some((day) => day < today),
    week: lastDays(7, settings, now).map((day) => ({ day, minutes: minutesOf(days.get(day)) })),
    totalSeen,
    waiting: new Set(cards.map((s) => s.card.noteId)),
  }
}

/** A day's practice in whole minutes; a day with an answer has at least one. */
const minutesOf = (a: DayActivity | undefined): number => (a ? Math.max(1, Math.round(practiceMs(a) / 60_000)) : 0)

/** What the Stats screen adds to how well he knows his phrases (lib/knowledge.ts, the same as everywhere). */
export interface Stats {
  /** The last `days` days, oldest first: different phrases practiced, and minutes. */
  byDay: { day: number; phrases: number; minutes: number }[]
  /** Days he practiced on, ever. */
  daysPracticed: number
  /** % of reviews passed over the last 30 days; null until there are ENOUGH_REVIEWS to say something. */
  retention30: number | null
  streak: Streak
  totalMinutes: number
  /** Practice cards (reply, scene, turn) he has started. */
  situations: number
}

/** One missed review out of one would read "0% remembered". */
const ENOUGH_REVIEWS = 20

export function computeStats(deck: Deck, states: Map<string, CardState>, log: EventLog, settings: Settings, now: number, days = 30): Stats {
  const activity = activityOf(log.events, settings, courseOf(deck))
  const since = now - 30 * 86_400_000
  let passed = 0
  let graded = 0
  let situations = 0
  for (const s of states.values()) {
    // Self-graded "anything that works" isn't remembering a phrase: practice cards have their own line.
    if (!isPhraseCard(s.card)) {
      if (s.phase !== 'new') situations++
      continue
    }
    for (const h of s.history) {
      if (h.at < since || h.phase !== 'review') continue
      graded++
      if (h.rating > 1) passed++
    }
  }
  // The days as they stand under it, added up: rounded once more, they'd say something else than Today's week.
  let totalMinutes = 0
  for (const a of activity.values()) totalMinutes += minutesOf(a)
  return {
    byDay: lastDays(days, settings, now).map((day) => ({ day, phrases: activity.get(day)?.phrases ?? 0, minutes: minutesOf(activity.get(day)) })),
    daysPracticed: activity.size,
    retention30: graded >= ENOUGH_REVIEWS ? Math.round((100 * passed) / graded) : null,
    streak: streakOf(activity, settings, now),
    totalMinutes,
    situations,
  }
}

// ---------------------------------------------------------------- hooks

/** Re-renders every `ms` so time-based queues (learning steps, midnight) stay current. */
export function useNow(ms = 60_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

/** States memo per (deck, log version, settings, minute): every hook on screen shares one replay. */
let statesMemo: { deck: Deck; version: number; settings: Settings; minute: number; states: Map<string, CardState> } | null = null

export function statesFor(deck: Deck, log: EventLog, settings: Settings, now: number): Map<string, CardState> {
  const minute = Math.floor(now / 60_000)
  const m = statesMemo
  if (m && m.deck === deck && m.version === log.version && m.settings === settings && m.minute === minute) return m.states
  const states = computeStates(deck, log.events, settings, now)
  statesMemo = { deck, version: log.version, settings, minute, states }
  return states
}

export interface StudyData {
  deck: Deck
  log: EventLog
  settings: Settings
  now: number
  states: Map<string, CardState>
}

/** Everything derived views need, or null while the deck or the log is loading. */
export function useStudyData(): StudyData | null {
  const { deck } = useDeck()
  const log = useEventLog()
  const [settings] = useSettings()
  const now = useNow()
  return useMemo(
    () => (deck && log.loaded ? { deck, log, settings, now, states: statesFor(deck, log, settings, now) } : null),
    [deck, log, settings, now],
  )
}

/** Hook for the Today screen; recomputes when events or settings change. */
export function useToday(): { summary: TodaySummary | null } {
  const data = useStudyData()
  const lifted = useStore(liftedDay) // "Do all" changes the queue without an event
  const summary = useMemo(() => data && todaySummary(data.deck, data.states, data.log, data.settings, data.now), [data, lifted])
  return { summary }
}

/** Hook for the Stats screen. */
export function useStats(days = 30): { stats: Stats | null } {
  const data = useStudyData()
  const stats = useMemo(() => data && computeStats(data.deck, data.states, data.log, data.settings, data.now, days), [data, days])
  return { stats }
}

/** Learning status of one note's cards (for the phrase page). */
export function useNoteStatus(noteId: string): Partial<Record<CardRef['kind'], CardState>> {
  const data = useStudyData()
  return useMemo(() => {
    const out: Partial<Record<CardRef['kind'], CardState>> = {}
    for (const kind of ['listen', 'say', 'reply', 'scene', 'turn'] as const) {
      const s = data?.states.get(cardId(noteId, kind))
      if (s) out[kind] = s
    }
    return out
  }, [data, noteId])
}
