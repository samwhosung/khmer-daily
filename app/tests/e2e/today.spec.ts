import type { Page } from '@playwright/test'
import type { StudyEvent } from '../../src/shared/api'
import { expect, keepNumber, noteById, sessionBar, shownNotes, start, studyCounts, test, todayCounts } from './helpers'

// Today for someone two weeks in: the greeting, catching up after a break, and how far along he is.
// The clock is set, so the hour and the days are the same on every run.

const at = (day: number, h: number, m = 0) => new Date(2026, 9, day, h, m).getTime()
let n = 0
const review = (cardId: string, time: number, rating: 1 | 3 | 4 = 3): StudyEvent => ({
  id: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
  cardId,
  kind: 'review',
  rating,
  at: time,
  durationMs: 6000,
  deviceId: 'e2e-other',
})

/** Ten say cards a day on days 1 to 10, each graduated: about 20 answers a day and 100 cards to look after. */
const cards = shownNotes.filter((x) => x.dir.includes('S') && x.id !== 'eaten-yet').slice(0, 100).map((x) => `${x.id}:say`)
const learned = cards.flatMap((id, i) => [0, 11].map((m) => review(id, at(1 + Math.floor(i / 10), 9, (i % 10) + m))))
// Easy: known, and not due again on the days after.
learned.push(review('eaten-yet:listen', at(9, 8), 4), review('eaten-yet:say', at(9, 8, 1), 4))

/** Opens Today at `now` with these answers already on the device. */
async function open(page: Page, now: number, events: StudyEvent[]) {
  await page.clock.install({ time: now })
  await start(page)
  await page.evaluate(async (rows) => {
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const q = indexedDB.open('khmer-daily')
      q.onsuccess = () => ok(q.result)
      q.onerror = () => no(q.error)
    })
    const tx = db.transaction('events', 'readwrite')
    for (const e of rows) tx.objectStore('events').put({ ...e, synced: false })
    await new Promise((ok) => (tx.oncomplete = ok))
    db.close()
  }, events)
  await keepNumber(page)
}

const session = (page: Page) => page.getByRole('region', { name: 'Today’s session' })

test('back after a break: a goal for today, no new phrases, and the choice to do it all', async ({ page }) => {
  // One he missed on the last day is still being learned: it counts like the others, in every number here.
  const missed = shownNotes.find((x) => x.dir.includes('S') && x.id !== 'eaten-yet' && !cards.includes(`${x.id}:say`))!
  await open(page, at(25, 12), [...learned, review(`${missed.id}:say`, at(10, 10), 1)])
  await expect(session(page)).toContainText(/^Today’s sessionAbout \d+ minutes60 phrases to review/)
  await expect(session(page)).toContainText('Catching up. New phrases wait until you’re caught up.')
  // The run is over; what he learned isn't.
  await expect(page.getByText('102 phrases started')).toBeVisible()
  await expect(page.getByText('Best streak: 10 days')).toBeVisible()
  await expect(page.getByText(/streak/i)).toHaveCount(1) // his best one, not the one that's over

  // The button says how many it becomes. A double tap doesn't take it back again.
  await session(page).getByRole('button', { name: 'Do all 102' }).dblclick()
  await expect(session(page)).toContainText(/^Today’s sessionAbout \d+ minutes102 phrases to review/)
  await expect(session(page)).toContainText('Catching up. New phrases wait until you’re caught up.')
  await expect(session(page).getByRole('button', { name: /^Do all/ })).toHaveCount(0)
  // It holds for today, on this device, in the session too.
  await page.reload()
  await expect(session(page)).toContainText(/^Today’s sessionAbout \d+ minutes102 phrases to review/)
  // And he can change his mind, for good too.
  await session(page).getByRole('button', { name: 'Do fewer today' }).click()
  await expect(session(page)).toContainText(/^Today’s sessionAbout \d+ minutes60 phrases to review/)
  await page.reload()
  await session(page).getByRole('button', { name: 'Do all 102' }).click()
  await session(page).getByRole('button', { name: 'Start' }).click()
  await expect.poll(() => studyCounts(page)).toMatchObject({ due: 102, new: 0 })
  // Also in the middle of it, when it turns out to be too much.
  await page.getByRole('button', { name: /^Show (the meaning|the Khmer|one answer)/ }).click()
  await page.getByRole('button', { name: /^Got it/ }).click()
  await page.getByRole('button', { name: 'End session' }).click()
  await session(page).getByRole('button', { name: 'Do fewer today' }).dblclick()
  await expect(session(page).getByRole('button', { name: 'Continue' })).toBeVisible()
  await expect(session(page).getByRole('button', { name: /^Do all/ })).toBeVisible()
  // The card he answered was the one still being learned: the goal's reviews are all to come.
  await expect.poll(async () => (await todayCounts(page)).due).toBe(60)
})

