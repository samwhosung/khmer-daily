// Record mode: what a native speaker records, in order (pure; tests/web/recordQueue.test.ts).
//
// One recording per text (normKey), reused everywhere that text is spoken: a word recorded
// for the Sounds guide is also that one-word phrase and that lexicon entry. So the queue
// visits each text once, in the order where a real voice helps the learner most:
//   1 sounds   the Sounds guide's minimal-pair words, then its example words
//   2 phrases  phrases in study order, each followed by its reply
//   3 talk     dialogue lines in study order
//   4 words    the remaining lexicon, in order of first use, then the rest
//   5 adult    bedroom talk and swearing (Note.adult) and their words: only for a link that asks
//              for them, so nobody runs into one by surprise
import { normKey, type RecordingStatus, type RecordVoice } from '@shared/api'
import { isDialogue, type Deck, type Note } from '@shared/content'
import { withoutAdult } from './adult'

export { normKey }

export type RecordBatch = 'sounds' | 'phrases' | 'talk' | 'words' | 'adult'
export const RECORD_BATCHES: readonly RecordBatch[] = ['sounds', 'phrases', 'talk', 'words', 'adult']

export interface RecordItem {
  /** normKey(km): the recording's identity on the server. */
  key: string
  km: string
  /** Romanization (for the admin page; the recorder reads the script). */
  r: string
  /** English meaning. */
  meaning: string
  batch: RecordBatch
  /** Short context in English: who says it / which conversation. May be empty. */
  cue?: string
  /** The Khmer this answers (a reply): shown so the recorder gets the tone right. */
  answers?: string
  /** A minimal-pair word: the word it must sound different from. */
  pairWith?: string
  /** Ends with a question mark: read it as a question. */
  question: boolean
}

const KHMER = /[ក-៿᧠-᧿]/
export const isQuestion = (km: string) => /[?？]\s*$/.test(km)

/**
 * Every text to record, in batch order, each once. With `voice`, only texts the app plays in
 * that voice (deck/build.py looks recordings up by voice and text): his own lines, his replies
 * and his dialogue lines are male-only, so a woman isn't asked for them; a line someone else says
 * is only that speaker's. Words and the Sounds guide are played in both voices.
 *
 * `adult`: whether this recorder is asked for the adult batch at all.
 */
export function buildRecordQueue(full: Deck, voice?: RecordVoice, adult = false): RecordItem[] {
  const deck = withoutAdult(full)
  const items: RecordItem[] = []
  const seen = new Set<string>()
  const add = (
    batch: RecordBatch,
    km: string | undefined,
    r: string,
    meaning: string,
    extra: Partial<RecordItem> = {},
    voices?: readonly RecordVoice[],
  ) => {
    if (!km) return
    // Not played in this recorder's voice here: leave it for a later batch that may need it.
    if (voice && voices && !voices.includes(voice)) return
    const text = km.trim()
    const key = normKey(text)
    if (!key || seen.has(key) || !KHMER.test(text)) return
    seen.add(key)
    const item: RecordItem = { key, km: text, r, meaning, batch, question: isQuestion(text) }
    for (const [k, v] of Object.entries(extra)) if (v) (item as unknown as Record<string, unknown>)[k] = v
    items.push(item)
  }
  const lex = (km: string) => full.lexicon[km]
  /** A phrase, then its answer (said in the same breath, it sounds natural). */
  const addPhrase = (batch: RecordBatch, n: Note) => {
    add(batch, n.km, n.r, n.en, { cue: n.ctx }, noteVoices(n))
    if (n.reply) add(batch, n.reply.km, n.reply.r, n.reply.en, { answers: n.km }, [n.reply.by === 'them' ? 'f' : 'm'])
  }
  /** A dialogue: each line in its speaker's voice. */
  const addLines = (batch: RecordBatch, d: Note) => {
    for (const l of d.lines ?? []) add(batch, l.km, l.r, l.en, { cue: [d.en, l.who].filter(Boolean).join(' · ') }, [l.spk])
  }
  const addWords = (batch: RecordBatch, words: readonly string[]) => {
    for (const km of words) {
      const w = lex(km)
      if (w) add(batch, km, w.r, w.g)
    }
  }

  // 1 sounds: both words of every pair first (hearing the difference is the point), then examples.
  const guides = deck.sounds ?? []
  for (const g of guides)
    for (const p of g.pairs) {
      add('sounds', p.a.km, p.a.r, p.a.g, { pairWith: p.b.km })
      add('sounds', p.b.km, p.b.r, p.b.g, { pairWith: p.a.km })
    }
  for (const g of guides)
    for (const km of g.examples) {
      const w = lex(km)
      add('sounds', km, w?.r ?? '', w?.g ?? '')
    }

  const sorted = [...deck.notes].sort((a, b) => a.pos - b.pos)
  const phrases = sorted.filter((n) => !isDialogue(n))
  const dialogues = sorted.filter(isDialogue)

  // 2 phrases, 3 talk
  for (const n of phrases) addPhrase('phrases', n)
  for (const d of dialogues) addLines('talk', d)

  // 4 words: first use in study order (a phrase's words, its reply's), then the rest of the lexicon.
  addWords('words', [...phrases.flatMap(wordsOf), ...Object.keys(deck.lexicon)])

  // 5 adult: the phrases, then the words nothing else uses.
  if (adult) {
    const notes = full.notes.filter((n) => n.adult).sort((a, b) => a.pos - b.pos)
    for (const n of notes) isDialogue(n) ? addLines('adult', n) : addPhrase('adult', n)
    addWords('adult', notes.flatMap(wordsOf))
  }
  return items
}

