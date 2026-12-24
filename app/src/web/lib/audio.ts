import { useSyncExternalStore } from 'react'
import { audioUrl, dialogueAudio, type Deck, type Dialogue } from '@shared/content'
import { createStore } from './store'
import { trouble as report } from './trouble'

/**
 * One shared <audio> element for the whole app: starting a clip stops the
 * previous one. Components subscribe with useAudio(file).
 *
 * A sequence (a dialogue's lines) plays its clips one after another on the
 * same element, with a short gap. Any other sound, stopAudio() or a new
 * sequence ends it. Components subscribe with useSequence(files).
 */

let el: HTMLAudioElement | null = null
let current: string | null = null
let isPlaying = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (cb: () => void) => (listeners.add(cb), () => void listeners.delete(cb))

/** Silence between two lines of a conversation. */
export const SEQUENCE_GAP_MS = 450

interface Sequence {
  key: string
  files: string[]
  index: number
  gapMs: number
  timer?: ReturnType<typeof setTimeout>
  done: (finished: boolean) => void
}
let seq: Sequence | null = null

/** A clip that hasn't started playing after this long counts as not loading. */
export const LOAD_WAIT_MS = 2500

/**
 * The last clip asked for, when it wouldn't load (offline and not saved, a broken file) or is taking
 * too long. A late one still plays, and that clears this. Autoplay the browser blocked is no trouble.
 */
let trouble: { file: string; retry: () => void } | null = null
let loadTimer: ReturnType<typeof setTimeout> | undefined
/** Each start gets a number: what an earlier one reports late is ignored. */
let attempt = 0

function loaded() {
  clearTimeout(loadTimer)
  trouble = null
}

function noSound(file: string) {
  clearTimeout(loadTimer)
  if (trouble?.file === file) return
  const s = seq?.files[seq.index] === file ? seq : null
  trouble = { file, retry: s ? () => void playSequence(s.files, s.key, s.gapMs) : () => void playAudio(file) }
  emit()
}

function player() {
  if (!el) {
    el = new Audio()
    el.preload = 'auto'
    el.addEventListener('playing', () => {
      loaded()
      isPlaying = true
      emit()
    })
    el.addEventListener('pause', () => {
      isPlaying = false
      emit()
      // Paused from outside (a call, the lock screen): no 'ended' will come, so the conversation stops here.
      if (seq && el!.paused && !el!.ended) endSequence(false)
    })
    el.addEventListener('ended', () => {
      isPlaying = false
      emit()
      nextInSequence()
    })
    el.addEventListener('error', () => {
      isPlaying = false
      if (current) noSound(current)
      if (navigator.onLine) report('sound', `media error ${el!.error?.code ?? '?'}`)
      emit()
      if (seq && current === seq.files[seq.index]) endSequence(false) // a line that won't load: stop there
    })
  }
  return el
}

const toUrl = (file: string) => (file.includes('/') || file.startsWith('blob:') ? file : audioUrl(file))

/** Load and start one clip. False if the browser refused (autoplay blocked, offline…). */
async function start(file: string): Promise<boolean> {
  const p = player()
  const my = ++attempt
  // After a failure the element has to load the clip afresh.
  if (current !== file || trouble) {
    p.src = toUrl(file)
    current = file
  }
  loaded() // a fresh try
  loadTimer = setTimeout(() => noSound(file), LOAD_WAIT_MS)
  p.currentTime = 0
  try {
    await p.play()
    // Safari fires no 'playing' when the clip was already playing (he tapped play again).
    if (my === attempt) {
      loaded()
      emit()
    }
    return true
  } catch (e) {
    // Autoplay blocked, stopped, or offline: stay silent; the play button still works.
    isPlaying = false
    if (my === attempt) {
      clearTimeout(loadTimer)
      const name = e instanceof Error || e instanceof DOMException ? e.name : ''
      if (name !== 'NotAllowedError' && name !== 'AbortError') noSound(file)
    }
    emit()
    return false
  }
}

function endSequence(finished: boolean) {
  const s = seq
  if (!s) return
  seq = null
  clearTimeout(s.timer)
  s.done(finished)
  emit()
}

async function playLine(s: Sequence) {
  if (!(await start(s.files[s.index])) && seq === s) endSequence(false)
}

/** The current line ended: after a short gap, the next one (or the end). */
function nextInSequence() {
  const s = seq
  if (!s || current !== s.files[s.index]) return
  if (s.index >= s.files.length - 1) return endSequence(true)
  s.timer = setTimeout(() => {
    if (seq !== s) return
    s.index++
    emit()
    void playLine(s)
  }, s.gapMs)
}

