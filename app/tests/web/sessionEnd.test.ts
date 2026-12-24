import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, type Rating, type StudyEvent } from '@shared/api'
import type { Deck, Note } from '@shared/content'
import { buildSteps } from '@web/components/study/BuildUp'
import { missedToday, phraseKey, sayToday } from '@web/components/study/endPicks'
import { SAY_TODAY, SAY_TODAY_TOPICS } from '@web/components/study/sayToday'
import { markOffered, offeredBefore } from '@web/lib/offered'
import { computeStates, dayStart } from '@web/lib/scheduler'
import { deck as fixture, deckWithDialogue } from './fixtures/deck'

const at = (day: number, h: number, m = 0) => new Date(2026, 0, day, h, m).getTime()
let seq = 0
const review = (cardId: string, time: number, rating: Rating = 3): StudyEvent => ({ id: `e${++seq}`, cardId, kind: 'review', at: time, deviceId: 'd1', rating })
const settings = DEFAULT_SETTINGS

describe('missedToday: "Missed today"', () => {
  const missed = (events: StudyEvent[], now = at(9, 12), deck: Deck = deckWithDialogue) => missedToday(deck, computeStates(deck, events, settings, now), settings, now)

  it('shows what he missed since the day began, the most missed first, three at most', () => {
    const events = [
      review('coffee:listen', at(8, 9), 1), // yesterday
      review('hello:listen', at(9, 9), 1),
      review('so-comfy:say', at(9, 9, 1), 1),
      review('so-comfy:say', at(9, 9, 5), 1),
      review('softer:listen', at(9, 9, 6), 1),
      review('softer:listen', at(9, 9, 7), 3), // got it in the end: still worth hearing
      review('thanks:listen', at(9, 9, 8), 1),
      review('water:say', at(9, 9, 9), 3),
    ]
    expect(missed(events).map((p) => p.noteId)).toEqual(['so-comfy', 'thanks', 'softer'])
    expect(missed(events)[0].audio).toBe('so-comfy-m.mp3') // the say card's voice
  })

  it('keeps two phrases apart that share a meaning (English Daily: You’re welcome, No worries)', () => {
    const deck: Deck = { ...fixture, notes: fixture.notes.map((n): Note => (n.id === 'thanks' || n.id === 'hello' ? { ...n, km: 'អត់អីទេ' } : n)) }
    const events = [review('hello:listen', at(9, 9), 1), review('thanks:listen', at(9, 9, 1), 1)]
    expect(missed(events, at(9, 12), deck).map((p) => p.noteId)).toEqual(['thanks', 'hello'])
  })

  it('shows a phrase once, his answer for a reply card, and no whole conversations', () => {
    const notes = fixture.notes.map((n): Note => (n.id === 'massage-good' ? { ...n, practice: { reply: 2 }, reply: { ...n.reply!, audio: 'reply.mp3', noteId: 'so-comfy' } } : n))
    const deck: Deck = { ...deckWithDialogue, notes: [...notes, deckWithDialogue.notes.at(-1)!] }
    const events = [review('massage-good:reply', at(9, 9), 1), review('so-comfy:listen', at(9, 9, 1), 1), review('dlg-water:listen', at(9, 9, 2), 1)]
    expect(missed(events, at(9, 12), deck).map((p) => [p.r, p.noteId])).toEqual([['sruol nah', 'so-comfy']])
    // With the line it answers, which the answer alone wouldn't tell.
    const asked = notes.find((n) => n.id === 'massage-good')!
    const [answer] = missed(events.slice(0, 1), at(9, 12), deck)
    expect(answer.to).toEqual({ r: asked.r, audio: asked.audio })
    // Comebacks can have the same answer twice in a round: missed for two lines, it's listed under both.
    expect(phraseKey(answer)).not.toBe(phraseKey({ ...answer, to: { r: 'sabay te?', audio: 'x.mp3' } }))
  })
})

