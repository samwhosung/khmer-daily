import type { Page } from '@playwright/test'
import { deck, deckEn, expect, keepNumber, noteById, ORIGIN, phrasesIn, test } from './helpers'
import phrases from '../../src/web/lib/i18n/phrases'

// The search box of the phrase book, the way he uses it: on a phone, in a hurry.
test.use({ viewport: { width: 375, height: 667 }, hasTouch: true })

const box = (page: Page) => page.getByRole('searchbox', { name: 'Search phrases' })
const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { name })
/** The rows of one block of results. */
const rowsUnder = (page: Page, name: string | RegExp) => page.locator('section', { has: heading(page, name) }).getByRole('listitem')
const mediaRequest = (page: Page, file: string | undefined) => page.waitForRequest((r) => r.url().endsWith(`/content/audio/${file}`))

test.beforeEach(async ({ page }) => {
  await page.goto('/phrases')
  await expect(heading(page, 'Topics')).toBeVisible()
})

test('the box in use makes room: only results and Cancel, three rows above the keyboard', async ({ page }) => {
  const title = page.getByText(/phrases, ready when you need them$/)
  const tabs = page.getByRole('link', { name: 'Stats', exact: true })
  await expect(tabs).toBeVisible()
  await box(page).click()
  await expect(title).toBeHidden()
  await expect(tabs).toBeHidden()
  await box(page).fill('how much')
  await expect(heading(page, /^[\d,]+ matches$/)).toBeVisible()
  // An iPhone SE's keyboard with its suggestions bar leaves about 407 px.
  const bottoms = await page.getByRole('main').getByRole('listitem').evaluateAll((rows) => rows.slice(0, 4).map((r) => r.getBoundingClientRect().bottom))
  expect(bottoms[2]).toBeLessThan(407)

  // The search key puts the keyboard away and leaves the results. The tab bar waits for Cancel:
  // coming back as soon as the box loses focus, it would take the tap on the lowest row.
  await box(page).press('Enter')
  await expect(box(page)).not.toBeFocused()
  await expect(tabs).toBeHidden()
  await expect(box(page)).toHaveValue('how much')

  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(box(page)).toHaveValue('')
  await expect(title).toBeVisible()
  await expect(heading(page, 'Topics')).toBeVisible()
  await expect(tabs).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeHidden()
})

test('a second tap on the box, where the first row now is, keeps him typing', async ({ page }) => {
  // Saved is a plain list, so its first rows move up to where the box was.
  for (const id of ['thanks', 'how-much', 'water-please']) {
    await page.goto(`/phrases/${id}`)
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Remove from Saved' })).toBeVisible()
  }
  await page.goto('/phrases?show=saved')
  await expect(heading(page, 'Saved')).toBeVisible()
  const at = (await box(page).boundingBox())!
  const tap = () => page.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2)
  // The page makes both taps itself: sent from here, the second can come late on a busy computer, and be a tap of its own.
  const kept = await box(page).evaluate(async (el, [clientX, clientY]) => {
    const tapped = performance.now()
    ;(el as HTMLElement).focus()
    // However long the screen takes to move: the second tap is one from 90 ms after the first (Phrases.tsx goes by that).
    const moved = () => document.elementFromPoint(clientX, clientY)?.closest('li[data-note-id]')
    for (let i = 0; i < 300 && !moved(); i++) await new Promise((r) => setTimeout(r, 10))
    const row = document.elementFromPoint(clientX, clientY)!
    const send = (type: string) => {
      const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY })
      Object.defineProperty(e, 'timeStamp', { value: tapped + 90 })
      return !row.dispatchEvent(e)
    }
    return { onRow: !!row.closest('li[data-note-id]'), ignored: [send('mousedown'), send('click')] }
  }, [at.x + at.width / 2, at.y + at.height / 2])
  expect(kept).toEqual({ onRow: true, ignored: [true, true] })
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible()
  // After the moment in which taps are ignored: still here, still typing.
  await page.waitForTimeout(600)
  await expect(page).toHaveURL('/phrases?show=saved')
  await expect(box(page)).toBeFocused()
  // Now the same spot is a phrase.
  await tap()
  await expect(page).toHaveURL(/\/phrases\/.+/)
})

