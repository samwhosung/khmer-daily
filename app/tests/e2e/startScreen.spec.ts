import { existsSync } from 'node:fs'
import { chromium, webkit, type Page } from '@playwright/test'
import { expect, ORIGIN, test } from './helpers'

// The first seconds on a slow line: words at once, in both browsers' engines, whatever of the app is late.
const EN = ORIGIN.replace('//', '//en.')
const ENGINES = [['Chrome', chromium], ['Safari', webkit]] as const

/** When the page first showed anything, in ms after it opened; null: it hasn't. */
const painted = (page: Page) => page.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null)
const hello = (page: Page) => page.locator('#hello')

for (const [name, engine] of ENGINES)
  test.describe(`${name}’s engine`, () => {
    test.skip(!existsSync(engine.executablePath()), `Playwright’s ${engine.name()} isn’t installed`)
    let page: Page
    test.beforeEach(async () => {
      const browser = await engine.launch()
      page = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 360, height: 616 }, hasTouch: true })
    })
    test.afterEach(() => page.context().browser()!.close())

    for (const [app, url, words] of [
      ['Khmer Daily', ORIGIN, 'Everyday spoken Khmer, a few minutes a day.'],
      ['English Daily', EN, 'រៀនអង់គ្លេសប្រចាំថ្ងៃ'],
    ] as const)
      for (const [late, files] of [
        ['code', '**/assets/*.js'],
        ['stylesheet', '**/assets/*.css'],
      ] as const)
        test(`${app}, the ${late} doesn’t come: words within a second or so, and after ten a way on`, async () => {
          let stuck = true
          await page.route(files, (r) => (stuck ? undefined : r.continue())) // never answered
          await page.goto(url, { waitUntil: 'commit' })
          await expect(hello(page)).toContainText(words)
          await expect.poll(() => painted(page), { timeout: 5000 }).not.toBeNull()
          expect(await painted(page)).toBeLessThan(1500)
          await expect(hello(page).getByRole('link')).toBeVisible({ timeout: 15_000 })
          await expect(hello(page).getByText(words)).toBeHidden() // one message, not two on top of each other
          // Try again.
          stuck = false
          await hello(page).getByRole('link').click()
          await expect(page.getByRole('dialog')).toBeVisible()
          await expect(hello(page)).toBeHidden()
        })

    test('the stylesheet comes late: nobody sees the app without it', async () => {
      let come = () => {}
      const late = new Promise<void>((ok) => (come = ok))
      await page.route('**/assets/*.css', async (r) => {
        await late
        await r.continue()
      })
      const code = page.waitForResponse('**/assets/*.js')
      await page.goto(ORIGIN, { waitUntil: 'commit' })
      await code // Safari draws the app now, unseen; Chrome waits with that for the stylesheet
      await page.waitForTimeout(1000)
      await expect(hello(page)).toBeVisible()
      come()
      await expect(page.getByRole('dialog')).toBeVisible()
      await expect(hello(page)).toBeHidden()
    })

    test('someone who has been here before sees no welcome, but the way on when nothing comes', async () => {
      await page.addInitScript(() => localStorage.setItem('kd-intro-seen', '1'))
      await page.route('**/assets/*.js', () => {})
      await page.goto(ORIGIN, { waitUntil: 'commit' })
      await page.waitForTimeout(1000)
      await expect(hello(page).getByText('Khmer Daily')).toBeHidden()
      await expect(hello(page).getByRole('link', { name: 'Try again' })).toBeVisible({ timeout: 15_000 })
    })
  })
