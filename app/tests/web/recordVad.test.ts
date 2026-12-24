import { describe, expect, it } from 'vitest'
import { assessTake, frameLevel, meterLevel, VAD_DEFAULTS, vadInit, vadStep, type VadState } from '@web/components/record/vad'
import { pickRecordMime } from '@web/components/record/engine'

/** Feed frames of 50 ms: [rms, count] runs. */
function run(runs: [number, number][], s: VadState = vadInit()): VadState {
  for (const [rms, n] of runs) for (let i = 0; i < n; i++) s = vadStep(s, { rms, dtMs: 50 })
  return s
}

describe('vad', () => {
  it('waits through quiet before speech: never stops on silence alone', () => {
    const s = run([[0.003, 60]]) // 3 s of room tone
    expect(s.started).toBe(false)
    expect(s.stop).toBe(false)
  })

  it('stops ~900 ms after speech ends', () => {
    let s = run([
      [0.003, 10],
      [0.1, 20], // 1 s of speech
      [0.003, 17], // 850 ms quiet
    ])
    expect(s.started).toBe(true)
    expect(s.stop).toBe(false)
    s = run([[0.003, 1]], s)
    expect(s.stop).toBe('silence')
    expect(s.speechMs).toBe(1000)
  })

  it('a pause between words shorter than the limit does not end the take', () => {
    const s = run([
      [0.003, 10],
      [0.1, 10],
      [0.003, 12], // 600 ms pause
      [0.1, 10],
    ])
    expect(s.stop).toBe(false)
    expect(s.silenceMs).toBe(0)
  })

  it('a click (one loud frame) does not count as speech', () => {
    const s = run([
      [0.003, 10],
      [0.2, 1],
      [0.003, 30],
    ])
    expect(s.started).toBe(false)
    expect(s.stop).toBe(false)
  })

  it('adapts to a noisy room: speech must stand out from the fan', () => {
    const s = run([
      [0.03, 40], // fan
      [0.06, 10], // barely above it: not speech
    ])
    expect(s.started).toBe(false)
    const t = run([[0.2, 10], [0.03, 19]], s)
    expect(t.stop).toBe('silence')
  })

  it('someone who starts talking at once is not taken for the room', () => {
    // Speech from the very first frame (a practised recorder, Android's live stream).
    const s = run([
      [0.1, 20],
      [0.003, 18],
    ])
    expect(s.floor).toBeLessThanOrEqual(VAD_DEFAULTS.maxFloor)
    expect(s.started).toBe(true)
    expect(s.stop).toBe('silence')
    expect(s.speechMs).toBe(1000)
  })

  it('scattered noise before speaking does not start the take (needs an unbroken run)', () => {
    // A door, a breath, a moto: single loud frames adding up to well over 150 ms.
    const runs: [number, number][] = [[0.003, 10]]
    for (let i = 0; i < 6; i++) runs.push([0.1, 1], [0.003, 3])
    runs.push([0.003, 30]) // a long pause to read the line
    const s = run(runs)
    expect(s.speechMs).toBeGreaterThanOrEqual(300)
    expect(s.started).toBe(false)
    expect(s.stop).toBe(false)
  })

  it('stops at the time limit whatever happens', () => {
    const s = run([[0.1, VAD_DEFAULTS.maxMs / 50]])
    expect(s.stop).toBe('max')
  })

  it('keeps the final state once stopped', () => {
    const s = run([[0.1, 300]])
    expect(vadStep(s, { rms: 0.5, dtMs: 50 })).toBe(s)
  })
})

describe('assessTake', () => {
  const base = { started: true, speechMs: 1200, maxRms: 0.2, clippedFrames: 0 }
  it('is happy with a normal take', () => expect(assessTake(base)).toEqual([]))
  it('warns: nothing heard, quiet, clipped, short', () => {
    expect(assessTake({ ...base, started: false, maxRms: 0.005, speechMs: 0 })).toEqual(['none'])
    expect(assessTake({ ...base, maxRms: 0.025 })).toEqual(['quiet'])
    expect(assessTake({ ...base, clippedFrames: 5 })).toEqual(['clipped'])
    expect(assessTake({ ...base, speechMs: 200 })).toEqual(['short'])
  })
  it('a one-syllable word may be short without a warning', () => {
    expect(assessTake({ ...base, speechMs: 200 }, 2)).toEqual([])
    expect(assessTake({ ...base, speechMs: 120 }, 2)).toEqual(['short'])
    expect(assessTake({ ...base, speechMs: 250 }, 40)).toEqual(['short'])
  })
  it('cut off by the time limit while still talking', () => {
    expect(assessTake({ ...base, stop: 'max', silenceMs: 0 })).toEqual(['cut'])
    expect(assessTake({ ...base, stop: 'max', silenceMs: 600 })).toEqual([])
    expect(assessTake({ ...base, stop: 'silence', silenceMs: 900 })).toEqual([])
  })
})

describe('levels', () => {
  it('frameLevel gives rms and peak', () => {
    const l = frameLevel([0.5, -0.5, 0.5, -1])
    expect(l.peak).toBe(1)
    expect(l.rms).toBeCloseTo(Math.sqrt((0.25 * 3 + 1) / 4))
    expect(frameLevel([])).toEqual({ rms: 0, peak: 0 })
  })
  it('meterLevel maps -50..0 dB onto 0..1', () => {
    expect(meterLevel(0)).toBe(0)
    expect(meterLevel(1)).toBe(1)
    expect(meterLevel(0.1)).toBeCloseTo(0.6)
  })
})

describe('pickRecordMime', () => {
  it('takes the first format the browser can both record and play', () => {
    const chrome = (m: string) => m.startsWith('audio/webm')
    expect(pickRecordMime(chrome, () => true)).toBe('audio/webm;codecs=opus')
    // Safari that records webm but can't play it back: mp4.
    const safari = (m: string) => m === 'audio/mp4' || m.startsWith('audio/webm')
    expect(pickRecordMime(safari, (m) => m === 'audio/mp4')).toBe('audio/mp4')
    expect(pickRecordMime(() => false, () => true)).toBeUndefined()
  })
})