test('the lowest row on the screen opens while the box is in use', async ({ page }) => {
  await box(page).fill('how much')
  await expect(heading(page, /^[\d,]+ matches$/)).toBeVisible()
  await expect(box(page)).toBeFocused()
  await page.touchscreen.tap(120, 640)
  await expect(page).toHaveURL(/\/phrases\/.+/)
})

test('spelled the way he heard it: "Sounds like", and swiping goes through those', async ({ page }) => {
  await box(page).fill('orkun')
  const rows = rowsUnder(page, 'Sounds like')
  await expect(rows.first()).toContainText(noteById('thanks').r)
  await expect(page.getByRole('list', { name: 'Words' }).getByRole('listitem').first()).toContainText('aw-kun')
  // That's the phrase he means: no asking for it.
  await expect(page.getByRole('button', { name: 'I need this phrase' })).toBeHidden()
  const ids = await rows.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.noteId))
  await rows.first().getByRole('link').click()
  await expect(page).toHaveURL(`/phrases/${ids[0]}`)
  await expect(page.getByRole('navigation', { name: 'Browse phrases' })).toContainText(`1 / ${ids.length}`)
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(box(page)).toHaveValue('orkun')
  await expect(rows.first()).toBeVisible()
})

test('one word: the word itself above the phrases, to hear and to open', async ({ page }) => {
  await box(page).fill('water')
  const word = deck.lexicon['ទឹក']
  const words = page.getByRole('list', { name: 'Words' })
  const played = mediaRequest(page, word.audioM)
  await words.getByRole('button', { name: `Play “${word.r}”` }).click()
  await played
  await words.getByRole('button', { name: `${word.r} ${word.g}` }).click()
  await expect(page.getByRole('dialog', { name: `Word: ${word.r}` })).toBeVisible()
})

