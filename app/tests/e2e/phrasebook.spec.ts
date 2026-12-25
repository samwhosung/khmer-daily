import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { deck, escapeRe, expect, noteByEnglish, noteById, phrasesIn, serverEvents, shownNotes, start, test, turnOnSync } from './helpers'

const rows = (page: Page) => page.getByRole('main').getByRole('listitem')
const search = (page: Page) => page.getByRole('searchbox', { name: 'Search phrases' })

/** The romanization of the first `n` result rows. */
async function firstRows(page: Page, n: number) {
  const romans = rows(page).locator('[data-roman]')
  await expect(romans.first()).toBeVisible()
  return (await romans.allTextContents()).slice(0, n)
}

/** From the phrasebook's first page: tap a theme's tile. */
async function openTheme(page: Page, name: RegExp) {
  const tile = page.getByRole('main').getByRole('link', { name })
  const more = page.getByRole('button', { name: 'More topics' })
  await expect(tile.or(more).first()).toBeVisible()
  // One of a topic he didn't pick.
  if (!(await tile.isVisible())) await more.click()
  await tile.click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}

/** Follow a link inside the app, as another screen would have it (Stats to "Tricky"), without reloading. */
async function followLink(page: Page, to: string) {
  await page.evaluate((to) => {
    type Fiber = { memoizedProps?: { router?: { navigate?: (to: string) => void } }; child?: Fiber; sibling?: Fiber }
    const root = [...document.querySelectorAll('body *')].flatMap((el) => Object.entries(el)).find(([k]) => k.startsWith('__reactContainer$'))![1] as Fiber
    const find = (f?: Fiber): { navigate?: (to: string) => void } | undefined =>
      f && (f.memoizedProps?.router?.navigate ? f.memoizedProps.router : (find(f.child) ?? find(f.sibling)))
    find(root)!.navigate!(to)
  }, to)
}

test.beforeEach(async ({ page }) => {
  await start(page)
  await page.getByRole('link', { name: 'Phrases', exact: true }).click()
  await expect(page.getByText(`${phrasesIn(shownNotes).toLocaleString('en-US')} phrases, ready when you need them`)).toBeVisible()
})

test('search by English, romanization (with or without hyphens) and Khmer; filter by theme', async ({ page }) => {
  // "How much?" is pon-maan? (whatever the deck currently spells it).
  const howMuch = noteByEnglish('How much?')
  expect(howMuch.r).toMatch(/-/)
  await search(page).fill('how much')
  await expect(page.getByText(/^[\d,]+ matches$/)).toBeVisible()
  expect((await firstRows(page, 1))[0]).toBe(howMuch.r)

  const plain = howMuch.r.replace(/[?!.]/g, '')
  for (const q of [plain, plain.replace(/-/g, ''), plain.replace(/-/g, ' ').toUpperCase()]) {
    await search(page).fill(q)
    await expect.poll(async () => (await firstRows(page, 1))[0], { message: q }).toBe(howMuch.r)
  }

  await search(page).fill(howMuch.km)
  await expect.poll(async () => firstRows(page, 10)).toContain(howMuch.r)

  // Nothing found: a friendly empty state that clears the search.
  await search(page).fill('zzzz')
  await expect(page.getByText('Nothing for “zzzz”')).toBeVisible()
  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(search(page)).toHaveValue('')
  await page.getByRole('button', { name: 'Cancel' }).click()

  // A theme.
  const food = deck.notes.filter((n) => n.theme === 'food')
  await openTheme(page, /Food & drink/)
  await expect(page.getByRole('heading', { level: 1, name: 'Food & drink' })).toBeVisible()
  await expect(page.getByText(`${food.length} phrases`)).toBeVisible()
  for (const r of await firstRows(page, 20)) expect(food.map((n) => n.r)).toContain(r)

  // A search covers every theme: the chosen one's matches first, then the rest.
  await search(page).fill('coffee')
  const inFood = page.getByRole('heading', { name: /^\d+ match(es)? in Food & drink$/ })
  await expect(inFood).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Elsewhere' })).toBeVisible()
  const count = Number((await inFood.textContent())!.split(' ')[0])
  const coffee = await firstRows(page, count + 1)
  for (const r of coffee.slice(0, count)) expect(food.map((n) => n.r)).toContain(r)
  expect(food.map((n) => n.r)).not.toContain(coffee[count])
})

