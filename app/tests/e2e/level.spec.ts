import type { Page } from '@playwright/test'
import { deckCards, levelSkips, type Note } from '../../src/shared/content'
import { deck, deckAtLevel, escapeRe, expect, expectHearLine, gotIt, keepNumber, noteById, seedAnswers, shownNotes, start, storedEvents, studyCounts, test } from './helpers'

const levelRadio = (page: Page, name: RegExp) => page.getByRole('radiogroup', { name: 'Starting level' }).getByRole('radio', { name })

/** Today's level line → its sheet → this level. Leaves the sheet open. */
async function changeLevel(page: Page, name: RegExp) {
  await page.getByRole('button', { name: 'Change', exact: true }).click()
  await levelRadio(page, name).click()
  await expect(levelRadio(page, name)).toHaveAttribute('aria-checked', 'true')
}

/** The first new card once the notes below `level` are left out (a say card waits for its listen sibling). */
function firstFrom(level: number): Note {
  const deck = deckAtLevel(level)
  const left = new Set(deck.notes.filter((n) => levelSkips(deck, n, level)).map((n) => n.id))
  return noteById(deckCards(deck).find((c) => !left.has(c.noteId) && (c.kind === 'listen' || noteById(c.noteId).dir === 'S'))!.noteId)
}

/** Let's go: the first screen is this note, as a first look (a conversation is asked straight away). */
async function expectFirstCard(page: Page, note: Note) {
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await expect(page).toHaveURL(/\/study$/)
  const talk = note.id.startsWith('dlg-')
  await expect(page.getByRole('button', { name: talk ? /^Show (the meaning|the Khmer|one answer)/ : /^Next/ })).toBeVisible()
  await expectHearLine(page, note, { look: !talk })
  if (!talk) await expect(page.getByRole('main').getByText(note.en, { exact: true })).toBeVisible()
}

/** Go through the quick check, answering each phrase with `knew(i)`; returns the ones missed. (Two phrases can share their English: "I miss you", his and hers.) */
async function runCheck(page: Page, knew: (i: number) => boolean) {
  await page.getByRole('link', { name: /Quick check/ }).click()
  await expect(page).toHaveURL(/\/level-check$/)
  return answerCheck(page, knew)
}

async function answerCheck(page: Page, knew: (i: number) => boolean) {
  const missed: Note[] = []
  for (let i = 0; i < 12; i++) {
    await expect(page.getByText(`${i + 1} / 12`)).toBeVisible()
    await page.keyboard.press('Space')
    const meaning = page.locator('main [role=status]:not([data-sound-trouble])') // not the line about a sound that can't load
    await expect(meaning).toBeVisible()
    if (knew(i)) await page.keyboard.press('2')
    else {
      const [r, en] = await meaning.locator('div').allTextContents()
      missed.push(deck.notes.find((n) => n.r === r && n.en === en && n.dir.includes('L'))!)
      await page.keyboard.press('1')
    }
  }
  return missed
}

test('level: Today says the starting level for the first days, and changing it moves the session', async ({ page }) => {
  const skips = shownNotes.filter((n) => levelSkips(deck, n, 2)).length
  expect(skips).toBeGreaterThan(0)
  await start(page)
  await keepNumber(page)
  await expect(page.getByText('Starting level: New to Khmer')).toBeVisible()
  await page.getByRole('button', { name: 'Change', exact: true }).click()
  await expect(page.getByRole('link', { name: /Quick check/ })).toBeHidden()
  await levelRadio(page, /I get by day to day/).click()
  await expect(levelRadio(page, /I get by day to day/)).toContainText(`skips ${skips.toLocaleString('en-US')} phrases`)
  await page.keyboard.press('Escape')
  await expect(page.getByText('Starting level: I get by day to day')).toBeVisible()

  await expectFirstCard(page, firstFrom(2))
  expect((await studyCounts(page)).new).toBe(15)

  // Still there after the first answers, gone after three study days (it lives in Settings).
  await gotIt(page)
  await page.goto('/')
  await expect(page.getByText('Starting level: I get by day to day')).toBeVisible()
  for (const daysAgo of [2, 3, 4]) await seedAnswers(page, ['hello:listen'], daysAgo)
  await expect(page.getByRole('link', { name: 'Prices', exact: true })).toBeVisible()
  await expect(page.getByText('Starting level:')).toBeHidden()
})

test('level: 11 of 12 offers the next level; keeping this one lines up what was missed', async ({ page }) => {
  await start(page)
  await keepNumber(page)
  await changeLevel(page, /I know the basics/)
  const [missed] = await runCheck(page, (i) => i !== 4)
  await expect(page.getByLabel('You knew 11 out of 12')).toBeVisible()
  await expect(page.getByText('The one you didn’t know is coming up soon.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Check “I get by day to day”' })).toBeVisible()
  await page.getByRole('button', { name: 'Keep this level' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByText('Starting level: I know the basics')).toBeVisible()
  await expectFirstCard(page, missed)
})

