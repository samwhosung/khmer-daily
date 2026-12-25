import type { Page } from '@playwright/test'
import { addAuthenticator, copyPasskeys, deck, expect, gotIt, newDevice, seedAnswers, serverEvents, signIn, signUp, start, studyCounts, test, todayCounts } from './helpers'

/** What Today's breakdown is made of (its `data-*` attributes). */
async function expectToday(page: Page, counts: { due: number; learning: number; new: number }) {
  await expect.poll(() => todayCounts(page)).toEqual(counts)
}

/** Start a session, answer `n` new cards with Got it, and go back to Today. */
async function studyGood(page: Page, n: number, newBefore = 7) {
  await page.getByRole('button', { name: /^(Let’s go|Start|Continue)$/ }).click()
  for (let i = 0; i < n; i++) {
    await gotIt(page)
  }
  await expect.poll(() => studyCounts(page)).toMatchObject({ new: newBefore - n })
  await page.getByRole('button', { name: 'End session' }).click()
  await expect(page).toHaveURL(/\/$/)
}

test('no sign-in: the app opens on Today, and progress stays on the device', async ({ page }) => {
  const syncCalls: string[] = []
  page.on('request', (r) => r.url().includes('/api/sync') && syncCalls.push(r.url()))

  await start(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Hello\s*👋?$/)
  const first = page.getByRole('region', { name: 'Your first session' })
  await expect(first).toContainText(/7\s*new phrases/)
  await studyGood(page, 3)
  await expectToday(page, { due: 0, learning: 3, new: 4 })

  // Nothing to sync, so no sync badge, and nothing sent.
  await expect(page.getByRole('button', { name: /backed up|backing up/i })).toHaveCount(0)
  await page.reload()
  await expectToday(page, { due: 0, learning: 3, new: 4 })
  await expect(page.getByRole('list', { name: 'Breakdown' })).toHaveText(/^4 new phrases\s*3 to review$/)
  expect(syncCalls).toEqual([])

  // Old links to the sign-in page land on Today.
  await page.goto('/welcome')
  await expect(page).toHaveURL(/\/$/)

  // Backing up waits at the bottom of Settings.
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Back up your progress' })).toContainText('Only on this device')
})