test('phrase → word chip → word sheet → another phrase; Back keeps search and scroll', async ({ page }) => {
  await search(page).fill('you')
  await expect(page.getByText(/^[\d,]+ matches$/)).toBeVisible()

  // Scroll well down the results and open one with a word breakdown.
  // Centre it, so the click doesn't need to scroll it out from under the sticky search bar.
  // A phrase row (conversations have no word chips).
  const target = rows(page).filter({ has: page.locator('a:not([href^="/phrases/dlg-"])') }).nth(24)
  await target.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const scrollY = await page.evaluate(() => window.scrollY)
  expect(scrollY).toBeGreaterThan(800)
  const targetLink = target.getByRole('link')
  const href = (await targetLink.getAttribute('href'))!
  const first = noteById(href.split('/').pop()!)
  await targetLink.click()
  await expect(page).toHaveURL(href)
  await expect(page.getByRole('heading', { name: 'Your progress' })).toBeVisible()
  await expect(page.getByText(first.en, { exact: true })).toBeVisible()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)

  // A word chip opens the word sheet, which lists other phrases with that word.
  const word = first.words.find((w) => deck.notes.some((n) => n.id !== first.id && n.words.some((x) => x.km === w.km)))
  test.skip(!word, `${first.id} has no shared words`)
  await page.getByRole('button', { name: new RegExp(`^${escapeRe(word!.r)}\\s`) }).first().click()
  const sheet = page.getByRole('dialog', { name: `Word: ${deck.lexicon[word!.km]?.r ?? word!.r}` })
  await expect(sheet).toBeVisible()
  const other = sheet.locator(`a[href^="/phrases/"]:not([href="${href}"])`).first()
  const otherHref = (await other.getAttribute('href'))!
  await other.click()
  await expect(sheet).toBeHidden()
  await expect(page).toHaveURL(otherHref)
  const second = noteById(otherHref.split('/').pop()!)
  await expect(page.getByText(second.en, { exact: true })).toBeVisible()
  await expect(page.getByText(first.en, { exact: true })).toBeHidden()

  // Back: the first phrase with the word still open; Back again closes it; then the list exactly where it was.
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(sheet).toBeVisible()
  await expect(page).toHaveURL(`${href}?${new URLSearchParams({ word: word!.km })}`)
  await page.goBack()
  await expect(sheet).toBeHidden()
  await expect(page).toHaveURL(href)
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page).toHaveURL(/\/phrases$/)
  await expect(search(page)).toHaveValue('you')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollY - 5)
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(scrollY + 5)
  await expect(targetLink).toBeInViewport()

  // The same with the phone's own back gesture (browser history).
  await targetLink.click()
  await expect(page.getByRole('heading', { name: 'Your progress' })).toBeVisible()
  await page.goBack()
  await expect(search(page)).toHaveValue('you')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollY - 5)
  await expect(targetLink).toBeInViewport()

  // Another tab and back: still there.
  await page.getByRole('link', { name: 'Today', exact: true }).click()
  await page.getByRole('link', { name: 'Phrases', exact: true }).click()
  await expect(search(page)).toHaveValue('you')
})

