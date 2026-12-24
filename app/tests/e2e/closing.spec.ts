import type { Page } from '@playwright/test'
import { expect, shownNotes, start, storedEvents, test } from './helpers'

// Closing the app right after a tap, on a slow phone.
test.use({ serviceWorkers: 'block' })

const phrases = shownNotes.filter((n) => !n.lines).slice(0, 8)

/** Tap a button and leave the page as soon as the app shows it worked. */
const tapAndLeave = (page: Page, label: string, then: string) =>
  page.evaluate(
    ([label, then]) => {
      const find = (l: string) => [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === l)
      find(label)!.click()
      return new Promise<void>((done) => {
        const poll = setInterval(() => {
          if (!find(then)) return
          clearInterval(poll)
          location.href = '/healthz'
          done()
        }, 0)
      })
    },
    [label, then] as const,
  )

test('what he tapped last is kept, even when the app closes that very moment', async ({ page, context }) => {
  await start(page)
  await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 6 })
  for (const n of phrases) {
    await page.goto(`/phrases/${n.id}`)
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible()
    await tapAndLeave(page, 'Save', 'Remove from Saved').catch(() => {}) // the page is gone before it can answer
    await page.waitForURL('**/healthz')
  }
  const saved = (await storedEvents(page)).filter((e) => e.kind === 'save').map((e) => e.cardId.split(':')[0])
  expect(saved.sort()).toEqual(phrases.map((n) => n.id).sort())
})

test('opening the app again doesn’t store the phrases and drawings again when they haven’t changed', async ({ page }) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore['put']>) {
      if (this.name === 'deck') sessionStorage.setItem('stored', `${sessionStorage.getItem('stored') ?? ''}${String(args[1])} `)
      return put.apply(this, args)
    }
  })
  const stored = () => page.evaluate(() => sessionStorage.getItem('stored')?.trim().split(' ').sort())
  await start(page)
  await expect.poll(stored).toEqual(['art', 'current'])
  for (let i = 0; i < 2; i++) {
    const checked = Promise.all(['deck.json', 'art.json'].map((f) => page.waitForResponse((r) => r.url().endsWith(`/content/${f}`))))
    await page.goto('/phrases')
    await checked
    await expect(page.locator('main [data-art]').first()).toBeVisible()
  }
  await page.waitForTimeout(500)
  expect(await stored()).toEqual(['art', 'current'])
})