test('a price: how to say it, a sound for any amount, and big Khmer to show', async ({ page }) => {
  // The joined clip is a blob: count them as they're made.
  await page.evaluate(() => {
    const w = window as unknown as { made: number[] }
    w.made = []
    const make = URL.createObjectURL.bind(URL)
    URL.createObjectURL = (b: Blob) => (w.made.push(b.size), make(b))
  })
  const main = page.getByRole('main')
  await box(page).fill('13000')
  await expect(main.getByText('13,000 riel', { exact: true })).toBeVisible()
  await expect(main.getByText('muoy meun bei poan', { exact: true })).toBeVisible()
  // Four words joined, and a slow one: longer than any single word, shorter than the clips in a row.
  await expect.poll(() => page.evaluate(() => (window as unknown as { made: number[] }).made.length)).toBe(2)
  const [normal, slow] = await page.evaluate(() => (window as unknown as { made: number[] }).made.map((size) => (size - 44) / 48_000))
  expect(normal).toBeGreaterThan(0.9)
  expect(normal).toBeLessThan(2.5)
  expect(slow).toBeCloseTo(normal + 3 * 0.35, 1)
  await main.getByRole('button', { name: 'Play “muoy meun bei poan”' }).click()
  await expect.poll(() => main.getByRole('button', { name: 'Play “muoy meun bei poan”' }).getAttribute('class')).toContain('animate-pulse-ring')

  await page.getByRole('button', { name: 'Show someone' }).click()
  const big = page.getByRole('dialog', { name: 'Show someone' })
  await expect(big.getByText('មួយម៉ឺនបីពាន់', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')

  await box(page).fill('$2.50')
  await expect(main.getByText('pi dol-laa kon-lah', { exact: true })).toBeVisible()
  await box(page).fill('$19.99')
  await expect(main.getByText('About $20', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'I need this phrase' })).toBeHidden()

  // A phrase of its own isn't listed again below the card: the card opens it.
  await box(page).fill('15000')
  await expect(main.getByText('15,000 riel', { exact: true })).toBeVisible()
  await expect(main.locator('li[data-note-id]')).toHaveCount(0)
  await main.getByRole('link', { name: /15,000 riel/ }).click()
  await expect(page).toHaveURL('/phrases/price-15000')
})

test('Back closes the big price and a word’s sheet, and he is still in his search', async ({ page }) => {
  await box(page).fill('15000')
  await page.getByRole('button', { name: 'Show someone' }).click()
  const big = page.getByRole('dialog', { name: 'Show someone' })
  await expect(big).toBeVisible()
  await page.goBack()
  await expect(big).toBeHidden()
  await expect(box(page)).toHaveValue('15000')

  await box(page).fill('water')
  const word = deck.lexicon['ទឹក']
  await page.getByRole('button', { name: `${word.r} ${word.g}` }).click()
  const sheet = page.getByRole('dialog', { name: `Word: ${word.r}` })
  // One of its phrases, and back: the sheet is still open, over the same search.
  await sheet.locator('a[href^="/phrases/"]').first().click()
  await expect(page).toHaveURL(/\/phrases\/[\w-]+$/)
  await page.goBack()
  await expect(sheet).toBeVisible()
  await page.goBack()
  await expect(sheet).toBeHidden()
  await expect(box(page)).toHaveValue('water')
  await expect(page).toHaveURL('/phrases')
})

test('the big price plays before its clip is joined, word by word', async ({ page }) => {
  // On a slow connection, or when a word's clip can't be fetched to join it.
  await page.route('**/content/audio/**', (r) => (r.request().resourceType() === 'fetch' ? r.abort() : r.continue()))
  await box(page).fill('$17.75')
  await page.getByRole('button', { name: 'Show someone' }).click()
  const big = page.getByRole('dialog', { name: 'Show someone' })
  const clip = page.waitForRequest((r) => r.resourceType() === 'media')
  await big.getByRole('button', { name: /^Play/ }).click()
  expect((await clip).url()).toMatch(/\/content\/audio\/.+\.mp3$/)
})

test('a message she sent: its words, phrases like it, and what he could answer', async ({ page }) => {
  await box(page).fill('បងនៅណាហើយ 😊')
  const words = page.getByRole('region', { name: 'Word by word' })
  await expect(words.getByRole('button')).toHaveCount(4)
  await expect(rowsUnder(page, 'Close matches').first()).toContainText('Where are you?')
  await expect(rowsUnder(page, 'You could answer')).toContainText(["I'm at home"])
  await words.getByRole('button').nth(1).click()
  await expect(page.getByRole('dialog', { name: /^Word: / })).toBeVisible()
  await page.keyboard.press('Escape')

  // Who loves whom: these two are in nearly every message.
  await box(page).fill('អូនស្រលាញ់បងណាស់')
  await expect(words.getByRole('button', { name: /younger: you/ })).toContainText('oun')
  await expect(words.getByRole('button', { name: /older: you/ })).toContainText('bong')
})

test('nothing there: he can ask for the phrase, and nothing is sent until he does', async ({ page }) => {
  const sent: unknown[] = []
  page.on('request', (r) => r.method() === 'POST' && r.url().endsWith('/api/flags') && sent.push(r.postDataJSON()))
  await box(page).fill('zzzz')
  await expect(page.getByText('Nothing for “zzzz”')).toBeVisible()
  const ask = page.getByRole('button', { name: 'I need this phrase' })
  await expect(ask).toBeVisible()
  expect(sent).toEqual([])
  await ask.click()
  await expect(page.getByRole('status').filter({ hasText: 'Thanks! Sent.' })).toBeVisible()
  expect(sent).toMatchObject([{ noteId: 'app', kind: 'comment', text: 'Wanted: zzzz' }])
  // A search that finds its phrase doesn't ask.
  await box(page).fill('how much')
  await expect(heading(page, /^[\d,]+ matches$/)).toBeVisible()
  await expect(ask).toBeHidden()
})

test('a set, a theme or a heading called that: one row on top opens it, and Back is his search again', async ({ page }) => {
  await box(page).fill('pharmacy')
  const main = page.getByRole('main')
  const set = main.getByRole('link', { name: /^Clinic and pharmacy/ })
  await expect(set).toBeVisible()
  await set.click()
  await expect(page).toHaveURL(/\/packs\/clinic-pharmacy$/)
  await page.goBack()
  await expect(box(page)).toHaveValue('pharmacy')

  const heading = 'Fruit and sweets'
  const theme = deck.themes.find((t) => t.groups?.includes(heading))!
  await box(page).fill('fruit')
  await main.getByRole('link', { name: `${heading} ${theme.label}` }).click()
  await expect(page).toHaveURL(`/phrases?theme=${theme.id}&group=Fruit+and+sweets`)
  await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeHidden()
  const inGroup = new Set(deck.notes.filter((n) => n.theme === theme.id && n.group === heading).map((n) => n.id))
  // What he searched for makes way a moment after the title.
  await expect.poll(async () => new Set(await main.locator('li[data-note-id]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.noteId!)))).toEqual(inGroup)
  // A phrase from it and back, then back once more.
  await main.locator('li[data-note-id] a').first().click()
  await expect(page).toHaveURL(/\/phrases\/.+/)
  await page.goBack()
  await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Back to Phrases' }).click()
  await expect(box(page)).toHaveValue('fruit')
  await expect(main.getByRole('link', { name: `${heading} ${theme.label}` })).toBeVisible()
})

test('a set of a topic he didn’t pick stands below the phrases', async ({ page }) => {
  await keepNumber(page) // no topics
  await box(page).fill('homework')
  const rows = page.getByRole('main').locator('li[data-note-id="class-for-homework-do-page-ten"], a[href*="group="]')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toHaveAttribute('data-note-id', 'class-for-homework-do-page-ten')
})

test('a teacher’s line among the results says that it is one', async ({ page }) => {
  await keepNumber(page) // no topics
  await box(page).fill('what are you laughing at')
  await expect(page.locator('li[data-note-id="class-what-are-you-laughing-at-q"]')).toContainText('to two students in the back')
  await expect(page.locator('li[data-note-id="laughing-at-q"]')).not.toContainText('looking at you')
})

test('an everyday word the course doesn’t have: it says so, and he can ask for it', async ({ page }) => {
  await box(page).fill('helicopter')
  await expect(page.getByText('“helicopter” isn’t in the app yet')).toBeVisible()
  await expect(page.locator('li[data-note-id]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'I need this phrase' })).toBeVisible()
})

test('a Khmer word it doesn’t have: it asks whether he meant the one a letter away', async ({ page }) => {
  await box(page).fill('បន្ទាង់')
  await expect(page.getByText('There’s no បន្ទាង់ in the app yet. Did you mean បន្ទាត់?')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Words' })).toContainText('bon-toat')
})

test('with big phone text all of what he typed fits the box', async ({ page }) => {
  await page.setViewportSize({ width: 277, height: 492 }) // 360 px at 130 %
  await box(page).fill('blood pressure')
  expect(await box(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(heading(page, 'Topics')).toBeVisible()
})

test('english: both languages work, without the Khmer-only parts', async ({ page }) => {
  const t = phrases.km
  await page.goto(`${ORIGIN.replace('localhost', 'en.localhost')}/phrases`)
  await expect(page.getByText(t.list.sub(phrasesIn(deckEn.notes)))).toBeVisible()
  const search = page.getByRole('searchbox', { name: t.list.search })
  await search.fill('15000')
  await expect(page.getByText('មួយម៉ឺនប្រាំ')).toHaveCount(0)
  // Just what a phrase says comes first; nothing like that has the closest ones.
  await search.fill('ថ្លៃប៉ុន្មាន')
  await expect(page.getByRole('main').getByRole('listitem').first()).toContainText('How much is it?')
  await search.fill('ខ្ញុំសុំថ្លៃប៉ុន្មានដែរអ្នក')
  await expect(heading(page, t.search.close)).toBeVisible()
  await expect(page.getByRole('region', { name: t.search.message })).toHaveCount(0)
  await search.fill('zzzz')
  await expect(page.getByRole('button', { name: t.search.need })).toBeVisible()
})
