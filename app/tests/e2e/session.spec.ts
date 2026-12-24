import { randomUUID } from 'node:crypto'
import type { BrowserContext, Page } from '@playwright/test'
import { DEFAULT_SETTINGS } from '../../src/shared/api'
import { expect, expectHearLine, firstSession, gotIt, keepNumber, ORIGIN, serverEvents, signUp, start, studyCounts, test, todayCounts, toQuestion } from './helpers'

// How a session flows: a double tap never answers for him, leaving keeps his place, Undo waits
// for him, and the end doesn't repeat what he has just answered.

const showAnswer = (page: Page) => page.getByRole('button', { name: /^Show (the meaning|the Khmer|one answer)/ })
const rate = (page: Page, name = 'Got it') => page.getByRole('button', { name: new RegExp(`^${name}`) })
const undo = (page: Page) => page.getByRole('button', { name: 'Undo' })
/** How many cards are new, and how many he has begun. */
const left = (page: Page, fresh: number, learning: number) => expect.poll(() => studyCounts(page)).toMatchObject({ new: fresh, learning })

/**
 * Two taps on the same spot, 120 ms apart, the way a thumb does it. The page makes them itself: sent from here,
 * the second one can come late on a busy computer, and be a tap of its own.
 */
async function doubleTap(page: Page, button: ReturnType<typeof showAnswer>) {
  await button.click({ trial: true }) // wait until it takes taps
  await button.evaluate(async (el) => {
    const box = el.getBoundingClientRect()
    const [clientX, clientY] = [box.x + box.width / 2 + 20, box.y + box.height / 2]
    // With `detail`: a click without is the keyboard's.
    const tap = (detail: number) => document.elementFromPoint(clientX, clientY)!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX, clientY, detail }))
    tap(1)
    await new Promise((r) => setTimeout(r, 120))
    tap(2)
  })
}

