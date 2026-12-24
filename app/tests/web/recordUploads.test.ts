import { describe, expect, it } from 'vitest'
import { backoffMs, classifyFailure, pickNext, type PendingUpload } from '@web/components/record/uploads'
import { uploadMime } from '@web/lib/recordApi'

const p = (id: string, at: number, nextAt: number): PendingUpload => ({
  id,
  token: 't',
  key: id,
  km: id,
  kind: 'clip',
  ver: 'v',
  at,
  tries: 0,
  nextAt,
})

describe('upload queue', () => {
  it('classifies failures: retry, give up, or the link is gone', () => {
    expect(classifyFailure(0)).toBe('retry') // offline
    expect(classifyFailure(429)).toBe('retry')
    expect(classifyFailure(503)).toBe('retry')
    expect(classifyFailure(507)).toBe('retry')
    expect(classifyFailure(404)).toBe('revoked')
    // Never 'drop': audio is never deleted on a failure.
    expect(classifyFailure(400)).toBe('hold')
    expect(classifyFailure(413)).toBe('hold')
    expect(classifyFailure(403)).toBe('retry') // origin/config problem, not the take's
    expect(classifyFailure(415)).toBe('retry')
  })

  it('backs off exponentially with jitter, capped', () => {
    expect(backoffMs(1, () => 0.5)).toBe(2000)
    expect(backoffMs(2, () => 0.5)).toBe(4000)
    expect(backoffMs(4, () => 0.5)).toBe(16000)
    expect(backoffMs(30, () => 0.5)).toBe(120_000)
    expect(backoffMs(1, () => 0)).toBe(1600)
    expect(backoffMs(1, () => 1)).toBe(2400)
  })

  it('sends the oldest due item first, or says how long to wait', () => {
    expect(pickNext([], 1000)).toBeNull()
    const items = [p('b', 20, 0), p('a', 10, 0), p('c', 5, 5000)]
    expect(pickNext(items, 1000)).toEqual({ item: items[1] })
    expect(pickNext([p('c', 5, 5000), p('d', 6, 3000)], 1000)).toEqual({ waitMs: 2000 })
    // Held (refused) takes stay on the phone but out of the loop.
    expect(pickNext([{ ...p('h', 1, 0), held: true }], 1000)).toBeNull()
    expect(pickNext([{ ...p('h', 1, 0), held: true }, p('e', 9, 0)], 1000)).toEqual({ item: expect.objectContaining({ id: 'e' }) })
  })

  it('stores the base type from the whitelist', () => {
    expect(uploadMime('audio/webm;codecs=opus')).toBe('audio/webm')
    expect(uploadMime('audio/mp4; codecs="mp4a.40.2"')).toBe('audio/mp4')
    expect(uploadMime('video/mp4')).toBe('audio/mp4')
    expect(uploadMime('audio/x-m4a')).toBe('audio/mp4')
    expect(uploadMime('audio/flac')).toBeNull()
  })
})
