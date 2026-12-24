import type { Page } from '@playwright/test'
import common from '../../src/web/lib/i18n/common'
import intro from '../../src/web/lib/i18n/intro'
import play from '../../src/web/lib/i18n/play'
import { clearDrawings, deckEn, expect, firstCards, gotIt, ORIGIN, seedAnswers, start, storedEvents, test } from './helpers'

// The practice games' way in: the strip on Today, and who gets which game.
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

const EN = ORIGIN.replace('//', '//en.')
const strip = (page: Page, t = play.en) => page.getByRole('navigation', { name: t.strip.label })
const tiles = (page: Page) => strip(page).getByRole('link')

/** Two new phrases a day, to get through a first day quickly. */
const shortDays = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('khmer-daily')
        open.onsuccess = () => {
          const tx = open.result.transaction('settings', 'readwrite')
          tx.objectStore('settings').put({ value: { newPerDay: 2 }, updatedAt: Date.now(), dirty: false }, 'current')
          tx.oncomplete = () => (open.result.close(), resolve())
        }
      }),
  )

test('a new person sees no strip until the first day is done', async ({ page }) => {
  await start(page)
  await shortDays(page)
  await page.reload()
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await gotIt(page)
  await page.getByRole('button', { name: 'End session' }).click()
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible()
  await expect(strip(page)).toHaveCount(0)

  await page.getByRole('button', { name: 'Continue' }).click()
  await gotIt(page)
  await page.getByRole('button', { name: 'Check them now' }).click()
  await gotIt(page)
  await gotIt(page)
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'All done for today' })).toBeVisible()
  // Two phrases are enough for no game yet: only what doesn't need any.
  await expect(tiles(page)).toHaveText([/Heading out$/, /Sounds$/])
})

test('the start screen is gone for good once the app has drawn: a game still on its way can’t bring it back', async ({ page }) => {
  expect(await (await page.request.get('/')).text()).toContain('id="hello"') // it's on the page the server sends
  await start(page)
  await expect(page.locator('#hello')).toHaveCount(0)
})

test('a month in, every game is there; the row scrolls, and its cut-off tile shows there’s more', async ({ page }) => {
  await clearDrawings(page)
  await start(page)
  await seedAnswers(page, firstCards(450))
  await expect(tiles(page)).toHaveText([/Heading out$/, /Sounds$/, /Pictures$/, /Your part$/, /Comebacks$/, /Prices$/, /Mix it up$/])
  await expect(strip(page).locator('svg[data-art]')).toHaveCount(7)

  for (const width of [360, 375, 390, 412, 430]) {
    await page.setViewportSize({ width, height: 844 })
    const boxes = await Promise.all((await tiles(page).all()).map(async (x) => (await x.boundingBox())!))
    // One tile crosses the edge, with a good part of it on both sides.
    const across = boxes.find((b) => b.x < width && b.x + b.width > width)
    expect(across, `a tile is cut off at ${width}`).toBeTruthy()
    expect(width - across!.x).toBeGreaterThan(20)
    expect(Math.min(...boxes.map((b) => Math.min(b.width, b.height)))).toBeGreaterThanOrEqual(44)
    // Only the row scrolls, never the page.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
  await tiles(page).last().scrollIntoViewIfNeeded()
  await expect(tiles(page).last()).toBeInViewport({ ratio: 1 })
  // The heading doesn't go with it.
  await expect(strip(page).getByRole('heading')).toBeInViewport({ ratio: 1 })
})

test('a new game’s tile comes at the end: the others stay where they are', async ({ page }) => {
  await clearDrawings(page)
  await start(page)
  let before: string[] = []
  for (const n of [15, 25, 53, 80, 450]) {
    await seedAnswers(page, firstCards(n))
    await expect(tiles(page).filter({ hasText: 'Pictures' })).toHaveCount(1) // the last to load
    const now = await tiles(page).allInnerTexts()
    expect(now.slice(0, before.length)).toEqual(before)
    before = now
  }
  expect(before).toHaveLength(7)
})

test('each tile opens its game; closing goes back without asking, and nothing is logged', async ({ page }) => {
  await clearDrawings(page)
  await start(page)
  await seedAnswers(page, firstCards(450))
  const before = await storedEvents(page)
  for (const [name, path] of [
    ['Mix it up', '/play/mix'],
    ['Comebacks', '/play/comebacks'],
    ['Pictures', '/play/pictures'],
  ]) {
    await strip(page).getByRole('link', { name, exact: true }).click()
    await expect(page).toHaveURL(`${ORIGIN}${path}`)
    await page.getByRole('region', { name }).getByRole('button', { name: 'Close' }).click()
    await expect(page).toHaveURL(`${ORIGIN}/`)
  }
  for (const [name, path] of [
    ['Heading out', '/packs'],
    ['Your part', '/play/part'],
  ]) {
    await strip(page).getByRole('link', { name, exact: true }).click()
    await expect(page).toHaveURL(`${ORIGIN}${path}`)
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page).toHaveURL(`${ORIGIN}/`)
  }
  expect(await storedEvents(page)).toEqual(before)
})

test('a game without enough for a round isn’t offered, and its link goes home', async ({ page }) => {
  await start(page)
  await seedAnswers(page, firstCards(8))
  await expect(tiles(page)).toHaveText([/Heading out$/, /Sounds$/])
  for (const path of ['/play/mix', '/play/comebacks', '/play/pictures', '/play/part', '/play/part/no-such-conversation']) {
    await page.goto(path)
    await expect(page).toHaveURL(`${ORIGIN}/`)
  }
  await page.goto('/packs/no-such-set')
  await expect(page).toHaveURL(`${ORIGIN}/packs`)
})

test('English Daily has Comebacks and Your part, once there’s enough (the other games: english-more.spec.ts)', async ({ page }) => {
  await page.goto(`${EN}/`)
  const sheet = page.getByRole('dialog', { name: intro.km.first.label })
  await sheet.getByRole('button', { name: intro.km.skip }).click()
  await expect(sheet).toBeHidden()
  await expect(strip(page, play.km)).toHaveCount(0)
  await seedAnswers(page, firstCards(200, deckEn))
  await expect(strip(page, play.km).getByRole('link', { name: play.km.strip.part })).toBeVisible()
  await strip(page, play.km).getByRole('link', { name: play.km.strip.comebacks }).click()
  await page.getByRole('button', { name: common.km.close }).click()
  await expect(page).toHaveURL(`${EN}/`)
})
