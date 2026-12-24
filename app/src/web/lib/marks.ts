// Firsts, to see how many people who open the app stay (shared/api.ts MARKS): opened, first answer,
// came back. Each is sent once per browser when it happens, with nothing but the app and the week
// this browser started, and the server only adds one to a number. So a phone that never comes back
// is counted too, and still no two of its visits can be linked. Off switch: settings.shareStats.
import { paceOf, type Mark, type MarksReport } from '@shared/api'
import { isCourseCard } from '@shared/content'
import { api, ApiError } from './api'
import { APP_COURSE } from './app'
import { deckStore } from './content'
import { studyDay } from './day'
import { db, getMeta, setMeta, type Meta } from './db'
import { eventLog, getDeviceId } from './events'
import { firstRunOpen, introSeen } from './intro'
import { isStandalone } from './install'
import { mostNew } from './minutes'
import { session } from './session'
import { settingsStore } from './settings'

type Marks = Meta['marks']

const noon = (day: string) => new Date(`${day}T12:00:00`)
const daysBetween = (from: string, to: string) => Math.round((noon(to).getTime() - noon(from).getTime()) / 86_400_000)

/** The Monday of a day's week. */
export function mondayOf(day: string): string {
  const d = noon(day)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export interface Facts {
  today: string
  /** The phrases are here. */
  deck: boolean
  /** An answer given on this device. */
  answered: boolean
  /** The first run is over, however it ended. */
  introOver: boolean
  installed: boolean
  account: boolean
}

/** Every first that is true by now and not counted yet. */
export function dueMarks({ start, done }: Marks, f: Facts): Mark[] {
  if (!start) return []
  const away = daysBetween(start, f.today)
  const now: Record<Mark, boolean> = {
    opened: true,
    deck: f.deck,
    answer: f.answered,
    skipped: f.introOver && !f.answered && !f.account,
    back: away >= 1,
    week: away >= 7,
    month: away >= 30,
    installed: f.installed,
    account: f.account,
  }
  return (Object.keys(now) as Mark[]).filter((m) => now[m] && !done.includes(m))
}

/** One tab at a time: two that are open must not both count the same first. */
const alone = <T>(work: () => Promise<T>): Promise<T> =>
  typeof navigator !== 'undefined' && navigator.locks ? (navigator.locks.request('kd-marks', work) as Promise<T>) : work()

let marks: Marks | null = null
let installed = false

async function load(hadDeck: boolean): Promise<Marks> {
  const known = await getMeta('marks')
  if (known) return known
  // Anyone who was here before firsts were counted isn't new: he'd look like someone who started this week.
  const here = eventLog.get().events.length > 0 || introSeen() || session.get().status === 'signed-in' || hadDeck
  const fresh: Marks = { start: here ? null : studyDay(Date.now(), settingsStore.get().value), done: [] }
  await setMeta('marks', fresh)
  return fresh
}

async function count(): Promise<void> {
  if (!marks?.start) return
  const settings = settingsStore.get().value
  const me = await getDeviceId()
  const facts: Facts = {
    today: studyDay(Date.now(), settings),
    deck: !!deckStore.get().deck,
    answered: marks.done.includes('answer') || eventLog.get().events.some((e) => e.kind === 'review' && e.deviceId === me && isCourseCard(e.cardId, APP_COURSE)),
    introOver: introSeen() && !firstRunOpen.get(),
    installed: installed || isStandalone(),
    account: session.get().status === 'signed-in',
  }
  if (dueMarks(marks, facts).length) await alone(() => send(facts))
}

async function send(facts: Facts): Promise<void> {
  if (!marks) return
  // Another tab may have counted some meanwhile, and a full phone may not have kept what this one did.
  const kept = await getMeta('marks')
  if (kept) marks = { ...marks, ...kept, done: [...new Set([...kept.done, ...marks.done])] }
  const due = dueMarks(marks, facts)
  if (!marks.start || !due.length) return
  const settings = settingsStore.get().value
  // The pace he started with: what he changes later would blur which one keeps people.
  const pace = marks.pace ?? (due.includes('answer') ? paceOf(mostNew(settings)) : undefined)
  const next: Marks = { ...marks, done: [...marks.done, ...due], ...(pace && { pace }) }
  if (settings.shareStats) {
    const body: MarksReport = { course: APP_COURSE, week: mondayOf(marks.start), marks: due, ...(pace && { pace }) }
    await api('/api/stats/marks', { body, credentials: 'omit', keepalive: true })
  }
  // With sharing off they count as done, so switching it on never sends the past.
  marks = next
  await setMeta('marks', next)
}

const RETRY_MS = 30_000
let running = false
let again = false
let waiting = false

/** Look for new firsts, one look at a time. What couldn't be sent is tried again in half a minute. */
async function look(): Promise<void> {
  if (running) return void (again = true)
  if (waiting) return
  running = true
  try {
    do {
      again = false
      await count()
    } while (again)
  } catch (e) {
    waiting = true
    if (e instanceof ApiError && e.status < 500 && e.status !== 429) return // an older server doesn't count them: next time the app is opened
    setTimeout(() => {
      waiting = false
      void look()
    }, RETRY_MS)
  } finally {
    running = false
  }
}

/** Call once, at the start; `ready` when this device's data is loaded. */
export async function startMarks(ready: Promise<unknown>): Promise<void> {
  try {
    // Asked before anything else: by the time the rest is ready, a new person's phrases may have arrived too.
    const hadDeck = (await (await db()).count('deck')) > 0
    await ready
    marks = await alone(() => load(hadDeck))
  } catch {
    return // No storage: it would count as new on every visit.
  }
  if (!marks.start) return
  void look()
  for (const store of [eventLog, deckStore, session, firstRunOpen]) store.subscribe(() => void look())
  window.addEventListener('appinstalled', () => {
    installed = true
    void look()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void look()
  })
}
