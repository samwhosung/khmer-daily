import type { Page } from '@playwright/test'
import { SAY_TODAY } from '../../src/web/components/study/sayToday'
import intro from '../../src/web/lib/i18n/intro'
import people from '../../src/web/lib/i18n/people'
import phrases from '../../src/web/lib/i18n/phrases'
import rest from '../../src/web/lib/i18n/rest'
import { deck, deckEn, expect, firstCards, noteById, ORIGIN, seedAnswers, start, test } from './helpers'

// Small things all over the app, on the screen Facebook's browser leaves on a common Android phone.
const EN = ORIGIN.replace('//', '//en.')
test.use({ viewport: { width: 360, height: 616 }, isMobile: true, hasTouch: true })

/** How far the first run's screen scrolls, down and sideways. */
const scrolls = (page: Page) =>
  page.evaluate(() => {
    const main = document.querySelector('[role=dialog] main')!
    return { down: main.scrollHeight - main.clientHeight, sideways: main.scrollWidth - main.clientWidth }
  })

test('the first screen has a line to the other app, in that app’s language, without scrolling', async ({ page }) => {
  await start(page, { keepIntro: true })
  const toEnglish = page.getByRole('dialog').getByRole('link', { name: 'English Daily' })
  await expect(toEnglish).toHaveAttribute('href', `${EN}/`)
  await expect(toEnglish).toHaveAttribute('lang', 'km')
  await expect(toEnglish).toBeInViewport({ ratio: 1 })
  expect(await scrolls(page)).toEqual({ down: 0, sideways: 0 })

  await page.goto(`${EN}/`)
  const toKhmer = page.getByRole('dialog').getByRole('link', { name: 'Learning Khmer instead? Khmer Daily' })
  await expect(toKhmer).toHaveAttribute('href', `${ORIGIN}/`)
  await expect(toKhmer).toHaveAttribute('lang', 'en')
  await expect(toKhmer).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('dialog').getByRole('button', { name: intro.km.first.signIn })).toBeInViewport({ ratio: 1 })
  expect(await scrolls(page)).toEqual({ down: 0, sideways: 0 })
  // Only there: the next screen has its own question.
  await page.getByRole('dialog').getByRole('button', { name: intro.km.next }).click()
  await expect(toKhmer).toHaveCount(0)
})

test('English Daily’s topics all fit one small screen, with their button', async ({ page }) => {
  await page.goto(`${EN}/`)
  const first = page.getByRole('dialog')
  await first.getByRole('button', { name: intro.km.next }).click()
  await expect(first.getByRole('heading', { name: people.km.topics.title })).toBeVisible()
  await expect(first.getByText(people.km.topics.pick)).toBeVisible()
  const topics = first.getByRole('main').getByRole('button')
  await expect(topics).toHaveCount(deckEn.topics!.length)
  expect(await scrolls(page)).toEqual({ down: 0, sideways: 0 })
  for (const box of await Promise.all((await topics.all()).map((x) => x.boundingBox()))) expect(box!.height).toBeGreaterThanOrEqual(44)
  await expect(first.getByRole('button', { name: people.km.topics.everyday })).toBeInViewport({ ratio: 1 })
})

test('the numbers theme leads to the number drill', async ({ page }) => {
  await start(page)
  await page.goto('/phrases?theme=numbers')
  await page.getByRole('link', { name: 'Practice prices' }).click()
  await expect(page).toHaveURL('/drill/prices')
  await page.goto('/phrases?theme=food')
  await expect(page.locator('li[data-note-id]').first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Practice prices' })).toHaveCount(0)

  await page.goto(`${EN}/phrases?theme=numbers`)
  await expect(page.getByRole('link', { name: rest.km.drill.numbers })).toHaveAttribute('href', '/drill/prices')
})

test('English Daily: the English of a phrase can be copied into a chat', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: EN })
  const note = deckEn.notes.find((n) => !n.lines && n.dir.includes('S'))!
  await page.goto(`${EN}/phrases/${note.id}`)
  await page.getByRole('main').getByRole('button', { name: phrases.km.page.copy, exact: true }).click()
  await expect(page.getByRole('main').getByRole('button', { name: phrases.km.page.copied })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(note.r)
})

