import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, type StudyEvent } from '@shared/api'
import { getMeta, setMeta } from '@web/lib/db'
import { getDeviceId, recordEvent } from '@web/lib/events'
import { buildReports, sendDailyReports, studyDay, type ReportContext } from '@web/lib/report'
import { updateSettings } from '@web/lib/settings'
import { wipeLocalData } from '@web/lib/sync'

/** Local time on a given October day; study days start at 4 am. */
const at = (day: number, hour: number, min = 0) => new Date(2026, 9, day, hour, min).getTime()

let n = 0
const ev = (cardId: string, when: number, rating: 1 | 3 = 3, deviceId = 'me', over: Partial<StudyEvent> = {}): StudyEvent => ({
  id: `e${String(++n).padStart(4, '0')}`,
  cardId,
  kind: 'review',
  rating,
  at: when,
  durationMs: 30_000,
  deviceId,
  ...over,
})

const ctx = (over: Partial<ReportContext> = {}): ReportContext => ({
  deviceId: 'me',
  settings: DEFAULT_SETTINGS,
  now: at(20, 12),
  reportedThrough: null,
  course: 'km',
  level: 0,
  app: 'test',
  standalone: false,
  account: false,
  ...over,
})

describe('studyDay', () => {
  it('puts the small hours on the day before (days start at 4 am)', () => {
    expect(studyDay(at(18, 3, 59), DEFAULT_SETTINGS)).toBe('2026-10-17')
    expect(studyDay(at(18, 4), DEFAULT_SETTINGS)).toBe('2026-10-18')
  })
})

describe('buildReports', () => {
  it('saving a phrase isn’t studying: no report for a day of it, nothing counted, nothing met', () => {
    const save = (id: string, when: number, kind: 'save' | 'unsave' = 'save') => ev(id, when, 3, 'me', { kind, rating: undefined, durationMs: undefined })
    expect(buildReports([save('hello:listen', at(18, 9)), save('hello:listen', at(18, 10), 'unsave')], ctx())).toEqual([])
    const answers = [ev('hello:listen', at(18, 9))]
    expect(buildReports([save('hello:listen', at(17, 9)), ...answers, save('thanks:listen', at(18, 11))], ctx())).toEqual(buildReports(answers, ctx()))
  })

  it('reports each finished day: answers, new cards, repeats and passes, per-card tallies', () => {
    const events = [
      ev('hello:listen', at(18, 9), 3),
      ev('thanks:listen', at(18, 9, 1), 1),
      ev('thanks:listen', at(18, 9, 2), 3), // met minutes ago: a repeat
      ev('hello:listen', at(19, 9), 3), // met yesterday: a repeat
      ev('n20:listen', at(20, 9), 3), // today: not finished, not reported
    ]
    expect(buildReports(events, ctx())).toEqual([
      {
        day: '2026-10-18', reviews: 3, newCards: 2, minutes: 2, repeats: 1, repeatPasses: 1,
        cards: [{ id: 'thanks:listen', answers: 2, fails: 1 }, { id: 'hello:listen', answers: 1, fails: 0 }],
        course: 'km', level: 0, app: 'test', standalone: false, account: false,
      },
      {
        day: '2026-10-19', reviews: 1, newCards: 0, minutes: 1, repeats: 1, repeatPasses: 1,
        cards: [{ id: 'hello:listen', answers: 1, fails: 0 }],
        course: 'km', level: 0, app: 'test', standalone: false, account: false,
      },
    ])
  })

  it('counts only this app’s course: one account can study in both apps', () => {
    const events = [ev('hello:listen', at(18, 9), 3), ev('en-hello:listen', at(18, 10), 1), ev('en-thank-you:say', at(18, 11), 3)]
    expect(buildReports(events, ctx())[0]).toMatchObject({ reviews: 1, cards: [{ id: 'hello:listen' }], course: 'km' })
    expect(buildReports(events, ctx({ course: 'en' }))[0]).toMatchObject({ reviews: 2, newCards: 2, course: 'en' })
  })

  it("counts only this device's answers, but another device's answers still make a card 'met'", () => {
    const events = [ev('hello:listen', at(17, 9), 3, 'tablet'), ev('hello:listen', at(18, 9), 3, 'me'), ev('n1:listen', at(18, 10), 3, 'tablet')]
    const [r] = buildReports(events, ctx())
    expect(r).toMatchObject({ day: '2026-10-18', reviews: 1, newCards: 0, repeats: 1 })
  })

  it('treats a card as new again after forget, and ignores non-review events', () => {
    const events = [
      ev('hello:listen', at(17, 9)),
      ev('hello:listen', at(18, 8), undefined as never, 'me', { kind: 'forget', rating: undefined }),
      ev('hello:listen', at(18, 9)),
      ev('hello:listen', at(18, 10), undefined as never, 'me', { kind: 'bury', rating: undefined }),
    ]
    expect(buildReports(events, ctx({ reportedThrough: '2026-10-17' }))).toMatchObject([{ day: '2026-10-18', reviews: 1, newCards: 1, repeats: 0 }])
  })

  it('skips days already covered and keeps only the newest 7', () => {
    const events = Array.from({ length: 10 }, (_, i) => ev('hello:listen', at(5 + i, 9)))
    expect(buildReports(events, ctx()).map((r) => r.day)).toEqual(['2026-10-08', '2026-10-09', '2026-10-10', '2026-10-11', '2026-10-12', '2026-10-13', '2026-10-14'])
    expect(buildReports(events, ctx({ reportedThrough: '2026-10-13' })).map((r) => r.day)).toEqual(['2026-10-14'])
  })

  it('caps the per-card list at the most-answered cards', () => {
    const events = Array.from({ length: 450 }, (_, i) => ev(`c${i}:listen`, at(18, 9) + i))
    events.push(ev('c7:listen', at(18, 20)))
    const [r] = buildReports(events, ctx())
    expect(r.cards).toHaveLength(400)
    expect(r.cards[0]).toEqual({ id: 'c7:listen', answers: 2, fails: 0 })
  })
})

