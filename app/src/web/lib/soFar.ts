// What he has met so far, as far as the order of his deck needs it (lib/plan.ts): read from the answer log, so
// every device agrees and nothing new is stored.
import type { Settings, StudyEvent } from '@shared/api'
import { courseOf, isPracticeKind, parseCardId, type Course, type Deck } from '@shared/content'
import { DAY_MOVE_FROM, dayStart } from './day'

/** What was answered before the topics came says what he was learning without having been asked. The same moment as in scheduler.ts. */
export const TOPICS_CAME = DAY_MOVE_FROM
/**
 * So many of its phrases make a topic his. The version before gave everybody the same ones first. In Khmer Daily 10 of the
 * first 60 were about love: only more than that says something about him. In English Daily they were a few of every job:
 * whoever has more than three of some keeps that mix, or a driver would hear nothing of his work until he picks.
 */
const WAS_IN_IT: Record<Course, number> = { km: 11, en: 4 }

/** The phrases and conversations with an answer before `end`, first met first. `events` are in order of time. */
export function metBefore(events: readonly StudyEvent[], end: number): Set<string> {
  const met = new Set<string>()
  for (const e of events) {
    if (e.at >= end) break
    if (e.kind !== 'review') continue
    const { noteId, kind } = parseCardId(e.cardId)
    if (!isPracticeKind(kind)) met.add(noteId)
  }
  return met
}

let today: { events: readonly StudyEvent[]; day: number; met: ReadonlySet<string> } = { events: [], day: 0, met: new Set() }

/** What he had met when today began. The same object until that changes: answers of today don't move his order. */
export function metSoFar(events: readonly StudyEvent[], now: number, settings: Pick<Settings, 'dayStartsAtHour'>): ReadonlySet<string> {
  const day = dayStart(now, settings)
  if (today.events === events && today.day === day) return today.met
  const met = metBefore(events, day)
  const same = met.size === today.met.size && [...met].join() === [...today.met].join()
  today = { events, day, met: same ? today.met : met }
  return today.met
}

/**
 * The topics someone was in before there were topics: with enough phrases answered by then (WAS_IN_IT). A fixed date, so
 * it's the same on all his devices and never changes after it. Until then it can grow overnight, not during the day:
 * `today` is when today began. Undefined when there's none (then the deck stays as built).
 */
export function topicsBefore(deck: Deck, events: readonly StudyEvent[], today: number): string[] | undefined {
  const met = metBefore(events, Math.min(today, TOPICS_CAME))
  if (!met.size || !deck.topics) return undefined
  const count = new Map<string, number>()
  for (const n of deck.notes) if (n.topic && met.has(n.id)) count.set(n.topic, (count.get(n.topic) ?? 0) + 1)
  const ids = deck.topics.map((t) => t.id).filter((id) => (count.get(id) ?? 0) >= WAS_IN_IT[courseOf(deck)])
  return ids.length ? ids : undefined
}
