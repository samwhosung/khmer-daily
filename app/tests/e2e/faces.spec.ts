import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { BrowserContext, Page } from '@playwright/test'
import { DEFAULT_SETTINGS, type Rating, type StudyEvent } from '../../src/shared/api'
import { isDialogue, practicePrereqs, type Deck, type Note } from '../../src/shared/content'
import { SAY_TODAY, SAY_TODAY_TOPICS } from '../../src/web/components/study/sayToday'
import { deck, deckEn, expect, noteById, ORIGIN, serverEvents, SHOW, signUp, test } from './helpers'

// The cards themselves: what helps when a phrase keeps slipping, when a sound won't load, and
// what the end of a session shows.

const DAY = 86_400_000
const PHONE = { width: 375, height: 667 }
const button = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${name}`) })

const review = (cardId: string, daysAgo: number, rating: Rating = 3): StudyEvent => ({
  id: randomUUID(), cardId, kind: 'review', rating, at: Math.round(Date.now() - daysAgo * DAY), deviceId: 'e2e-other',
})
const known = (cardId: string) => [review(cardId, 30), review(cardId, 29.9), review(cardId, 27)]
/** Missed three times lately, and due today. */
const tricky = (cardId: string) => [review(cardId, 30), review(cardId, 29.9), review(cardId, 20, 1), review(cardId, 15, 1), review(cardId, 10, 1)]
/** Learned a few days ago, on three days (practice waits for that), and not due: enough for its practice card. */
const settled = (cardId: string) => [review(cardId, 5), review(cardId, 4.99), review(cardId, 4), review(cardId, 3)]

/** A learner with this history, no new phrases, at the first card. */
async function studyWith(page: Page, context: BrowserContext, events: StudyEvent[], practicePerDay = 0) {
  await signUp(page)
  const res = await context.request.post(`${ORIGIN}/api/sync`, {
    data: { since: 0, events, settings: { value: { ...DEFAULT_SETTINGS, minutesPerDay: 0, newPerDay: 0, practicePerDay }, updatedAt: Date.now() } },
    headers: { Origin: ORIGIN },
  })
  expect(res.ok()).toBe(true)
  await page.reload()
  await page.getByRole('button', { name: /^(Let’s go|Start)$/ }).click()
  await expect(page).toHaveURL(/\/study$/)
}

/** The app gets the deck with its notes changed. */
const withNotes = (context: BrowserContext, change: (n: Note) => Note) =>
  context.route('**/content/deck.json', (r) => r.fulfill({ json: { ...deck, notes: deck.notes.map(change) } }))

const sayNote = [...deck.notes].sort((a, b) => a.pos - b.pos).find((n) => n.dir.includes('S') && !n.lines && !n.adult && n.r.split(' ').length === 4)!
const other = deck.notes.find((n) => n.dir.includes('S') && !n.lines && n.id !== sayNote.id && n.r.split(' ').length > 1)!

test('a tricky phrase: a chip, its first word for free, and the phrase built up from its end', async ({ page, context }) => {
  const words = sayNote.r.split(' ')
  const kms = sayNote.km.split(' ')
  const chunks = [3, 1].map((i) => ({ km: kms.slice(i).join(' '), r: words.slice(i).join(' '), audio: other.audio }))
  await withNotes(context, (n) => (n.id === sayNote.id ? { ...n, chunks, same: [other.id] } : n))
  await studyWith(page, context, tricky(`${sayNote.id}:say`))
  const main = page.getByRole('main')

  await expect(main.getByText('Tricky one')).toBeVisible()
  await page.getByRole('button', { name: 'First word' }).click()
  await expect(main.getByText(`${words[0]} …`)).toBeVisible()
  await expect(main.getByText(sayNote.r, { exact: true })).toHaveCount(0)

  await button(page, SHOW).click()
  // .last(): the hidden heading for screen readers reads the same when the phrase ends in its own “?”.
  await expect(main.getByText(sayNote.r, { exact: true }).last()).toBeVisible()
  await expect(main.getByText('Also right:')).toBeVisible()
  await expect(main.getByRole('button', { name: `Hear “${other.r}”`, exact: true })).toBeVisible()

  // One tap a piece, each heard, up to the whole phrase; then it closes. The phrase stays, only the piece he's at is orange, and the play button plays it: nothing moves.
  const places = async () => Promise.all([main.getByText(sayNote.en, { exact: true }).last(), main.getByText('Also right:')].map(async (x) => Math.round((await x.boundingBox())!.y)))
  await expect.poll(async () => (await places()).join() === (await places()).join()).toBe(true)
  const before = await places()
  await main.getByRole('button', { name: 'Build it up' }).click()
  await expect(main.getByRole('button', { name: `Hear “${words[3]}”`, exact: true })).toBeVisible()
  expect(await places()).toEqual(before)
  await expect(main.getByText(sayNote.r, { exact: true }).last()).toBeVisible()
  await expect(main.locator('span.inline-block.text-accent').filter({ hasText: words[3] }).first()).toBeVisible()
  await expect(main.locator('span.inline-block.text-accent').filter({ hasText: words[0] })).toHaveCount(0)
  await expect(main.getByRole('button', { name: 'Build it up' })).toHaveAttribute('aria-pressed', 'true')
  await main.getByRole('button', { name: 'Next piece' }).click()
  await expect(main.getByRole('button', { name: `Hear “${words.slice(1).join(' ')}”`, exact: true })).toBeVisible()
  await main.getByRole('button', { name: 'Next piece' }).click()
  await expect(main.getByRole('button', { name: `Hear “${sayNote.r}”`, exact: true })).toBeVisible()
  await main.getByRole('button', { name: 'Done' }).click()
  await expect(main.getByRole('button', { name: 'Build it up' })).toBeVisible()

  // The first word was free: Space is still Got it. (The last answer goes up once he leaves: until then he can undo it.)
  await page.keyboard.press('Space')
  await page.getByRole('button', { name: 'Done' }).click()
  await expect.poll(async () => (await serverEvents(context)).filter((e) => e.at > Date.now() - DAY).map((e) => e.rating)).toEqual([3])
})

test('a sound that won’t load says so, can be tried again, and offline points to the download', async ({ page, context }) => {
  const note = deck.notes.find((n) => n.dir.includes('L') && !n.lines)!
  let broken = true
  await context.route('**/content/audio/**', (r) => (broken ? r.abort() : r.continue()))
  await studyWith(page, context, known(`${note.id}:listen`))
  const main = page.getByRole('main')

  const trouble = main.getByRole('status').filter({ hasText: 'Can’t load the sound' })
  await expect(trouble).toBeVisible()
  await expect(page.getByRole('button', { name: 'Show spelling' })).toBeVisible()
  await expect(trouble.getByRole('link')).toHaveCount(0) // online: nothing to download first

  broken = false
  const heard = page.waitForResponse((r) => r.url().endsWith(`/content/audio/${note.audio}`))
  await trouble.getByRole('button', { name: 'Try again' }).click()
  await heard
  await expect(trouble).toHaveCount(0)

  await context.setOffline(true)
  await page.getByRole('button', { name: 'slow' }).click() // not fetched yet, and now it can't be
  await main.getByRole('status').filter({ hasText: 'You’re offline, so no sound' }).getByRole('link', { name: 'Save the sounds for offline: Your phrases and the next two weeks' }).click()
  await expect(page).toHaveURL(/\/settings#offline$/)
})

test('your turn on a small phone: no sound shows their line, and his turn stays above the button', async ({ page, context }) => {
  await page.setViewportSize(PHONE)
  // The longest conversation where they speak first.
  const turn = deck.notes
    .filter((n) => n.practice?.turn !== undefined && !n.lines![0].you)
    .sort((a, b) => b.lines!.length - a.lines!.length)[0]
  if (!isDialogue(turn)) throw new Error('turn card on a non-dialogue')
  // The only practice card there is, so it's the one that comes.
  await withNotes(context, (n) => (n.id === turn.id ? n : { ...n, practice: undefined }))
  await context.route('**/content/audio/**', (r) => r.abort())
  await studyWith(page, context, practicePrereqs(turn, 'turn', noteById).flatMap(settled), 5)
  const main = page.getByRole('main')
  await expect(page.locator('[data-task]').getByText('Your turn', { exact: true })).toBeVisible()

  const mine = turn.lines.map((l, i) => (l.you ? i : -1)).filter((i) => i >= 0)
  const bar = page.locator('footer')
  for (const at of mine) {
    const line = turn.lines[at]
    const goal = main.getByText(line.cue ?? `“${line.en}”`, { exact: true })
    await expect(goal).toBeInViewport()
    if (!turn.lines[at - 1].you) await expect(main.getByText(turn.lines[at - 1].en, { exact: true })).toBeVisible()
    const hint = main.getByRole('button', { name: 'First word' })
    const [firstWord, ...rest] = line.r.split(' ')
    if (!rest.length) await expect(hint).toHaveCount(0)
    else {
      const [h, b] = [(await hint.boundingBox())!, (await bar.boundingBox())!]
      expect(h.y + h.height).toBeLessThanOrEqual(b.y)
      // A start, never the whole line: that is the big button's.
      await hint.click()
      await expect(main.getByText(`${firstWord} …`, { exact: true })).toBeVisible()
      await expect(main.getByText(line.r, { exact: true })).toHaveCount(0)
    }
    await button(page, 'Show my line').click()
    await expect(main.getByText(line.r, { exact: true })).toBeInViewport()
    await expect(main.getByText('You take turns.', { exact: false })).toHaveCount(0) // folded away by the first tap
    await button(page, 'Go on').click()
  }
  await expect(main.getByRole('list', { name: 'Transcript' })).toBeVisible()
})

test('the end: what he missed once more, and one phrase to say to someone, on one phone screen', async ({ page, context }) => {
  await page.setViewportSize(PHONE)
  const picks = SAY_TODAY.slice(0, 5)
  // The fullest it gets: three long phrases missed, and both offers under Done.
  const long = ['karaoke-next-door', 'prefer-kampot', 'bus-to-pp-time']
  // Known since a while, answered this week: not due today.
  const fresh = picks.flatMap((id) => [...known(`${id}:say`), review(`${id}:say`, 1.5)])
  // All but one of them had their day: that one comes first today.
  const turn = picks[2]
  await page.addInitScript((ids) => {
    if (!localStorage.getItem('kd-say-today')) localStorage.setItem('kd-say-today', JSON.stringify({ day: 1, ids, before: [] }))
  }, picks.filter((id) => id !== turn))
  await studyWith(page, context, [...fresh, ...long.flatMap((id) => tricky(`${id}:say`))], 1)

  const summary = page.getByRole('heading', { name: 'Session complete' })
  const toMiss = new Set(long.map((id) => noteById(id)!.r))
  for (let i = 0; i < 15; i++) {
    await expect(button(page, SHOW).or(summary)).toBeVisible()
    if (await summary.isVisible()) break
    await button(page, SHOW).click()
    await expect(button(page, 'Got it')).toBeVisible()
    const back = await page.getByRole('main').innerText()
    const miss = [...toMiss].find((r) => back.includes(r))
    if (miss) toMiss.delete(miss)
    await button(page, miss ? 'Not yet' : 'Got it').click()
  }

  await expect(button(page, 'Learn \\d+ more')).toBeInViewport({ ratio: 1 })
  await expect(button(page, 'Practice \\d+ more situations')).toBeInViewport({ ratio: 1 })
  // Two missed phrases on a phone this short, all three where there is room.
  const missed = page.getByRole('region', { name: 'Missed today' }).getByRole('button')
  await expect(missed).toHaveCount(2)
  // Once it has risen into its place (animate-rise): until then it stands a few pixels lower.
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(missed).toHaveCount(3)
  for (const id of long) await expect(missed.filter({ hasText: noteById(id)!.r })).toHaveCount(1)
  await page.setViewportSize(PHONE)
  const say = page.getByRole('region', { name: 'Say this to someone today' })
  const shown = () => say.getByRole('button', { name: /^Hear/ }).getAttribute('aria-label')
  const first = await shown()
  expect(first).toContain(noteById(turn)!.r)
  expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('kd-say-today')!) as { ids: string[] }).ids)).toEqual([turn])
  await say.getByRole('button', { name: 'Another one' }).click()
  expect(await shown()).not.toBe(first)
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0)
})

test('the phrases to say to someone are in a deck, his to say, and fit any company', () => {
  const deckOf = (id: string) => (id.startsWith('en-') ? deckEn : deck)
  // A few of the topics' are a woman's lines: he only hears them, and they are hers to say in her deck.
  const hers = JSON.parse(readFileSync(new URL('../../content/deck-woman.json', import.meta.url), 'utf8')) as Deck
  const find = (id: string) => [deckOf(id), hers].flatMap((d) => d.notes).find((n) => n.id === id && n.dir.includes('S'))
  // The phrases of a topic came to the deck together with it.
  const ofTopics = Object.entries(SAY_TODAY_TOPICS).flatMap(([topic, ids]) => ids.filter((id) => deckOf(id).topics?.some((t) => t.id === topic)))
  const all = [...SAY_TODAY, ...ofTopics]
  // Everyone's list has nothing that belongs to a job or a topic.
  expect(SAY_TODAY.filter((id) => find(id)?.topic)).toEqual([])
  const usable = all.map((id) => [id, find(id)] as const)
  expect(usable.filter(([, n]) => !n || n.adult || n.theme === 'bedroom').map(([id]) => id)).toEqual([])
  expect(new Set(all).size).toBe(all.length)
})