describe('sayToday: "Say this to someone today"', () => {
  // The fixture's notes under ids from the real list, all said by him.
  const notes = SAY_TODAY.slice(0, 8).map((id, pos): Note => ({ ...fixture.notes[1], id, pos, km: id, r: id, dir: 'S' }))
  const deck: Deck = { ...fixture, notes }
  const known = (n: Note, day = 1) => [review(`${n.id}:say`, at(day, 9)), review(`${n.id}:say`, at(day, 9, 10)), review(`${n.id}:say`, at(day + 2, 9))]
  const pick = (events: StudyEvent[], now: number, d = deck) => sayToday(d, computeStates(d, events, settings, now), settings, now).map((n) => n.id)
  const all = notes.flatMap((n) => known(n))

  it('is the same all day, whatever else he learns, and changes with the day', () => {
    const morning = pick(all.slice(0, 15), at(9, 7)) // five of them known
    expect(morning).toHaveLength(3)
    // Three more become known during the day.
    const late = notes.slice(5).flatMap((n) => [review(`${n.id}:say`, at(8, 9)), review(`${n.id}:say`, at(9, 10))])
    expect(pick([...all.slice(0, 15), ...late], at(9, 23))).toEqual(morning)
    expect(pick([...all.slice(0, 15), ...late], at(10, 3))).toEqual(morning) // still the same study day
    // A month of days: the shuffle starts from the day's first moment, so each time zone has its own, and in a week of
    // them the same phrase can come first more than once.
    const days = Array.from({ length: 30 }, (_, i) => pick(all, at(9 + i, 12))[0])
    expect(new Set(days).size).toBeGreaterThan(4)
  })

  it('has more for whoever picked a topic', () => {
    const miss: Note = { ...notes[0], id: SAY_TODAY_TOPICS.partner[0] }
    const d: Deck = { ...deck, notes: [miss] }
    const events = known(miss)
    expect(pick(events, at(9, 12), d)).toEqual([])
    const states = computeStates(d, events, settings, at(9, 12))
    expect(sayToday(d, states, { ...settings, topics: ['partner', 'gone'] }, at(9, 12)).map((n) => n.id)).toEqual([miss.id])
  })

  it('puts a phrase of his topics first, on the first day too: one he got right today will do', () => {
    const [miss, love] = SAY_TODAY_TOPICS.partner.slice(0, 2).map((id): Note => ({ ...notes[0], id }))
    const d: Deck = { ...deck, notes: [...notes, miss, love] }
    const picks = (events: StudyEvent[]) => sayToday(d, computeStates(d, events, settings, at(9, 12)), { ...settings, topics: ['partner'] }, at(9, 12)).map((n) => n.id)
    const met = review(`${miss.id}:say`, at(9, 9))
    expect(picks([...all, met])[0]).toBe(miss.id)
    expect(picks([...all, met])).toHaveLength(3)
    // Only the first is of his topics while there are others, or the same few would come every day.
    const both = picks([...all, met, review(`${love.id}:say`, at(9, 9))])
    expect(both.map((id) => SAY_TODAY_TOPICS.partner.includes(id))).toEqual([true, false, false])
    expect(picks([met, review(`${love.id}:say`, at(9, 9))]).sort()).toEqual([love.id, miss.id].sort())
    expect(picks([met])).toEqual([miss.id])
    expect(picks([met, review(`${miss.id}:say`, at(9, 9, 10), 1)])).toEqual([]) // missed since
    expect(picks([review(`${miss.id}:say`, at(8, 9))])).toEqual([]) // yesterday, and not known well yet
  })

  it('never puts the same one first on two days running while there is another', () => {
    const [miss, love] = SAY_TODAY_TOPICS.partner.slice(0, 2).map((id): Note => ({ ...notes[0], id }))
    const d: Deck = { ...deck, notes: [...notes, miss, love] }
    const picks = (events: StudyEvent[], before: string[], now = at(9, 12)) =>
      sayToday(d, computeStates(d, events, settings, now), { ...settings, topics: ['partner'] }, now, before).map((n) => n.id)
    // The one phrase of their topic had its day: everyone's first, and it only if there is room.
    const met = review(`${miss.id}:say`, at(9, 9))
    expect(picks([...all, met], [miss.id])).not.toContain(miss.id)
    expect(picks([...known(notes[0]), met], [miss.id])).toEqual([notes[0].id, miss.id])
    expect(picks([met, review(`${love.id}:say`, at(9, 9))], [miss.id])).toEqual([love.id, miss.id])
    // Nothing else they know well: one that they got right today. Nothing at all: then again the same.
    const learning = review(`${notes[1].id}:say`, at(9, 9))
    expect(picks([met, learning], [])).toEqual([miss.id])
    expect(picks([met, learning], [miss.id])).toEqual([notes[1].id, miss.id])
    expect(picks([met], [miss.id])).toEqual([miss.id])
    // Ten days with only two that they know.
    let before: string[] = []
    const firsts = Array.from({ length: 10 }, (_, i) => (before = picks([...known(notes[0]), ...known(notes[1])], before, at(9 + i, 12)).slice(0, 1))[0])
    expect(firsts.every((id, i) => id !== firsts[i - 1])).toBe(true)
  })

  it('only offers what he knows well and can say to anyone', () => {
    expect(pick([], at(9, 12))).toEqual([])
    expect(pick([review(`${notes[0].id}:say`, at(8, 9))], at(9, 12))).toEqual([]) // still learning it
    const one = known(notes[0])
    expect(pick(one, at(9, 12))).toEqual([notes[0].id])
    expect(pick([...one, review(`${notes[0].id}:say`, at(9, 11), 1)], at(9, 12))).toEqual([]) // just missed it
    const with0 = (patch: Partial<Note>): Deck => ({ ...deck, notes: [{ ...notes[0], ...patch }] })
    expect(pick(one, at(9, 12), with0({ adult: true }))).toEqual([])
    expect(pick(one, at(9, 12), with0({ theme: 'bedroom' }))).toEqual([])
    expect(pick(one, at(9, 12), with0({ dir: 'LS' }))).toEqual([notes[0].id])
    // Tricky, even though it passed last time.
    const shaky = [...one, ...[4, 5, 6].map((d) => review(`${notes[0].id}:say`, at(d, 9), 1)), ...[7, 8].flatMap((d) => [review(`${notes[0].id}:say`, at(d, 9)), review(`${notes[0].id}:say`, at(d, 9, 15))])]
    expect(pick(shaky, at(9, 12))).toEqual([])
  })

  it('lists each phrase once', () => {
    expect(new Set(SAY_TODAY).size).toBe(SAY_TODAY.length)
  })
})

