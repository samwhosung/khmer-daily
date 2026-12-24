import type { Page } from '@playwright/test'
import cards from '../../src/web/lib/i18n/cards'
import intro from '../../src/web/lib/i18n/intro'
import minutes from '../../src/web/lib/i18n/minutes'
import people from '../../src/web/lib/i18n/people'
import phrases from '../../src/web/lib/i18n/phrases'
import study from '../../src/web/lib/i18n/study'
import { deck, deckEn, expect, firstToSay, noteById, ORIGIN, pastTopics, SHOW, start, storedEvents, test, toLevel } from './helpers'

// "I understand a lot, I just can't say it" (SAY_LEVEL): the say side of every phrase, straight away.
test.use({ viewport: { width: 360, height: 616 }, isMobile: true, hasTouch: true })

const CHOICE = /I understand a lot, I just can’t say it/
const says = (id: string) => /:say$/.test(id)
const firstRun = (page: Page, label = intro.en.first.label) => page.getByRole('dialog', { name: label })

test('say it: from the first run on he says each phrase, after a first look, and never hears it as a question', async ({ page }) => {
  await start(page, { keepIntro: true })
  await toLevel(page)
  const run = firstRun(page)
  await run.getByRole('radio', { name: CHOICE }).tap()
  await expect(run.getByRole('button', { name: /Quick check/ })).toHaveCount(0)
  await run.getByRole('button', { name: 'Next' }).tap()
  await pastTopics(page)

  // The first phrase: shown, then said.
  const first = firstToSay(deck)
  await expect(run.getByText(first.r, { exact: true })).toBeVisible()
  await expect(run.getByText(first.en, { exact: true })).toBeVisible()
  await run.getByRole('button', { name: /^Next/ }).tap()
  await expect(run.getByRole('heading', { name: 'Now you say it' })).toBeVisible()
  await expect(run.getByText(first.r, { exact: true })).toBeHidden()
  await run.getByRole('button', { name: new RegExp(`^${cards.en.show.say}`) }).tap()
  await run.getByRole('button', { name: /^Got it/ }).tap()
  await expect(run).toBeHidden()

  await expect(page.getByText('Starting level: I understand a lot, I just can’t say it')).toBeVisible()
  await expect(page.getByRole('region', { name: minutes.en.question })).toContainText(minutes.en.brings(10, 105))

  // A session: say cards, but for what others say to him.
  await page.getByRole('button', { name: 'Continue' }).tap()
  const footer = page.locator('footer')
  for (let i = 0; i < 5; i++) {
    const next = footer.getByRole('button', { name: /^Next/ })
    const show = footer.getByRole('button', { name: new RegExp(`^${SHOW}`) })
    await expect(next.or(show)).toBeVisible()
    while (await next.isVisible()) {
      await next.tap()
      await expect(next.or(show)).toBeVisible()
    }
    await show.tap()
    await footer.getByRole('button', { name: /^Got it/ }).tap()
    await expect.poll(async () => (await storedEvents(page)).length).toBe(i + 2)
  }
  const answered = (await storedEvents(page)).map((e) => e.cardId)
  expect(answered[0]).toBe(`${first.id}:say`)
  for (const id of answered) expect(says(id) || noteById(id.split(':')[0]).dir === 'L', id).toBe(true)
  expect(answered.filter(says).length).toBeGreaterThan(2)
})

test('say it: chosen in Settings and taken back, the phrase page shows the sides he gets', async ({ page }) => {
  await start(page)
  const note = firstToSay(deck)
  const choose = async (name: RegExp) => {
    await page.getByRole('link', { name: 'Settings', exact: true }).tap()
    await page.getByRole('region', { name: 'Study' }).getByRole('button', { name: /^Starting level/ }).tap()
    const sheet = page.getByRole('dialog', { name: 'Starting level' })
    await sheet.getByRole('radio', { name }).tap()
    await expect(sheet.getByRole('radio', { name })).toBeChecked()
    await expect(sheet.getByRole('link', { name: /Quick check/ })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    await expect(page.getByRole('region', { name: 'Study' }).getByRole('button', { name: /^Starting level/ })).toContainText(name)
    await page.evaluate((path) => {
      history.pushState(null, '', path)
      dispatchEvent(new PopStateEvent('popstate'))
    }, `/phrases/${note.id}`)
    await expect(page.getByText('Not started').first()).toBeVisible()
  }
  const { understanding, saying } = phrases.en.progress
  await choose(CHOICE)
  await expect(page.getByText(saying, { exact: true })).toBeVisible()
  await expect(page.getByText(understanding, { exact: true })).toHaveCount(0)
  await choose(/New to Khmer/)
  await expect(page.getByText(saying, { exact: true })).toBeVisible()
  await expect(page.getByText(understanding, { exact: true })).toBeVisible()
})

test('say it: English Daily, for whoever learned it at school and never spoke', async ({ page }) => {
  await page.goto(`${ORIGIN.replace('//', '//en.')}/`)
  const run = firstRun(page, intro.km.first.label)
  await run.getByRole('radio', { name: /យល់ច្រើន/ }).tap()
  await run.getByRole('button', { name: intro.km.next }).tap()
  // Past the topics, to the first phrase.
  await run.getByRole('button', { name: people.km.topics.everyday }).tap()
  const first = firstToSay(deckEn)
  await expect(run.getByRole('heading', { name: intro.km.first.hear })).toBeVisible()
  await expect(run.getByText(first.r, { exact: true })).toBeVisible()
  await run.getByRole('button', { name: new RegExp(`^${study.km.firstLook.next}`) }).tap()
  await expect(run.getByRole('heading', { name: intro.km.first.say })).toBeVisible()
  await expect(run.getByText(first.r, { exact: true })).toBeHidden()
  await run.getByRole('button', { name: new RegExp(`^${cards.km.show.say}`) }).tap()
  await run.locator('footer button').last().tap()
  await expect(run).toBeHidden()
  expect((await storedEvents(page)).map((e) => e.cardId)).toEqual([`${first.id}:say`])
})
