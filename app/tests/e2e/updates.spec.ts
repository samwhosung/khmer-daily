import type { Page } from '@playwright/test'
import { deck, expect, noteById, start, test } from './helpers'

/** The app coming back to the foreground (a phone resuming it from the background). */
const resume = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))

test('a content deploy reaches an app that stays open, when it comes back to the foreground', async ({ page }) => {
  const note = noteById('so-delicious')
  const fixed = { ...deck, version: 'e2e-fixed', notes: deck.notes.map((n) => (n.id === note.id ? { ...n, en: 'Fixed by a deploy' } : n)) }
  let deployed = false
  let served = 0
  await page.route('**/content/deck.json', (route) => {
    served++
    return deployed ? route.fulfill({ json: fixed }) : route.fallback()
  })
  await page.clock.install()
  await start(page)
  await page.goto(`/phrases/${note.id}`)
  const main = page.getByRole('main')
  await expect(main.getByText(note.en, { exact: true })).toBeVisible()
  deployed = true

  // Straight back: no need to ask again yet.
  const before = served
  await resume(page)
  await page.waitForTimeout(500)
  expect(served).toBe(before)

  // Back after a while: the fix appears in place, without a reload.
  await page.clock.fastForward('02:00')
  await resume(page)
  await expect(main.getByText('Fixed by a deploy', { exact: true })).toBeVisible()
  expect(served).toBe(before + 1)
})
