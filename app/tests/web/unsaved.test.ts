import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@web/lib/db'
import { applySynced, checkRoomAtStart, eventLog, logEvent, recordEvent, recordEvents, retryUnsaved, undoEvent } from '@web/lib/events'
import { resendSettings, retrySettings, settingsStore, updateSettings } from '@web/lib/settings'
import { wipeLocalData } from '@web/lib/sync'
import { reloadForMissingCode, roomAtStart, settingNotSaved, unsavedAnswers, unsavedInAccount } from '@web/lib/trouble'

// A full phone: every write to the disk is refused until he has made room.
const put = IDBObjectStore.prototype.put
const fill = (error = () => new DOMException('full', 'QuotaExceededError'), times = Infinity) =>
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args) {
    if (this.name === 'events' && times-- > 0) throw error()
    return put.apply(this, args)
  })
const answer = (cardId: string) => ({ cardId, kind: 'review' as const, rating: 3 as const })
const onDisk = async () => (await (await db()).getAll('events')).map((e) => e.cardId).sort()

beforeEach(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  await wipeLocalData()
})
afterEach(() => vi.restoreAllMocks())

it('keeps what it couldn’t save, and saves it with the next answer', async () => {
  const full = fill()
  await expect(recordEvent(answer('a:listen'))).rejects.toThrow('full')
  await expect(recordEvents([answer('b:listen'), answer('c:listen')])).rejects.toThrow('full')
  expect(unsavedAnswers.get()).toBe(true)
  expect(eventLog.get().events).toHaveLength(3) // the session goes on with them
  expect(await onDisk()).toEqual([])

  full.mockRestore()
  await recordEvent(answer('d:listen'))
  expect(unsavedAnswers.get()).toBe(false)
  expect(await onDisk()).toEqual(['a:listen', 'b:listen', 'c:listen', 'd:listen'])
})

it('saves them when he comes back to the app, without an answer', async () => {
  const full = fill()
  await expect(recordEvent(answer('a:listen'))).rejects.toThrow()
  retryUnsaved()
  await vi.waitFor(() => expect(full).toHaveBeenCalledTimes(2))
  expect(unsavedAnswers.get()).toBe(true)
  full.mockRestore()
  retryUnsaved()
  await vi.waitFor(() => expect(unsavedAnswers.get()).toBe(false))
  expect(await onDisk()).toEqual(['a:listen'])
})

it('an answer taken back meanwhile stays away', async () => {
  const full = fill()
  const { event, saved } = await logEvent(answer('a:listen'))
  await undoEvent(event.id) // before the disk has said anything
  await expect(saved).rejects.toThrow()
  full.mockRestore()
  await recordEvent(answer('b:listen'))
  expect(await onDisk()).toEqual(['b:listen'])
  expect(unsavedAnswers.get()).toBe(false)
})

it('the sync’s own write counts as saved', async () => {
  const full = fill()
  const e = await logEvent(answer('a:listen'))
  await expect(e.saved).rejects.toThrow()
  full.mockRestore()
  await applySynced([e.event.id], [])
  expect(unsavedAnswers.get()).toBe(false)
  expect((await (await db()).getAll('events'))[0]).toMatchObject({ id: e.event.id, synced: true })
})

it('once his account has them all, closing the app loses nothing, and it says so until the next answer', async () => {
  fill()
  const e = await logEvent(answer('a:listen'))
  await expect(e.saved).rejects.toThrow()
  expect(unsavedInAccount.get()).toBe(false)
  await applySynced([e.event.id], [])
  expect([unsavedAnswers.get(), unsavedInAccount.get()]).toEqual([true, true]) // nothing reloads by itself either way
  await expect(recordEvent(answer('b:listen'))).rejects.toThrow()
  expect([unsavedAnswers.get(), unsavedInAccount.get()]).toEqual([true, false])
})

it('a wipe takes them along, also one that comes before the disk has answered', async () => {
  fill()
  const { saved } = await logEvent(answer('a:listen'))
  const failed = expect(saved).rejects.toThrow()
  await wipeLocalData()
  await failed
  expect(unsavedAnswers.get()).toBe(false)
})

it('nothing reloads the page by itself while answers are only in memory', async () => {
  fill()
  await expect(recordEvent(answer('a:listen'))).rejects.toThrow()
  const reload = vi.fn()
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: () => {} })
  expect(reloadForMissingCode(1_000_000, reload)).toBe(false)
  vi.unstubAllGlobals()
  expect(reload).not.toHaveBeenCalled()
})

it('a connection Safari dropped: opened again at once, and nobody hears of it', async () => {
  fill(() => new DOMException('closing', 'InvalidStateError'), 1)
  await recordEvent(answer('a:listen'))
  expect(unsavedAnswers.get()).toBe(false)
  expect(await onDisk()).toEqual(['a:listen'])
})

describe('as the app opens again', () => {
  /** The phone takes nothing at all. */
  const fillAll = () =>
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
  const kept = new Map<string, string>()
  beforeEach(() => {
    kept.clear()
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('nothing wrong last time and room on the phone: not a word', async () => {
    await recordEvent(answer('a:listen'))
    await checkRoomAtStart()
    expect(roomAtStart.get()).toEqual({ full: false, lost: false })
  })

  it('still full: says so before he answers, until he comes back with room', async () => {
    const full = fillAll()
    await checkRoomAtStart()
    expect(roomAtStart.get()).toEqual({ full: true, lost: false })
    full.mockRestore()
    retryUnsaved()
    await vi.waitFor(() => expect(roomAtStart.get().full).toBe(false))
  })

  it('answers that were only in memory went with the app: says so, until the next one is saved', async () => {
    const full = fill()
    await expect(recordEvent(answer('a:listen'))).rejects.toThrow()
    full.mockRestore()
    const mark = new Map(kept)
    await wipeLocalData() // the app is closed: memory is gone, the mark isn't
    mark.forEach((v, k) => kept.set(k, v))
    await checkRoomAtStart()
    expect(roomAtStart.get()).toEqual({ full: false, lost: true })
    await recordEvent(answer('b:listen'))
    expect(roomAtStart.get()).toEqual({ full: false, lost: false })
    expect(kept.size).toBe(0)
  })
})

describe('settings on a full phone', () => {
  const stored = async () => (await (await db()).get('settings', 'current'))?.value.learner
  const fillAll = () =>
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })

  it('are saved when he comes back with room, also after he has closed the line about them', async () => {
    updateSettings({ learner: 'man' })
    await vi.waitFor(async () => expect(await stored()).toBe('man'))
    const full = fillAll()
    settingsStore.set({ ...settingsStore.get(), value: { ...settingsStore.get().value, learner: 'woman' } })
    await expect(resendSettings()).rejects.toThrow('full')
    expect(settingNotSaved.get()).toBe(true)
    settingNotSaved.set(false) // ✕
    await retrySettings()
    expect(settingNotSaved.get()).toBe(false) // still no room: not the same line again at every look
    expect(await stored()).toBe('man')

    full.mockRestore()
    await retrySettings()
    expect(await stored()).toBe('woman')
  })

  it('the line goes with the next save that works', async () => {
    const full = fillAll()
    await expect(resendSettings()).rejects.toThrow('full')
    full.mockRestore()
    await resendSettings()
    expect(settingNotSaved.get()).toBe(false)
  })
})