test('Khmer in replies and notes plays on tap', async ({ page }) => {
  // A card whose note mentions something other than its reply, so the two clips differ.
  const other = (n: (typeof deck.notes)[number]) =>
    n.note?.find((s): s is Extract<typeof s, { km: string }> => 'km' in s && !!s.audio && s.audio !== n.reply?.audio)
  const note = deck.notes.find((n) => n.reply?.audio && other(n))!
  const bit = other(note)!
  await page.goto(`/phrases/${note.id}`)

  const reply = page.waitForRequest((r) => r.url().endsWith(`/content/audio/${note.reply!.audio}`))
  await page.getByRole('button', { name: `Hear “${note.reply!.r}”` }).first().click()
  await reply

  const snippet = page.waitForRequest((r) => r.url().endsWith(`/content/audio/${bit.audio}`))
  await page.getByRole('button', { name: `Hear “${bit.r}”` }).last().click()
  await snippet

  // "Show someone": the Khmer big, to hand the phone to someone.
  await page.getByRole('button', { name: /^Show someone/ }).click()
  const big = page.getByRole('dialog', { name: 'Show someone' })
  await expect(big.getByText(note.km, { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(big).toBeHidden()
})

// ---------------------------------------------------------------- swiping through phrases

/** Every note id in study order: what a phrase page swipes through when it wasn't opened from a filtered list. */
const byPos = [...shownNotes].sort((a, b) => a.pos - b.pos)
const studyOrder = byPos.map((n) => n.id)
const browse = (page: Page) => page.getByRole('navigation', { name: 'Browse phrases' })
const fmt = (n: number) => n.toLocaleString('en-US')

/** The phrase page for this note is up: URL, its English (a conversation's title), the counter. */
async function onPhrase(page: Page, id: string, at: number, total: number) {
  await expect(page).toHaveURL(`/phrases/${id}`)
  await expect(page.getByRole('main').getByText(noteById(id).en, { exact: true }).first()).toBeVisible()
  await expect(browse(page)).toContainText(`${fmt(at + 1)} / ${fmt(total)}`)
}

/** A one-finger horizontal (or, with dy, slanted) swipe across the phrase, via real touch events. */
async function swipe(page: Page, dx: number, dy = 0) {
  const cdp = await page.context().newCDPSession(page)
  const box = (await page.getByRole('heading', { name: 'Your progress' }).boundingBox())!
  const x0 = box.x + box.width / 2 - dx / 2
  const y0 = Math.min(box.y - 120, 360)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', i: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x0 + (dx * i) / 8, y: y0 + (dy * i) / 8 }] })
  await touch('touchStart', 0)
  for (let i = 1; i <= 8; i++) await touch('touchMove', i)
  await touch('touchEnd', 8)
  await cdp.detach()
}

test('swipe through phrases: buttons, arrow keys, the counter; Back lands on the list at the last one', async ({ page }) => {
  test.setTimeout(90_000)
  // Every phrase is new, so there's no filter to choose yet; its address lists the whole deck, cut up by theme.
  await expect(page.getByRole('group', { name: 'Filter by how well you know them' })).toHaveCount(0)
  await page.goto('/phrases?show=new')
  const studyOrder = deck.themes.flatMap((t) => byPos.filter((n) => n.theme === t.id).map((n) => n.id))
  const total = studyOrder.length
  const rowLink = (id: string) => page.locator(`li[data-note-id="${id}"] a`)

  await rowLink(studyOrder[4]).click()
  await onPhrase(page, studyOrder[4], 4, total)
  await expect(browse(page).locator('.sr-only')).toHaveCount(0)

  await browse(page).getByRole('button', { name: 'Next phrase' }).click()
  await onPhrase(page, studyOrder[5], 5, total)
  await browse(page).getByRole('button', { name: 'Previous phrase' }).click()
  await onPhrase(page, studyOrder[4], 4, total)
  await page.keyboard.press('ArrowRight')
  await onPhrase(page, studyOrder[5], 5, total)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await onPhrase(page, studyOrder[3], 3, total)

  // On past the first page of the list (well below where it was scrolled).
  for (let i = 4; i <= 70; i++) {
    await page.keyboard.press('ArrowRight')
    await expect(page).toHaveURL(`/phrases/${studyOrder[i]}`)
  }
  await onPhrase(page, studyOrder[70], 70, total)

  // Back skips every phrase swiped through: straight to the list, with the last one in view.
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page).toHaveURL(/\/phrases\?show=new$/)
  await expect(rowLink(studyOrder[70])).toBeInViewport()

  // Opened on its own, a phrase swipes through the whole deck in study order; the first has nothing before it.
  // "1 / 2,000" is only for screen readers then.
  await page.goto(`/phrases/${byPos[0].id}`)
  await onPhrase(page, byPos[0].id, 0, total)
  await expect(browse(page).locator('.sr-only')).toHaveCount(1)
  await expect(browse(page).getByRole('button', { name: 'Previous phrase' })).toBeDisabled()
  await page.keyboard.press('ArrowLeft')
  await onPhrase(page, byPos[0].id, 0, total)
})

test('arriving by swipe plays the phrase (a conversation plays its first line)', async ({ page }) => {
  const d = studyOrder.findIndex((id) => noteById(id).lines?.length)
  const before = noteById(studyOrder[d - 1])
  const dialogue = noteById(studyOrder[d])
  await page.goto(`/phrases/${studyOrder[d - 2]}`)
  await onPhrase(page, studyOrder[d - 2], d - 2, studyOrder.length)
  const played = (file: string) => page.waitForRequest((r) => r.resourceType() === 'media' && r.url().endsWith(`/content/audio/${file}`))
  // His own voice for anything he says.
  let heard = played(before.sayAudio ?? before.audio)
  await page.keyboard.press('ArrowRight')
  await heard
  heard = played(dialogue.lines![0].audio)
  await page.keyboard.press('ArrowRight')
  await heard
  await onPhrase(page, dialogue.id, d, studyOrder.length)
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true })

  test('a theme filter: swiping stays inside the theme; a flag doesn’t get in the way; Back keeps the filter', async ({ page }) => {
    await openTheme(page, /Food & drink/)
    await expect(page.getByRole('heading', { level: 1, name: 'Food & drink' })).toBeVisible()
    // In the order the list shows (its groups), not the deck's.
    const ids = await rows(page).evaluateAll((els) => els.slice(0, 3).map((e) => (e as HTMLElement).dataset.noteId!))
    const food = [...ids.map(noteById), ...deck.notes.filter((n) => n.theme === 'food' && !ids.includes(n.id))]
    await rows(page).first().getByRole('link').click()
    await onPhrase(page, food[0].id, 0, food.length)

    await swipe(page, -260) // finger to the left: next
    await onPhrase(page, food[1].id, 1, food.length)
    await swipe(page, -260)
    await onPhrase(page, food[2].id, 2, food.length)
    await swipe(page, 260) // to the right: back one
    await onPhrase(page, food[1].id, 1, food.length)

    // Mostly vertical: that's scrolling, not a swipe. A short drag springs back.
    await swipe(page, -60, 240)
    await swipe(page, -30)
    await onPhrase(page, food[1].id, 1, food.length)

    // Flag it, and carry on swiping without closing anything.
    await page.getByRole('button', { name: /^Flag a problem/ }).click()
    const sheet = page.getByRole('dialog', { name: 'Flag a problem' })
    await sheet.getByRole('radio', { name: /Unnatural/ }).click()
    await sheet.getByRole('button', { name: 'Send flag' }).click()
    await expect(sheet.getByText('Thanks, flagged')).toBeVisible()
    await expect(sheet).toBeHidden()
    await expect(page.getByText('You flagged this')).toBeVisible()
    await swipe(page, -260)
    await onPhrase(page, food[2].id, 2, food.length)
    await expect(page.getByText('You flagged this')).toHaveCount(0)
    await page.getByRole('button', { name: /^Flag a problem/ }).click()
    await expect(page.getByRole('dialog', { name: 'Flag a problem' })).toContainText(food[2].r)
    await page.keyboard.press('Escape')

    await page.getByRole('button', { name: 'Back' }).click()
    await expect(page).toHaveURL(/\/phrases\?theme=food$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Food & drink' })).toBeVisible()
  })

  test('holding a row: show them, save, learn it next; the tap after it opens nothing', async ({ page }) => {
    await openTheme(page, /Food & drink/)
    const row = rows(page).nth(1)
    const note = noteById((await row.getAttribute('data-note-id'))!)
    const box = (await row.getByRole('link').boundingBox())!
    const cdp = await page.context().newCDPSession(page)
    const point = [{ x: box.x + 90, y: box.y + box.height / 2 }]
    const hold = async () => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point })
      await expect(page.getByRole('dialog', { name: note.r })).toBeVisible()
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    await hold()
    const menu = page.getByRole('dialog', { name: note.r })
    await menu.getByRole('button', { name: 'Save' }).click()
    await expect(menu.getByRole('button', { name: 'Remove from Saved' })).toBeVisible()
    await menu.getByRole('button', { name: 'Learn it next' }).click()
    await expect(menu.getByRole('button', { name: 'Up next' })).toBeDisabled()
    await menu.getByRole('button', { name: 'Show someone' }).click()
    const big = page.getByRole('dialog', { name: 'Show someone' })
    await expect(big.getByText(note.km, { exact: true })).toBeVisible()
    await big.getByRole('button', { name: 'Close' }).click()
    await expect(big).toBeHidden()
    await expect(page).toHaveURL(/\/phrases\?theme=food$/)

    // The phone's own Back closes it too, and the list hasn't moved.
    const far = rows(page).nth(20)
    await far.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    const scrollY = await page.evaluate(() => window.scrollY)
    const farBox = (await far.getByRole('link').boundingBox())!
    point[0] = { x: farBox.x + 90, y: farBox.y + farBox.height / 2 }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point })
    await expect(page.getByRole('button', { name: 'Show someone' })).toBeVisible()
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.getByRole('button', { name: 'Show someone' }).click()
    await expect(big).toBeVisible()
    await page.goBack()
    await expect(big).toBeHidden()
    await expect(page).toHaveURL(/\/phrases\?theme=food$/)
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY)

    // Back at the top it's under Saved; a plain tap still opens the phrase.
    await page.getByRole('button', { name: 'Back to Phrases' }).click()
    await expect(page).toHaveURL(/\/phrases$/)
    await page.getByRole('region', { name: 'Saved' }).getByRole('link', { name: note.en }).click()
    await expect(page).toHaveURL(`/phrases/${note.id}`)
  })
})

