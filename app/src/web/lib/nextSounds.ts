// The sounds of the cards that come next: today's while he's on Today, a few ahead while he studies,
// and about a day's worth once he's done, so that tomorrow's session has its voice on the bus too. With them
// what he may need anywhere without a signal: the emergency phrases and how his topics start. Saved quietly in the
// same cache as the download in Settings (lib/audio.ts), and small: about 3 MB in all.
import { useEffect, useRef } from 'react'
import type { Settings } from '@shared/api'
import { dialogueAudio, isDialogue, noteAudio, phrasebookSide, type CardKind, type Deck, type Note } from '@shared/content'
import { useDrawingsSettled } from './art'
import { prefetch, roomForSounds } from './audio'
import { deckStore, getNote, notesInOrder } from './content'
import { nextDayStart } from './day'
import { emergencyAudio } from './emergency'
import { eventLog } from './events'
import { firstRunDue, firstRunOpen } from './intro'
import { findPack, packSounds } from './play/packs'
import { lately } from './play/round'
import { buildQueue, computeStates, useStudyData, type StudyData } from './scheduler'
import { settingsStore } from './settings'
import { useStore } from './store'
import { pickedTopics } from './topics'
import { roomAtStart, unsavedAnswers } from './trouble'

/** About a day of cards. */
export const CARDS_AHEAD = 30
/** Clips are about 12 KB at normal speed, so a megabyte of tomorrow's at most... */
const MOST_AHEAD = 90
/** ...and two of the basics. */
const MOST_BASICS = 150
/** What the course starts with for everyone: the survival phrases, half a megabyte. */
const FIRST_PHRASES = 40

/** Everything one card can play: its front, its back, and what the back offers to hear. `slow`: the slow ones too. */
export function cardSounds(deck: Deck, note: Note, kind: CardKind, { slow = true } = {}): string[] {
  const a = noteAudio(note, kind)
  // A reply card's front may use the male voice; a scene's back plays the phrases that also work.
  const also = kind === 'scene' ? (note.also ?? []).map((id) => getNote(deck, id)?.sayAudio) : []
  // What the back offers to hear besides the phrase: "Also right" and the build-up pieces.
  const same = kind === 'say' ? (note.same ?? []).map((id) => getNote(deck, id)?.sayAudio) : []
  const extras = [
    note.reply?.audio,
    slow && note.reply?.audioSlow,
    ...(kind === 'reply' ? [note.sayAudio, slow && note.sayAudioSlow] : []),
    ...also,
    ...same,
    ...(kind === 'say' || kind === 'scene' ? (note.chunks ?? []).map((x) => x.audio) : []),
    ...(note.note ?? []).map((s) => ('km' in s || 'en' in s ? s.audio : undefined)),
  ]
  // A dialogue plays every line, at either speed.
  const lines = (note.lines ?? []).flatMap((l) => [l.audio, slow && l.audioSlow])
  return [a.audio, slow && a.slow, ...lines, ...extras].filter((f): f is string => !!f)
}

/** Only what a card plays by itself, front and back: a third of the bytes. */
export function ownSounds(note: Note, kind: CardKind): string[] {
  if (isDialogue(note)) return dialogueAudio(note)
  // A reply card's front has their voice one time and the other one the next.
  const files = kind === 'reply' ? [note.audio, note.sayAudio, note.reply?.audio] : [noteAudio(note, kind).audio]
  return files.filter((f): f is string => !!f)
}

/** What today's session will play, in its order. */
export function soundsForToday({ deck, log, settings, states, now }: StudyData): string[] {
  const { cards } = buildQueue(deck, states, log.events, settings, now)
  return [
    ...new Set(
      cards.flatMap(({ card }) => {
        const note = getNote(deck, card.noteId)
        return note ? ownSounds(note, card.kind) : []
      }),
    ),
  ]
}