/** Play an audio file (a name under /content/audio/ or a full URL/blob URL). Ends any sequence. */
export async function playAudio(file: string): Promise<void> {
  endSequence(false)
  await start(file)
}

/**
 * Play clips one after another with `gapMs` of silence between them. `key` names the
 * sequence for useSequence (default: the files). Resolves true once the last clip
 * ends, false if anything stopped it first.
 */
export function playSequence(files: string[], key = files.join('|'), gapMs = SEQUENCE_GAP_MS): Promise<boolean> {
  endSequence(false)
  if (!files.length) return Promise.resolve(true)
  return new Promise((done) => {
    const s: Sequence = { key, files, index: 0, gapMs, done }
    seq = s
    emit()
    void playLine(s)
  })
}

/** Whether the sequence `key` is playing (including the gaps between clips). */
export const sequencePlaying = (key: string) => seq?.key === key

/** Stop everything: the current clip and any sequence. */
export function stopAudio() {
  clearTimeout(loadTimer)
  endSequence(false)
  el?.pause()
}

/** Stop a sequence if one is playing (a single clip carries on). */
export function stopSequence() {
  if (!seq) return
  clearTimeout(loadTimer)
  endSequence(false)
  el?.pause()
}

export function useAudio(file: string) {
  const playing = useSyncExternalStore(subscribe, () => isPlaying && current === file)
  return { playing, play: () => playAudio(file) }
}

/** A sequence's state: playing (also between clips) and which clip is on (null when stopped). */
export function useSequence(files: string[], key = files.join('|')) {
  const index = useSyncExternalStore(subscribe, () => (seq?.key === key ? seq.index : -1))
  return { playing: index >= 0, index: index >= 0 ? index : null, play: () => playSequence(files, key) }
}

/** Whether one of these clips is the one that won't load. */
export const wontLoad = (files: string[]) => !!trouble && files.includes(trouble.file)

/** Hook form of wontLoad: a function to try it again (its whole sequence), or null when all is well. */
export function useAudioTrouble(files: string[]): (() => void) | null {
  return useSyncExternalStore(subscribe, () => (wontLoad(files) ? trouble!.retry : null))
}

const troubleFile = () => trouble?.file ?? null

/** Any clip that won't load, and whether something is playing (components/trust/Notices). */
export function useAnyTrouble(): { file: string | null; playing: boolean } {
  const file = useSyncExternalStore(subscribe, troubleFile)
  const playing = useSyncExternalStore(subscribe, () => isPlaying)
  return { file, playing }
}

// ---------------------------------------------------------------- dialogues

/** A dialogue's sequence key: one for the normal clips, one for the slow ones. */
export const dialogueKey = (note: Dialogue, slow = false) => (slow ? `${note.id}:slow` : note.id)

/** Play a whole conversation, line by line. */
export const playDialogue = (note: Dialogue, slow = false) => playSequence(dialogueAudio(note, slow), dialogueKey(note, slow))

/** Whether this conversation is playing, at either speed. */
export const dialoguePlaying = (note: Dialogue) => sequencePlaying(dialogueKey(note)) || sequencePlaying(dialogueKey(note, true))

/** Which line of the conversation is playing (either speed), or null. */
export function useDialogueLine(note: Dialogue): number | null {
  const normal = useSequence(dialogueAudio(note), dialogueKey(note))
  const slow = useSequence(dialogueAudio(note, true), dialogueKey(note, true))
  return normal.index ?? slow.index
}

// ---------------------------------------------------------------- offline cache

/** Same name as the service worker's runtime cache for /content/audio/, so both fill one cache. */
export const AUDIO_CACHE = 'kd-audio'

const hasCacheApi = () => typeof caches !== 'undefined'
const inFlight = new Set<string>()

/** The phone had no room for a clip. Until the app starts again, or he asks for the download, no more are tried: what's left is for his answers. */
let full = false
export const roomForSounds = () => !full

/** False: the server doesn't have this clip. */
async function cacheOne(cache: Cache, url: string, signal?: AbortSignal): Promise<boolean> {
  const res = await fetch(url, { signal })
  if (res.status === 404) return false
  if (!res.ok) throw new Error(`${url}: ${res.status}`)
  await cache.put(url, res).catch((e: unknown) => {
    full ||= (e as Error | null)?.name === 'QuotaExceededError'
    throw e
  })
  return true
}

/** Warm the cache with the next cards' audio so they play instantly (and offline). Fire and forget. */
export function prefetch(files: string[]): void {
  if (!hasCacheApi()) return
  const urls = [...new Set(files.map(toUrl))].filter((u) => !inFlight.has(u))
  if (!urls.length) return
  urls.forEach((u) => inFlight.add(u))
  void (async () => {
    const cache = await caches.open(AUDIO_CACHE)
    for (const url of urls) {
      try {
        if (!full && !(await cache.match(url))) await cacheOne(cache, url)
      } catch {
        // Offline or missing: playback will just try the network later.
      } finally {
        inFlight.delete(url)
      }
    }
  })()
}

