import { describe, expect, it } from 'vitest'
import { trimSilence, wav } from '@web/lib/joinClips'

/** `n` loud samples with silence before and after. */
const clip = (before: number, n: number, after: number) => Float32Array.from({ length: before + n + after }, (_, i) => (i >= before && i < before + n ? 0.5 : 0.001))

describe('joining word clips', () => {
  it('cuts the silence around a word, keeping a little', () => {
    const word = trimSilence(clip(6000, 5000, 25_000))
    expect(word.length).toBe(5000 + 2 * 480)
    expect(word[480]).toBe(0.5)
    expect(trimSilence(clip(10, 100, 10)).length).toBe(120)
    expect(trimSilence(new Float32Array(500)).length).toBeLessThanOrEqual(480)
  })

  it('writes the words one after another, with the gap only between them', () => {
    const words = [clip(0, 100, 0), clip(0, 200, 0)]
    const close = new DataView(wav(words, 0))
    expect(close.byteLength).toBe(44 + 300 * 2)
    expect(close.getUint32(40, true)).toBe(600)
    expect(close.getInt16(44 + 2 * 299, true)).toBeGreaterThan(16_000)
    const slow = new DataView(wav(words, 0.35))
    expect(slow.byteLength).toBe(44 + (300 + 8400) * 2)
    expect(slow.getInt16(44 + 2 * 150, true)).toBe(0)
    expect(slow.getInt16(44 + 2 * (100 + 8400), true)).toBeGreaterThan(16_000)
  })
})