test('a double tap shows the answer without rating it, and rates without skipping the next card', async ({ page }) => {
  await start(page)
  await keepNumber(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  // On a first look, too: one phrase at a time.
  const [first, second, third] = firstSession().map((c) => c.note)
  const main = page.getByRole('main')
  await doubleTap(page, page.getByRole('button', { name: /^Next/ }))
  await expect(main.getByText(second.en, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /^Next/ }).click()
  await expect(main.getByText(third.en, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /^Next/ }).click()

  await doubleTap(page, showAnswer(page))
  await expect(main.getByText(first.en, { exact: true })).toBeVisible()
  await expect(rate(page)).toBeVisible()
  expect(await studyCounts(page)).toMatchObject({ new: 15, learning: 0 })
  await doubleTap(page, rate(page))
  await expect.poll(() => studyCounts(page)).toMatchObject({ new: 14, learning: 1 })
  await expect(rate(page)).toBeHidden()
})

test('leaving keeps his place: the phrase page, Today, and back to the same answer, with Undo', async ({ page }) => {
  const [first, second] = firstSession().map((c) => c.note)
  await start(page)
  await keepNumber(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await gotIt(page)
  await toQuestion(page)
  await showAnswer(page).click()
  const main = page.getByRole('main')
  await expect(main.getByText(second.en, { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('link', { name: /Open in Phrases/ }).click()
  await expect(page).toHaveURL(new RegExp(`/phrases/${second.id}$`))
  await expect(page.getByRole('button', { name: 'End session' })).toBeHidden() // the study screen is really gone
  await page.goBack()
  await expect(rate(page)).toBeVisible()
  await expect(main.getByText(second.en, { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'End session' }).click()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(rate(page)).toBeVisible()
  await expect(main.getByText(second.en, { exact: true })).toBeVisible()
  await left(page, 14, 1)

  // Undo still steps back: over the first look, then it takes back the answer from before.
  await undo(page).click()
  await expect(page.getByRole('button', { name: /^Next/ })).toBeVisible()
  await left(page, 14, 1)
  await undo(page).click()
  await expect(showAnswer(page)).toBeVisible()
  await left(page, 15, 0)
  await showAnswer(page).click()
  await expect(main.getByText(first.en, { exact: true })).toBeVisible()
})

test('a card answered on another device while he was away: he comes back to the next one', async ({ page, context }) => {
  const [first] = firstSession().map((c) => c.note)
  await signUp(page)
  await keepNumber(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await toQuestion(page)
  await expectHearLine(page, first)
  await page.getByRole('button', { name: 'End session' }).click()
  await context.request.post(`${ORIGIN}/api/sync`, {
    data: { since: 0, events: [{ id: randomUUID(), cardId: `${first.id}:listen`, kind: 'review', rating: 3, at: Date.now(), deviceId: 'e2e-other' }] },
    headers: { Origin: ORIGIN },
  })
  await page.getByRole('button', { name: /^All backed up/ }).click()
  await expect.poll(async () => (await todayCounts(page)).new).toBe(14)
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await toQuestion(page)
  await showAnswer(page).click()
  await expect(rate(page)).toBeVisible()
  await expect(page.getByRole('main').getByText(first.en, { exact: true })).toBeHidden()
  await left(page, 14, 1)
})

/** An answer from another device, arriving here while he looks at something. */
async function answeredElsewhere(page: Page, context: BrowserContext, cardId: string) {
  await context.request.post(`${ORIGIN}/api/sync`, {
    data: { since: 0, events: [{ id: randomUUID(), cardId, kind: 'review', rating: 3, at: Date.now(), deviceId: 'e2e-other' }] },
    headers: { Origin: ORIGIN },
  })
  const counter = page.locator('header [data-new]')
  const before = Number(await counter.getAttribute('data-new'))
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(counter).toHaveAttribute('data-new', String(before - 1))
}

test('an open sheet stays with its phrase when that card is answered on another device', async ({ page, context }) => {
  const [first, second] = firstSession().map((c) => c.note)
  await signUp(page)
  await keepNumber(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await toQuestion(page)

  // Flag: the same phrase and what he typed; closing it brings the next card.
  await page.getByRole('button', { name: 'Flag this card' }).click()
  const flag = page.getByRole('dialog')
  await flag.getByRole('textbox').first().fill('Sounds too formal')
  await answeredElsewhere(page, context, `${first.id}:listen`)
  await expect(flag.getByText(first.r, { exact: true })).toBeVisible()
  await expect(flag.getByRole('textbox').first()).toHaveValue('Sounds too formal')
  await page.keyboard.press('Escape')
  await expect(flag).toBeHidden()
  await toQuestion(page)
  await expectHearLine(page, second)

  // ⋯: Skip for today skips the phrase the sheet was opened for.
  await page.getByRole('button', { name: 'More actions' }).click()
  await answeredElsewhere(page, context, `${second.id}:listen`)
  await page.getByRole('button', { name: /^Skip for today/ }).click()
  await page.getByRole('button', { name: 'End session' }).click()
  await expect.poll(async () => (await serverEvents(context)).filter((e) => e.kind === 'bury').map((e) => e.cardId)).toEqual([`${second.id}:listen`])
})

test('the study screen left open overnight starts a new day in the morning', async ({ page }) => {
  const visible = (state: 'hidden' | 'visible') =>
    page.evaluate((s) => {
      Object.defineProperty(document, 'visibilityState', { value: s, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    }, state)
  const evening = new Date()
  evening.setHours(23, 0, 0, 0)
  await page.clock.install({ time: evening })
  await start(page)
  await keepNumber(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await gotIt(page)
  await toQuestion(page)
  await left(page, 14, 1)

  await visible('hidden')
  await page.clock.fastForward('09:00:00')
  await visible('visible')
  // Yesterday's answer comes back as a review, on top of 15 new phrases, and yesterday is closed.
  await left(page, 15, 1)
  await expect(undo(page)).toBeDisabled()
  await gotIt(page)
  // He only looked at the second phrase last night: it's shown again before it's asked.
  await expect(page.getByRole('button', { name: /^Next/ })).toBeVisible()
  await expect(page.getByRole('main').getByText(firstSession()[1].note.en, { exact: true })).toBeVisible()
})

test('with an account, Undo waits: the last answer goes up with the next one or when he leaves', async ({ page, context }) => {
  await signUp(page)
  await keepNumber(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await expect(undo(page)).toBeDisabled()
  await gotIt(page)
  await page.waitForTimeout(6000) // longer than the sync's usual few seconds
  expect(await serverEvents(context)).toHaveLength(0)
  await undo(page).click()
  await expect.poll(() => studyCounts(page)).toEqual({ new: 15, learning: 0, due: 0 })

  await gotIt(page)
  await gotIt(page)
  await expect.poll(async () => (await serverEvents(context)).length, { timeout: 15_000 }).toBe(1)
  await page.getByRole('button', { name: 'End session' }).click()
  await expect.poll(async () => (await serverEvents(context)).length, { timeout: 15_000 }).toBe(2)
  await expect(page.getByRole('button', { name: /^All backed up/ })).toBeVisible()
})

test('the end doesn’t repeat what he has just answered; “Check them now” does', async ({ page, context }) => {
  await signUp(page)
  await keepNumber(page)
  await context.request.post(`${ORIGIN}/api/sync`, {
    data: { since: 0, events: [], settings: { value: { ...DEFAULT_SETTINGS, minutesPerDay: 0, newPerDay: 2 }, updatedAt: Date.now() } },
    headers: { Origin: ORIGIN },
  })
  await page.reload()
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await left(page, 2, 0)
  await gotIt(page)
  await gotIt(page)

  // It's finished, with a quiet line about what comes back.
  const complete = page.getByRole('heading', { name: 'Session complete' })
  await expect(complete).toBeVisible()
  await expect(page.getByText('2 phrases come back in a few minutes.')).toBeVisible()
  // The last answer can still be taken back here.
  await undo(page).click()
  await left(page, 1, 1)
  await gotIt(page)
  await expect(complete).toBeVisible()
  await page.getByRole('button', { name: 'Check them now' }).click()
  await gotIt(page)
  await showAnswer(page).click()
  await rate(page, 'Not yet').click()
  await expect(complete).toBeVisible()
  await expect(page.getByText('1 phrase comes back in a few minutes.')).toBeVisible()

  // Seen and left, the session is over; Continue brings the waiting one anyway.
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(page.getByText('Almost done')).toBeVisible()
  await expect(page.getByText('1 phrase left to review today.')).toBeVisible()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(showAnswer(page)).toBeVisible()
  await left(page, 0, 1)
})

test('left in the middle, the app open overnight: in the morning Today is about the new day', async ({ page }) => {
  await page.clock.install({ time: new Date(2027, 0, 5, 20) })
  await start(page)
  await keepNumber(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await gotIt(page)
  await page.getByRole('button', { name: 'End session' }).click()
  await expect(page.getByText(/^About \d+ minutes? left$/)).toBeVisible()
  await page.clock.fastForward('12:00:00')
  await expect(page.getByText(/^About \d+ minutes?$/)).toBeVisible()
  await expect(page.getByText('1 to review')).toBeVisible()
  await expect(page.getByRole('progressbar')).toHaveCount(0)
})
