import type { Page } from '@playwright/test'
import type { Note } from '../../src/shared/content'
import { deck, expect, expectHearLine, firstSession, keepNumber, sessionBar, start, studyCounts, test, toQuestion } from './helpers'

const audioRequest = (page: Page, file: string) => page.waitForRequest((r) => r.url().endsWith(`/content/audio/${file}`))
const showAnswer = (page: Page) => page.getByRole('button', { name: /^Show (the meaning|the Khmer|one answer)/ })
const next = (page: Page) => page.getByRole('button', { name: /^Next/ })
const rating = (page: Page, name: 'Not yet' | 'Got it') => page.getByRole('button', { name: new RegExp(`^${name}`) })

/** The answer side is showing this note (its English is unique on screen). */
async function expectBack(page: Page, note: Note) {
  await expect(rating(page, 'Got it')).toBeVisible()
  await expect(page.getByRole('main').getByText(note.en, { exact: true })).toBeVisible()
}

/** Got it on everything left (keyboard), past the first looks, until the summary shows. */
async function finishSession(page: Page) {
  const summary = page.getByRole('heading', { name: 'Session complete' })
  let bar = 0
  for (let i = 0; i < 100; i++) {
    await expect(showAnswer(page).or(next(page)).or(summary)).toBeVisible()
    // It only ever moves forward, and it's full at the end.
    const now = Number(await sessionBar(page).getAttribute('aria-valuenow'))
    expect(now).toBeGreaterThanOrEqual(bar)
    bar = now
    if (await summary.isVisible()) return expect(now).toBe(100)
    if (await next(page).isVisible()) {
      await page.keyboard.press('Space')
      continue
    }
    await page.keyboard.press('Space')
    await expect(rating(page, 'Got it')).toBeVisible()
    await page.keyboard.press('2')
    await expect(rating(page, 'Got it')).toBeHidden()
  }
  await expect(summary).toBeVisible()
}

