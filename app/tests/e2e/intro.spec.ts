import type { Page } from '@playwright/test'
import { deckCards } from '../../src/shared/content'
import { copyPasskeys, deck, expect, newDevice, noteById, pastTopics, phrasesIn, seedAnswers, serverSettings, shownNotes, signUp, start, storedEvents, test, toLevel } from './helpers'

// The first minute (components/intro/FirstRun) and the guide. Screenshots at phone size:
// test-results/intro/{light,dark}-{0-yes,1-level,2-hear,2-answer,3-say,3-answer,today,guide}.png
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })

const firstRun = (page: Page) => page.getByRole('dialog', { name: 'Getting started' })
const firstNote = noteById(deckCards(deck).find((c) => c.kind === 'listen')!.noteId)

for (const scheme of ['light', 'dark'] as const) {
  test(`first run (${scheme}): baat or jaa, a level, then one phrase heard and said, and Today carries on from there`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    const shot = (name: string) => page.screenshot({ path: `test-results/intro/${scheme}-${name}.png` })
    const heard = page.waitForRequest((r) => r.url().endsWith(`/content/audio/${firstNote.audio}`))
    await start(page, { keepIntro: true })
    const run = firstRun(page)

    // What this is, and the one thing it has to know.
    await expect(run.getByText('Free. No account needed.')).toBeVisible()
    await expect(run.getByRole('heading', { name: /Which one is yours\?$/ })).toBeVisible()
    await expect(run.getByRole('button', { name: /Sign in$/ })).toBeInViewport({ ratio: 1 })
    await shot('0-yes')
    const baat = page.waitForRequest((r) => r.url().endsWith(`/content/audio/${deck.lexicon['បាទ'].audioM}`))
    await toLevel(page)
    await baat
    await expect(run.getByRole('radio', { name: /New to Khmer/ })).toHaveAttribute('aria-checked', 'true')
    await expect(run.getByRole('button', { name: /Quick check/ })).toBeHidden()
    // How many phrases a level skips says nothing to someone who hasn't seen one.
    await expect(run.getByText(/skips \d/)).toHaveCount(0)
    await expect(run.getByRole('switch')).toHaveCount(0)
    await expect(run.getByRole('button', { name: /Sign in$/ })).toBeInViewport({ ratio: 1 })
    await shot('1-level')
    await run.getByRole('button', { name: 'Next' }).click()
    await pastTopics(page)

    // Heard first, without its meaning.
    await heard
    await expect(run.getByText(firstNote.en, { exact: true })).toBeHidden()
    await shot('2-hear')
    await run.getByRole('button', { name: /^Show (the meaning|the Khmer|one answer)/ }).click()
    await expect(run.getByText(firstNote.en, { exact: true })).toBeVisible()
    await expect(run.getByText(firstNote.r, { exact: true })).toBeVisible()
    await shot('2-answer')
    await run.getByRole('button', { name: /^Got it/ }).click()

    // Then said, from the English.
    await expect(run.getByRole('heading', { name: 'Now you say it' })).toBeVisible()
    await expect(run.getByText(firstNote.r, { exact: true })).toBeHidden()
    await shot('3-say')
    await run.getByRole('button', { name: /^Show (the meaning|the Khmer|one answer)/ }).click()
    await expect(run.getByText(firstNote.r, { exact: true })).toBeVisible()
    await shot('3-answer')
    await run.getByRole('button', { name: /^Got it/ }).click()
    await expect(run).toBeHidden()

    // Two real answers.
    await expect.poll(async () => (await storedEvents(page)).map((e) => [e.cardId, e.kind, e.rating])).toEqual([
      [`${firstNote.id}:listen`, 'review', 3],
      [`${firstNote.id}:say`, 'review', 3],
    ])
    await expect(page.getByText('Starting level: New to Khmer')).toBeVisible()
    await shot('today')

    // Once only.
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hello')
    await expect(run).toBeHidden()

    // The guide is there for whoever wants to read.
    await page.getByRole('link', { name: 'Settings', exact: true }).click()
    await page.getByRole('button', { name: /How to read the spelling/ }).click()
    const guide = page.getByRole('dialog', { name: 'How this works' })
    await expect(guide.getByRole('heading', { name: 'Reading the spelling' })).toBeVisible()
    await expect(guide.getByRole('button', { name: 'Next', exact: true })).toBeInViewport()
    await shot('guide')
    const audio = page.waitForRequest((r) => r.url().includes('/content/audio/'))
    await guide.getByRole('button', { name: /^ov: hear “tov”/ }).click()
    await audio
    // Then what people call each other, each word to hear, all of it without scrolling.
    await guide.getByRole('button', { name: 'Next', exact: true }).click()
    await expect(guide.getByRole('heading', { name: 'What people call each other' })).toBeVisible()
    const ming = page.waitForRequest((r) => r.url().endsWith(`/content/audio/${deck.lexicon['មីង'].audioM}`))
    await guide.getByRole('button', { name: /^Hear ming/ }).click()
    await ming
    await expect(guide.getByRole('button', { name: 'Got it' })).toBeInViewport()
    await guide.getByRole('button', { name: /Step 1 of 4/ }).click()
    await expect(guide.getByRole('heading', { name: 'Two kinds of cards' })).toBeVisible()
    await guide.getByRole('button', { name: 'Next', exact: true }).click()
    await expect(guide.getByRole('heading', { name: 'New cards aren’t a test' })).toBeVisible()
    // What a first look really asks of him: no flip, nothing to rate.
    await expect(guide.getByRole('listitem').filter({ hasText: /Listen|Say it out loud|Tap Next/ })).toHaveCount(3)
    await page.keyboard.press('Escape')
    await expect(guide).toBeHidden()
  })
}

