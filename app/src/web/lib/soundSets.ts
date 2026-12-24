// What he can have on the phone for when there's no signal (Settings), smallest first: what he needs next, his
// topics, everything. Each is only a list of clips: what's saved already counts for all of them.
import { courseOf, type Deck, type Note } from '@shared/content'
import { APP_COURSE, SOUNDS_ON } from './app'
import { clipsIn } from './audio'
import { getNote, notesInOrder } from './content'
import { dayStart, daysIn } from './day'
import { emergencyAudio } from './emergency'
import { mostNew } from './minutes'
import { metFrom, wordsOf, type Met } from './play/met'
import { mixAudio } from './play/mix'
import { nextSet, packNotes } from './play/packs'
import { lately } from './play/round'
import { savedNotes } from './saved'
import type { StudyData } from './scheduler'
import { topicsBefore } from './soFar'
import { pickedTopics } from './topics'
import { waveAway } from './waveAway'

export type SoundSet = 'soon' | 'topics' | 'all'
export const SETS: SoundSet[] = ['soon', 'topics', 'all']

/** Today's offer to save some (components/today/SoundsTip): away for good once he has said no, or started a download here or there. */
export const soundsOffer = waveAway('kd-sounds-tip', Infinity)

type Data = Pick<StudyData, 'deck' | 'log' | 'settings' | 'states'>

const DAYS_AHEAD = 14
/** Today offers another set each day: two weeks of them would double the download. */
const SETS_AHEAD = 3

/** The phrases he has met, starred or lined up, and the new ones of the next two weeks. */
function soonNotes({ deck, log, settings, states }: Data): Note[] {
  const his = new Set(savedNotes(log.events))
  const notNew = new Set<string>()
  for (const s of states.values()) {
    const { noteId } = s.card
    if (s.phase !== 'new' || s.prioritized || s.history.length) his.add(noteId)
    else if (s.skipped || s.suspended) notNew.add(noteId)
  }
  const inOrder = notesInOrder(deck)
  const next = inOrder.filter((n) => !his.has(n.id) && !notNew.has(n.id)).slice(0, DAYS_AHEAD * mostNew(settings))
  return [...inOrder.filter((n) => his.has(n.id)), ...next]
}

/** The sets Today offers him, now and on the next days (components/today/NextSet). */
function setNotes({ deck, log, settings }: Data, met: Met): Note[] {
  const now = Date.now()
  const topics = settings.topics ?? topicsBefore(deck, log.events, dayStart(now, settings))
  const today = daysIn(log.events, settings, courseOf(deck), now)
  const offered = lately('today')
  const sets = Array.from({ length: SETS_AHEAD }, (_, i) => nextSet(deck, topics, met, lately('packs'), today + i, i ? [] : offered))
  return sets.flatMap((p) => (p ? packNotes(deck, p) : []))
}

/**
 * Those phrases, the emergency phrases and what else Today offers him: the sets of the next days, the numbers to listen for,
 * and what Mix it up can make of these phrases. The other games only play phrases he has met.
 */
function soonClips(data: Data): string[] {
  const { deck } = data
  const notes = soonNotes(data)
  const met = metFrom(data)
  const soon = { ...met, known: new Set([...met.known, ...notes.map((n) => n.id)]), words: new Set([...met.words, ...notes.flatMap(wordsOf)]) }
  return [
    ...new Set([
      ...clipsIn(notes),
      ...emergencyAudio(deck),
      ...clipsIn(setNotes(data, met)),
      ...clipsIn(deck.drill),
      ...mixAudio(deck, soon),
      ...clipsIn(SOUNDS_ON && deck.sounds),
    ]),
  ]
}

/** The phrases of his topics, the first ones first, and their sets, which also have phrases of everyone's. Empty without a topic. */
function topicNotes({ deck, settings }: Data): Note[] {
  const picked = pickedTopics(deck, settings.topics)
  const ids = new Set(picked.map((t) => t.id))
  return [
    ...picked.flatMap((t) => (t.first ?? []).flatMap((id) => getNote(deck, id) ?? [])),
    ...notesInOrder(deck).filter((n) => n.topic && ids.has(n.topic)),
    ...(deck.packs ?? []).filter((p) => p.topic && ids.has(p.topic)).flatMap((p) => packNotes(deck, p)),
  ]
}

const everything = new WeakMap<Deck, string[]>()
/** Looked for once per deck: it's a walk through 5 MB, and Settings asks after every change. */
function allClips(deck: Deck): string[] {
  let all = everything.get(deck)
  if (!all) everything.set(deck, (all = clipsIn(deck)))
  return all
}

/** The clips of each set, both speeds. No topics: an empty list. */
export const soundSets = (data: Data): Record<SoundSet, string[]> => ({
  soon: soonClips(data),
  topics: clipsIn(topicNotes(data)),
  all: allClips(data.deck),
})

/** The smallest set that has this clip. */
export function setWith(data: Data, file: string): SoundSet | undefined {
  const sets = soundSets(data)
  return SETS.find((k) => sets[k].includes(file))
}

/** One clip, slow ones included (measured over both decks). */
const CLIP_KB = APP_COURSE === 'en' ? 12.5 : 15

/** More than this isn't started before he has read that it's better on Wi-Fi. */
export const ASK_MB = 30

/** Whole megabytes, to decide whether to wait for Wi-Fi. */
export const megabytes = (clips: number): number => Math.max(1, Math.round((clips * CLIP_KB) / 1024))