test('level: all known, so the next level is checked too, only with what it adds', async ({ page }) => {
  await start(page)
  await keepNumber(page)
  await changeLevel(page, /I know the basics/)
  await runCheck(page, () => true)
  await page.getByRole('button', { name: 'Check “I get by day to day”' }).click()
  const missed = await answerCheck(page, (i) => i > 1)
  // 10 of 12: about right.
  await expect(page.getByLabel('You knew 10 out of 12')).toBeVisible()
  for (const n of missed) expect(levelSkips(deck, n, 1)).toBe(false)
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('Starting level: I get by day to day')).toBeVisible()
})

test('level: when a sound won’t load, the check says so and offers another try', async ({ page }) => {
  await start(page)
  await keepNumber(page)
  await changeLevel(page, /I know the basics/)
  await page.route('**/content/audio/**', (r) => r.abort())
  await page.getByRole('link', { name: /Quick check/ }).click()
  await expect(page.getByRole('main').getByRole('button', { name: 'Try again' })).toBeVisible()
  // The two answers side by side, as on every card: neither looks like the way on.
  await page.getByRole('button', { name: 'Show the meaning' }).click()
  const answers = page.getByRole('group', { name: 'What does it mean?' })
  await expect(answers.getByRole('button')).toHaveText([/^Didn’t know/, /^Knew it/])
  await answers.getByRole('button', { name: 'Knew it' }).click()
  await expect(page.getByText('2 / 12')).toBeVisible()
  // 320 px wide at 150 % phone text: the meaning comes into view, and the next phrase starts at the top again.
  await page.setViewportSize({ width: 213, height: 379 })
  await page.getByRole('button', { name: 'Show the meaning' }).click()
  await expect(page.locator('main [role=status]:not([data-sound-trouble]) > div').last()).toBeInViewport({ ratio: 1 })
  await answers.getByRole('button', { name: 'Didn’t know' }).click()
  await expect(page.getByText('3 / 12')).toBeVisible()
  expect(await page.locator('main').evaluate((m) => m.scrollTop)).toBe(0)
})

test('level: ending the check of the next level keeps the one he had', async ({ page }) => {
  await start(page)
  await keepNumber(page)
  await changeLevel(page, /I know the basics/)
  await runCheck(page, () => true)
  await page.getByRole('button', { name: 'Check “I get by day to day”' }).click()
  await expect(page.getByText('1 / 12')).toBeVisible()
  await page.getByRole('button', { name: 'End check' }).click()
  await expect(page.getByText('Starting level: I know the basics')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Starting level: I know the basics')).toBeVisible()
})

test('level: a level he passed on the way to the next one is his', async ({ page }) => {
  await start(page)
  await keepNumber(page)
  await changeLevel(page, /I know the basics/)
  await runCheck(page, () => true)
  await page.getByRole('button', { name: 'Check “I get by day to day”' }).click()
  await answerCheck(page, () => true)
  await page.getByRole('button', { name: 'Check “I can hold a conversation”' }).click()
  await expect(page.getByText('1 / 12')).toBeVisible()
  await page.getByRole('button', { name: 'End check' }).click()
  await expect(page.getByText('Starting level: I get by day to day')).toBeVisible()
})

test('the check says at every question that its sound won’t load, not only once', async ({ page }) => {
  await start(page)
  await changeLevel(page, /I know the basics/)
  await page.route('**/content/audio/**', (r) => r.abort())
  await page.goto('/level-check')
  for (let i = 1; i <= 2; i++) {
    await expect(page.getByText(`${i} / 12`)).toBeVisible()
    await expect(page.locator('[data-sound-trouble]')).toBeVisible()
    await page.getByRole('button', { name: 'Show the meaning' }).click()
    await page.getByRole('button', { name: 'Knew it' }).click()
  }
})

test('level: below 80% but most of them known: what each way means, side by side', async ({ page }) => {
  await start(page)
  await keepNumber(page)
  await changeLevel(page, /I can hold a conversation/)
  await runCheck(page, (i) => i >= 4)
  await expect(page.getByRole('heading', { name: 'You know 8 of these already' })).toBeVisible()
  await expect(page.getByText(/^This level skips about [\d,]+00 phrases you don’t know yet\. “I get by day to day” brings back about [\d,]+0, and you know most of those\.$/)).toBeVisible()
  await expect(page.getByText('When a new phrase is one you know, tap ⋯ and “I know this one”.')).toBeVisible()
  const look = (name: string) => page.getByRole('button', { name }).evaluate((b) => getComputedStyle(b).backgroundColor)
  expect(await look('Keep this level')).toBe(await look('Start at “I get by day to day”'))
  await expect(page.getByText('/12')).toHaveCount(0) // no grade
  await expect(page.getByRole('button', { name: 'Keep this level' })).toBeVisible()
  // Straight to Today: saving the level must not start a check of it on the way.
  await page.evaluate(() => {
    const w = window as unknown as { restarted: boolean }
    w.restarted = false
    new MutationObserver(() => (w.restarted ||= document.body.innerText.includes('1 / 12'))).observe(document.body, { childList: true, subtree: true, characterData: true })
  })
  await page.getByRole('button', { name: 'Start at “I get by day to day”' }).click()
  await expect(page.getByText('Starting level: I get by day to day')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { restarted: boolean }).restarted)).toBe(false)
})