describe('sendDailyReports', () => {
  const fetch = vi.fn(async () => new Response(null, { status: 204 }))
  const now = at(20, 12)

  beforeEach(async () => {
    await wipeLocalData()
    await setMeta('reportedThrough', null as never)
    fetch.mockClear()
    vi.stubGlobal('fetch', fetch)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('sends finished days once, without cookies, and remembers them', async () => {
    await getDeviceId()
    await recordEvent({ cardId: 'hello:listen', kind: 'review', rating: 3, at: at(19, 9) })
    await sendDailyReports(now)
    expect(fetch).toHaveBeenCalledTimes(1)
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/stats/daily')
    expect(init.credentials).toBe('omit')
    const body = JSON.parse(String(init.body))
    expect(body.reports).toEqual([expect.objectContaining({ day: '2026-10-19', reviews: 1, newCards: 1 })])
    expect(JSON.stringify(body)).not.toContain(await getDeviceId())
    expect(await getMeta('reportedThrough')).toBe('2026-10-19')

    await sendDailyReports(now)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('with sharing off sends nothing, and switching it back on never sends those days', async () => {
    updateSettings({ shareStats: false })
    await recordEvent({ cardId: 'hello:listen', kind: 'review', rating: 3, at: at(19, 9) })
    await sendDailyReports(now + 86_400_000)
    expect(fetch).not.toHaveBeenCalled()
    expect(await getMeta('reportedThrough')).toBe('2026-10-20')

    updateSettings({ shareStats: true })
    await sendDailyReports(now + 2 * 86_400_000)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('keeps the days to retry when the request fails', async () => {
    fetch.mockImplementationOnce(async () => {
      throw new TypeError('offline')
    })
    await recordEvent({ cardId: 'hello:listen', kind: 'review', rating: 3, at: at(19, 9) })
    await sendDailyReports(now + 3 * 86_400_000)
    expect(await getMeta('reportedThrough')).toBeFalsy()
  })
})
