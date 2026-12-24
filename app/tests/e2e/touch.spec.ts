import type { Page } from '@playwright/test'
import { existsSync } from 'node:fs'
import { chromium, webkit } from '@playwright/test'
import { deck, expect, ORIGIN, start, test, toLevel, toQuestion } from './helpers'

// The phone in the hand: its Back button, what's behind a sheet, a screen reader's place on a card.

/**
 * Android's Back button, as the page gets it: Chrome tells whatever is open (CloseWatcher) and no key is
 * pressed. A computer's Escape goes the same way once the page has had the key, so here the page doesn't get it.
 */
async function withBackButton(page: Page): Promise<() => Promise<void>> {
  await page.addInitScript(() => window.addEventListener('keydown', (e) => e.key === 'Escape' && e.stopImmediatePropagation(), true))
  return () => page.keyboard.press('Escape')
}

const sheet = (page: Page, name: string) => page.getByRole('dialog', { name })

/** A finger held on a phrase in a list opens its menu. */
async function holdRow(page: Page, id: string) {
  await page.locator(`a[href="/phrases/${id}"]`).first().dispatchEvent('pointerdown', { pointerType: 'touch', isPrimary: true, bubbles: true })
  await expect(page.getByRole('dialog')).toBeVisible()
}

test.describe('the Back button', () => {
  test('closes a sheet and stays on the screen, with what he typed', async ({ page }) => {
    const back = await withBackButton(page)
    await start(page)
    await page.goto('/study')
    await toQuestion(page)
    await page.getByRole('button', { name: 'Flag this card' }).click()
    await sheet(page, 'Flag a problem').getByLabel(/What’s off/).fill('She says something else')
    await back()
    await expect(sheet(page, 'Flag a problem')).toBeHidden()
    await expect(page).toHaveURL(/\/study/)
    await expect(page.getByRole('button', { name: /^Show (the meaning|the Khmer|one answer)/ })).toBeVisible()

    // Flagged again, it's all still there. Once sent, the next flag starts empty, not on the thank-you.
    const flag = page.getByRole('button', { name: 'Flag this card' })
    const text = sheet(page, 'Flag a problem').getByLabel(/What’s off/)
    await flag.click()
    await expect(text).toHaveValue('She says something else')
    await sheet(page, 'Flag a problem').getByRole('button', { name: 'Send flag' }).click()
    await expect(sheet(page, 'Flag a problem').getByRole('status')).toBeVisible()
    await expect(sheet(page, 'Flag a problem')).toBeHidden()
    await flag.click()
    await expect(text).toHaveValue('')
  })

  test('closes one thing at a time: a phrase’s menu, then the search', async ({ page }) => {
    const back = await withBackButton(page)
    await start(page)
    await page.getByRole('link', { name: 'Phrases', exact: true }).click()
    const box = page.getByRole('searchbox')
    await box.fill('delicious')
    await holdRow(page, 'so-delicious')
    await back()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(box).toHaveValue('delicious')
    await back()
    await expect(box).toHaveValue('')
    await expect(page.getByRole('link', { name: 'Today', exact: true })).toBeVisible() // the tabs are back
    await expect(page).toHaveURL(/\/phrases$/)
  })

  test('goes one step back in the first run, as often as there are steps', async ({ page }) => {
    const back = await withBackButton(page)
    await start(page, { keepIntro: true })
    await toLevel(page)
    const intro = sheet(page, 'Getting started')
    const first = intro.getByRole('button', { name: /^baat/ })
    for (let i = 0; i < 2 && !(await first.isVisible()); i++) {
      const heading = await intro.getByRole('heading').first().innerText()
      await back()
      await expect(intro.getByRole('heading').first()).not.toHaveText(heading)
    }
    await expect(first).toBeVisible()
  })
})

test('Escape closes only the sheet on top, not the search under it as well', async ({ page }) => {
  await start(page)
  await page.getByRole('link', { name: 'Phrases', exact: true }).click()
  const box = page.getByRole('searchbox')
  await box.fill('delicious')
  await holdRow(page, 'so-delicious')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(box).toHaveValue('delicious')
})

for (const engine of [chromium, webkit])
  test(`behind an open sheet the page stays where it was, out of reach (${engine.name()})`, async () => {
    test.skip(!existsSync(engine.executablePath()), `Playwright’s ${engine.name()} isn’t installed`)
    const browser = await engine.launch()
    try {
      const page = await browser.newPage({ baseURL: ORIGIN, serviceWorkers: 'block', viewport: { width: 390, height: 664 } })
      await start(page)
      await page.goto('/settings')
      const opener = page.getByRole('button', { name: /^Starting level/ })
      await opener.scrollIntoViewIfNeeded()
      const y = () => page.evaluate(() => scrollY)
      const before = await y()
      await opener.focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.mouse.move(195, 40) // the dark part
      await page.mouse.wheel(0, 300)
      await page.waitForTimeout(400)
      expect(await y()).toBe(before)
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press('Tab')
        expect(await page.evaluate(() => !!document.activeElement?.closest('#root'))).toBe(false)
      }
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toBeHidden()
      if (engine === chromium) await expect(opener).toBeFocused() // Safari's engine shows no focus ring here
      await expect(async () => {
        await page.mouse.wheel(0, 300)
        expect(await y()).toBeGreaterThan(before)
      }).toPass()
    } finally {
      await browser.close()
    }
  })

