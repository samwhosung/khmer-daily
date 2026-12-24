// API contract shared by client and server. See ARCHITECTURE.md.
import type { CardKind, Course } from './content'

export type Rating = 1 | 2 | 3 | 4 // Again, Hard, Good, Easy (= ts-fsrs Rating values)
/**
 * `save` / `unsave` star a phrase in the phrasebook (lib/saved.ts). They sit on one of its cards but say
 * nothing about learning: replay, streaks, stats and reports skip them.
 */
export type EventKind = 'review' | 'suspend' | 'unsuspend' | 'bury' | 'forget' | 'prioritize' | 'save' | 'unsave'

/**
 * What the server accepts as an event kind: today's kinds and any kind a newer client may add.
 * Old clients ignore kinds they don't know (replay skips them), so a rolled-back server must
 * still store them rather than reject the whole sync.
 */
export const EVENT_KIND_PATTERN = /^[a-z][a-z-]{1,23}$/

export interface StudyEvent {
  /** uuid v4 generated on the device; idempotency key. */
  id: string
  cardId: string
  kind: EventKind
  rating?: Rating
  /** ms epoch */
  at: number
  durationMs?: number
  deviceId: string
}

export interface Settings {
  newPerDay: number
  maxReviewsPerDay: number
  /** Play audio automatically when a card appears. */
  autoplay: boolean
  /** Show romanization on the listen card's front (otherwise behind "show spelling"). */
  showRomanizationOnListen: boolean
  /** FSRS request_retention, 0.8–0.95. */
  desiredRetention: number
  /** Local hour at which a new study day begins. */
  dayStartsAtHour: number
  theme: 'system' | 'light' | 'dark'
  /** Show Khmer script on card backs. */
  showKhmerScript: boolean
  /** Send anonymous daily totals (lib/report.ts): no account, device id, cookie or IP kept. */
  shareStats: boolean
  /** Starting level per course ('km' = Khmer). 0 / missing = from the beginning (Deck.levels), 9 = only the say side (SAY_LEVEL). */
  levels: Record<string, number>
  /**
   * New practice cards a day (reply, scene, turn: decisions/0009), on top of new phrases. 0 = off.
   * Optional: settings saved by an older app lack it (the default fills in).
   */
  practicePerDay?: number
  /**
   * Minutes a day (decisions/0019, lib/minutes.ts): reviews come first and new cards fill what's left. 0 or
   * missing: a fixed number, newPerDay new cards every day. Has no default here: a new person starts with
   * NEW_PERSON, whoever already has answers keeps his number.
   */
  minutesPerDay?: number
  /**
   * Who speaks: Khmer Daily has a deck for a man and one for a woman (decisions/0016). Missing: he was never
   * asked (anyone from before the question), and gets the man's as always. Khmer Daily only.
   */
  learner?: 'man' | 'woman'
  /**
   * The topics he picked (Deck.topics, decisions/0017): their phrases come sooner, the other topics' last.
   * Missing: never asked, so the order stays the deck's own.
   */
  topics?: string[]
  /**
   * Bedroom talk and strong swearing (Note.adult). Off = those phrases are nowhere in the app
   * (lib/adult.ts). Has no default here: a new person starts with off, someone who already has
   * answers with on, and the choice is written down the first time it's known. Khmer Daily only.
   */
  adult?: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  newPerDay: 15,
  maxReviewsPerDay: 200,
  autoplay: true,
  showRomanizationOnListen: false,
  desiredRetention: 0.9,
  dayStartsAtHour: 4,
  theme: 'system',
  showKhmerScript: true,
  shareStats: true,
  levels: {},
  practicePerDay: 5,
}

/**
 * How a new person starts, written down on the first open (lib/settleMinutes.ts). The defaults above stay as
 * they are: people from before have stored only what they changed. The 5 new cards count only with minutes off.
 */