/** The sounds of the next `cards` cards, at normal speed: tomorrow's, and at a slow pace the new phrases after those. */
export function soundsForTomorrow({ deck, log, settings }: Pick<StudyData, 'deck' | 'log' | 'settings'>, now: number, cards = CARDS_AHEAD): string[] {
  // As the queue will be late tomorrow: everything that falls due during the day counts.
  const later = nextDayStart(nextDayStart(now, settings), settings) - 60_000
  const states = computeStates(deck, log.events, settings, later)
  const queue = (s: Settings) => buildQueue(deck, states, log.events, s, later).cards
  const next = queue(settings)
  if (next.length < cards) next.push(...queue({ ...settings, minutesPerDay: 0, newPerDay: cards }).filter((c) => !next.includes(c)))
  return [
    ...new Set(
      next.slice(0, cards).flatMap((c) => {
        const note = getNote(deck, c.card.noteId)
        return note ? cardSounds(deck, note, c.card.kind, { slow: false }) : []
      }),
    ),
  ].slice(0, MOST_AHEAD)
}

/**
 * What he may need without a signal before he gets to it in the course, in his own voice: the emergency phrases, what
 * the course starts with for everyone (the price, the bathroom, the bill), then the first phrases of each of his
 * topics, the topics taking turns.
 */
export function basicSounds(deck: Deck, { topics, adult }: Pick<Settings, 'topics' | 'adult'>): string[] {
  const voice = (note: Note | undefined) => (note && !isDialogue(note) && (adult || !note.adult) ? noteAudio(note, phrasebookSide(note)).audio : [])
  const start = notesInOrder(deck).slice(0, FIRST_PHRASES).flatMap(voice)
  const starts = pickedTopics(deck, topics).map((t) => (t.first ?? []).flatMap((id) => voice(getNote(deck, id))))
  const inTurn = Array.from({ length: Math.max(0, ...starts.map((s) => s.length)) }, (_, i) => starts.flatMap((s) => s[i] ?? [])).flat()
  return [...new Set([...emergencyAudio(deck), ...start, ...inTurn])].slice(0, MOST_BASICS)
}

/** The set Today shows him now (today/NextSet keeps it): opened on the bus, it was silent. A third of a megabyte. */
function offeredSet(deck: Deck): string[] {
  const pack = findPack(deck, lately('today').at(-1)?.split(':')[1])
  return pack ? packSounds(deck, pack) : []
}

/** May sounds he didn't ask for be saved? Not if he asked his browser to save data, nor on a phone too full for his answers. */
export const mayKeepSounds = (): boolean =>
  !unsavedAnswers.get() && !roomAtStart.get().full && roomForSounds() && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData

/** After a finished session. */
export function saveSoundsForTomorrow(data: StudyData): void {
  if (mayKeepSounds()) prefetch([...soundsForTomorrow(data, Date.now()), ...basicSounds(data.deck, data.settings)])
}

/** How long the start of the app has the connection to itself. */
const START_WAIT_MS = 15_000

/** From his first answers on: the basics, for whoever left a session early or opens only the phrasebook. */
export function saveBasicSounds(): void {
  setTimeout(() => {
    const { deck } = deckStore.get()
    if (deck && eventLog.get().events.length && mayKeepSounds()) prefetch(basicSounds(deck, settingsStore.get().value))
  }, START_WAIT_MS)
}

/** Today has the connection to itself this long. */
const TODAY_WAIT_MS = 3000

/**
 * On Today: what his session will play, before he starts it. Without this, whoever opened the app at home and
 * studied on the bus heard nothing. After the drawings, and not behind the first run.
 */
export function useTodaysSounds(): void {
  const data = useStudyData()
  const latest = useRef(data)
  latest.current = data
  const drawings = useDrawingsSettled()
  const inFirstRun = useStore(firstRunOpen)
  const ready = !!data && drawings && !inFirstRun && !firstRunDue()
  useEffect(() => {
    if (!ready) return
    const timer = setTimeout(() => {
      if (!latest.current || !mayKeepSounds()) return
      const { deck, log, settings } = latest.current
      prefetch([...soundsForToday(latest.current), ...(log.events.length ? [...basicSounds(deck, settings), ...offeredSet(deck)] : [])])
    }, TODAY_WAIT_MS)
    return () => clearTimeout(timer)
    // Once more when today's cards become others: he picks more minutes, or her own phrases arrive after "jaa".
  }, [ready, data?.deck, data?.settings])
}
