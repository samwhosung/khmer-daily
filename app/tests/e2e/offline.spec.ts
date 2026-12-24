import accounts from '../../src/web/lib/i18n/accounts'
import offline from '../../src/web/lib/i18n/offline'
import { copyPasskeys, expect, gotIt, newDevice, serverEvents, signIn, signUp, start, studyCounts, test, todayCounts, toQuestion } from './helpers'

test('study offline, then the answers sync when the connection comes back', async ({ page, context, browser, ip }) => {
  const passkey = await signUp(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await toQuestion(page)

  await context.setOffline(true)
  for (let i = 0; i < 3; i++) {
    await gotIt(page)
  }
  await expect.poll(() => studyCounts(page)).toEqual({ new: 4, learning: 3, due: 0 })
  await page.getByRole('button', { name: 'End session' }).click()

  // Today says so, quietly.
  const badge = page.getByRole('button', { name: /^Offline · 3 not backed up/ })
  await expect(badge).toBeVisible()
  await expect.poll(() => todayCounts(page)).toEqual({ new: 4, learning: 3, due: 0 })

  // Back online: the 'online' event syncs right away.
  await context.setOffline(false)
  await expect(page.getByRole('button', { name: /^All backed up/ })).toBeVisible()
  const events = await serverEvents(context)
  expect(events).toHaveLength(3)
  expect(events.every((e) => e.kind === 'review' && e.rating === 3)).toBe(true)

  // And another device sees them.
  const other = await newDevice(browser, ip)
  await copyPasskeys(passkey, other.auth)
  await signIn(other.page)
  await expect.poll(() => todayCounts(other.page)).toEqual({ new: 4, learning: 3, due: 0 })
  await other.context.close()
})

test('without a signal the top of Today stays one line, down to 320 px with large text', async ({ page, context }) => {
  await signUp(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await toQuestion(page)
  await context.setOffline(true)
  await gotIt(page)
  await page.getByRole('button', { name: 'End session' }).click()
  const badge = page.getByRole('button', { name: /^Offline · 1 not backed up/ })
  const date = page.getByText(/^\w+day, \w+ \d+$/)
  // 213 px: a page 320 px wide with the phone's text at 150 %.
  for (const [width, both] of [[412, true], [320, false], [213, false]] as const) {
    await page.setViewportSize({ width, height: 640 })
    await expect(badge).toBeInViewport({ ratio: 1 })
    await expect(badge.getByText('Offline')).toBeInViewport({ ratio: 1 })
    if (both) await expect(date).toBeInViewport({ ratio: 1 })
    else await expect(date).not.toBeInViewport()
    expect((await badge.getByText('Offline').locator('..').boundingBox())!.height).toBeLessThan(25)
    await page.screenshot({ path: `test-results/offline-${width}.png` })
  }
})

test('signing out while offline keeps the unsynced answer; it goes up at the next sign-in', async ({ page, context }) => {
  await signUp(page)
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await gotIt(page)
  await page.getByRole('button', { name: 'End session' }).click()
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.getByRole('button', { name: /^Keep my progress/ }).click()
  await expect(page.getByRole('region', { name: 'Back up your progress' })).toBeVisible()

  await page.getByRole('link', { name: 'Today', exact: true }).click()
  await expect.poll(() => todayCounts(page)).toEqual({ new: 6, learning: 1, due: 0 })

  await context.setOffline(false)
  await signIn(page)
  await expect.poll(() => todayCounts(page)).toEqual({ new: 6, learning: 1, due: 0 })
  await expect.poll(async () => (await serverEvents(context)).length, { timeout: 15_000 }).toBe(1)
})

test('handing the phone on without a connection: says what would be lost, and that it takes one to get back in', async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 616 })
  await signUp(page)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  const sheet = page.getByRole('dialog', { name: 'Sign out' })
  const remove = sheet.getByRole('button', { name: accounts.en.signOut.remove })
  await expect(remove).toBeEnabled()
  await expect(sheet.getByText(offline.en.signOut)).toHaveCount(0) // connected: nothing to say
  await sheet.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('link', { name: 'Today', exact: true }).click()
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await gotIt(page)
  await gotIt(page)
  await page.getByRole('button', { name: 'End session' }).click()
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(sheet.getByText(offline.en.signOut)).toBeVisible()
  await expect(remove).toContainText(accounts.en.signOut.unsaved(2))
  await page.screenshot({ path: 'test-results/sign-out-offline.png' })
})

test('without an account, losing the connection is nothing to worry about on Today', async ({ page, context }) => {
  await start(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await gotIt(page)
  await page.getByRole('button', { name: 'End session' }).click()
  await context.setOffline(true)
  await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false)
  await expect.poll(() => todayCounts(page)).toMatchObject({ learning: 1 })
  await expect(page.getByRole('button', { name: /Offline|backed up/ })).toHaveCount(0)
})