// ---------------------------------------------------------------- the first page, saved, what he knows

const DAY = 86_400_000

/** Put answers straight into this device's log, as if given `days` ago, and reload. */
async function seed(page: Page, answers: { cardId: string; days: number; rating?: 1 | 3 }[]) {
  await page.evaluate(
    async (events) => {
      const db = await new Promise<IDBDatabase>((ok, no) => {
        const q = indexedDB.open('khmer-daily')
        q.onsuccess = () => ok(q.result)
        q.onerror = () => no(q.error)
      })
      const tx = db.transaction('events', 'readwrite')
      for (const e of events) tx.objectStore('events').put(e)
      await new Promise((ok) => (tx.oncomplete = ok))
      db.close()
    },
    answers.map((a) => ({
      id: crypto.randomUUID(),
      cardId: a.cardId,
      kind: 'review',
      rating: a.rating ?? 3,
      at: Date.now() - a.days * DAY,
      deviceId: 'e2e-seed',
      synced: false,
    })),
  )
  await page.reload()
}
const cardsOf = (id: string) => (noteById(id).dir.includes('S') ? (noteById(id).dir.includes('L') ? ['listen', 'say'] : ['say']) : ['listen']).map((k) => `${id}:${k}`)

test('what he knows: dots, the filters, how many he started on the tiles, and "Still tricky" on the page', async ({ page }) => {
  const [known, tricky, learning] = byPos.filter((n) => n.theme === 'food' && n.dir === 'LS')
  await seed(page, [
    ...cardsOf(known.id).flatMap((cardId) => [100, 99.99, 96, 85, 60].map((days) => ({ cardId, days }))),
    ...cardsOf(tricky.id).flatMap((cardId) => [
      ...[60, 59.99, 50].map((days) => ({ cardId, days })),
      ...[9, 8, 7].map((days) => ({ cardId, days, rating: 1 as const })),
      ...[6.5, 6.49, 3].map((days) => ({ cardId, days })),
    ]),
    { cardId: cardsOf(learning.id)[0], days: 1 },
  ])
  const total = deck.notes.filter((n) => n.theme === 'food').length
  await expect(page.getByRole('main').getByRole('link', { name: /Food & drink/ })).toContainText(`3 of ${total} started`)

  const filter = page.getByRole('group', { name: 'Filter by how well you know them' })
  const dot = (id: string) => page.locator(`li[data-note-id="${id}"] [data-knowledge]`)
  // Started is everything he has met, the known and the tricky ones too. Each filter says how many it has.
  await filter.getByRole('button', { name: 'Started 3' }).click()
  await expect(page).toHaveURL('/phrases?show=started')
  await expect(rows(page)).toHaveCount(3)
  await expect(dot(learning.id)).toHaveAttribute('data-knowledge', 'learning')
  for (const [chip, note, value] of [['Known well 1', known, 'known'], ['Tricky 1', tricky, 'tricky']] as const) {
    await filter.getByRole('button', { name: chip }).click()
    await expect(page).toHaveURL(`/phrases?show=${value}`)
    await expect(rows(page)).toHaveCount(1)
    await expect(dot(note.id)).toHaveAttribute('data-knowledge', value)
  }
  await rows(page).getByRole('link').click()
  await expect(page.getByText('Still tricky')).toHaveCount(2)
  await expect(page.getByText('Learned', { exact: true })).toHaveCount(0)

  // One step back to the first page, whatever filters he went through.
  await page.goBack()
  await page.goBack()
  await expect(page).toHaveURL(/\/phrases$/)

  // A search he left in the box doesn't get in the way of a link to a filter.
  await search(page).fill('how much')
  await expect(page.getByText(/^[\d,]+ matches$/)).toBeVisible()
  await page.getByRole('link', { name: 'Today', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Today’s session' })).toBeVisible()
  await followLink(page, '/phrases?show=tricky')
  await expect(page.getByRole('heading', { level: 1, name: 'Tricky' })).toBeVisible()
  // On a small phone its chip lies past the edge of the row.
  const { width, height } = page.viewportSize()!
  await page.setViewportSize({ width: 320, height: 568 })
  await page.reload()
  await expect(filter.getByRole('button', { name: 'Tricky 1' })).toBeInViewport({ ratio: 1 })
  await page.setViewportSize({ width, height })
  await expect(search(page)).toHaveValue('')
  await expect(rows(page)).toHaveCount(1)

  // Searching from there looks through everything, not just this list. The list is back after Cancel.
  await search(page).fill('how much')
  await expect(page.getByRole('heading', { level: 1, name: 'Phrases' })).toBeVisible()
  await expect.poll(() => rows(page).count()).toBeGreaterThan(1)
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tricky' })).toBeVisible()
  await expect(rows(page)).toHaveCount(1)
  // From another screen: straight to the filter, and its arrow leads up to the first page.
  await page.goto('/phrases?show=tricky')
  await expect(rows(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'Back to Phrases' }).click()
  await expect(page).toHaveURL(/\/phrases$/)
})

test('saved phrases sync; Recent lists what he opened, not what he swiped past', async ({ page, context }) => {
  await page.getByRole('link', { name: 'Today', exact: true }).click()
  await turnOnSync(page)
  await page.goto(`/phrases/${studyOrder[2]}`)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Remove from Saved' })).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(`/phrases/${studyOrder[3]}`)
  await expect
    .poll(async () => (await serverEvents(context)).map((e) => [e.kind, e.cardId]), { timeout: 15_000 })
    .toEqual([['save', cardsOf(studyOrder[2])[0]]])

  await page.getByRole('link', { name: 'Phrases', exact: true }).click()
  const strip = (name: string) => page.getByRole('region', { name, exact: true }).getByRole('listitem')
  await expect(strip('Saved')).toHaveCount(1)
  await expect(strip('Recent')).toHaveCount(1)
  await expect(strip('Recent')).toContainText(noteById(studyOrder[2]).en)

  // A conversation: its title first, and its first line with "…", not as if one meant the other.
  const talk = deck.notes.find((n) => n.lines)!
  await page.goto(`/phrases/${talk.id}`)
  await expect(page.getByRole('main').getByText(talk.en, { exact: true }).first()).toBeVisible()
  await page.goto('/phrases')
  await expect(strip('Recent').first()).toHaveText(`🎧 ${talk.en}${talk.lines![0].r} …`)

  // Its own page, and the star off again: gone.
  await page.getByRole('link', { name: 'See all' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Saved' })).toBeVisible()
  await rows(page).getByRole('link').click()
  await page.getByRole('button', { name: 'Remove from Saved' }).click()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByText('No phrases here right now')).toBeVisible()
})

test('Learn 10 of these next: they come first in study; undo puts it back', async ({ page }) => {
  await openTheme(page, /Drinking/)
  const drinks = byPos.filter((n) => n.theme === 'drinking')
  await page.getByRole('button', { name: 'Learn 10 of these next' }).click()
  await expect(page.getByText('Up next: 10 phrases')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: 'Learn 10 of these next' })).toBeVisible()
  await page.goto(`/phrases/${drinks[0].id}`)
  await expect(page.getByRole('button', { name: 'Learn it next' })).toBeVisible()

  await page.goto('/phrases?theme=drinking')
  await page.getByRole('button', { name: 'Learn 10 of these next' }).click()
  await expect(page.getByText('Up next: 10 phrases')).toBeVisible()
  // It still says so after opening a phrase, and after a reload, instead of offering ten more.
  await rows(page).first().getByRole('link').click()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByText('Up next: 10 phrases')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Up next: 10 phrases')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Learn \d+ of these next$/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await page.getByRole('button', { name: 'Learn 10 of these next' }).click()
  await expect(page.getByText('Up next: 10 phrases')).toBeVisible()
  await page.goto(`/phrases/${drinks[0].id}`)
  await expect(page.getByText('Up next', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Learn it next' })).toBeHidden()
})

test('the right voice: his by default for what he says, hers one tap away', async ({ page }) => {
  const note = deck.notes.find((n) => n.sayAudio && n.sayAudio !== n.audio)!
  const heard = (file: string) => page.waitForRequest((r) => r.resourceType() === 'media' && r.url().endsWith(`/content/audio/${file}`))
  await page.goto(`/phrases/${note.id}`)
  let clip = heard(note.sayAudio!)
  await page.getByRole('button', { name: 'Play audio' }).click()
  await clip
  clip = heard(note.audio)
  await page.getByRole('radio', { name: 'Her' }).click()
  await clip
  clip = heard(note.audioSlow)
  await page.getByRole('button', { name: /slow/ }).click()
  await clip
  // A phrase he only hears has one voice, and no switch.
  await page.goto(`/phrases/${deck.notes.find((n) => n.dir === 'L' && !n.lines)!.id}`)
  await expect(page.getByRole('button', { name: 'Play audio' })).toBeVisible()
  await expect(page.getByRole('radiogroup', { name: 'Voice' })).toHaveCount(0)
})

test('Show someone is black on white in the dark theme, fits the screen, and copies the Khmer', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.setViewportSize({ width: 375, height: 667 })
  const longest = deck.notes.filter((n) => !n.lines).reduce((a, b) => (b.km.length > a.km.length ? b : a))
  for (const note of [noteByEnglish('How much?'), longest]) {
    await page.goto(`/phrases/${note.id}`)
    await page.getByRole('button', { name: /^Show someone/ }).click()
    const big = page.getByRole('dialog', { name: 'Show someone' })
    await expect(big).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    const script = big.getByText(note.km, { exact: true })
    await expect(script).toHaveCSS('color', 'rgb(0, 0, 0)')
    const fits = await script.evaluate((p) => {
      const box = p.parentElement!
      return { size: parseFloat(getComputedStyle(p).fontSize), over: p.scrollHeight - box.clientHeight, wide: p.scrollWidth - box.clientWidth }
    })
    expect(fits.size).toBeGreaterThan(40)
    expect(fits.over).toBeLessThanOrEqual(0)
    expect(fits.wide).toBeLessThanOrEqual(0)
    await big.getByRole('button', { name: 'Copy' }).click()
    await expect(big.getByRole('button', { name: 'Copied' })).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(note.km)
  }
})

test('the word sheet: a few phrases first, then all of them, each with its sound', async ({ page }) => {
  const count = (km: string) => deck.notes.filter((n) => !n.lines && (n.words.length ? n.words.some((w) => w.km === km) : n.km === km)).length
  const note = deck.notes.find((n) => n.words.some((w) => count(w.km) > 40))!
  const word = note.words.find((w) => count(w.km) > 40)!
  await page.goto(`/phrases/${note.id}`)
  await page.getByRole('button', { name: new RegExp(`^${escapeRe(word.r)}\\s`) }).first().click()
  const sheet = page.getByRole('dialog', { name: /^Word:/ })
  const items = sheet.getByRole('listitem').filter({ has: page.locator('a[href^="/phrases/"]') })
  await expect(items).toHaveCount(8)
  await expect(items.first().getByRole('button', { name: /^Play/ })).toBeVisible()
  await sheet.getByRole('button', { name: `Show all ${count(word.km)}` }).click()
  await expect(items).toHaveCount(count(word.km))
  // Back from a phrase far down: that phrase is in view, not the top of the list again.
  const far = items.nth(30)
  await far.getByRole('link').click()
  await expect(sheet).toBeHidden()
  await page.goBack()
  await expect(items).toHaveCount(count(word.km))
  await expect(far).toBeInViewport()
  // Closing it is one step, not two.
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(sheet).toBeHidden()
  await expect(page).toHaveURL(`/phrases/${note.id}`)
})

test('Back closes Show someone and stays on the phrase', async ({ page }) => {
  await openTheme(page, /Food & drink/)
  await rows(page).first().getByRole('link').click()
  await expect(page).toHaveURL(/\/phrases\/[^?]+$/)
  const url = page.url()
  await page.getByRole('button', { name: /^Show someone/ }).click()
  const big = page.getByRole('dialog', { name: 'Show someone' })
  await expect(big).toBeVisible()
  await page.goBack()
  await expect(big).toBeHidden()
  await expect(page).toHaveURL(url)
  // Closed with its own button, it leaves nothing behind for Back.
  await page.getByRole('button', { name: /^Show someone/ }).click()
  await big.getByRole('button', { name: 'Close' }).click()
  await expect(big).toBeHidden()
  await page.goBack()
  await expect(page).toHaveURL(/\/phrases\?theme=food$/)
})

test('"All topics" goes back to the first page, not to a second copy of it', async ({ page }) => {
  await openTheme(page, /Food & drink/)
  await page.getByRole('group', { name: 'Filter by topic' }).getByRole('button', { name: 'All topics' }).click()
  await expect(page).toHaveURL(/\/phrases$/)
  await expect(page.getByRole('heading', { level: 2, name: 'Topics' })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
})

test('Recent tells two phrases with the same English apart', async ({ page }) => {
  for (const id of ['miss-you', 'she-misses-you']) {
    await page.goto(`/phrases/${id}`)
    await expect(page.getByRole('heading', { name: 'Your progress' })).toBeVisible()
  }
  await page.getByRole('link', { name: 'Phrases', exact: true }).click()
  const recent = page.getByRole('region', { name: 'Recent' }).getByRole('listitem')
  await expect(recent).toHaveCount(2)
  await expect(recent.first()).toContainText('you hear')
  await expect(recent.last()).not.toContainText('you hear')
})

test('play, slow and Him / Her stay inside the page on narrow phones, drawing and all', async ({ page }) => {
  // A drawing, both voices and the build-up steps: the fullest rows a phrase can have.
  const { svg } = JSON.parse(readFileSync(new URL('../../content/art.json', import.meta.url), 'utf8')) as { svg: Record<string, string> }
  const note = deck.notes.find((n) => svg[n.id] && n.sayAudio && n.sayAudio !== n.audio && 'chunks' in n)!
  await page.goto(`/phrases/${note.id}`)
  for (const [width, height] of [[320, 568], [360, 640], [375, 667]]) {
    await page.setViewportSize({ width, height })
    const voices = page.getByRole('radiogroup', { name: 'Voice' }).locator('..')
    const play = page.locator('main button.size-16').locator('..')
    const drawing = page.locator(`main svg[data-art="${note.id}"]`)
    await expect(drawing).toBeVisible()
    for (const el of [drawing, ...(await play.locator('> *').all()), ...(await voices.locator('> *').all())]) {
      const box = (await el.boundingBox())!
      expect(box.x, `${width}px`).toBeGreaterThanOrEqual(16)
      expect(box.x + box.width, `${width}px`).toBeLessThanOrEqual(width - 16)
    }
  }
})

test('a word whose spelling another one shares says so, with both sounds', async ({ page }) => {
  // taa: grandpa, and "that", with a puff.
  const [taa, that] = ['តា', 'ថា'].map((km) => deck.lexicon[km])
  test.skip(!taa.alike, 'this deck was built before homographs.txt')
  await page.goto(`/phrases/${deck.notes.find((n) => !n.adult && n.words.some((w) => w.km === 'តា'))!.id}?word=${encodeURIComponent('តា')}`)
  const sheet = page.getByRole('dialog', { name: 'Word: taa' })
  await expect(sheet.getByText(`Also written taa: “${that.g}”, a different sound`)).toBeVisible()
  await expect(sheet.getByRole('button', { name: `Play taa, “${that.g}”` })).toBeVisible()
})