export const NEW_PERSON = { minutesPerDay: 10, newPerDay: 5, practicePerDay: 2 }

export interface VersionedSettings {
  value: Settings
  /** ms epoch; last write wins */
  updatedAt: number
}

export interface SyncRequest {
  /** Last cursor the client has (0 on first sync). */
  since: number
  /**
   * The id of the event at `since`. If the server has another one there, an older backup was put back: it
   * takes nothing and answers cursor 0, and the client starts over. Absent from older apps; older servers ignore it.
   */
  last?: string
  events: StudyEvent[]
  settings?: VersionedSettings
  /** Whose answers these are (Me.id). A login that has changed hands is refused (401) instead of mixing two people. */
  account?: string
}

export interface SyncResponse {
  cursor: number
  /** All events with seq > since (max 5,000 per response). May include the ones just pushed. */
  events: StudyEvent[]
  /** More events are waiting: call again with since = cursor. */
  hasMore: boolean
  settings: VersionedSettings | null
}

export interface Passkey {
  id: string
  label: string
  createdAt: number
  lastUsedAt: number | null
}

export interface Me {
  id: string
  name: string
  createdAt: number
  passkeys: Passkey[]
  /** Can open /admin (ADMIN_USER_IDS on the server). Absent from older servers. */
  isAdmin?: boolean
  /**
   * When the account's backup code was made (decisions/0018); null: it has none yet. Never the code:
   * the server only has its hash. Absent from older servers.
   */
  code?: { createdAt: number } | null
}

/** A new backup code: the only time the server ever says it. */
export interface NewCode {
  me: Me
  /** 16 digits, no spaces (shared/code.ts shows them in fours). */
  code: string
}

export type FlagKind = 'wrong' | 'unnatural' | 'comment'

/**
 * Anyone (account or not) flags a phrase that seems off. Flags are content feedback for
 * whoever maintains the deck: they go to one shared list on the server (deploy/flags.sh).
 */
/** The note id of feedback about the app itself (Settings → Feedback), one per course. Not a real note. */
export const APP_FEEDBACK_ID = { km: 'app', en: 'en-app' } as const

/** A long conversation fits; more is cut off on the phone. */
export const MAX_SHOWN = 2000

export interface FlagInput {
  /** Client-generated uuid, so offline retries don't duplicate. */
  id: string
  noteId: string
  kind: FlagKind
  /** Free text: what's wrong. */
  text?: string
  /** Which card of the note was on screen (a reply, a scene…). Older servers ignore it. */
  cardKind?: CardKind
  /** "How would you say it?" (Khmer or romanized). */
  suggestion?: string
  /** The words that were on the screen: Khmer, how it's read, meaning, a line each. The phrase may read otherwise by the time somebody looks. Older servers ignore it. */
  shown?: string
  /** deck.version the flagger saw. */
  deckVersion?: string
  /** Anonymous per-device id: tells flaggers apart without an account. */
  deviceId?: string
  /** "iPhone, Safari 18, installed, app 1223-2fa365e" (lib/phone.ts), shown to him under the form. Older servers ignore it. */
  phone?: string
}

/** A phrase he searched for and asked for (WantedPhrase) is feedback on the app that starts with this. */
export const WANTED = 'Wanted: '

/**
 * One device's totals for one finished study day (POST /api/stats/daily, lib/report.ts).
 * Deliberately anonymous: no device id, no account, no time of day. The server folds each
 * report into per-day counters and per-card tallies and never stores the report itself.
 */
