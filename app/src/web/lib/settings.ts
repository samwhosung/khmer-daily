// Settings store (IndexedDB + synced, last-write-wins on updatedAt).
import { useEffect } from 'react'
import { DEFAULT_SETTINGS, NEW_PERSON, type Settings, type VersionedSettings } from '@shared/api'
import { APP_COURSE } from './app'
import { db, hasRoom, write, type StoredSettings } from './db'
import { createStore, useStore } from './store'
import { settingNotSaved } from './trouble'

export const settingsStore = createStore<StoredSettings>({ value: DEFAULT_SETTINGS, updatedAt: 0, dirty: false })

let loading: Promise<void> | null = null

export function loadSettings(): Promise<void> {
  loading ??= (async () => {
    const stored = await (await db()).get('settings', 'current')
    if (stored) settingsStore.set({ ...stored, value: { ...DEFAULT_SETTINGS, ...stored.value } })
    applyTheme(settingsStore.get().value.theme)
  })()
  return loading
}

/** The last save didn't reach the disk (a full phone): only this window knows these settings. The line about it he can close; this stays. */
let onlyHere = false

async function save(next: StoredSettings) {
  const saved = write('settings', (s) => [s.put(next, 'current')])
  settingsStore.set(next)
  applyTheme(next.value.theme)
  try {
    await saved
  } catch (e) {
    onlyHere = true
    throw e
  }
  onlyHere = false
  settingNotSaved.set(false)
  windows?.postMessage('saved')
}

/** Settings the phone had no room for: once more, now that he's back. Only with room, so that a line he has closed stays closed. */
export async function retrySettings(): Promise<void> {
  if (onlyHere && (await hasRoom())) await save(settingsStore.get())
}

/**
 * The app can be open twice on one phone, as a tab and from the Home Screen, with one storage. Every save
 * writes all the settings as this window knows them, so after one the others read them again: else a window
 * that has been in the background would undo what was just set here, on every device. (A phone may stop a
 * window it can't see before the message gets there, so coming back reads them too.)
 */
const windows = typeof window === 'undefined' || typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('kd-settings')
windows?.addEventListener('message', () => void readAgain())
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => void (document.visibilityState === 'visible' && readAgain()))

async function readAgain(): Promise<void> {
  const before = settingsStore.get()
  const stored = await db()
    .then((d) => d.get('settings', 'current'))
    .catch(() => undefined)
  // Changed here meanwhile, or what this window has couldn't be saved (a full phone): then its own stands.
  if (!stored || settingsStore.get() !== before || onlyHere) return
  const now = { ...stored, value: { ...DEFAULT_SETTINGS, ...stored.value } }
  if (JSON.stringify(now) === JSON.stringify(before)) return // a new object would work out his whole day again
  settingsStore.set(now)
  applyTheme(now.value.theme)
}

/** Hook: current settings + an updater that persists, applies theme, and schedules a sync. */
export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  useEffect(() => void loadSettings(), [])
  const { value } = useStore(settingsStore)
  return [value, updateSettings]
}

export function updateSettings(patch: Partial<Settings>): void {
  const cur = settingsStore.get()
  // Never let a skewed clock make a local edit lose to the version it replaces.
  void save({ value: { ...cur.value, ...patch }, updatedAt: Math.max(Date.now(), cur.updatedAt + 1), dirty: true })
}

/**
 * Fill in a value the app works out itself (settings.adult). Not an edit: it counts as a moment
 * newer than the copy it completes, so a real change on another device always wins over it, and
 * settings nobody ever changed stay at 0.
 */
export function fillSettings(patch: Partial<Settings>): void {
  const cur = settingsStore.get()
  void save({ value: { ...cur.value, ...patch }, updatedAt: cur.updatedAt && cur.updatedAt + 1, dirty: true })
}

/** Settings to push with the next sync, if changed locally. */
export function pendingSettings(): VersionedSettings | undefined {
  const { value, updatedAt, dirty } = settingsStore.get()
  return dirty ? { value, updatedAt } : undefined
}

/** The server lost its copy, or has an older one put back. It only takes ours if they're newer than its own. */
export const resendSettings = (): Promise<void> => save({ ...settingsStore.get(), dirty: true })

/** Settings without a default, which an older app neither knows nor sends. */
const NOT_IN_OLDER_APPS = ['adult', 'learner', 'topics', 'minutesPerDay'] as const

/** After a sync: the newer of ours and the server's wins. */
export async function applyRemoteSettings(remote: VersionedSettings | null, pushed: VersionedSettings | undefined): Promise<void> {
  const cur = settingsStore.get()
  if (remote && remote.updatedAt >= cur.updatedAt) {
    if (remote.updatedAt === cur.updatedAt && !cur.dirty) return
    // Saved by an older app that doesn't know these: what this device knows still stands.
    const known = Object.fromEntries(NOT_IN_OLDER_APPS.filter((k) => remote.value[k] === undefined && cur.value[k] !== undefined).map((k) => [k, cur.value[k]]))
    const more = Object.keys(known).length > 0
    // A moment newer, also than 0 (settings nobody ever changed): the server only takes what's newer than its own.
    await save({ value: { ...DEFAULT_SETTINGS, ...remote.value, ...known }, updatedAt: remote.updatedAt + (more ? 1 : 0), dirty: more })
  } else if (pushed && pushed.updatedAt === cur.updatedAt && cur.dirty) {
    await save({ ...cur, dirty: false })
  } else if (!cur.dirty && cur.updatedAt > (remote?.updatedAt ?? 0)) {
    // An older backup was put back, and he has answered nothing since that one: only the settings give it away.
    await resendSettings()
  }
}