const wordsOf = (n: Note) => [...n.words.map((w) => w.km), ...(n.reply?.words ?? []).map((w) => w.km)]

/**
 * The voices a phrase is played in. Hearing it is a woman's voice unless it's his own line, which
 * the build gives the male voice on both sides (one file); saying it is always the male model.
 */
function noteVoices(n: Note): RecordVoice[] {
  if (!n.dir.includes('S')) return [n.spk]
  return n.dir === 'S' || n.audio === n.sayAudio ? ['m'] : ['f', 'm']
}

export const itemsOf = (items: readonly RecordItem[], batch: RecordBatch) => items.filter((i) => i.batch === batch)

export type StatusMap = Record<string, { status: RecordingStatus | 'error'; reason?: string } | undefined>

/** Done for the recorder's purposes: recorded or skipped. A rejected clip needs recording again. */
export const isDone = (map: StatusMap, key: string) => {
  const s = map[key]?.status
  return s === 'ok' || s === 'skipped'
}

export interface BatchProgress {
  total: number
  ok: number
  skipped: number
  /** ok + skipped */
  done: number
}

export function batchProgress(items: readonly RecordItem[], map: StatusMap): Record<RecordBatch, BatchProgress> {
  const out = Object.fromEntries(RECORD_BATCHES.map((b) => [b, { total: 0, ok: 0, skipped: 0, done: 0 }])) as Record<RecordBatch, BatchProgress>
  for (const i of items) {
    const p = out[i.batch]
    p.total++
    const s = map[i.key]?.status
    if (s === 'ok') p.ok++
    else if (s === 'skipped') p.skipped++
  }
  for (const p of Object.values(out)) p.done = p.ok + p.skipped
  return out
}

/**
 * Where to pick up: the first item without a status, in batch order. `batch` limits it to one
 * batch. Null when everything (in that batch) is done.
 */
export function resumePoint(items: readonly RecordItem[], map: StatusMap, batch?: RecordBatch): { batch: RecordBatch; index: number } | null {
  for (const b of batch ? [batch] : RECORD_BATCHES) {
    const list = itemsOf(items, b)
    const index = list.findIndex((i) => !isDone(map, i.key))
    if (index >= 0) return { batch: b, index }
  }
  return null
}

/**
 * After keeping or skipping item `from` of a batch list: the next item still to do after it,
 * else the first one before it (one went back to redo something), else null (batch finished).
 */
export function nextTodo(list: readonly RecordItem[], map: StatusMap, from: number): number | null {
  for (let i = from + 1; i < list.length; i++) if (!isDone(map, list[i].key)) return i
  for (let i = 0; i < Math.min(from, list.length); i++) if (!isDone(map, list[i].key)) return i
  return null
}