test('level: at half or below it suggests the level under it', async ({ page }) => {
  await start(page)
  await keepNumber(page)
  await changeLevel(page, /I know the basics/)
  const missed = await runCheck(page, (i) => i >= 6)
  await expect(page.getByText(/^This level skips about \d+ phrases you don’t know yet, so start lower\.$/)).toBeVisible()
  await page.getByRole('button', { name: 'Start at “New to Khmer”' }).click()
  await expect(page.getByText('Starting level: New to Khmer')).toBeVisible()
  // "Start from hello": that one leads, then what he missed, the easiest first (the latest wish comes first).
  const wishes = (await storedEvents(page)).filter((e) => e.kind === 'prioritize').sort((a, b) => b.at - a.at).map((e) => e.cardId.split(':')[0])
  expect(wishes).toEqual([shownNotes[0].id, ...missed.map((n) => n.id).filter((id) => id !== shownNotes[0].id)])
})

test('level: when the ones he missed are what the level below brings back, it suggests that one', async ({ page }) => {
  await start(page)
  await keepNumber(page)
  await changeLevel(page, /I can hold a conversation/)
  // The check goes through the deck in order: the last ones are what this level leaves out on top of the one below.
  await runCheck(page, (i) => i < 7)
  await expect(page.getByRole('heading', { name: 'You know 7 of these already' })).toBeVisible()
  await expect(page.getByText(/^This level skips about [\d,]+00 phrases you don’t know yet, so start lower\.$/)).toBeVisible()
  await expect(page.getByText('The 5 you didn’t know are coming up soon.')).toBeVisible()
})

test('level: a theme says how many it leaves out there, and takes them next if he wants them', async ({ page }) => {
  await start(page)
  await keepNumber(page)
  await changeLevel(page, /I get by day to day/)
  await page.keyboard.press('Escape')
  await expect(page.getByText('Starting level: I get by day to day')).toBeVisible()
  const left = shownNotes.filter((n) => n.theme === 'phone' && levelSkips(deck, n, 2))
  expect(left.length).toBeGreaterThan(10)
  await page.getByRole('link', { name: 'Phrases', exact: true }).click()
  await page.getByRole('main').getByRole('link', { name: deck.themes.find((t) => t.id === 'phone')!.label }).click()
  await expect(page.getByText(`Your level skips ${left.length} easier ones.`)).toBeVisible()
  await page.getByRole('button', { name: 'Learn 10 of those' }).click()
  await expect(page.getByText('Up next: 10 phrases')).toBeVisible()
  await expect(page.getByText(`Your level skips ${left.length - 10} easier ones.`)).toBeVisible()
  const next = new Set((await storedEvents(page)).filter((e) => e.kind === 'prioritize').map((e) => e.cardId.split(':')[0]))
  expect(next.size).toBe(10)
  for (const id of next) expect(left.map((n) => n.id)).toContain(id)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: 'Learn 10 of those' })).toBeVisible()
})

test('level: change it in Settings, and pull a left-out phrase back from the phrasebook', async ({ page }) => {
  await start(page)
  await keepNumber(page)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  const row = page.getByRole('region', { name: 'Study' }).getByRole('button', { name: /^Starting level/ })
  // Nobody ever asked: it doesn't call him a beginner.
  await expect(row).not.toContainText('New to Khmer')
  // The words of a switch turn it too.
  const script = page.getByRole('switch', { name: 'Show Khmer script' })
  await page.getByText('Show Khmer script').click()
  await expect(script).toHaveAttribute('aria-checked', 'false')
  await page.getByText('Show Khmer script').click()
  await expect(script).toHaveAttribute('aria-checked', 'true')
  await row.click()
  const sheet = page.getByRole('dialog', { name: 'Starting level' })
  await sheet.getByRole('radio', { name: /I can hold a conversation/ }).click()
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await expect(row).toContainText('I can hold a conversation')

  // In-app navigation, as a learner would (a reload right away could beat the settings write).
  const first = deck.notes.find((n) => n.pos === 0)!
  await page.getByRole('link', { name: 'Phrases', exact: true }).click()
  await page.getByRole('main').getByRole('link', { name: deck.themes.find((t) => t.id === first.theme)!.label }).click()
  await page.getByRole('link', { name: new RegExp(escapeRe(first.r)) }).first().click()
  await expect(page).toHaveURL(new RegExp(`/phrases/${escapeRe(first.id)}$`))
  await expect(page.getByText('Left out')).toHaveCount(first.dir.length) // each of its cards
  await page.getByRole('button', { name: 'Learn it next' }).click()
  await expect(page.getByText('Up next')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Learn it next' })).toBeHidden()

  await page.getByRole('link', { name: 'Today', exact: true }).click()
  await expectFirstCard(page, first)
})
