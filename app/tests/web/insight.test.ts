// The phone's side of the anonymous numbers: firsts, problems, feedback that waits.
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Mark } from '@shared/api'
import { ApiError } from '@web/lib/api'
import { write } from '@web/lib/db'
import { flushOutbox, sendFlag } from '@web/lib/flags'
import { dueMarks, mondayOf, type Facts } from '@web/lib/marks'
import { classify } from '@web/lib/problems'
import { wipeLocalData } from '@web/lib/sync'

describe('firsts', () => {
  const facts = (over: Partial<Facts> = {}): Facts => ({ today: '2026-12-23', deck: false, answered: false, introOver: false, installed: false, account: false, ...over })
  const due = (done: Mark[], f: Partial<Facts>, start: string | null = '2026-12-23') => dueMarks({ start, done }, facts(f))

  it('come one at a time, as they happen', () => {
    expect(due([], {})).toEqual(['opened'])
    expect(due(['opened'], { deck: true })).toEqual(['deck'])
    expect(due(['opened', 'deck'], { deck: true, answered: true, introOver: true })).toEqual(['answer'])
    expect(due(['opened', 'deck', 'answer'], { deck: true, answered: true, introOver: true })).toEqual([])
  })

  it('count coming back on a later study day, after a week, and after a month', () => {
    const done: Mark[] = ['opened', 'deck']
    expect(due(done, { today: '2026-12-24' })).toEqual(['back'])
    expect(due([...done, 'back'], { today: '2026-12-29' })).toEqual([])
    expect(due([...done, 'back'], { today: '2026-12-30' })).toEqual(['week'])
    expect(due(done, { today: '2027-01-22' })).toEqual(['back', 'week', 'month']) // the first visit since
  })

  it('call it skipping only when the first run ended without an answer, by someone new', () => {
    expect(due(['opened'], { introOver: true })).toEqual(['skipped'])
    expect(due(['opened'], { introOver: true, answered: true })).toEqual(['answer'])
    expect(due(['opened'], { introOver: true, account: true })).toEqual(['account'])
  })

  it('never count whoever was here before', () => expect(due([], { today: '2027-06-01', deck: true, answered: true, account: true, installed: true }, null)).toEqual([]))

  it('know a week by its Monday, also around New Year', () => {
    expect(mondayOf('2026-12-23')).toBe('2026-12-21')
    expect(mondayOf('2026-12-21')).toBe('2026-12-21')
    expect(mondayOf('2027-01-03')).toBe('2026-12-28')
  })
})

describe('problems', () => {
  const error = (message: string, name = 'Error', stack = '') => Object.assign(new Error(message), { name, stack })

  it('are told apart by what broke', () => {
    expect(classify('crash', error('Failed to fetch dynamically imported module: https://example.com/assets/Stats-a1.js', 'TypeError'))?.kind).toBe('code')
    expect(classify('storage', error('The quota has been exceeded.', 'QuotaExceededError'))?.kind).toBe('full')
    expect(classify('sync', new ApiError(413, 'Too many events'))).toEqual({ kind: 'sync', message: expect.stringMatching(/^413 .*Too many events/) })
    expect(classify('crash', undefined)).toEqual({ kind: 'crash', message: 'undefined' })
  })

  it('call an answer that wasn’t saved by its name, however the browser says that the phone is full', () => {
    expect(classify('save', error('The quota has been exceeded.', 'QuotaExceededError'))).toEqual({ kind: 'save', message: 'QuotaExceededError: The quota has been exceeded.' })
    expect(classify('save', error('The transaction was aborted.', 'AbortError'))?.kind).toBe('save')
    expect(classify('storage', error('The transaction was aborted.', 'AbortError'))?.kind).toBe('storage')
  })

  it('say where in the code', () => {
    const e = error('x is null', 'TypeError', 'TypeError: x is null\n at f (https://example.com/assets/index-B1c2.js:10:2345)\n at g (https://example.com/assets/other.js:1:1)')
    expect(classify('crash', e)?.message).toBe('TypeError: x is null @ index-B1c2.js:10:2345')
  })

  it('leave out what is not the app’s doing', () => {
    expect(classify('crash', error('Failed to fetch', 'TypeError'))).toBeNull()
    expect(classify('crash', error('Load failed', 'TypeError'))).toBeNull()
    expect(classify('crash', error('The operation was aborted.', 'AbortError'))).toBeNull()
    expect(classify('crash', 'Script error.')).toBeNull()
    expect(classify('sync', new TypeError('anything'))).toBeNull()
    expect(classify('sync', new ApiError(503, 'restarting'))).toBeNull()
    expect(classify('sync', new ApiError(507, 'The server is full right now.'))).toBeNull() // /admin sees that by itself
    expect(classify('sync', error('signal timed out', 'TimeoutError'))).toBeNull() // a slow connection
  })

  it('carry nothing personal', () => {
    const m = classify('crash', error('Bad value for bopha@example.com in "ជំរាបសួរ" at https://example.com/phrases/hello?from=a'))!.message
    expect(m).not.toMatch(/bopha|ជ|from=a/)
    expect(m.length).toBeLessThanOrEqual(200)
  })
})

describe('feedback', () => {
  beforeEach(() => wipeLocalData())
  afterEach(() => vi.unstubAllGlobals())
  const answer = (status: number) => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response(status === 204 ? null : '{"error":"x"}', { status }))
    vi.stubGlobal('fetch', fetch)
    return fetch
  }

  it('waits on the phone while the inbox is full, without holding anything else up', async () => {
    answer(503)
    await sendFlag({ noteId: 'app', kind: 'comment', text: 'hi' })
    await expect(flushOutbox()).resolves.toBeUndefined()
    const fetch = answer(204)
    await flushOutbox()
    await flushOutbox()
    expect(fetch).toHaveBeenCalledTimes(1)
    await write('outbox', (s) => [s.clear()])
  })
})
