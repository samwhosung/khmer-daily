import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, NEW_PERSON, type Rating, type Settings, type StudyEvent } from '@shared/api'
import { isDialogue, type Deck } from '@shared/content'
import { withoutAdult } from '@web/lib/adult'
import { planDeck } from '@web/lib/plan'
import { seeded } from '@web/lib/play/round'
import { buildQueue, computeStates } from '@web/lib/scheduler'
import { metSoFar } from '@web/lib/soFar'

// The first three days of a new person at 10 minutes a day, played with the real decks: what he said he needs it for
// has to be felt on the first day, and what nobody can do without has to be met by the end of the third.

/** The phrases met, day by day. `lineUp`: what he puts in front after each day ("Learn 10 of these next"). */
function firstDays(real: Deck, topics: string[], { days = 3, minutes = NEW_PERSON.minutesPerDay, lineUp }: { days?: number; minutes?: number; lineUp?: (deck: Deck, met: ReadonlySet<string>) => string[] } = {}): string[][] {
  const settings: Settings = { ...DEFAULT_SETTINGS, ...NEW_PERSON, minutesPerDay: minutes, topics }
  const rng = seeded(7)
  const events: StudyEvent[] = []
  const add = (cardId: string, at: number, rating?: Rating) =>
    events.push({ id: `e${String(events.length).padStart(5, '0')}`, cardId, at, deviceId: 'd', ...(rating ? { kind: 'review', rating, durationMs: 9000 } : { kind: 'prioritize' }) })
  const out: string[][] = []
  for (let day = 0; day < days; day++) {
    let now = new Date(2027, 0, 4 + day, 8).getTime()
    const before = metSoFar([...events], now, settings)
    const planned = planDeck(real, topics, 0, before)
    // Nobody gets further than this in a few days, and three thousand phrases less make it quick.
    const wanted = new Set(events.map((e) => e.cardId.split(':')[0]))
    const deck = { ...planned, notes: planned.notes.filter((n) => n.pos < 150 || wanted.has(n.id)) }
    for (;;) {
      const states = computeStates(deck, events, settings, now)
      // A new list each time: what he did per day is remembered per list, and would stay at nothing.
      const next = buildQueue(deck, states, [...events], settings, now).cards[0]
      if (!next) break
      now = Math.max(now, next.due ?? 0) + 10_000
      // Almost everything new is missed once, and one in ten of the rest.
      add(next.card.id, now, next.phase === 'new' ? (rng() < 0.7 ? 1 : 3) : rng() < 0.1 ? 1 : 3)
    }
    const met = metSoFar([...events], now + 86_400_000, settings)
    out.push([...met].filter((id) => !before.has(id)))
    for (const id of lineUp?.(planned, met) ?? []) add(id, now + 60_000)
  }
  return out
}

const read = (file: string) => {
  const url = new URL(`../../content/${file}`, import.meta.url)
  return existsSync(url) ? withoutAdult(JSON.parse(readFileSync(url, 'utf8')) as Deck) : null
}

/** What anybody needs in his first days, whatever he learns it for. Who speaks Khmer isn't asked for a bathroom, he asks. */
const APPS = [
  { name: 'Khmer Daily', file: 'deck.json', basics: ['thanks', 'sorry', 'no-thanks', 'how-much', 'where-toilet-q', 'dont-understand'] },
  { name: 'Khmer Daily, a woman', file: 'deck-woman.json', basics: ['thanks', 'sorry', 'no-thanks', 'how-much', 'where-toilet-q', 'dont-understand'] },
  { name: 'English Daily', file: 'deck-en.json', basics: ['en-thank-you', 'en-sorry', 'en-dont-understand', 'en-say-again', 'en-no'] },
]

for (const { name, file, basics } of APPS) {
  const real = read(file)
  // A deck from before its first phrases were put in this order (24 December 2026) can't pass.
  const place = (id: string) => real!.notes.filter((n) => !n.topic && !isDialogue(n)).sort((a, b) => a.pos - b.pos).findIndex((n) => n.id === id)
  describe.runIf(real?.topics?.length && Math.max(...basics.map(place)) < 9)(`the first three days, ${name}`, () => {
    const topicOf = new Map(real?.notes.map((n) => [n.id, n.topic]))
    const ids = real?.topics?.map((t) => t.id) ?? []
    // Nothing picked, each topic alone, and three at once.
    for (const topics of [[], ...ids.map((t) => [t]), ids.slice(0, 3), ids.slice(-3)])
      it(topics.join(' + ') || 'no topic', () => {
        const days = firstDays(real!, topics)
        expect(days.flat()).toEqual(expect.arrayContaining(basics))
        const first = new Set(topics.flatMap((t) => real!.topics!.find((x) => x.id === t)!.first ?? []))
        const his = (day: string[]) => day.filter((id) => topics.includes(topicOf.get(id) ?? '') || first.has(id)).length
        if (!topics.length) return
        expect(his(days[0]), 'of his topics on the first day').toBeGreaterThanOrEqual(1)
        expect(his([...days[0], ...days[1]]), 'after two days').toBeGreaterThanOrEqual(3)
      }, 60_000)

    it('someone who lines up his own things every evening is taught the basics all the same', () => {
      const topic = ids[0]
      const days = firstDays(real!, [topic], {
        days: 7,
        lineUp: (deck, met) => deck.notes.filter((n) => n.topic === topic && !met.has(n.id)).sort((a, b) => a.pos - b.pos).slice(0, 10).map((n) => `${n.id}:${n.dir.includes('L') ? 'listen' : 'say'}`),
      })
      expect(days.flat()).toEqual(expect.arrayContaining(basics))
      expect(days.flat().filter((id) => topicOf.get(id) === topic).length).toBeGreaterThan(days.flat().length / 2)
    }, 60_000)
  })
}
