// When something breaks on a phone, a small anonymous word of it (shared/api.ts ProblemReport): the
// kind, the message without anything personal, the app's version and the kind of phone. The server
// only counts them. Off switch: settings.shareStats. To report one, call trouble() (lib/trouble.ts).
import { cleanMessage, MAX_PROBLEM_TEXT, type ProblemKind, type ProblemReport } from '@shared/api'
import { api, ApiError, isNetworkError } from './api'
import { APP_COURSE } from './app'
import { introSeen } from './intro'
import { thisPhone } from './phone'
import { loadSettings, settingsStore } from './settings'
import { isMissingCode, reportTroubleTo } from './trouble'

const KEY = 'kd-problems'
/** The switch once more, where it can be read when the database can't. */
const SHARE_KEY = 'kd-share'
const MAX_A_DAY = 5

/** localStorage, because the database may be what broke. */
interface Memory {
  day: string
  /** Problems already reported today, each once. */
  seen: string[]
  /** Not sent yet. */
  waiting: ProblemReport[]
}

let inMemory: Memory = { day: '', seen: [], waiting: [] }

function recall(): Memory {
  try {
    inMemory = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? inMemory
  } catch {
    // Storage blocked: this visit's own memory has to do.
  }
  const day = new Date().toDateString()
  return inMemory.day === day ? inMemory : { day, seen: [], waiting: inMemory.waiting }
}

/** A full phone: what's still there from before would be taken for the latest (and there's always room to remove). */
function forget(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    // Storage blocked: nothing was there.
  }
}

function remember(m: Memory): void {
  inMemory = m
  try {
    localStorage.setItem(KEY, JSON.stringify(m))
  } catch {
    forget(KEY)
  }
}

/** Never against his switch, also when his settings can't be read. */
function mayShare(): boolean {
  if (!settingsStore.get().value.shareStats) return false
  try {
    const known = localStorage.getItem(SHARE_KEY)
    // Not noted yet, but he has been here: his settings haven't loaded since this came in, so we can't know.
    return known ? known === '1' : !introSeen()
  } catch {
    return true
  }
}

/** Not problems: he left, the browser wouldn't play by itself, the connection went or was too slow (api.ts timeoutMs), an extension or the app around the browser. */
const NOT_OURS = /AbortError|TimeoutError|NotAllowedError|ResizeObserver loop|^Script error|Failed to fetch(?! dynamically)|Load failed|NetworkError|network connection was lost|appears to be offline|request timed out|-extension:/i
/** The server is being restarted, has had enough for a minute, or its disk is full (507: /admin says that itself). */
const SOON_FINE = /\b(429|502|503|504|507)$/

/** Where in our code it was, like "index-a1b2.js:1:2345": with the version it can be found again. */
function place(e: unknown): string {
  const at = e instanceof Error ? /\/assets\/([\w.-]+\.js:\d+:\d+)/.exec(e.stack ?? '')?.[1] : undefined
  return at ? ` @ ${at}` : ''
}

export function classify(kind: ProblemKind, problem: unknown): { kind: ProblemKind; message: string } | null {
  const e = problem as { name?: string; message?: string } | null
  const text = typeof problem === 'string' ? problem : [e?.name, e?.message].filter(Boolean).join(': ') || String(problem)
  // Browsers say it in many ways when a phone is full, AbortError among them. An answer lost is an answer lost.
  if (kind === 'save') return { kind, message: cleanMessage(text) }
  if (isMissingCode(problem)) kind = 'code'
  else if (/QuotaExceeded/i.test(text)) kind = 'full'
  else if ((NOT_OURS.test(text) && kind !== 'storage') || ((kind === 'deck' || kind === 'sync') && isNetworkError(problem))) return null
  const status = problem instanceof ApiError ? `${problem.status} ` : ''
  if (SOON_FINE.test(status.trim() || text)) return null
  const at = place(problem)
  return { kind, message: cleanMessage(status + text).slice(0, MAX_PROBLEM_TEXT - at.length) + at }
}

/** If the word can't be sent either, the connection was the problem and not the app: these aren't kept for later. */
const ONLINE_ONLY: ReadonlySet<ProblemKind> = new Set(['code', 'deck', 'sound', 'sync'])

const send = (body: ProblemReport) => api('/api/stats/problem', { body, credentials: 'omit', keepalive: true })

/** The errors that have been here: one can come twice, as an answer that wasn't saved and as a promise nobody caught. */
const told = new WeakSet<object>()

function reportProblem(as: ProblemKind, problem: unknown): void {
  try {
    if (problem && typeof problem === 'object') {
      if (told.has(problem)) return
      told.add(problem)
    }
    if (typeof location === 'undefined' || location.pathname.startsWith('/record/') || !mayShare()) return
    const p = classify(as, problem)
    if (!p || (ONLINE_ONLY.has(p.kind) && !navigator.onLine)) return
    const key = `${p.kind} ${p.message}`
    const m = recall()
    if (m.seen.includes(key) || m.seen.length >= MAX_A_DAY) return
    remember({ ...m, seen: [...m.seen, key] })
    const report: ProblemReport = { course: APP_COURSE, ...p, app: __APP_BUILD__, phone: thisPhone() }
    send(report).catch(() => {
      if (ONLINE_ONLY.has(p.kind)) return
      const now = recall()
      remember({ ...now, waiting: [...now.waiting, report].slice(-MAX_A_DAY) })
    })
  } catch {
    // Reporting a problem must never be one.
  }
}

/** Report what passes through trouble() and what nobody catches, and send what couldn't be sent last time. */
export function startProblems(): void {
  reportTroubleTo(reportProblem)
  // The browser itself logs these two.
  window.addEventListener('error', (e) => {
    // Facebook's browser and extensions run scripts of their own in the page.
    if (e.filename && !e.filename.startsWith(location.origin)) return
    if (e.error || e.message) reportProblem('crash', e.error ?? e.message)
  })
  window.addEventListener('unhandledrejection', (e) => reportProblem('crash', e.reason))
  const noteSwitch = () => {
    const on = settingsStore.get().value.shareStats
    try {
      localStorage.setItem(SHARE_KEY, on ? '1' : '0')
    } catch {
      forget(SHARE_KEY)
    }
    if (!on) remember({ ...recall(), waiting: [] })
  }
  void loadSettings().then(noteSwitch, () => {})
  settingsStore.subscribe(noteSwitch)
  const { waiting } = recall()
  if (!waiting.length) return
  setTimeout(() => {
    if (!mayShare()) return
    remember({ ...recall(), waiting: [] })
    void Promise.allSettled(waiting.map(send))
  }, 3000)
}