test('first run: a double tap never skips a step or answers for him', async ({ page }) => {
  // The app's clock only moves when told to: on a busy computer the second tap can come late, and
  // would then rightly count as a new one.
  await page.clock.install()
  await start(page, { keepIntro: true })
  const run = firstRun(page)
  await page.clock.pauseAt(Date.now() + 60_000)
  /** Two quick taps where this button is, whatever is there by the second one. */
  const doubleTap = async (name: string | RegExp) => {
    const button = run.getByRole('button', { name })
    await page.clock.runFor(1000)
    await button.click({ trial: true }) // it takes taps now
    const { x, y, width, height } = (await button.boundingBox())!
    await page.touchscreen.tap(x + width / 2, y + height / 2)
    await page.clock.runFor(120)
    await page.waitForTimeout(100) // real time, for whatever those 120 ms set off to reach the screen
    await page.touchscreen.tap(x + width / 2, y + height / 2)
    await page.clock.runFor(1000)
  }
  // baat is one tap, and goes on by itself a moment later.
  await doubleTap(/^baat/)
  await expect(run.getByRole('heading', { name: 'How much Khmer can you speak?' })).toBeVisible()
  await doubleTap('Next')
  const phrase = run.getByRole('heading', { name: 'Your first phrase' })
  const none = run.getByRole('button', { name: 'Just everyday life' })
  await expect(phrase.or(none)).toBeVisible()
  if (await none.isVisible()) await doubleTap('Just everyday life')
  await expect(phrase).toBeVisible()
  await expect(run.getByText(firstNote.en, { exact: true })).toBeHidden()
  await doubleTap(/^Show (the meaning|the Khmer|one answer)/)
  await expect(run.getByText(firstNote.en, { exact: true })).toBeVisible()
  expect(await storedEvents(page)).toEqual([])
  await doubleTap(/^Got it/)
  await expect(run.getByRole('heading', { name: 'Now you say it' })).toBeVisible()
  await expect(run.getByText(firstNote.r, { exact: true })).toBeHidden()
  await doubleTap(/^Show (the meaning|the Khmer|one answer)/)
  await expect(run.getByText(firstNote.r, { exact: true })).toBeVisible()
  await doubleTap(/^Got it/)
  await expect(run).toBeHidden()
  // Today, not the tab that was under his finger, and one answer each.
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
  expect((await storedEvents(page)).map((e) => e.cardId)).toEqual([`${firstNote.id}:listen`, `${firstNote.id}:say`])
})