/** Whether these settings already say all of this. */
const sameIn = (known: Partial<Settings>, all: Settings): boolean =>
  Object.entries(known).every(([k, v]) => JSON.stringify(all[k as keyof Settings]) === JSON.stringify(v))

/**
 * This device joined an account, and this is what the account had before we sent it anything.
 * Its settings win, however new this device's are: a level picked on a new phone a minute before
 * signing in must not replace what he set up over months. This device's go up only if the account
 * has none, or only the defaults an app sent along with the adult switch it filled in itself
 * (fillSettings leaves those at 0, or 1 after the case below). From then on the last write wins.
 *
 * `before`: this device's settings when it joined. What he changed since (the first sync can take
 * a while without signal) he changed knowing whose account it is: that goes on top.
 * `answered`: the account has answers. If it predates the adult switch, those phrases stay on. An
 * "off" counts only from someone who studied and changed settings there: else an app may have
 * written it down for a newcomer, and nothing may disappear for whoever learned with it on.
 * If it was never asked whose yes or which topics, what he just picked on this phone stands. But
 * "no topics" may only be a Skip, and would change the order of whoever has been learning there.
 * The same for how much a day: what this app wrote down for a new person (NEW_PERSON) never replaces the
 * amount he learned with there, but minutes he picked here do.
 */
export async function joinSettings(account: VersionedSettings | null, before: Settings, answered: boolean): Promise<void> {
  const cur = settingsStore.get()
  const chosen = !!account && account.updatedAt > 1
  const theirs = account?.value.adult
  const adult =
    APP_COURSE !== 'km' ? undefined : theirs === undefined ? answered || cur.value.adult : theirs || (!(chosen && answered) && !!cur.value.adult)
  const learner = account?.value.learner ?? cur.value.learner
  const topics = account?.value.topics ?? (answered && !cur.value.topics?.length ? undefined : cur.value.topics)
  const amount = !chosen && answered ? amountFrom(account?.value ?? DEFAULT_SETTINGS, cur.value) : undefined
  const known: Partial<Settings> = { ...(adult !== undefined && { adult }), ...(learner && { learner }), ...(topics && { topics }), ...amount }
  if (!chosen) {
    // The server only takes what's newer than its own.
    const news = !!account && !sameIn(known, account.value)
    const updatedAt = news ? Math.max(cur.updatedAt, account.updatedAt + 1) : cur.updatedAt
    const { topics: _, ...rest } = cur.value
    // Minutes go up even if the app filled them in: the account's next phone must not take him for someone from before.
    return save({ value: { ...rest, ...known }, updatedAt, dirty: updatedAt > 0 || Object.keys(known).length > 0 || rest.minutesPerDay !== undefined })
  }
  await save({ value: { ...DEFAULT_SETTINGS, ...account.value }, updatedAt: account.updatedAt, dirty: false })
  if (!sameIn(known, account.value)) fillSettings(known)
  const since = Object.entries(cur.value).filter(([k, v]) => {
    const was = before[k as keyof Settings]
    // Not there before: the app filled it in (settleAdult), he didn't. Except what only he can pick.
    return (was !== undefined || k === 'learner' || k === 'topics' || k === 'minutesPerDay') && JSON.stringify(was) !== JSON.stringify(v)
  })
  if (since.length) updateSettings(Object.fromEntries(since))
}

/**
 * How much a day he learned with there, where he didn't pick something else here. By value: updatedAt says
 * nothing, picking baat or jaa already sets it. Someone from before minutes has a number; 0 says so for good.
 */
function amountFrom(theirs: Settings, here: Settings): Partial<Settings> {
  const there = { minutesPerDay: 0, ...theirs }
  const untouched = (['minutesPerDay', 'newPerDay', 'practicePerDay'] as const).filter((k) => [undefined, NEW_PERSON[k], DEFAULT_SETTINGS[k]].includes(here[k]))
  return Object.fromEntries(untouched.map((k) => [k, there[k] ?? DEFAULT_SETTINGS[k]]))
}

/** After a wipe. */
export function resetSettings(): void {
  onlyHere = false
  settingNotSaved.set(false)
  settingsStore.set({ value: DEFAULT_SETTINGS, updatedAt: 0, dirty: false })
  applyTheme(DEFAULT_SETTINGS.theme)
}

/** Apply the theme to <html> and remember it for index.html's pre-paint script. */
function applyTheme(theme: Settings['theme']): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (theme === 'system') delete root.dataset.theme
  else root.dataset.theme = theme
  try {
    if (theme === 'system') localStorage.removeItem('kd-theme')
    else localStorage.setItem('kd-theme', theme)
  } catch {
    // Storage disabled: the theme still applies for this visit.
  }
  // The browser chrome colour: media-query defaults for 'system', the forced theme's background otherwise.
  const bg = getComputedStyle(root).getPropertyValue('--kd-bg').trim()
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    m.dataset.kdDefault ??= m.content
    m.content = theme === 'system' ? m.dataset.kdDefault : bg
  })
}
