import { expect, it, vi } from 'vitest'

// Safari ends the storage process of a page in the background: its connection is gone (`terminated`).
const options: { terminated?: () => void }[] = []
const openDB = vi.fn()
vi.mock('idb', () => ({ openDB: (...args: [string, number, { terminated?: () => void }]) => (options.push(args[2]), openDB()) }))

it('a failed opening isn’t remembered, and when the connection can’t be opened again the page starts again', async () => {
  const reload = vi.fn()
  vi.stubGlobal('location', { reload })
  const { db } = await import('@web/lib/db')
  const { unsavedAnswers } = await import('@web/lib/trouble')

  openDB.mockRejectedValueOnce(new Error('not now')).mockResolvedValue('open')
  await expect(db()).rejects.toThrow('not now')
  expect(await db()).toBe('open')
  expect(openDB).toHaveBeenCalledTimes(2)

  // Dropped, and opened again: nothing else happens.
  options[1].terminated!()
  expect(await db()).toBe('open')
  expect(openDB).toHaveBeenCalledTimes(3)

  // Dropped, and it can't be: a fresh page. The next one who asks still gets another try.
  openDB.mockRejectedValueOnce(new Error('gone'))
  options[2].terminated!()
  await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce())
  expect(await db()).toBe('open')

  // Not while answers are only in memory.
  unsavedAnswers.set(true)
  openDB.mockRejectedValueOnce(new Error('gone'))
  options.at(-1)!.terminated!()
  await vi.waitFor(() => expect(openDB).toHaveBeenCalledTimes(6))
  await new Promise((r) => setTimeout(r))
  expect(reload).toHaveBeenCalledOnce()
  vi.unstubAllGlobals()
})
