// Several word clips as one: each has a quarter second of silence before the word and over a second
// after it, so playing them in turn sounds like a list. Here the silence goes and the words join up.
import { audioUrl } from '@shared/content'

const RATE = 24_000 // the clips' own
/** Quieter than this is silence. */
const SILENCE = 0.01
/** Kept around each word so soft beginnings and ends aren't cut off. */
const MARGIN = Math.round(0.02 * RATE)

/** The word in a clip, without the silence around it. */
export function trimSilence(samples: Float32Array): Float32Array {
  let from = 0
  let to = samples.length
  while (from < to && Math.abs(samples[from]) < SILENCE) from++
  while (to > from && Math.abs(samples[to - 1]) < SILENCE) to--
  return samples.subarray(Math.max(0, from - MARGIN), Math.min(samples.length, to + MARGIN))
}

/** Words one after another with `gap` seconds between them, as a 16-bit mono WAV. */
export function wav(words: Float32Array[], gap: number): ArrayBuffer {
  const space = Math.round(gap * RATE)
  const length = words.reduce((n, w) => n + w.length, 0) + space * Math.max(0, words.length - 1)
  const out = new DataView(new ArrayBuffer(44 + length * 2))
  const text = (at: number, s: string) => [...s].forEach((ch, i) => out.setUint8(at + i, ch.charCodeAt(0)))
  text(0, 'RIFF')
  out.setUint32(4, 36 + length * 2, true)
  text(8, 'WAVEfmt ')
  out.setUint32(16, 16, true)
  out.setUint16(20, 1, true) // PCM
  out.setUint16(22, 1, true) // mono
  out.setUint32(24, RATE, true)
  out.setUint32(28, RATE * 2, true)
  out.setUint16(32, 2, true)
  out.setUint16(34, 16, true)
  text(36, 'data')
  out.setUint32(40, length * 2, true)
  let at = 44
  for (const word of words) {
    for (const s of word) {
      out.setInt16(at, Math.max(-1, Math.min(1, s)) * 0x7fff, true)
      at += 2
    }
    at += space * 2
  }
  return out.buffer
}

/** Between slow words. */
const SLOW_GAP = 0.35

/**
 * The clips joined into one, and a slow version with a pause after each word, as blob URLs (revoke
 * them when done). Rejects if a clip can't be loaded (offline and not downloaded).
 */
export async function joinClips(files: string[]): Promise<{ audio: string; slow: string }> {
  const decoder = new OfflineAudioContext(1, 1, RATE)
  const words = await Promise.all(
    files.map(async (file) => {
      const res = await fetch(audioUrl(file))
      if (!res.ok) throw new Error(`${file}: ${res.status}`)
      return trimSilence((await decoder.decodeAudioData(await res.arrayBuffer())).getChannelData(0))
    }),
  )
  const url = (gap: number) => URL.createObjectURL(new Blob([wav(words, gap)], { type: 'audio/wav' }))
  return { audio: url(0), slow: url(SLOW_GAP) }
}