/** Every clip that something mentions, wherever it does (a phrase, the whole deck): a list of the deck's parts forgot Mix it up. */
export function clipsIn(x: unknown): string[] {
  const files = new Set<string>()
  const look = (x: unknown) => {
    if (typeof x === 'string') {
      if (x.endsWith('.mp3')) files.add(x)
    } else if (x && typeof x === 'object') Object.values(x).forEach(look)
  }
  look(x)
  return [...files]
}

/**
 * A new deck is here: recordings of people (rec-…) that it no longer has leave this phone, because somebody
 * may have taken their voice back. Computer voices stay.
 */
export async function dropOldRecordings(deck: Deck): Promise<void> {
  if (!hasCacheApi() || !(await caches.has(AUDIO_CACHE))) return
  const cache = await caches.open(AUDIO_CACHE)
  const saved = [...(await cachedPaths(cache))].filter((p) => p.includes('/rec-'))
  if (!saved.length) return
  const has = new Set(clipsIn(deck).map(audioUrl))
  await Promise.all(saved.filter((p) => !has.has(p)).map((p) => cache.delete(p)))
}

async function cachedPaths(cache: Cache): Promise<Set<string>> {
  return new Set((await cache.keys()).map((r) => new URL(r.url).pathname))
}

/** The clips that are on this phone. */
export async function savedClips(): Promise<Set<string>> {
  if (!hasCacheApi()) return new Set()
  return new Set([...(await cachedPaths(await caches.open(AUDIO_CACHE)))].map((path) => path.slice(path.lastIndexOf('/') + 1)))
}

/** The connection is gone, not just one clip. */
const FAILURES_IN_A_ROW = 20
/** On a full phone this many of the clips just saved go again (about a megabyte): his answers need room too. */
const MAKE_ROOM = 60

/**
 * The download he asked for (Settings), wherever he goes in the app meanwhile. `set`: which of the sets there
 * (lib/soundSets.ts). `running`: how many of its clips are on the phone. `problem`: how the last one ended, if not well: the phone is full, the
 * connection went ('stopped'), this browser can't, or so many clips that didn't come.
 */
export const audioDownload = createStore<{
  set: string | null
  running: { saved: number; total: number } | null
  problem: 'full' | 'stopped' | 'noCache' | number | null
}>({ set: null, running: null, problem: null })

let downloading = new AbortController()

/** What's saved stays, and the next download goes on from there. */
export const stopAudioDownload = () => downloading.abort()

/** Get those that aren't on the phone yet, 6 clips at a time. */
export async function downloadAudio(files: string[], set: string): Promise<void> {
  if (audioDownload.get().running) return
  const urls = files.map(audioUrl)
  if (!hasCacheApi()) return audioDownload.set({ set, running: null, problem: 'noCache' })
  const mine = (downloading = new AbortController())
  const { signal } = mine
  full = false
  audioDownload.set({ set, running: { saved: 0, total: urls.length }, problem: null })
  let problem: ReturnType<typeof audioDownload.get>['problem'] = null
  try {
    const cache = await caches.open(AUDIO_CACHE)
    const have = await cachedPaths(cache)
    const missing = urls.filter((u) => !have.has(u))
    let saved = urls.length - missing.length
    const fresh: string[] = []
    let failed = 0
    let inARow = 0
    let next = 0
    const tell = () => audioDownload.set({ set, running: { saved, total: urls.length }, problem: null })
    tell()
    const worker = async () => {
      while (next < missing.length && !signal.aborted) {
        const url = missing[next++]
        try {
          const here = await cacheOne(cache, url, signal)
          inARow = 0
          if (here) {
            saved++
            fresh.push(url)
            tell()
          } else failed++
        } catch (e) {
          if (signal.aborted) return
          failed++
          if (full) problem = 'full'
          else if (++inARow >= FAILURES_IN_A_ROW) problem = 'stopped'
          if (problem) mine.abort()
        }
      }
    }
    await Promise.all(Array.from({ length: 6 }, worker))
    if (problem === 'full') await Promise.all(fresh.slice(-MAKE_ROOM).map((u) => cache.delete(u)))
    else if (!signal.aborted && failed) problem = failed
  } catch (e) {
    report('sound', e)
    problem = 'stopped' // the browser won't open its cache
  }
  audioDownload.set({ set, running: null, problem })
}