export interface DailyReport {
  /** The local study day, YYYY-MM-DD (days start at settings.dayStartsAtHour). */
  day: string
  /** Answers given on this device that day. */
  reviews: number
  /** Cards met for the first time. */
  newCards: number
  minutes: number
  /** Answers to cards met before (any earlier answer), and how many of those were "Got it". */
  repeats: number
  repeatPasses: number
  /** Per card: answers and "Not yet"s that day. At most MAX_REPORT_CARDS entries. */
  cards: { id: string; answers: number; fails: number }[]
  /**
   * Practice cards (reply, scene, turn: decisions/0009), counted apart from reviews' new and
   * repeats above: answers, Got its, and first answers. Absent when there were none; an older
   * server strips it.
   */
  practice?: { answers: number; passes: number; new: number }
  /** Per practice card, like `cards`; apart so an older server strips it rather than reject the report. */
  practiceCards?: { id: string; answers: number; fails: number }[]
  /** Course studied ('km' = Khmer for English speakers). */
  course: string
  /** Level chosen at the start (0 = from the beginning). */
  level: number
  /** Short build id of the app. */
  app: string
  /** Opened from the Home Screen (installed). */
  standalone: boolean
  /** This device syncs with an account. */
  account: boolean
  /** The most new cards a day he can get (his number, or what goes with his minutes), as one of five groups. Absent from older apps. */
  pace?: Pace
}

export const MAX_REPORT_CARDS = 400
export const MAX_REPORT_DAYS = 7

/** New phrases a day in five groups, so that an unusual number doesn't stand out. */
export const PACES = ['0', '1-5', '6-10', '11-15', '16+'] as const
export type Pace = (typeof PACES)[number]
export const paceOf = (newPerDay: number): Pace => (newPerDay <= 0 ? '0' : newPerDay <= 5 ? '1-5' : newPerDay <= 10 ? '6-10' : newPerDay <= 15 ? '11-15' : '16+')

/**
 * Firsts (POST /api/stats/marks, lib/marks.ts): each is sent once per browser, when it happens.
 * opened · phrases arrived · first answer · left the first run without one · opened again on another
 * day · a week or more later · a month or more later · opened from the Home Screen · has an account.
 */
export const MARKS = ['opened', 'deck', 'answer', 'skipped', 'back', 'week', 'month', 'installed', 'account'] as const
export type Mark = (typeof MARKS)[number]
/** Firsts also counted per pace, to see which number of new phrases a day keeps people. */
export const PACE_MARKS = ['answer', 'back', 'week', 'month'] as const satisfies readonly Mark[]
/** Starting weeks still counted: this week and the nine before it. */
export const MARK_WEEKS = 10

/** What a phone says about its firsts: no id, no date but the Monday of the week it started. */
export interface MarksReport {
  course: string
  /** The Monday of the week this browser first opened the app, YYYY-MM-DD. */
  week: string
  marks: Mark[]
  /** The pace he had at his first answer. */
  pace?: Pace
}

/**
 * What can go wrong on a phone (lib/trouble.ts): something threw · a screen's file didn't load · the
 * phrases didn't · a sound didn't · an answer or setting wasn't saved (mostly a full phone) · the browser keeps
 * nothing · no room for something else · syncing failed. The server adds its own as `server`.
 */
export const PROBLEM_KINDS = ['crash', 'code', 'deck', 'sound', 'save', 'storage', 'full', 'sync'] as const
export type ProblemKind = (typeof PROBLEM_KINDS)[number]

/** One problem (POST /api/stats/problem): counted, with nothing about who had it. */
export interface ProblemReport {
  course: string
  kind: ProblemKind
  /** At most 200 characters, without addresses or ids (cleanMessage). */
  message: string
  app: string
  /** "Android, Chrome 131, in Facebook" */
  phone: string
}

export const MAX_PROBLEM_TEXT = 200