describe('what was put first the last time (lib/offered.ts)', () => {
  afterEach(() => vi.unstubAllGlobals())
  const [mon, tue, fri] = [5, 6, 9].map((d) => dayStart(at(d, 12), settings))

  it('is the last day’s, the same all day long, however many they saw', () => {
    const kept = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) })
    expect(offeredBefore(mon)).toEqual([])
    markOffered(mon, 'a')
    markOffered(mon, 'a')
    markOffered(mon, 'b') // they learned more in between
    expect(offeredBefore(mon)).toEqual([])
    expect(offeredBefore(tue)).toEqual(['a', 'b'])
    markOffered(tue, 'c')
    expect(offeredBefore(tue)).toEqual(['a', 'b'])
    expect(offeredBefore(fri)).toEqual(['c'])
    kept.set('kd-say-today', '{"day":"x","ids":[1,"d"]}')
    expect(offeredBefore(fri)).toEqual(['d'])
    kept.set('kd-say-today', 'not ours')
    expect(offeredBefore(fri)).toEqual([])
  })

  it('without storage nothing breaks', () => {
    vi.stubGlobal('localStorage', undefined)
    markOffered(mon, 'a')
    expect(offeredBefore(tue)).toEqual([])
  })
})

describe('buildSteps: "Build it up"', () => {
  it('goes piece by piece to the whole phrase, in his voice', () => {
    const note: Note = { ...fixture.notes[5], chunks: [{ km: 'ទឹក', r: 'tuk', audio: 'p1.mp3' }, { km: 'បាន ទឹក', r: 'baan tuk', audio: 'p2.mp3' }] }
    expect(buildSteps(note)).toEqual([
      { r: 'tuk', audio: 'p1.mp3' },
      { r: 'baan tuk', audio: 'p2.mp3' },
      { r: 'knyom jong baan tuk', audio: 'want-water-m.mp3' },
    ])
    expect(buildSteps(fixture.notes[5])).toEqual([])
  })
})
