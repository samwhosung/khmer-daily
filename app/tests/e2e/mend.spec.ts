import type { Page } from '@playwright/test'
import { addAuthenticator, deck, expect, start, test } from './helpers'

// What only shows when something else goes wrong: a reply that never comes, a phone that is full.
test.use({ viewport: { width: 360, height: 616 }, isMobile: true, hasTouch: true })

const withoutPasskeys = (page: Page) => page.addInitScript(() => delete (window as { PublicKeyCredential?: unknown }).PublicKeyCredential)
const setUp = (page: Page) => page.getByRole('region', { name: 'Back up your progress' })
const account = (page: Page) => page.getByRole('region', { name: 'Backup', exact: true })
const codeSheet = (page: Page) => page.getByRole('dialog', { name: 'Your backup code' })
const digits = (page: Page) => codeSheet(page).getByText(/^\d( \d| {3}\d){15}$/)
const makeNew = (page: Page) => codeSheet(page).getByRole('button', { name: 'Make a new code' })

async function saveProgress(page: Page, name = 'Dara') {
  await page.goto('/settings')
  await setUp(page).getByRole('button', { name: 'Back it up' }).click()
  await setUp(page).getByLabel('Your name').fill(name)
  await setUp(page).getByRole('button', { name: 'Save my progress' }).click()
}

/** Nothing can be written or deleted any more, until `full` is false again. */
const fill = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { full: boolean }
    w.full = true
    for (const kind of ['put', 'delete'] as const) {
      const real = IDBObjectStore.prototype[kind] as (...a: unknown[]) => IDBRequest
      IDBObjectStore.prototype[kind] = function (this: IDBObjectStore, ...args: unknown[]) {
        if (w.full) throw new DOMException('full', 'QuotaExceededError')
        return real.apply(this, args)
      } as never
    }
  })
const makeRoom = (page: Page) => page.evaluate(() => void ((window as unknown as { full: boolean }).full = false))

test('a new backup code whose reply is lost: the old one goes, and Today asks', async ({ page }) => {
  await withoutPasskeys(page)
  await saveProgress(page)
  const old = await digits(page).textContent()
  await codeSheet(page).getByRole('button', { name: 'Done' }).click()

  // The server makes it; the reply doesn't get through.
  await page.route('**/api/auth/code', async (r) => (await r.fetch(), await r.abort()))
  await account(page).getByRole('button', { name: /^Your backup code/ }).click()
  await makeNew(page).click()
  await makeNew(page).click()
  await expect(codeSheet(page)).toContainText('The old one may have stopped working')
  await expect(codeSheet(page).getByRole('alert')).toBeVisible()
  await expect(digits(page)).toHaveCount(0)
  await page.unroute('**/api/auth/code')

  await page.goto('/')
  await page.getByRole('button', { name: /^This device doesn’t have your backup code/ }).click()
  await expect(codeSheet(page)).toContainText('This device doesn’t know your code')
  await makeNew(page).click()
  await makeNew(page).click()
  await expect(digits(page)).toBeAttached()
  expect(await digits(page).textContent()).not.toBe(old)
  await codeSheet(page).getByRole('button', { name: 'Close' }).click()
  await expect(page.getByText(/^This device doesn’t have your backup code/)).toHaveCount(0)
})

test('a new code that never left the phone: the old one is back with the next look', async ({ page }) => {
  await withoutPasskeys(page)
  await saveProgress(page)
  const old = await digits(page).textContent()
  await codeSheet(page).getByRole('button', { name: 'Done' }).click()
  await page.route('**/api/**', (r) => r.abort())
  await account(page).getByRole('button', { name: /^Your backup code/ }).click()
  await makeNew(page).click()
  await makeNew(page).click()
  await expect(digits(page)).toHaveCount(0)
  await page.unroute('**/api/**')
  await codeSheet(page).getByRole('button', { name: 'Close' }).click()
  await account(page).getByRole('button', { name: /^Your backup code/ }).click()
  await expect(digits(page)).toHaveText(old!)
})

test('a login that has ended elsewhere: opening the code says so instead of offering to make a first one', async ({ page, context }) => {
  await withoutPasskeys(page)
  await saveProgress(page)
  await codeSheet(page).getByRole('button', { name: 'Done' }).click()
  await context.clearCookies()
  await account(page).getByRole('button', { name: /^Your backup code/ }).click()
  await expect(setUp(page)).toContainText('You’ve been signed out')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // Signing in comes first: "Back it up" would make him a second account.
  await expect(setUp(page).getByRole('button')).toHaveText(['Sign in', 'Back it up'])
})

test('a full phone: no account is made, and signing out says why it can’t instead of getting stuck', async ({ page, context }) => {
  await withoutPasskeys(page)
  await start(page)
  await page.goto('/settings')
  await setUp(page).getByRole('button', { name: 'Back it up' }).click()
  await setUp(page).getByLabel('Your name').fill('Dara')
  await fill(page)
  await setUp(page).getByRole('button', { name: 'Save my progress' }).click()
  await expect(setUp(page).getByRole('alert')).toContainText('Its storage may be full')
  expect((await context.request.get('/api/me')).status()).toBe(401)
  await makeRoom(page)
  await setUp(page).getByRole('button', { name: 'Try again' }).click()
  await codeSheet(page).getByRole('button', { name: 'Done' }).click()

  await fill(page)
  await account(page).getByRole('button', { name: 'Sign out' }).click()
  const sheet = page.getByRole('dialog', { name: 'Sign out' })
  const remove = sheet.getByRole('button', { name: /^Remove it from this device/ })
  await remove.click()
  await expect(sheet.getByRole('alert')).toContainText('Its storage may be full')
  await expect(remove).toBeEnabled()
  expect((await context.request.get('/api/me')).status()).toBe(401) // the server has heard it
  await makeRoom(page)
  await remove.click()
  await expect(page.getByRole('dialog', { name: 'Getting started' })).toBeVisible()
})

test('“I need this phrase” without a connection says that it waits', async ({ page, context }) => {
  await start(page)
  await page.goto('/phrases')
  await page.getByRole('searchbox').fill('zzzz')
  await context.setOffline(true)
  await page.getByRole('button', { name: 'I need this phrase' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'It’ll go out by itself a little later' })).toBeVisible()
})

test.describe('an iPad, whose Safari says it’s a Mac', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15' })
  test('its passkeys are called iPad', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }))
    await start(page)
    await addAuthenticator(page)
    await saveProgress(page)
    await codeSheet(page).getByRole('button', { name: 'Done' }).click()
    const devices = page.getByRole('region', { name: 'Devices' })
    await expect(devices).toContainText('iPad')
    await expect(devices).not.toContainText('Mac')
  })
})

test('the reading guide’s examples come in the learner’s own voice', async ({ page }) => {
  const { audio, audioM } = deck.lexicon['ប៉ា']
  expect(audioM).toBeTruthy()
  expect(audioM).not.toBe(audio)
  await start(page)
  await page.goto('/settings')
  await page.getByRole('button', { name: /How to read the spelling/ }).click()
  const asked = page.waitForRequest((r) => r.url().includes('/content/audio/'))
  await page.getByRole('button', { name: /paa/ }).click()
  expect((await asked).url()).toContain(audioM!)
})
