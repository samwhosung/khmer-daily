// Record mode: when has the speaker finished? A small energy-based voice activity detector over
// RMS frames (pure; tests/web/recordVad.test.ts). The engine feeds it one frame every ~50 ms
// from an AnalyserNode; it says when speech started and when ~900 ms of quiet followed it.

export interface VadOptions {
  /** Quiet after speech that ends the take. */
  silenceMs: number
  /** Unbroken speech needed before quiet can end the take (a cough, click or passing moto doesn't count). */
  minSpeechMs: number
  /** The take stops here whatever happens. */
  maxMs: number
  /** RMS below which nothing counts as speech, however quiet the room. */
  minLevel: number
  /** Speech must be this many times the room's noise floor. */
  ratio: number
  /**
   * The first frames measure the room: a steady fan sets the floor instead of counting as
   * speech. Someone who starts talking at once mustn't become "the room", so the quietest
   * frame counts (not the mean) and the result is capped at `maxFloor`.
   */
  calibrateMs: number
  /** The calibrated floor never goes above this (room noise, not a voice). */
  maxFloor: number
}

export const VAD_DEFAULTS: VadOptions = {
  silenceMs: 900,
  minSpeechMs: 150,
  // Just under the server's 15 s (RECORD_LIMITS.maxMs), leaving room for the stop to land.
  maxMs: 14_500,
  minLevel: 0.012,
  ratio: 3,
  calibrateMs: 250,
  maxFloor: 0.012,
}

export interface VadState {
  elapsedMs: number
  /** Total time above the speech threshold. */
  speechMs: number
  /** The current unbroken run of speech frames. */
  runMs: number
  /** Speech has been heard (minSpeechMs of it in one run). */
  started: boolean
  /** Quiet since the last speech frame. */
  silenceMs: number
  /** Running estimate of the room's noise RMS. */
  floor: number
  /** Loudest frame RMS. */
  maxRms: number
  /** Loudest sample. */
  peak: number
  /** Frames whose peak hit the ceiling. */
  clippedFrames: number
  stop: false | 'silence' | 'max'
}

export function vadInit(): VadState {
  return { elapsedMs: 0, speechMs: 0, runMs: 0, started: false, silenceMs: 0, floor: 0.004, maxRms: 0, peak: 0, clippedFrames: 0, stop: false }
}

export const speechThreshold = (s: VadState, o: VadOptions = VAD_DEFAULTS) => Math.max(o.minLevel, s.floor * o.ratio)

/** Feed one frame: its RMS, peak (0..1) and length. Returns the new state. */
export function vadStep(s: VadState, frame: { rms: number; peak?: number; dtMs: number }, o: VadOptions = VAD_DEFAULTS): VadState {
  if (s.stop) return s
  const n = { ...s }
  const { rms, dtMs } = frame
  const peak = frame.peak ?? rms
  n.elapsedMs += dtMs
  n.maxRms = Math.max(n.maxRms, rms)
  n.peak = Math.max(n.peak, peak)
  if (peak >= 0.985) n.clippedFrames++

  if (s.elapsedMs < o.calibrateMs) {
    // The quietest calibration frame (the first one replaces the default), capped: a voice
    // from the first frame can't set the floor above room noise.
    const quietest = s.elapsedMs === 0 ? rms : Math.min(s.floor, rms)
    n.floor = Math.min(o.maxFloor, Math.max(0.0005, quietest))
    // Someone who starts at once still counts: loud frames here already add to the speech.
    if (rms > speechThreshold(n, o)) {
      n.speechMs += dtMs
      n.runMs += dtMs
      if (n.runMs >= o.minSpeechMs) n.started = true
    } else n.runMs = 0
    if (n.elapsedMs >= o.maxMs) n.stop = 'max'
    return n
  }

  const on = rms > speechThreshold(s, o)
  // Hysteresis: once talking, a dip to 60% of the threshold still counts as the voice (soft consonants, breaths mid-phrase).
  const voiced = on || (s.started && s.silenceMs === 0 && rms > speechThreshold(s, o) * 0.6)
  if (voiced) {
    n.speechMs += dtMs
    n.runMs += dtMs
    n.silenceMs = 0
    if (n.runMs >= o.minSpeechMs) n.started = true
  } else {
    n.runMs = 0
    // The floor follows quiet frames: down fast, up slowly (so speech doesn't drag it up).
    n.floor = rms < s.floor ? s.floor * 0.7 + rms * 0.3 : s.floor * 0.97 + rms * 0.03
    n.floor = Math.max(0.0005, n.floor)
    if (n.started) n.silenceMs += dtMs
  }
  if (n.started && n.silenceMs >= o.silenceMs) n.stop = 'silence'
  else if (n.elapsedMs >= o.maxMs) n.stop = 'max'
  return n
}

export type TakeWarning = 'none' | 'cut' | 'quiet' | 'clipped' | 'short'

/** Warnings that make a take not worth keeping: record it again. */
export const BLOCKING_WARNINGS: readonly TakeWarning[] = ['none', 'cut']

/** Voiced time below which a take may be missing words: ~30 ms a character, 150..300 ms. */
export const shortBelowMs = (chars: number) => Math.min(300, Math.max(150, 30 * chars))

/**
 * What to tell the speaker about a finished take, worst first. Empty: it sounds fine.
 * `chars` is the text's length (a one-syllable word is naturally short).
 */
export function assessTake(
  s: Pick<VadState, 'started' | 'speechMs' | 'maxRms' | 'clippedFrames'> & Partial<Pick<VadState, 'stop' | 'silenceMs'>>,
  chars = 12,
): TakeWarning[] {
  if (!s.started && s.maxRms < 0.02) return ['none']
  const w: TakeWarning[] = []
  // Stopped by the time limit while still talking: the end is missing.
  if (s.stop === 'max' && (!s.started || (s.silenceMs ?? 0) < 300)) w.push('cut')
  if (s.maxRms < 0.035) w.push('quiet')
  if (s.clippedFrames >= 3) w.push('clipped')
  if (s.speechMs < shortBelowMs(chars)) w.push('short')
  return w
}

/** RMS and peak of one block of samples (-1..1). */
export function frameLevel(samples: ArrayLike<number>): { rms: number; peak: number } {
  let sum = 0
  let peak = 0
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i]
    sum += v * v
    const a = v < 0 ? -v : v
    if (a > peak) peak = a
  }
  return { rms: samples.length ? Math.sqrt(sum / samples.length) : 0, peak }
}

/** RMS to a 0..1 meter value (log scale, -60 dB .. 0 dB), for the level ring. */
export const meterLevel = (rms: number) => Math.max(0, Math.min(1, 1 + (20 * Math.log10(Math.max(rms, 1e-6))) / 50))
