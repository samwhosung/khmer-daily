import { devices, type Page } from '@playwright/test'
import { deck, expect, gotIt, seedAnswers, start, test } from './helpers'

const iPhone = devices['iPhone 13']
const tip = (page: Page) => page.getByRole('region', { name: 'Put it on your Home Screen' })

test.describe('on an iPhone, in Safari', () => {
  test.use({ userAgent: iPhone.userAgent, viewport: iPhone.viewport, deviceScaleFactor: iPhone.deviceScaleFactor, isMobile: true, hasTouch: true })

  test('Today shows how to add it to the Home Screen; Not now hides it for two weeks, Settings keeps it', async ({ page }) => {
    await start(page)
    await expect(tip(page)).toBeVisible()
    await expect(tip(page)).toContainText('Add to Home Screen')
    // Nothing learned yet: nothing to bring along, so no word about backing up.
    await expect(tip(page).getByRole('button', { name: 'Back it up' })).toHaveCount(0)

    await tip(page).getByRole('button', { name: 'Not now' }).click()
    await expect(tip(page)).toBeHidden()
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hello')
    await expect(page.getByRole('button', { name: 'Let’s go' })).toBeVisible()
    await expect(tip(page)).toBeHidden()

    await page.goto('/settings')
    const row = page.getByRole('button', { name: /^Put it on your Home Screen/ })
    await expect(row).toHaveAttribute('aria-expanded', 'false')
    await row.click()
    await expect(page.getByText('Add to Home Screen')).toBeVisible()

    // Two weeks on, and for whoever said it before December 2026 (a plain "1", for ever): back.
    for (const until of [String(Date.now() - 1000), '1']) {
      await page.evaluate((v) => localStorage.setItem('kd-install-tip-hidden', v), until)
      await page.goto('/')
      await expect(tip(page)).toBeVisible()
    }
  })

  test('with progress and no account, it says to back up first and goes straight there', async ({ page }) => {
    await start(page)
    await page.getByRole('button', { name: 'Let’s go' }).click()
    await gotIt(page)
    await page.getByRole('button', { name: 'End session' }).click()

    await expect(tip(page)).toContainText('starts fresh')
    await tip(page).getByRole('button', { name: 'Back it up' }).click()
    await expect(page).toHaveURL(/\/settings#sync$/)
    await expect(page.getByRole('region', { name: 'Back up your progress' })).toBeInViewport()
  })

  test('without a backup, Today and Settings say that Safari may delete it all after a week away', async ({ page }) => {
    await start(page)
    await tip(page).getByRole('button', { name: 'Not now' }).click()
    await seedAnswers(page, deck.notes.filter((n) => n.dir === 'LS' && !n.adult).slice(0, 60).map((n) => `${n.id}:listen`))
    await expect(page.getByText(/^If you don’t open this for a week, Safari may delete your \d+ phrases\./)).toBeVisible()
    await page.getByRole('link', { name: 'Back them up' }).click()
    await expect(page.getByRole('region', { name: 'Back up your progress' })).toContainText('Safari may delete what you’ve learned')
  })

  test('opened from the Home Screen, there is no tip', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
    await start(page)
    await expect(page.getByRole('button', { name: 'Let’s go' })).toBeVisible()
    await expect(tip(page)).toBeHidden()
  })

  test('the first opening from the Home Screen says where his progress is, and leads to signing in', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
    await start(page, { keepIntro: true })
    await expect(page.getByText('Already have an account?')).toHaveCount(0)
    const bring = page.getByRole('button', { name: 'Backed up in Safari? Bring your progress here' })
    // Above the first question, not under it.
    expect((await bring.boundingBox())!.y).toBeLessThan((await page.getByRole('heading', { name: /^Men say/ }).boundingBox())!.y)
    await bring.click()
    const sheet = page.getByRole('dialog', { name: 'Sign in' })
    await expect(sheet.getByText('No code yet? In Safari: Settings, then look under “Backup”.')).toBeVisible()
  })
})

test('on a computer, there is no tip', async ({ page }) => {
  await start(page)
  await expect(page.getByRole('button', { name: 'Let’s go' })).toBeVisible()
  await expect(page.getByRole('region', { name: /Home Screen|Install the app/ })).toHaveCount(0)
  await page.goto('/settings')
  await expect(page.getByRole('region', { name: 'Sounds without signal' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Put it on your Home Screen/ })).toHaveCount(0)
})