test('Mix it up: a sentence that sounds off can be flagged once its answer shows', async ({ page }) => {
  await start(page)
  await seedAnswers(page, firstCards(450))
  await page.goto('/play/mix')
  const item = page.locator('[data-item]')
  const id = (await item.getAttribute('data-item'))!
  const sentence = deck.patterns!.flatMap((p) => p.items).find((s) => s.id === id)!
  const flag = page.getByRole('button', { name: 'Flag this sentence' })
  await expect(flag).toHaveCount(0)
  await page.locator('footer').getByRole('button', { name: /^Show/ }).click()
  await flag.click()
  const sheet = page.getByRole('dialog', { name: 'Flag this sentence' })
  await expect(sheet.getByText(sentence.r, { exact: true })).toBeVisible()
  await sheet.getByLabel('How would you say it? (optional)').fill('1 2')
  const sent = page.waitForRequest((r) => r.url().endsWith('/api/flags') && r.method() === 'POST')
  await sheet.getByRole('button', { name: 'Send flag' }).click()
  expect((await sent).postDataJSON()).toMatchObject({ noteId: id, kind: 'wrong', suggestion: '1 2', deckVersion: deck.version })
  await expect(sheet).toBeHidden()
  // The 1 and 2 typed there answered nothing here.
  await expect(item).toHaveAttribute('data-item', id)
})

test('nobody around to say it to: his phone will do, and Back from there is Today', async ({ page }) => {
  const id = SAY_TODAY.find((x) => noteById(x)?.dir === 'LS')!
  await start(page)
  // Known well, and only two new phrases to answer today.
  await page.evaluate(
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
  for (const daysAgo of [30, 27, 20]) await seedAnswers(page, [`${id}:listen`, `${id}:say`], daysAgo)
  await page.goto('/study')
  const done = page.getByRole('heading', { name: /^(Session complete|All done for today)$/ })
  const bar = page.locator('footer').getByRole('button').or(page.getByRole('button', { name: /^Check (it|them) now/ }))
  for (let i = 0; i < 20 && !(await done.isVisible()); i++) {
    const label = bar.filter({ hasText: /^(Next|Show (?:the meaning|the Khmer|one answer)|Got it|Check)/ }).first()
    await expect(label.or(done).first()).toBeVisible()
    if (await done.isVisible()) break
    await label.click()
  }
  const say = page.getByRole('region', { name: 'Say this to someone today' })
  await say.getByRole('link', { name: 'Nobody around? Say it to your phone' }).click()
  await expect(page).toHaveURL(`/phrases/${id}#say`)
  await expect(page.getByRole('button', { name: 'Record yourself saying it' })).toBeInViewport({ ratio: 1 })
  await page.goBack()
  await expect(page).not.toHaveURL(/\/study$/)
})

test('Settings: one sentence about the anonymous numbers; “Back it up” shows the field and its button', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/settings')
  const privacy = page.getByRole('region', { name: 'Privacy' })
  await expect(privacy).toContainText(rest.en.statsNote)
  await expect(privacy).not.toContainText('Once a day the app sends')
  await expect(privacy.getByRole('link')).toHaveAttribute('href', '/privacy')

  const setUp = page.getByRole('region', { name: 'Back up your progress' })
  await setUp.getByRole('button', { name: 'Back it up' }).click()
  await expect(setUp.getByLabel('Your name')).toBeFocused()
  const [field, save, tabs] = await Promise.all(
    [setUp.getByLabel('Your name'), setUp.getByRole('button', { name: 'Save my progress' }), page.getByRole('navigation').last()].map(async (x) => (await x.boundingBox())!),
  )
  expect(field.y).toBeGreaterThanOrEqual(0)
  expect(save.y + save.height).toBeLessThanOrEqual(tabs.y)
})