test('first run: Skip leaves nothing behind, and it doesn’t come back', async ({ page }) => {
  await start(page)
  expect(await storedEvents(page)).toEqual([])
  await page.reload()
  await expect(page.getByRole('button', { name: 'Let’s go' })).toBeVisible()
  await expect(firstRun(page)).toBeHidden()
})

test('first run: the quick check comes back to the first phrase, which is one the check found missing', async ({ page }) => {
  await start(page, { keepIntro: true })
  const run = firstRun(page)
  await toLevel(page)
  await run.getByRole('radio', { name: /I know the basics/ }).click()
  await run.getByRole('button', { name: /Quick check/ }).click()
  await expect(page).toHaveURL(/\/level-check$/)
  for (let i = 0; i < 12; i++) {
    await expect(page.getByText(`${i + 1} / 12`)).toBeVisible()
    await page.keyboard.press('Space')
    await page.keyboard.press('2')
  }
  // The phone drops the page and he starts the check again: it still leads on to the first phrase.
  await page.reload()
  for (let i = 0; i < 12; i++) {
    await expect(page.getByText(`${i + 1} / 12`)).toBeVisible()
    await page.keyboard.press('Space')
    await page.keyboard.press('2')
  }
  await page.getByRole('button', { name: 'Keep this level' }).click()
  await pastTopics(page)
  // The keys of a session work here too, once the screen has settled (a double Space is no answer).
  const live = (name: RegExp) => run.getByRole('button', { name }).click({ trial: true })
  await live(/^Show (the meaning|the Khmer|one answer)/)
  await page.keyboard.press('Space')
  await live(/^Got it/)
  await page.keyboard.press('2')
  await expect(run.getByRole('heading', { name: 'Now you say it' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(run).toBeHidden()
  await expect(page.getByText('Starting level: I know the basics')).toBeVisible()
})

test('first run without a connection: a sound that won’t load says so, but nothing there leads out of it', async ({ page, context }) => {
  await start(page, { keepIntro: true })
  await toLevel(page)
  await firstRun(page).getByRole('radio', { name: /I know the basics/ }).click()
  await page.route('**/content/audio/**', (r) => r.abort())
  await context.setOffline(true)
  await firstRun(page).getByRole('button', { name: /Quick check/ }).click()
  // The check asks any phrase. The first may be the one he just heard with his level, which is still loaded; the second can't.
  await page.getByRole('button', { name: 'Show the meaning' }).click()
  await page.getByRole('button', { name: 'Knew it' }).click()
  const trouble = page.locator('[data-sound-trouble]')
  await expect(trouble.getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(trouble.getByRole('link')).toHaveCount(0)
  await page.getByRole('button', { name: 'End check' }).click()
  await pastTopics(page)
  await expect(trouble.getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(trouble.getByRole('link')).toHaveCount(0)
})

test('first run: someone with an account signs in right there, and gets everything back', async ({ page, browser, ip }) => {
  const passkey = await signUp(page)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Minutes a day' }).getByRole('radio', { name: '20' }).click()
  // On the server, not just "Synced" from the sync before: until he chose something, an account's settings don't win.
  await expect.poll(async () => (await serverSettings(page.context()))?.value.minutesPerDay, { timeout: 15_000 }).toBe(20)

  const phone = await newDevice(browser, ip)
  await copyPasskeys(passkey, phone.auth)
  await start(phone.page, { keepIntro: true })
  await toLevel(phone.page)
  // A level tried out before signing in doesn't follow him into his account.
  await firstRun(phone.page).getByRole('radio', { name: /I can hold a conversation/ }).click()
  await firstRun(phone.page).getByRole('button', { name: /Sign in$/ }).click()
  await phone.page.getByRole('button', { name: 'Fingerprint, face or PIN' }).click()
  await expect(firstRun(phone.page)).toBeHidden()
  await expect(phone.page.getByRole('heading', { level: 1 })).toContainText('Hello, Sam')
  await expect(phone.page.getByRole('region', { name: 'Your first session' })).toContainText(/12\s*new phrases/)
  await expect(phone.page.getByText('Starting level: New to Khmer')).toBeVisible()
  await phone.context.close()
})

test('interrupted in the first questions, he goes on where he was', async ({ page }) => {
  await start(page, { keepIntro: true })
  await toLevel(page)
  await firstRun(page).getByRole('radio', { name: /I know the basics/ }).click()
  await page.reload()
  await expect(firstRun(page).getByRole('radio', { name: /I know the basics/ })).toHaveAttribute('aria-checked', 'true')
  await firstRun(page).getByRole('button', { name: 'Next', exact: true }).click()
  await pastTopics(page)
  await page.reload()
  await expect(firstRun(page).getByRole('heading', { name: 'Your first phrase' })).toBeVisible()
  await firstRun(page).getByRole('button', { name: 'Skip' }).click()
  await expect(firstRun(page)).toBeHidden()
  await page.reload()
  await expect(page.getByText('Starting level: I know the basics')).toBeVisible()
  await expect(firstRun(page)).toBeHidden()
})

test('someone already learning sees none of this after the update: no first run, no phrase gone', async ({ page }) => {
  await start(page)
  // This device as the app before the update left it: answers, no word about the switch, no "seen" mark.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        localStorage.removeItem('kd-intro-seen')
        const open = indexedDB.open('khmer-daily')
        open.onsuccess = () => {
          const tx = open.result.transaction('settings', 'readwrite')
          tx.objectStore('settings').put({ value: { newPerDay: 20 }, updatedAt: 1000, dirty: false }, 'current')
          tx.oncomplete = () => (open.result.close(), resolve())
        }
      }),
  )
  for (const daysAgo of [9, 8, 7]) await seedAnswers(page, ['hello:listen'], daysAgo)
  await expect(page.getByRole('link', { name: 'Heading out', exact: true })).toBeVisible()
  await expect(firstRun(page)).toBeHidden()
  await expect(page.getByText('Starting level:')).toBeHidden()
  await page.getByRole('link', { name: 'Phrases', exact: true }).click()
  await expect(page.getByText(new RegExp(`^${phrasesIn(deck.notes).toLocaleString('en-US')} phrases, ready`))).toBeVisible()
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(page.getByRole('switch', { name: /^Bedroom, nightlife & swearing/ })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('group', { name: 'New cards a day' }).getByRole('status')).toHaveText('20')
})

test('the 18+ switch: off for a new person, everywhere; one switch brings it in', async ({ page }) => {
  const adult = deck.notes.find((n) => n.adult && n.dir === 'LS')!
  const list = (n: number) => page.getByText(new RegExp(`^${n.toLocaleString('en-US')} phrases, ready`))
  await start(page)
  await page.getByRole('link', { name: 'Phrases', exact: true }).click()
  await expect(list(phrasesIn(shownNotes))).toBeVisible()
  await page.goto(`/phrases/${adult.id}`)
  await expect(page.getByText(adult.r, { exact: true })).toHaveCount(0)
  // Hidden, not gone, and the way to it.
  await expect(page.getByText('This phrase is hidden. Turn on Bedroom, nightlife & swearing in Settings to see it.')).toBeVisible()
  await page.getByRole('link', { name: 'Open Settings' }).click()
  await expect(page).toHaveURL(/\/settings$/)
  const row = page.getByRole('region', { name: 'Study' }).getByRole('switch', { name: /^Bedroom, nightlife & swearing/ })
  await expect(row).toHaveAttribute('aria-checked', 'false')
  await row.click()
  await expect(row).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('link', { name: 'Phrases', exact: true }).click()
  await expect(list(phrasesIn(deck.notes))).toBeVisible()
})