/** An error message without anything that could point to a person: no addresses, emails, long ids or typed Khmer. A script of ours keeps its name. */
export function cleanMessage(text: string): string {
  return text
    .replace(/\b(?:https?|blob|file|data|[a-z]+-extension):[^\s)'"]*/gi, (url) => /\/assets\/([\w.-]+\.(?:js|css)(?::\d+)*)$/.exec(url)?.[1] ?? '(address)')
    .replace(/[^\s@()<>]+@[^\s@()<>]+\.[a-z]{2,}/gi, '(email)')
    .replace(/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi, '(id)')
    .replace(/\/record\/[^\s)'"]+/g, '/record/(id)')
    .replace(/\b[A-Za-z0-9_]{20,}\b/g, '(id)')
    .replace(/[\u1780-\u17ff\u200b]+/g, '(Khmer)')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_PROBLEM_TEXT)
}

/** Counters for one day (UTC date of the learner's study day) in /api/admin/overview. */
export interface UsageDay {
  day: string
  devices: number
  reviews: number
  newCards: number
  minutes: number
  repeats: number
  repeatPasses: number
  accounts: number
  standalone: number
  /** Practice cards: answers, Got its, first answers (absent from older servers). */
  practiceAnswers?: number
  practicePasses?: number
  practiceNew?: number
}

/** People by the week they started, one app. Weeks with fewer than MIN_GROUP opens aren't shown. */
export interface FirstsWeek {
  /** The Monday it began. */
  week: string
  marks: Partial<Record<Mark, number>>
}

/** Of the people who had their first answer at this pace, how many came back. Only weeks old enough to tell count in `of`. */
export interface PaceFirsts {
  pace: Pace
  answered: number
  back: { n: number; of: number }
  week: { n: number; of: number }
  month: { n: number; of: number }
}

/** The same problem, from all phones, last 7 days. */
export interface AdminProblem {
  kind: ProblemKind | 'server'
  message: string
  count: number
  lastDay: string
  courses: string[]
  /** Most frequent first. */
  builds: [string, number][]
  phones: [string, number][]
}

/** Fewer people than this in a group could be one person: such rows stay hidden. */
export const MIN_GROUP = 5

export interface AdminOverview {
  generatedAt: number
  /** What whoever runs the server has to do something about, in words. Empty = nothing. */
  needs: string[]
  /** `refused7`: tries to make an account that were turned away (no room: MAX_USERS, or the disk). */
  accounts: { total: number; maxUsers: number; newLast30: number; active1: number; active7: number; active30: number; refused7: number }
  /** From synced accounts' events (exact, but only people with an account). Oldest first. */
  accountDays: { day: string; users: number }[]
  /** From anonymous daily reports (everyone who hasn't switched it off), both apps together. Oldest first. */
  usage: UsageDay[]
  /** The same per app. */
  usageByApp: Record<Course, UsageDay[]>
  /** Device-days over the last 7 days. Keys start with the app: "km:0", "km:1-5". */
  breakdown: {
    levels: Record<string, number>
    courses: Record<string, number>
    apps: Record<string, number>
    paces: Record<string, number>
    /** Minutes studied, by pace. */
    paceMinutes: Record<string, number>
  }
  firsts: Record<Course, FirstsWeek[]>
  paceFirsts: Record<Course, PaceFirsts[]>
  /** Cards with the most "Not yet"s relative to answers, last 90 days: each app's worst, hardest first. */
  hardest: { cardId: string; answers: number; fails: number }[]
  /** Answers a card needed to be listed, per app. */
  hardestMin: Record<Course, number>
  problems: AdminProblem[]
  flags: { open: number }
  decks: { file: string; version: string | null; notes: number; generatedAt: string | null }[]
  /** The first of them, for an /admin still open from before Christmas 2026, which breaks without it. Can go in 2027. */
  deck?: AdminOverview['decks'][number]
  system: {
    dbBytes: number
    diskFreeBytes: number | null
    diskTotalBytes: number | null
    backups: { name: string; bytes: number; mtime: number }[]
    uptimeSec: number
    rssBytes: number
    node: string
  }
}

export interface AdminFlag {
  id: string
  noteId: string
  kind: FlagKind
  /** The card it was flagged on, when the app said (null: older apps, the phrase page). */
  cardKind?: string | null
  text: string | null
  suggestion: string | null
  deckVersion: string | null
  /** The words that were on the screen (null: older apps). */
  shown?: string | null
  /** Anonymous: the same number means the same device, within this list only. */
  device: number
  /** How many open ones came from this device, this one included. */
  fromDevice: number
  /** Sent while signed in. */
  synced: boolean
  /** "iPhone, Safari 18, …" as sent along (null: older apps). */
  phone: string | null
  createdAt: number
}

/** POST /api/admin/flags/clear with `ids`, or `sameDevice`: a flag's id, for all open ones from its device. */
export interface FlagsCleared {
  cleared: number
  /** Hand it to /api/admin/flags/restore to undo. */
  at: number
}

// ---------------------------------------------------------------- Record mode
// Native speakers record the app's Khmer from a private link (/record/<token>); deck/build.py
// uses a recording instead of TTS wherever one exists for that text and voice (ARCHITECTURE.md).

/**
 * One recording per text: NFC with all whitespace (including zero-width space) removed.
 * Punctuation stays, so a question is recorded as a question. Python twin: norm_key in deck/builder/recordings.py.
 */
export const normKey = (km: string): string => km.normalize('NFC').replace(/[\s\u200b\ufeff]+/g, '')

export type RecordVoice = 'f' | 'm'
export type RecordingStatus = 'ok' | 'rejected' | 'skipped'
export type SkipReason = 'unnatural' | 'wrong' | 'other-gender' | 'rather-not' | 'other'
export const RECORD_MIMES = ['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/wav'] as const
export type RecordMime = (typeof RECORD_MIMES)[number]
/** Upload limits (the server enforces them; the client can check first). */
export const RECORD_LIMITS = { minBytes: 1024, maxBytes: 1024 * 1024, minMs: 200, maxMs: 15_000, maxKmChars: 400, maxNote: 300 } as const

/** GET /api/rec/:token */
export interface RecorderState {
  name: string
  voice: RecordVoice
  /** Also asked for bedroom talk and swearing, as a last part of its own. */
  adult?: boolean
  /** By normKey: what this recorder has done with each text. */
  items: Record<string, { status: RecordingStatus; reason?: string; updatedAt: number }>
}

/** POST /api/rec/:token/clip  →  { ok: true, updatedAt } */
export interface ClipUpload {
  key: string
  km: string
  /** May carry a codecs parameter (audio/webm;codecs=opus); the base type must be in RECORD_MIMES. */
  mime: string
  ms: number
  /** Base64 audio bytes. */
  data: string
  /** Which text about their voice this person had agreed to when they recorded it (its date). */
  consent?: string
}

/** POST /api/rec/:token/skip  →  { ok: true } */
export interface ClipSkip {
  key: string
  km: string
  reason: SkipReason
  note?: string
  /** The English it stands for, for whoever reads why it was skipped. */
  meaning?: string
}

/** GET /api/admin/recorders */
export interface AdminRecorder {
  id: string
  name: string
  voice: RecordVoice
  /** The link also asks for bedroom talk and swearing (chosen when it was made). */
  adult: boolean
  /** The private link to send the recorder. */
  link: string
  createdAt: number
  revokedAt: number | null
  /** Their voice was taken out: no recording of theirs is left on the server, and the link is off. */
  takenOutAt: number | null
  /** The text about their voice they agreed to (its date), and when. Null before their first recording. */
  consent: { version: string; at: number } | null
  counts: { ok: number; skipped: number; rejected: number }
  lastAt: number | null
  /** Phrases checked (shared/checks.ts). `change`: they'd say it differently. */
  checks: { ok: number; change: number; unsure: number; lastAt: number | null }
}

/** GET /api/admin/recordings */
export interface AdminRecording {
  recorderId: string
  recorderName: string
  voice: RecordVoice
  key: string
  km: string
  status: RecordingStatus
  reason: string | null
  ms: number | null
  updatedAt: number
}
