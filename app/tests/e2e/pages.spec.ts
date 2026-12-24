import type { Page } from '@playwright/test'
import { ORIGIN, deck, expect, start, test } from './helpers'

// The pages for everybody (deck/publish/pages.py, server/pages.ts), as they come from the real server with the real deck.
const EN = ORIGIN.replace('//', '//en.')

const phrase = deck.notes.find((n) => n.theme === 'market' && n.dir.includes('S') && !n.adult)!
const heard = (page: Page) => {
  const files: string[] = []
  page.on('request', (r) => void (r.url().includes('/content/audio/') && files.push(r.url().split('/').pop()!)))
  return files
}

test('a theme’s page: the sounds play, in the voice you pick, and it leads into the app', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 616 })
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  const files = heard(page)
  await page.goto(`/khmer/market#${phrase.id}`)
  await expect(page).toHaveTitle('Khmer phrases for the market · Khmer Daily')
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${ORIGIN}/khmer/market`)
  const row = page.locator(`[id="${phrase.id}"]`)
  await expect(row).toBeInViewport()
  await row.locator('.play').first().click()
  await expect.poll(() => files).toContain(phrase.sayAudio)

  const hers = row.locator('.play[data-hers]')
  if (await hers.count()) {
    await page.getByText('a woman’s').click()
    await hers.click()
    await expect.poll(() => files).toContain(await hers.getAttribute('data-hers'))
    await page.reload()
    await expect(page.getByRole('radio', { name: 'a woman’s' })).toBeChecked()
  }

  // Nothing sticks out to the side, on a narrow phone with big letters either.
  await page.setViewportSize({ width: 320, height: 600 })
  await page.addStyleTag({ content: 'html{font-size:150%}' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  expect(errors).toEqual([]) // the content policy refuses nothing on it

  await page.getByRole('link', { name: 'Learn these in the app' }).first().click()
  await expect(page.getByRole('heading', { name: 'Market', level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: 'These phrases as a page to print' })).toHaveAttribute('href', '/khmer/market?voice=his')
})

test('a conversation plays through, line by line, and stops on a second tap', async ({ page }) => {
  await page.goto('/khmer/talk')
  const first = page.locator('.talks > li').first()
  const files = heard(page)
  const all = (await first.locator('.play').first().getAttribute('data-his'))!.split(' ')
  await first.locator('.play').first().click()
  await expect(first.locator('.line').first()).toHaveClass(/now/)
  await expect.poll(() => new Set(files), { timeout: 30_000 }).toEqual(new Set(all))
  const on = page.locator('.now, .play.on')
  await expect(on).toHaveCount(0, { timeout: 30_000 })
  await first.locator('.play').first().click()
  await expect(on).toHaveCount(2)
  await first.locator('.play').first().click()
  await expect(on).toHaveCount(0)
})

test('on paper: the phrases and where they’re from, no buttons', async ({ page }) => {
  await page.goto('/khmer/market')
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.play, header, .do').filter({ visible: true })).toHaveCount(0)
  await expect(page.getByText(`${new URL(ORIGIN).host}/khmer/market`)).toBeVisible()
  await expect(page.getByText('CC BY-SA 4.0').first()).toBeVisible()
})

test('one part alone on paper, and one wording of a phrase that has two', async ({ page }) => {
  await page.addInitScript(() => (window.print = () => {}))
  await start(page)
  // From a part in the app to the same part of the page.
  const kids = deck.themes.find((t) => t.id === 'kids')!.groups!
  await page.goto(`/phrases?theme=kids&group=${encodeURIComponent(kids[3])}`)
  const href = (await page.getByRole('link', { name: 'These phrases as a page to print' }).getAttribute('href'))!
  await page.goto(href.replace('voice=his', 'voice=hers'))
  await expect(page).toHaveURL(/\/khmer\/kids#part-/) // whose voice is kept, not shown
  await expect(page.getByRole('radio', { name: 'a woman’s' })).toBeChecked()
  await expect(page.getByRole('heading', { name: kids[3] })).toBeInViewport()

  const shown = page.locator('main h2').filter({ visible: true })
  await page.emulateMedia({ media: 'print' })
  await expect(shown).toHaveText([kids[3]])
  await expect(page.locator('.his').filter({ visible: true })).toHaveCount(0)
  await page.emulateMedia({ media: 'screen' })
  await page.getByRole('button', { name: `Print: ${kids[1]}` }).click()
  await page.emulateMedia({ media: 'print' })
  await expect(shown).toHaveText([kids[1]])
  await page.emulateMedia({ media: 'screen' })
  await page.getByText('a man’s').click()
  await page.getByRole('button', { name: 'Print', exact: true }).click()
  await page.emulateMedia({ media: 'print' })
  await expect(shown).toHaveCount(await page.locator('main h2').count())
  await expect(page.locator('.hers').filter({ visible: true })).toHaveCount(0)
})

test('English Daily’s are in Khmer; an address without a page shows the list', async ({ page }) => {
  await page.goto(`${EN}/english/food`)
  await expect(page.locator('html')).toHaveAttribute('lang', 'km')
  await expect(page.locator('.list b[lang=en]').first()).toBeVisible()
  expect((await page.goto('/khmer/nope'))!.status()).toBe(404)
  await page.getByRole('link', { name: 'Market' }).click()
  await expect(page).toHaveURL(/\/khmer\/market$/)
})

test.describe('with the app on the phone', () => {
  test.use({ serviceWorkers: 'allow' })
  test('the app’s offline worker leaves the pages alone, also with what Facebook adds to a link', async ({ page }) => {
    await start(page)
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload()
    expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
    for (const url of ['/khmer?fbclid=abc', '/khmer/market', '/khmer/market?fbclid=abc']) {
      await page.goto(url)
      await expect(page.locator('h1')).toContainText(/Khmer phrases/)
    }
    expect(await (await page.goto('/sitemap.xml'))!.text()).toContain('/khmer/market</loc>')
    // The books and tables too. (Without a full build there are none, and then the list says so; the app would open Today.)
    expect((await page.goto('/files/no-such-book.pdf?fbclid=abc'))!.status()).toBe(404)
    // Its own addresses are still its own.
    await page.goto('/phrases?theme=market')
    await expect(page.getByRole('heading', { name: 'Market', level: 1 })).toBeVisible()
  })
})
