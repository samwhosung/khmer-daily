import type { Page } from '@playwright/test'
import { deckCards, type Deck, type Note } from '../../src/shared/content'
import cards from '../../src/web/lib/i18n/cards'
import common from '../../src/web/lib/i18n/common'
import intro from '../../src/web/lib/i18n/intro'
import phrases from '../../src/web/lib/i18n/phrases'
import settings from '../../src/web/lib/i18n/settings'
import study from '../../src/web/lib/i18n/study'
import today from '../../src/web/lib/i18n/today'
import { deckEn, expect, expectHearLine, ORIGIN, start, test, toQuestion } from './helpers'

// English Daily is the same server at en.<host> (decisions/0007). Chromium resolves *.localhost itself.
const EN = ORIGIN.replace('//', '//en.')
const km = { cards: cards.km, common: common.km, intro: intro.km, phrases: phrases.km, settings: settings.km, study: study.km, today: today.km }

/** How many study events this device has stored in IndexedDB. */
const savedEvents = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const open = indexedDB.open('khmer-daily')
        open.onsuccess = () => {
          const count = open.result.transaction('events').objectStore('events').count()
          count.onsuccess = () => resolve(count.result)
          count.onerror = () => resolve(0)
        }
        open.onerror = () => resolve(0)
      }),
  )

/** The first new card of a deck (a say card waits for its listen sibling). */
const firstNote = (d: Deck): Note => {
  const c = deckCards(d).find((x) => x.kind === 'listen' || d.notes.find((n) => n.id === x.noteId)!.dir === 'S')!
  return d.notes.find((n) => n.id === c.noteId)!
}

/** Open English Daily the way a new learner does, and close its first-run intro (in Khmer). */
async function openEnglish(page: Page) {
  await page.goto(`${EN}/`)
  const sheet = page.getByRole('dialog', { name: km.intro.first.label })
  await sheet.getByRole('button', { name: km.intro.skip }).click()
  await expect(sheet).toBeHidden()
}

test('english: en.<host> is English Daily, in Khmer from the first paint, with no course switch anywhere', async ({ page, request }) => {
  await page.goto(`${EN}/`)
  await expect(page).toHaveTitle('English Daily')
  await expect(page.locator('html')).toHaveAttribute('lang', 'km')
  // The first run is the English course's own, and offers nothing else.
  const sheet = page.getByRole('dialog', { name: km.intro.first.label })
  await expect(sheet.getByRole('button', { name: /Learn Khmer|ខ្មែរ\?/ })).toHaveCount(0)
  await sheet.getByRole('button', { name: km.intro.skip }).click()

  await expect(page.getByRole('heading', { level: 1 })).toContainText(km.today.greeting.hello)
  await expect(page.getByRole('link', { name: km.common.nav.phrases, exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Learn Khmer|ខ្មែរ\?/ })).toHaveCount(0)

  // Installs as its own app.
  const manifest = await (await request.get(`${EN}/manifest.webmanifest`)).json()
  expect(manifest).toMatchObject({ name: 'English Daily', lang: 'km' })
  expect((await (await request.get(`${ORIGIN}/manifest.webmanifest`)).json()).name).toBe('Khmer Daily')
})

test('english: a session runs on English cards, and the answer stays after a reload', async ({ page }) => {
  await openEnglish(page)
  const note = firstNote(deckEn)
  expect(note.id).toMatch(/^en-/)
  const audio = page.waitForRequest((r) => r.url().endsWith(`/content/audio/${note.audio}`))
  await page.getByRole('button', { name: km.today.start.letsGo }).click()
  await expect(page).toHaveURL(/\/study$/)
  await audio
  await expect(page.getByText(km.cards.tasks.look.line, { exact: true })).toBeVisible()
  await toQuestion(page, { next: km.study.firstLook.next, showAnswer: km.cards.show.listen })
  await expectHearLine(page, note)
  await page.keyboard.press('Space')
  // The back: the English being learned (marked English) and its Khmer meaning.
  const main = page.getByRole('main')
  await expect(main.getByText(note.r, { exact: true })).toHaveAttribute('lang', 'en')
  await expect(main.getByText(note.km, { exact: true })).toBeVisible()
  await page.keyboard.press('2')
  await expect.poll(() => savedEvents(page)).toBeGreaterThan(0)

  await page.goto(`${EN}/`)
  await expect(page.getByRole('heading', { name: km.today.start.todaysSession })).toBeVisible()
  // Khmer Daily is another app: its own, untouched first session.
  await start(page)
  await expect(page.getByRole('heading', { name: 'Your first session' })).toBeVisible()
})

test('english: the phrasebook lists the English course and finds English and Khmer', async ({ page }) => {
  await openEnglish(page)
  await page.getByRole('link', { name: km.common.nav.phrases, exact: true }).click()
  await expect(page.getByText(km.phrases.list.sub(deckEn.notes.length))).toBeVisible()
  const search = page.getByRole('searchbox', { name: km.phrases.list.search })
  await search.fill('how much')
  await expect(page.getByRole('link', { name: /How much is it\?/ }).first()).toBeVisible()
  await search.fill('អរគុណ')
  await expect(page.getByRole('link', { name: /Thank you/ }).first()).toBeVisible()

  // The themes, and a theme's list, in Khmer. No "Show someone" there: it's for showing Khmer script.
  await search.fill('')
  const theme = deckEn.themes[0]
  const inTheme = deckEn.notes.filter((n) => n.theme === theme.id)
  await page.getByRole('main').getByRole('link', { name: theme.label }).click()
  await expect(page.getByText(km.phrases.list.met(0, inTheme.length))).toBeVisible()
  await page.locator('li[data-note-id] a').first().click()
  await page.getByRole('button', { name: km.phrases.page.save, exact: true }).click()
  await expect(page.getByRole('button', { name: km.phrases.page.unsave })).toBeVisible()
  await expect(page.getByText(km.phrases.page.showThem)).toHaveCount(0)
})

test('english: each app links to the other once, at the bottom of Settings', async ({ page }) => {
  await start(page)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(page.getByRole('link', { name: 'English Daily' })).toHaveAttribute('href', `${EN}/`)

  await openEnglish(page)
  await page.getByRole('link', { name: km.common.nav.settings, exact: true }).click()
  await expect(page.getByRole('link', { name: 'Khmer Daily' })).toHaveAttribute('href', `${ORIGIN}/`)
  // No Khmer-script switch in English Daily (there's no Khmer script to show).
  await expect(page.getByText('Show Khmer script')).toHaveCount(0)
})

test('english: nobody is sent to the other app: on a phone set to Khmer, Khmer Daily opens too', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'languages', { get: () => ['km-KH'] }))
  await page.goto(`${ORIGIN}/`)
  await expect(page.getByRole('heading', { name: 'Your first session' })).toBeVisible()
  await expect(page).toHaveURL(`${ORIGIN}/`)
})
