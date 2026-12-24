// Checking phrases (/help, and "Check phrases" on a recorder's link): what a Khmer speaker says about the
// decks' texts. Shared by the pages, the server and /admin.
import { normKey } from './api'
import type { Course } from './content'

/** Right as it is · they'd say it differently · can't tell (not asked again, but it doesn't count as checked). */
export const VERDICTS = ['ok', 'change', 'unsure'] as const
export type Verdict = (typeof VERDICTS)[number]

/** One tap for what is wrong with a phrase. */
export const REASONS = ['said', 'meaning', 'formal', 'rude', 'spelling'] as const
export type Reason = (typeof REASONS)[number]
/** Why they answered so: a reason goes with `change`; `all` with `ok` (ours is fine, and so are the other ways). */
export const WHYS = ['all', ...REASONS] as const
export type Why = (typeof WHYS)[number]

export const CHECK_LIMITS = { maxText: 1000, maxAsk: 1000, maxComment: 500 } as const
/** A phrase's id, or `q-<hash>` (`en-q-…`) for a question about a text that isn't a phrase. */
export const CHECK_NOTE_ID = /^[a-z0-9][a-z0-9-]{0,99}$/

/**
 * 32-bit FNV-1a of the Khmer, the English and our question about them: a change in any makes it another text,
 * not checked yet. So a question is asked even where somebody has already called the phrase itself right.
 * deck/tools/checked.py has the same (text_hash).
 */
export function textHash(km: string, en: string, ask = ''): string {
  let h = 0x811c9dc5
  for (const b of new TextEncoder().encode([km, en, ...(ask ? [ask] : [])].map(normKey).join('|'))) h = Math.imul(h ^ b, 0x01000193)
  return (h >>> 0).toString(16).padStart(8, '0')
}

/** One text to check, whoever checks it. */
export const checkKey = (noteId: string, hash: string) => `${noteId}#${hash}`

export type CheckLine = { km: string; en: string; audio?: string; who?: string }
/** What there is to check: the phrase and its answer (unless that is a phrase of its own), or a conversation's lines. */
export function checkLines(note: CheckLine & { reply?: CheckLine & { noteId?: string }; lines?: CheckLine[] }): CheckLine[] {
  if (note.lines?.length) return note.lines
  return note.reply && !note.reply.noteId ? [note, note.reply] : [note]
}

// ---------------------------------------------------------------- who is asked (decisions/0022)
// Two kinds of helpers: those we know (somebody made or upgraded their link) and open ones (anybody on /help).

/** The answers about one text, "not sure" left out. */
export interface Tally {
  known: { ok: number; change: number }
  open: { ok: number; change: number }
}
/** So many open helpers settle a text if they agree, and no more of them are asked. deck/tools/checked.py: OPEN_ENOUGH. */
export const OPEN_ENOUGH = 3

/**
 * Whether one more person should be asked about a text. No more once a helper we know says Right and nobody
 * objects, two of them agree, three of them have answered, or three open ones say Right and nobody objects. An open
 * helper isn't asked once three others were; if one of those objected, it's for somebody we know.
 */
export function askAgain({ known, open }: Tally, askKnown: boolean): boolean {
  if (known.ok >= 2 || known.change >= 2 || known.ok + known.change >= 3) return false
  if (!known.change && !open.change && (known.ok || open.ok >= OPEN_ENOUGH)) return false
  return askKnown || open.ok + open.change < OPEN_ENOUGH
}

/** What an open helper wrote may be shown to another one: Khmer, short, no address and no long number in it. */
export const showable = (theirs: string) =>
  theirs.length <= 200 && /[ក-៿]/.test(theirs) && !/https?:|www\.|@|[a-z0-9-]\.[a-z]{2,}/i.test(theirs) && !/[\d០-៩](?:[ .()-]{0,2}[\d០-៩]){6,}/.test(theirs)

/** deck/questions.yaml: about a phrase, or with a text of its own. */
export interface CheckQuestion {
  /** The question or the situation, in English. It is what makes two questions two (textHash). */
  ask: string
  /** The same in Khmer: what they read. Missing in files from before December 24, 2026. */
  askKm?: string
  /** Other ways to say it: they tap the one they'd say, ours or another. */
  or?: string[]
  id?: string
  km?: string
  en?: string
  /** For a text of its own: English Daily's. */
  course?: 'en'
}

/** content/questions.json: our questions, and other ways to say phrases without one (deck/ways.yaml), by note id. */
export interface Asked {
  questions: CheckQuestion[]
  ways: Record<string, string[]>
  /** Khmer Daily's context lines in Khmer, by the English one (deck/situations.tsv). Missing in older files. */
  when?: Record<string, string>
}
/** The file as it is, or as it was: a plain list of questions. */
export function readAsked(json: unknown): Asked {
  if (Array.isArray(json)) return { questions: json as CheckQuestion[], ways: {}, when: {} }
  const { questions = [], ways = {}, when = {} } = (json ?? {}) as Partial<Asked>
  return { questions, ways, when }
}

/** GET /api/rec/:token/checks */
export interface CheckState {
  questions: CheckQuestion[]
  /** Missing from older servers. */
  ways?: Asked['ways']
  when?: Asked['when']
  /** By checkKey: this person's answers. */
  mine: Record<string, { verdict: Verdict; at: number }>
  /** The checkKeys nobody has to be asked about any more. An answer to a question counts for its phrase too. */
  checked: string[]
  /** By checkKey: how somebody else would say a text that isn't settled. Missing from older servers. */
  said?: Record<string, string[]>
}

/** POST /api/rec/:token/check: one answer. A later one about the same text replaces it. */
export interface CheckInput {
  noteId: string
  /** Exactly what was on screen, one line each. */
  km: string
  en: string
  /** Our question, if one was asked with it. */
  ask?: string
  verdict: Verdict
  why?: Why
  /** The whole text as they'd have it: another way they tapped, or what they wrote. */
  theirs?: string
  comment?: string
}

/** How many phrases Khmer speakers have confirmed, as [checked, all]: the emergency phrases, the first 300, everything. */
export interface CheckCounts {
  emergency?: [number, number]
  first: [number, number]
  all: [number, number]
}

/** GET /api/help: what /help and /about show. Empty before the first build that counts. */
export interface HelpInfo {
  counts: Partial<Record<Course, CheckCounts>>
  /** deck/thanks.txt */
  thanks: string[]
}

/** GET /api/admin/helpers: who checks on /help, the busiest of those who can still be asked. */
export interface AdminHelpers {
  people: number
  answers: number
  list: { id: string; thanks: string | null; checks: { ok: number; change: number; unsure: number; lastAt: number | null } }[]
}

/** GET /api/admin/checks: whoever would say it differently, not dealt with yet, newest first. */
export interface AdminCheck {
  id: number
  /** On /help: the name they typed for the thank-you list, or empty. */
  recorderName: string
  /** Somebody on /help, whom nobody knows. */
  open: boolean
  noteId: string
  km: string
  en: string
  ask: string | null
  why: Why | null
  theirs: string | null
  comment: string | null
  /** How many said Right to the same text, and how many of those that the other ways are fine too. */
  right: number
  all: number
  updatedAt: number
}
