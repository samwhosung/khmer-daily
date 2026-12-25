import type { Page } from '@playwright/test'
import { deck, expect, phrasesIn, start, test } from './helpers'

// The very first open, when something is in the way: a bad connection, or a phone with no room left.
test.use({ viewport: { width: 375, height: 667 }, serviceWorkers: 'block' })

const failed = (page: Page) => page.getByText('Couldn’t load the phrases.')

test('the phrases can’t be loaded: every screen says so, and Try again gets them', async ({ page }) => {
  let down = true
  await page.route('**/content/deck.json', (r) => (down ? r.abort() : r.continue()))
  for (const path of ['/', '/stats', '/phrases', '/study', '/level-check', '/play/comebacks']) {
    await page.goto(path)
    await expect(failed(page), path).toBeVisible()
    await expect(page.getByRole('button', { name: 'Try again' }), path).toBeVisible()
  }
  await page.goto('/')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(failed(page)).toBeVisible() // still down
  down = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('dialog', { name: 'Getting started' })).toBeVisible()
  await expect(failed(page)).toBeHidden()
})

const few = { ...deck, version: 'e2e-new', notes: deck.notes.slice(0, 500) }
const title = (page: Page) => page.getByText(new RegExp(`^${phrasesIn(few.notes.filter((n) => !n.adult))} phrases, ready`))

/** The phone is full: storing the deck fails from the next load on, and the server has a new one. */
async function fullPhone(page: Page) {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore['put']>) {
      if (this.name === 'deck') throw new DOMException('full', 'QuotaExceededError')
      return put.apply(this, args)
    }
  })
  await page.route('**/content/deck.json', (r) => r.fulfill({ json: few }))
}

test('no room to keep the phrases: a first open works anyway, drawings too', async ({ page }) => {
  await fullPhone(page)
  await start(page)
  await page.getByRole('link', { name: 'Phrases', exact: true }).click()
  await expect(title(page)).toBeVisible()
  await expect(page.locator('main [data-art]').first()).toBeVisible()
})

test('no room to keep a new version: it replaces the old one all the same', async ({ page }) => {
  await start(page)
  await fullPhone(page)
  await page.goto('/phrases')
  await expect(title(page)).toBeVisible()
})

test('the server never hangs up first on Caddy, which keeps unused connections for 2 minutes', async ({ request }) => {
  const { 'keep-alive': keep } = (await request.get('/healthz')).headers()
  expect(Number(keep?.match(/timeout=(\d+)/)?.[1])).toBeGreaterThan(120) // or an answer sent at that moment would fail
})