test('study: first looks, listen front, spelling, reveal, rate by button and key, undo, finish', async ({ page }) => {
  const session = firstSession()
  const [c0, c1, c2] = session.map((c) => c.note)
  const sayAt = session.findIndex((c, i) => i >= 3 && c.kind === 'say')
  expect(session[0].kind).toBe('listen')
  await start(page)
  await keepNumber(page)

  // A phrase he has never seen: its answer side first, and it plays by itself. Nothing to rate.
  const audio = audioRequest(page, c0.audio)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await expect(page).toHaveURL(/\/study$/)
  await audio
  expect(await studyCounts(page)).toEqual({ new: 15, learning: 0, due: 0 })
  const left = sessionBar(page)
  await expect(left).toHaveAttribute('aria-valuenow', '0')
  await expect(page.getByText('New phrase', { exact: true })).toBeVisible()
  await expect(page.getByText('Listen, then say it out loud')).toBeVisible()
  await expect(page.getByRole('main').getByText(c0.en, { exact: true })).toBeVisible()
  await expect(showAnswer(page).or(rating(page, 'Got it'))).toHaveCount(0)
  await next(page).click()

  // Two more first looks, then the question about the first, whose clip plays again.
  await expect(page.getByRole('main').getByText(c1.en, { exact: true })).toBeVisible()
  expect(await studyCounts(page)).toEqual({ new: 15, learning: 0, due: 0 })
  await page.keyboard.press('Space')
  await expect(page.getByRole('main').getByText(c2.en, { exact: true })).toBeVisible()
  await next(page).click()
  await expect(page.getByText('New phrase', { exact: true })).toBeHidden()
  await expectHearLine(page, c0)
  await expect(page.locator('[data-task="listen"]')).toBeVisible()

  // Optional help: the spelling and the slow version.
  await expect(page.getByText(c0.r, { exact: true })).toBeHidden()
  await page.getByRole('button', { name: 'Show spelling' }).click()
  await expect(page.getByText(c0.r, { exact: true })).toBeVisible()
  const slow = audioRequest(page, c0.audioSlow)
  await page.getByRole('button', { name: 'slow' }).click()
  await slow
  await expect(rating(page, 'Got it')).toBeHidden() // still the front

  // Reveal with the button, rate with the button.
  await showAnswer(page).click()
  await expectBack(page, c0)
  await rating(page, 'Got it').click()
  await expect.poll(() => studyCounts(page)).toEqual({ new: 14, learning: 1, due: 0 })
  await toQuestion(page)

  // Second card: Space reveals (even right after tapping a play button), 1 = Not yet.
  await expect(showAnswer(page)).toBeVisible()
  await page.getByRole('button', { name: 'Play again' }).click()
  await page.keyboard.press('Space')
  await expectBack(page, c1)
  await page.keyboard.press('1')
  await expect.poll(() => studyCounts(page)).toEqual({ new: 13, learning: 2, due: 0 })

  // u undoes it: the same card comes back unanswered.
  await page.keyboard.press('u')
  await expect.poll(() => studyCounts(page)).toEqual({ new: 14, learning: 1, due: 0 })
  await expect(showAnswer(page)).toBeVisible()
  await page.keyboard.press('Space')
  await expectBack(page, c1)

  // Space again = Got it. The arrow in the top bar takes it back too.
  await page.keyboard.press('Space')
  await expect.poll(() => studyCounts(page)).toEqual({ new: 13, learning: 2, due: 0 })
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(() => studyCounts(page)).toEqual({ new: 14, learning: 1, due: 0 })
  await page.keyboard.press('Space')
  await expectBack(page, c1)

  // 2 = Got it from the keyboard (3 and 4 do nothing now), up to the first say card.
  await page.keyboard.press('4')
  await expectBack(page, c1)
  await page.keyboard.press('2')
  for (let i = 2; i < Math.max(sayAt, 4); i++) {
    await toQuestion(page)
    await page.keyboard.press('Space')
    await expectBack(page, session[i].note)
    await page.keyboard.press('2')
  }
  await toQuestion(page)

  // A say card, if a first session has one: English on the front, no audio before the reveal.
  if (sayAt > 0) {
    const say = session[sayAt].note
    await expect(page.locator('[data-task="say"]').getByText('Say this')).toBeVisible()
    await expect(page.getByRole('main').getByText(say.en, { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Play again' })).toBeHidden()
    await page.keyboard.press('Space')
    await expect(page.getByText(say.r, { exact: true })).toBeVisible()
    await page.keyboard.press('2')
    await expect.poll(() => studyCounts(page)).toEqual({ new: 15 - sayAt - 1, learning: sayAt + 1, due: 0 })
  }

  // Everything left with Got it: the rest of the new cards, then each one's second pass.
  await finishSession(page)
  // A new card graduates after two Got its. Nothing missed (the one Not yet was undone).
  await expect(page.getByText(/^15 new phrases · \d+ (min|sec)$/)).toBeVisible()
  await expect(page.getByRole('region', { name: 'Missed today' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('heading', { name: 'All done for today' })).toBeVisible()

  // The day is done: Today offers one quiet way to learn more, a batch of new phrases.
  await page.getByRole('link', { name: 'Learn 5 more' }).click()
  await expect(page).toHaveURL(/\/study\?mode=extra$/)
  await expect.poll(() => studyCounts(page)).toMatchObject({ new: 5, learning: 0 })
  await finishSession(page)

  // The summary offers another batch.
  await page.getByRole('button', { name: 'Learn 5 more' }).click()
  await expect(page.getByRole('heading', { name: 'Session complete' })).toBeHidden()
  await expect.poll(() => studyCounts(page)).toMatchObject({ new: 5, learning: 0 })
  await toQuestion(page)
})

test('fast keyboard answers are never dropped, and undo comes straight back', async ({ page }) => {
  await start(page)
  await keepNumber(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  // Three first looks, a question, a look, two questions, a look, a question, two looks, a question …
  await toQuestion(page)
  // No waiting between keys: each answer must land on the card it was meant for (2 does nothing on a look).
  for (let i = 0; i < 9; i++) {
    await page.keyboard.press('Space')
    await page.keyboard.press('2')
  }
  await page.keyboard.press('u')
  await page.keyboard.press('Space')
  await page.keyboard.press('1')
  await expect.poll(() => studyCounts(page)).toEqual({ new: 10, learning: 5, due: 0 })
})

/** The next flag the app sends, and the server's answer. */
const nextFlag = (page: Page) => page.waitForResponse((r) => r.url().endsWith('/api/flags') && r.request().method() === 'POST', { timeout: 15_000 })

test('flag a card from Study, no account needed: it goes to the server with the deck version', async ({ page }) => {
  const [first] = firstSession()
  await start(page)
  await keepNumber(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await toQuestion(page)

  await page.getByRole('button', { name: 'Flag this card' }).click()
  const sheet = page.getByRole('dialog', { name: 'Flag a problem' })
  await expect(sheet.getByText(first.note.en)).toBeVisible()
  await sheet.getByRole('radio', { name: /Unnatural/ }).click()
  await sheet.getByLabel('What’s off? (optional)').fill('Sounds too formal')
  await sheet.getByLabel('How would you say it? (optional)').fill('something else')
  const sent = nextFlag(page)
  await sheet.getByRole('button', { name: 'Send flag' }).click()
  const res = await sent
  expect(res.status()).toBe(204)
  expect(res.request().postDataJSON()).toMatchObject({
    noteId: first.note.id, kind: 'unnatural', text: 'Sounds too formal', suggestion: 'something else', deckVersion: deck.version,
  })
  await expect(sheet.getByText('Thanks, flagged')).toBeVisible()
  await expect(sheet).toBeHidden()

  // Typing in the sheet didn't answer the card behind it.
  expect(await studyCounts(page)).toEqual({ new: 15, learning: 0, due: 0 })
  await expect(showAnswer(page)).toBeVisible()
})

test('a flag made offline waits on the device and goes up when the connection is back', async ({ page, context }) => {
  const [first] = firstSession()
  await start(page)
  await keepNumber(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Flag this card' }).click()
  const sheet = page.getByRole('dialog', { name: 'Flag a problem' })
  await sheet.getByLabel('What’s off? (optional)').fill('Wrong meaning')
  await sheet.getByRole('button', { name: 'Send flag' }).click()
  await expect(sheet.getByText('Thanks, flagged')).toBeVisible()

  const sent = nextFlag(page)
  await context.setOffline(false)
  const res = await sent
  expect(res.status()).toBe(204)
  expect(res.request().postDataJSON()).toMatchObject({ noteId: first.note.id, kind: 'wrong', text: 'Wrong meaning' })
})
