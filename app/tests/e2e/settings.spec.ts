import type { BrowserContext } from '@playwright/test'
import type { SyncResponse } from '../../src/shared/api'
import { copyPasskeys, expect, newDevice, ORIGIN, signIn, signUp, test } from './helpers'

async function serverSettings(context: BrowserContext) {
  const res = await context.request.post(`${ORIGIN}/api/sync`, { data: { since: 0, events: [] }, headers: { Origin: ORIGIN } })
  return ((await res.json()) as SyncResponse).settings?.value
}

test('minutes a day and theme persist after a reload and sync to another device', async ({ page, context, browser, ip }) => {
  const passkey = await signUp(page)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()

  const minutes = page.getByRole('radiogroup', { name: 'Minutes a day' })
  await expect(minutes.getByRole('radio', { name: '10' })).toBeChecked()
  await minutes.getByRole('radio', { name: '20' }).click()
  await expect(minutes.getByRole('radio', { name: '20' })).toBeChecked()

  const theme = page.getByRole('radiogroup', { name: 'Theme' })
  await theme.getByRole('radio', { name: 'Dark' }).click()
  await expect(theme.getByRole('radio', { name: 'Dark' })).toBeChecked()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(minutes.getByRole('radio', { name: '20' })).toBeChecked()
  await expect(theme.getByRole('radio', { name: 'Dark' })).toBeChecked()

  // Today follows the choice.
  await page.getByRole('link', { name: 'Today', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Your first session' })).toContainText(/12\s*new phrases/)

  await expect.poll(() => serverSettings(context), { timeout: 15_000 }).toMatchObject({ minutesPerDay: 20, theme: 'dark' })
  const laptop = await newDevice(browser, ip)
  await copyPasskeys(passkey, laptop.auth)
  await signIn(laptop.page)
  await expect(laptop.page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(laptop.page.getByRole('region', { name: 'Your first session' })).toContainText(/12\s*new phrases/)
  await laptop.page.getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(laptop.page.getByRole('radiogroup', { name: 'Minutes a day' }).getByRole('radio', { name: '20' })).toBeChecked()
  await laptop.context.close()
})

test('devices: this phone is in the list and isn’t offered again; one that doesn’t know yet hears that it’s all set', async ({ page }) => {
  await signUp(page)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  const devices = page.getByRole('region', { name: 'Devices' })
  // It could be removed: the backup code is a way back in too.
  await expect(devices.getByRole('button', { name: /^Remove / })).toBeEnabled()

  await devices.getByRole('button', { name: /^Rename / }).click()
  await devices.getByLabel('Passkey name').fill('Pixel 7')
  await devices.getByRole('button', { name: 'Save' }).click()
  await expect(devices.getByText('Pixel 7')).toBeVisible()
  await page.reload()
  await expect(devices.getByText('Pixel 7')).toBeVisible()

  // Made here, so there's nothing to add.
  const add = devices.getByRole('button', { name: 'Add this device' })
  await expect(devices.getByText('This device · ')).toBeVisible()
  await expect(add).toHaveCount(0)
  await expect(devices.getByText(/^Lost a phone or tablet\?/)).toBeVisible() // nor does the text below speak of adding it

  // A passkey from before the phone kept a note of it.
  await page.evaluate(() => localStorage.removeItem('kd-passkey'))
  await page.reload()
  await add.click()
  await expect(devices.getByText('This device already has your passkey, so it’s all set.')).toBeVisible()
  await expect(add).toHaveCount(0)
})

test('feedback from Settings goes to the flags list, no account needed', async ({ page }) => {
  await page.goto('/settings')
  await page.getByRole('button', { name: /Questions or feedback/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Questions or feedback' })
  await expect(sheet.getByRole('button', { name: 'Send' })).toBeDisabled()
  await sheet.getByLabel('Your message').fill('More market phrases please')
  await sheet.getByLabel('How to reach you (optional)').fill('@someone')
  // He sees what goes along with it.
  await expect(sheet).toContainText(/Sent with it, to help find the problem: \S+, Chrome \d+, app /)
  const sent = page.waitForResponse((r) => r.url().endsWith('/api/flags') && r.request().method() === 'POST')
  await sheet.getByRole('button', { name: 'Send' }).click()
  const body = (await sent).request().postDataJSON()
  expect(body).toMatchObject({ noteId: 'app', kind: 'comment', text: 'More market phrases please', suggestion: '@someone', phone: expect.stringMatching(/Chrome \d+, app /) })
  await expect(page.getByRole('status').filter({ hasText: 'Thanks! Sent.' })).toBeVisible()
  await expect(sheet).toBeHidden()
})