test('an account takes just a name and a tap; the progress so far goes up', async ({ page, context }) => {
  await start(page)
  await studyGood(page, 2)
  await addAuthenticator(page)

  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  const setUp = page.getByRole('region', { name: 'Back up your progress' })
  await setUp.getByRole('button', { name: 'Back it up' }).click()
  await expect(setUp.getByRole('button', { name: 'Save my progress' })).toBeDisabled()
  await setUp.getByLabel('Your name').fill('Sam')
  await setUp.getByRole('button', { name: 'Save my progress' }).click()
  await page.getByRole('dialog', { name: 'Your backup code' }).getByRole('button', { name: 'Done' }).click()
  const synced = page.getByRole('region', { name: 'Backup', exact: true })
  await expect(synced).toContainText('Sam')
  await expect(synced).toContainText(/Backed up/)
  expect(await serverEvents(context)).toHaveLength(2)

  await page.getByRole('link', { name: 'Today', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Hello, Sam/)
  await expectToday(page, { due: 0, learning: 2, new: 5 })
})

test('signing out keeps progress on the device; signing in again catches the server up', async ({ page, context }) => {
  await signUp(page)
  await studyGood(page, 3)
  await expect(page.getByRole('button', { name: /^All backed up/ })).toBeVisible({ timeout: 15_000 })

  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.getByRole('button', { name: /^Keep my progress/ }).click()
  // They are in the account too: nothing about "only on this device".
  await expect(page.getByRole('region', { name: 'Back up your progress' })).toContainText('You’re signed out')
  await expect(page.getByRole('region', { name: 'Back up your progress' })).not.toContainText('Only on this device')

  // Still all here, just not syncing.
  await page.getByRole('link', { name: 'Today', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Hello\s*👋?$/)
  await expectToday(page, { due: 0, learning: 3, new: 4 })
  await studyGood(page, 1, 4)
  await expectToday(page, { due: 0, learning: 4, new: 3 })

  // Back in with the passkey: the answer made while signed out goes up, no first-run guide.
  await signIn(page)
  await expectToday(page, { due: 0, learning: 4, new: 3 })
  await expect(page.getByRole('dialog', { name: 'Getting started' })).toBeHidden()
  await expect.poll(async () => (await serverEvents(context)).length, { timeout: 15_000 }).toBe(4)
})

test('answers made right before the page closes are not lost', async ({ page, context }) => {
  await signUp(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  for (let i = 0; i < 2; i++) {
    await gotIt(page)
  }
  // Straight away, as when the phone kills the app: the page-hide sync still gets out.
  await page.reload()
  await page.getByRole('button', { name: 'End session' }).click()
  await expectToday(page, { due: 0, learning: 2, new: 5 })
  expect(await serverEvents(context)).toHaveLength(2)
})

test('a second device signs in with the same passkey; both devices’ progress merges', async ({ page, browser, ip }) => {
  const phone = await signUp(page)
  await studyGood(page, 2)
  await expectToday(page, { due: 0, learning: 2, new: 5 })
  // The answers sync a few seconds after the last one (or right away from the badge).
  await expect(page.getByRole('button', { name: /^All backed up/ })).toBeVisible({ timeout: 15_000 })

  // The laptop was used without sync first: its first card is the phone's first card too.
  const laptop = await newDevice(browser, ip)
  await start(laptop.page)
  await studyGood(laptop.page, 1)
  await copyPasskeys(phone, laptop.auth)
  await signIn(laptop.page)
  // Merged: card 1 now has two Got its (graduated out of learning), card 2 one.
  await expectToday(laptop.page, { due: 0, learning: 1, new: 5 })
  await expect.poll(async () => (await serverEvents(laptop.context)).length, { timeout: 15_000 }).toBe(3)

  // Study on the second device; the first one picks it up on its next sync.
  await studyGood(laptop.page, 1, 5)
  await expectToday(laptop.page, { due: 0, learning: 2, new: 4 })
  await expect(laptop.page.getByRole('button', { name: /^All backed up/ })).toBeVisible({ timeout: 15_000 })
  expect(await serverEvents(laptop.context)).toHaveLength(4)

  await page.getByRole('button', { name: /^All backed up/ }).click()
  await expectToday(page, { due: 0, learning: 2, new: 4 })
  await laptop.context.close()
})

test('joining an account keeps the account’s settings, not the new phone’s; the answers merge', async ({ page, browser, ip }) => {
  const passkey = await signUp(page)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  const minutes = (p: Page, n: number) => p.getByRole('radiogroup', { name: 'Minutes a day' }).getByRole('radio', { name: `${n}`, exact: true })
  await minutes(page, 20).click()
  await page.getByRole('switch', { name: /^Bedroom, nightlife & swearing/ }).click()
  await expect(page.getByRole('region', { name: 'Backup', exact: true })).toContainText('Backed up', { timeout: 15_000 })
  // Give the change time to be the one that synced: the server has it.
  const account = async (p: Page) => (await (await p.request.post('/api/sync', { data: { since: 0, events: [] }, headers: { Origin: new URL(p.url()).origin } })).json()).settings
  await expect.poll(async () => (await account(page))?.value, { timeout: 15_000 }).toMatchObject({ minutesPerDay: 20, adult: true })

  // Later, a new phone: tried out first, with its own (newer) settings and an answer.
  const phone = await newDevice(browser, ip)
  await start(phone.page)
  await studyGood(phone.page, 1)
  await phone.page.getByRole('link', { name: 'Settings', exact: true }).click()
  await minutes(phone.page, 5).click()
  await expect(minutes(phone.page, 5)).toBeChecked()
  await phone.page.getByRole('radiogroup', { name: 'Theme' }).getByRole('radio', { name: 'Dark' }).click()
  await copyPasskeys(passkey, phone.auth)
  await signIn(phone.page)

  await phone.page.getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(minutes(phone.page, 20)).toBeChecked()
  await expect(phone.page.locator('html')).not.toHaveAttribute('data-theme', 'dark')
  await expect(phone.page.getByRole('switch', { name: /^Bedroom, nightlife & swearing/ })).toHaveAttribute('aria-checked', 'true')
  await expect.poll(async () => (await serverEvents(phone.context)).length, { timeout: 15_000 }).toBe(1)
  expect((await account(page)).value).toMatchObject({ minutesPerDay: 20, theme: 'system' })

  // From here on it's one account: a change on the phone reaches the first device.
  await minutes(phone.page, 30).click()
  await expect.poll(async () => (await account(page)).value.minutesPerDay, { timeout: 15_000 }).toBe(30)
  await phone.context.close()
})

test('from 50 answers without an account, Today offers to back them up; Not now is for two weeks', async ({ page }) => {
  await start(page)
  const line = page.getByText(/^Your \d+ phrases are only on this device\./)
  const cards = deck.notes.filter((n) => n.dir === 'LS' && !n.adult).map((n) => `${n.id}:listen`)
  await seedAnswers(page, cards.slice(0, 49))
  await expect(page.getByRole('link', { name: 'Heading out', exact: true })).toBeVisible()
  await expect(line).toHaveCount(0)
  await seedAnswers(page, cards.slice(49, 60))
  await expect(line).toContainText(/^Your \d+ phrases are only on this device\./)

  await page.getByRole('link', { name: 'Back them up' }).click()
  await expect(page).toHaveURL(/\/settings#sync$/)
  await expect(page.getByRole('region', { name: 'Back up your progress' })).toBeInViewport()

  await page.goto('/')
  await line.locator('..').getByRole('button', { name: 'Not now' }).click()
  await expect(line).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('link', { name: 'Heading out', exact: true })).toBeVisible()
  await expect(line).toHaveCount(0)
  await page.evaluate(() => localStorage.setItem('kd-backup-hidden-until', String(Date.now() - 1)))
  await page.reload()
  await expect(line).toBeVisible()
})