test('a screen reader is told the question, then the answer, then the next card', async ({ page }) => {
  await start(page)
  await page.goto('/study')
  await toQuestion(page)
  const focused = () => page.evaluate(() => (document.activeElement?.matches('h1') ? document.activeElement.textContent : null))
  await expect.poll(focused).toBeTruthy()
  const question = await focused()
  await page.getByRole('button', { name: /^Show (the meaning|the Khmer|one answer)/ }).click()
  await expect.poll(focused).not.toBe(question)
  const answer = (await focused())!
  expect(deck.notes.some((n) => answer === `${/[.?!…]$/.test(n.r) ? n.r : `${n.r}.`} ${n.en}`)).toBe(true)
  expect(question).not.toContain(answer.split('. ')[0]) // nothing is given away
  // The keys still work from there.
  await page.keyboard.press('Space')
  await expect.poll(focused).not.toBe(answer)
})

test('an answer opens at its top, however far down the question was', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 })
  await start(page)
  await page.goto('/study')
  await toQuestion(page)
  const main = page.getByRole('main')
  // Room to scroll, whatever this card has.
  await main.evaluate((el) => ((el.firstElementChild as HTMLElement).style.minHeight = '900px'))
  await main.evaluate((el) => (el.scrollTop = 200))
  await page.getByRole('button', { name: /^Show (the meaning|the Khmer|one answer)/ }).click()
  await expect(page.getByRole('button', { name: /^Got it/ })).toBeVisible()
  expect(await main.evaluate((el) => el.scrollTop)).toBe(0)
})

test('zoomed in with two fingers, a drag moves the view and doesn’t change the phrase', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: ORIGIN, hasTouch: true, isMobile: true, viewport: { width: 360, height: 616 }, serviceWorkers: 'block' })
  try {
    const page = await context.newPage()
    await start(page)
    const cdp = await context.newCDPSession(page)
    const zoom = async (pageScaleFactor: number) => {
      await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor })
      await expect(page.locator('html[data-zoomed]')).toHaveCount(pageScaleFactor > 1 ? 1 : 0)
    }
    /** One finger, to the left. */
    const drag = async () => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 220, y: 300 }] })
      for (let i = 1; i <= 8; i++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 220 - 20 * i, y: 300 }] })
        await page.waitForTimeout(16)
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    const left = () => page.evaluate(() => visualViewport!.pageLeft)
    await page.goto('/study')
    await toQuestion(page)
    await zoom(2)
    await drag()
    await expect.poll(left).toBeGreaterThan(50)
    await page.goto('/phrases/so-delicious')
    await expect(page.getByRole('main').getByRole('heading').first()).toBeVisible()
    await zoom(2)
    await drag()
    await expect.poll(left).toBeGreaterThan(50)
    await expect(page).toHaveURL(/so-delicious$/)
    await zoom(1)
    await drag()
    await expect(page).not.toHaveURL(/so-delicious$/)
  } finally {
    await context.close()
  }
})

test('the browser’s tab says which screen it is', async ({ page }) => {
  await start(page)
  await expect(page).toHaveTitle('Khmer Daily')
  await page.getByRole('link', { name: 'Phrases', exact: true }).click()
  await expect(page).toHaveTitle('Phrases · Khmer Daily')
  await page.reload()
  await expect(page).toHaveTitle('Phrases · Khmer Daily')
  await page.goto('/study')
  await expect(page).toHaveTitle('Khmer Daily')
})

test('the screen stays on while a phrase is shown big, and only then', async ({ page }) => {
  await page.addInitScript(() => {
    const locks = { held: 0 }
    Object.assign(window, { locks })
    const request = async () => (locks.held++, { release: async () => void locks.held-- })
    Object.defineProperty(navigator, 'wakeLock', { value: { request } })
  })
  const held = () => page.evaluate(() => (window as unknown as { locks: { held: number } }).locks.held)
  await start(page)
  await page.goto('/phrases/so-delicious')
  expect(await held()).toBe(0)
  await page.getByRole('button', { name: /Show/ }).first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect.poll(held).toBe(1)
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await expect.poll(held).toBe(0)
})