test('part way through the day: Continue, how far he is and how long it takes; a day off keeps the run', async ({ page }) => {
  // Thirty cards, few enough that nothing piles up; the 9th was a day off.
  const few = new Set(cards.filter((_, i) => i % 10 < 3))
  const days = learned.filter((e) => few.has(e.cardId) && (e.at < at(9, 0) || e.at > at(10, 0)))
  await open(page, at(11, 12), days)
  await expect(session(page).getByRole('button', { name: 'Start' })).toBeVisible()
  await expect(page.getByText('1 day off a week is fine')).toBeVisible()
  const before = await todayCounts(page)

  await session(page).getByRole('button', { name: 'Start' }).click()
  const due = sessionBar(page)
  for (let left = before.due; left > before.due - 2; left--) {
    // Reviews and new cards come mixed: answer until two reviews are done.
    while (Number(await due.getAttribute('data-due')) === left) {
      await page.getByRole('button', { name: /^Show (the meaning|the Khmer|one answer)/ }).click()
      await page.clock.runFor(500)
      await page.getByRole('button', { name: /^Got it/ }).click()
      await page.clock.runFor(500)
    }
  }
  // Today shows the session's own bar, and no other count in between.
  const bar = await due.getAttribute('aria-valuenow')
  expect(Number(bar)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'End session' }).click()
  await expect(session(page).getByRole('button', { name: 'Continue' })).toBeVisible()
  await expect(session(page)).toContainText(/About \d+ minutes? left/)
  await expect(sessionBar(page)).toHaveAttribute('aria-valuenow', bar!)
  await expect(session(page)).not.toContainText(/answer|to review/)
})

test('the greeting is an opener he knows for this hour: hear it, and what to answer', async ({ page }) => {
  const note = noteById('eaten-yet')
  await open(page, at(11, 12), learned)
  const hello = page.getByRole('heading', { level: 1 })
  await expect(hello).toHaveText(note.r)
  await expect(page.getByText(note.en, { exact: true })).toBeVisible()
  const audio = page.waitForRequest((r) => r.url().endsWith(`/content/audio/${note.audio}`))
  await hello.getByRole('button').click()
  await audio
  await expect(page.getByText(note.reply!.r, { exact: true })).toHaveCount(0)
  const reply = page.waitForRequest((r) => r.url().endsWith(`/content/audio/${note.reply!.audio}`))
  const button = session(page).getByRole('button', { name: 'Start' })
  const top = (await button.boundingBox())!.y
  await page.getByRole('button', { name: 'Answer', exact: true }).click()
  await reply
  await expect(page.getByRole('button', { name: note.reply!.r, exact: true })).toBeFocused()
  await expect(page.getByText(note.reply!.en, { exact: true })).toBeVisible()
  // It takes the place of the question: nothing below moves.
  expect((await button.boundingBox())!.y).toBe(top)
})

test('a newcomer who comes back after a few days: what he has, no zeros and no one-day run', async ({ page }) => {
  await open(page, at(5, 12), cards.slice(0, 6).map((id, i) => review(id, at(1, 9, i))))
  await expect(session(page)).toContainText('6 to review')
  await expect(page.getByText('6 phrases started', { exact: true })).toBeVisible()
  await expect(page.getByText(/known well|Best streak|🔥|\b0\b/)).toHaveCount(0)
})

test('Stats: phrases he keeps missing have their own number, a link to them, and the filter there says the same', async ({ page }) => {
  const missed = [12, 13, 14].map((d) => review(cards[0], at(d, 9), 1))
  await open(page, at(14, 12), [...learned, ...missed])
  await page.getByRole('link', { name: 'Stats', exact: true }).click()
  const link = page.getByRole('link', { name: /^Tricky/ })
  await expect(link).toHaveText(/1$/)
  await link.click()
  await expect(page).toHaveURL(/\/phrases\?show=tricky$/)
  await expect(page.getByRole('button', { name: 'Tricky 1' })).toBeVisible()
  await expect(page.locator('li[data-note-id]')).toHaveCount(1)
})
