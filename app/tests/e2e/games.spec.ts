import type { Page } from '@playwright/test'
import intro from '../../src/web/lib/i18n/intro'
import play from '../../src/web/lib/i18n/play'
import type { Line } from '../../src/web/lib/play/comebacks'
import { clearDrawings, deck, deckEn, expect, expectHearLine, firstCards, noteById, ORIGIN, seedAnswers, start, storedEvents, test } from './helpers'

// Three of the practice games, played through: Comebacks, Pictures, Mix it up. Who gets which is in play.spec.ts.
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

/** The sounds that are asked for, as they come. (All of them are one short tone: tone.mjs.) */
function sounds(page: Page) {
  const played: string[] = []
  page.on('request', (r) => {
    if (r.resourceType() === 'media') played.push(r.url().split('/').pop()!)
  })
  return played
}

/** A month in, on Today, and a tap on the game's tile: a browser plays no sound by itself on a page nobody has touched. */
async function open(page: Page, path: string) {
  await start(page)
  await seedAnswers(page, firstCards(450))
  await page.locator(`a[href="${path}"]`).first().click()
}

const button = (page: Page, label: string) => page.locator('footer').getByRole('button', { name: new RegExp(`^${label}`) })
const item = (page: Page) => page.locator('[data-item]')
const itemId = async (page: Page) => (await item(page).getAttribute('data-item'))!
const done = (page: Page) => page.getByRole('progressbar', { name: 'Progress' })
const justForFun = (page: Page) => page.getByText(play.en.round.justForFun)

test('Comebacks: answer from the ear in five seconds, then hear a good one', async ({ page }) => {
  const played = sounds(page)
  await open(page, '/play/comebacks')
  const before = await storedEvents(page)
  const line = noteById(await itemId(page)) as Line

  // Only who says it and the voice: no words of theirs, no drawing.
  await expect(page.getByText(play.en.comebacks.fiveSeconds)).toBeVisible()
  await expectHearLine(page, line)
  await expect(page.getByText(line.r, { exact: true })).toHaveCount(0)
  await expect(page.getByText(line.en, { exact: true })).toHaveCount(0)
  await expect(page.locator('svg[data-art]')).toHaveCount(0)
  await expect.poll(() => played).toEqual([line.audio])

  // The time runs once the voice is over, and its end shows the answer by itself.
  await expect(page.getByRole('timer')).toBeVisible()
  await expect(page.getByText('You could say')).toBeVisible()
  await expect(page.getByText(line.reply.r, { exact: true }).last()).toBeVisible()
  await expect(page.getByText(line.r, { exact: true })).toBeVisible()
  await expect.poll(() => played).toEqual([line.audio, line.reply.audio])

  // Not yet on the first two, something on the rest; the explanation doesn't come back.
  await page.getByRole('button', { name: 'Not yet' }).click()
  await expect(done(page)).toHaveAttribute('aria-valuenow', '1')
  await expect(page.getByText(play.en.comebacks.fiveSeconds)).toHaveCount(0)
  const seen = [line.id]
  for (let i = 1; i < 10; i++) {
    seen.push(await itemId(page))
    await button(page, 'I said it').click()
    await button(page, i === 1 ? 'Not yet' : 'Mine worked').click()
    if (i < 9) await expect(done(page)).toHaveAttribute('aria-valuenow', String(i + 1))
  }
  await expect(page.getByRole('heading', { name: '8 of 10' })).toBeVisible()
  await expect(justForFun(page)).toBeVisible()
  // What he missed, each under the line it answers; a tap plays both.
  const more = page.getByRole('region', { name: 'Missed today' }).getByRole('listitem')
  for (const [i, id] of seen.slice(0, 2).entries()) {
    const { r, reply } = noteById(id)
    await expect(more.nth(i)).toContainText(`${r}${reply!.r}`)
  }

  // Another round brings other lines; nothing went into the log.
  await page.getByRole('button', { name: 'Another round' }).click()
  await expect(done(page)).toHaveAttribute('aria-valuenow', '0')
  expect(seen).not.toContain(await itemId(page))
  expect(await storedEvents(page)).toEqual(before)
})

test('Comebacks: while the sound won’t load the time waits, and trying again starts it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  let broken = true
  await page.route('**/content/audio/*', (r) => (broken ? r.abort() : r.fallback()))
  await open(page, '/play/comebacks')
  await expect(page.getByText('Can’t load the sound')).toBeVisible()
  await page.waitForTimeout(6000)
  await expect(page.getByText('You could say')).toHaveCount(0)
  broken = false
  await page.getByRole('button', { name: 'Try again' }).click()
  // With reduced motion a number counts down instead of the bar.
  await expect(page.getByText('5 seconds left')).toBeVisible()
  await expect(page.getByRole('timer')).toHaveCount(0)
  await expect(page.getByText('3 seconds left')).toBeVisible()
  // Hearing it again gives him the time again.
  await page.getByRole('button', { name: 'Play again' }).click()
  await expect(page.getByText('5 seconds left')).toBeVisible()
  await expect(page.getByText('You could say')).toBeVisible()
})

test('Comebacks: the time runs inside his bubble, with big phone text too', async ({ page }) => {
  await page.setViewportSize({ width: 277, height: 492 }) // 360 × 640 at 130 %
  await open(page, '/play/comebacks')
  const timer = page.getByRole('timer')
  await expect(timer).toBeVisible()
  const { bar, bubble } = await timer.evaluate((e) => ({ bar: e.getBoundingClientRect().toJSON(), bubble: e.parentElement!.parentElement!.getBoundingClientRect().toJSON() }))
  expect(bar.width).toBeGreaterThan(60)
  expect(bar.left).toBeGreaterThan(bubble.left)
  expect(bar.right).toBeLessThan(bubble.right)
})

test('Comebacks: the time doesn’t run out while he’s in another app', async ({ page }) => {
  const played = sounds(page)
  await open(page, '/play/comebacks')
  const line = noteById(await itemId(page)) as Line
  const turn = (state: 'hidden' | 'visible') =>
    page.evaluate((s) => {
      Object.defineProperty(document, 'visibilityState', { value: s, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    }, state)
  await expect(page.getByRole('timer')).toBeVisible()
  await turn('hidden')
  await expect(page.getByRole('timer')).toHaveCount(0)
  // The voice ending while he's away doesn't start the time either.
  await page.getByRole('button', { name: 'Play again' }).click()
  await page.waitForTimeout(6500)
  await expect(page.getByText('You could say')).toHaveCount(0)
  await turn('visible')
  await expect(page.getByRole('timer')).toHaveCount(0)
  expect(played).not.toContain(line.reply.audio)
  // Back again: the line once more, and all of his time.
  await page.getByRole('button', { name: 'Play again' }).click()
  await expect(page.getByRole('timer')).toBeVisible()
  await expect(page.getByText('You could say')).toBeVisible()
})

test('closing a game goes back, so the back gesture doesn’t open it again', async ({ page }) => {
  await start(page)
  await seedAnswers(page, firstCards(450))
  await page.getByRole('link', { name: 'Phrases', exact: true }).click()
  await page.getByRole('link', { name: 'Today', exact: true }).click()
  await page.getByRole('link', { name: /Comebacks$/ }).click()
  await expect(item(page)).toBeVisible()
  // Both taps of a double tap at once: only one of them goes back.
  await page.getByRole('button', { name: 'Close' }).evaluate((x: HTMLElement) => (x.click(), x.click()))
  await expect(page.getByRole('link', { name: /Comebacks$/ })).toBeVisible()
  await page.waitForTimeout(300)
  await expect(page).toHaveURL(`${ORIGIN}/`)
  await expect(page.getByRole('link', { name: /Comebacks$/ })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(`${ORIGIN}/phrases`)
})

test('Pictures: four drawings without a word, the right one ringed after a tap', async ({ page }) => {
  await clearDrawings(page)
  const played = sounds(page)
  await open(page, '/play/pictures')
  const before = await storedEvents(page)
  const missed: string[] = []
  for (let i = 0; i < 10; i++) {
    await expect(done(page)).toHaveAttribute('aria-valuenow', String(i))
    const note = noteById(await itemId(page))
    const shown = await item(page).locator('svg[data-art]').evaluateAll((all) => all.map((x) => (x as SVGElement).dataset.art!))
    expect(new Set(shown).size).toBe(4)
    const answer = item(page).getByRole('status')
    await expect(answer).toBeEmpty() // no captions, no spelling
    await expect(button(page, 'Next')).toHaveCount(0)
    await expect.poll(() => played.filter((f) => f === note.audio).length).toBe(1)

    const right = shown.indexOf(note.id)
    // Wrong on the first and the last one.
    const tapped = i % 9 ? right : (right + 1) % 4
    if (tapped !== right) missed.push(note.r)
    await page.getByRole('button', { name: `Picture ${tapped + 1}`, exact: true }).click()
    await expect(page.getByRole('button', { name: `Picture ${right + 1} (right answer)` })).toBeVisible()
    await expect(page.getByRole('button', { name: /\(your answer\)/ })).toHaveCount(tapped === right ? 0 : 1)
    await expect(answer).toHaveText(`${note.r}${note.en}`)
    if (i % 2) await page.keyboard.press('Space')
    else await button(page, 'Next').click()
  }
  await expect(page.getByRole('heading', { name: '8 of 10' })).toBeVisible()
  await expect(justForFun(page)).toBeVisible()
  for (const r of missed) await expect(page.getByText(r, { exact: true })).toBeVisible()
  expect(await storedEvents(page)).toEqual(before)
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(page).toHaveURL(`${ORIGIN}/`)
})

test('Mix it up: the frame is there for its first sentence, then a hint; the tip comes once', async ({ page }) => {
  const played = sounds(page)
  await open(page, '/play/mix')
  const before = await storedEvents(page)
  const frames: string[] = []
  for (let i = 0; i < 10; i++) {
    await expect(done(page)).toHaveAttribute('aria-valuenow', String(i))
    const id = await itemId(page)
    const pattern = deck.patterns!.find((p) => p.items.some((s) => s.id === id))!
    const sentence = pattern.items.find((s) => s.id === id)!
    const first = !frames.includes(pattern.id)
    if (first) frames.push(pattern.id)
    expect(frames.at(-1)).toBe(pattern.id) // in a row

    const frame = page.getByText(pattern.r.replace('_', '___'), { exact: true })
    await expect(page.getByText(sentence.en, { exact: true })).toBeVisible()
    expect(played).not.toContain(sentence.audio) // it would give the answer away
    if (first) await expect(frame).toBeVisible()
    else {
      await expect(frame).toHaveCount(0)
      await page.getByRole('button', { name: 'Hint' }).click()
      await expect(frame).toBeVisible()
    }
    await page.keyboard.press('Space')
    await expect(item(page).getByText(sentence.r, { exact: true }).last()).toBeVisible()
    await expect(item(page).getByText(sentence.km, { exact: true })).toBeVisible() // small, as on a card
    await expect.poll(() => played).toContain(sentence.audio)
    const tip = pattern.tip!.map((s) => ('t' in s ? s.t : '')).sort((a, b) => b.length - a.length)[0].trim()
    await expect(item(page).getByText(tip)).toHaveCount(first ? 1 : 0)
    await page.keyboard.press(i < 6 ? '1' : '2')
  }
  expect(frames).toHaveLength(3)
  await expect(page.getByRole('heading', { name: '4 of 10' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Hear / })).toHaveCount(5) // the first five he missed
  expect(await storedEvents(page)).toEqual(before)
})

test('a double tap doesn’t answer for him', async ({ page }) => {
  await open(page, '/play/mix')
  await expect(button(page, 'Show')).not.toHaveAttribute('aria-disabled') // taps count from now on
  const box = (await button(page, 'Show').boundingBox())!
  const [x, y] = [box.x + 20, box.y + box.height / 2]
  await page.touchscreen.tap(x, y)
  await page.touchscreen.tap(x, y)
  await expect(button(page, 'Not yet')).toBeVisible()
  await page.waitForTimeout(500)
  await expect(done(page)).toHaveAttribute('aria-valuenow', '0')
})

test('English Daily: a round of Comebacks', async ({ page }) => {
  await page.goto(`${ORIGIN.replace('//', '//en.')}/`)
  const sheet = page.getByRole('dialog', { name: intro.km.first.label })
  await sheet.getByRole('button', { name: intro.km.skip }).click()
  await seedAnswers(page, firstCards(200, deckEn))
  await page.goto(`${ORIGIN.replace('//', '//en.')}/play/comebacks`)
  const t = play.km
  for (let i = 0; i < 10; i++) {
    const id = await itemId(page)
    const said = deckEn.notes.find((n) => n.id === id)!
    await button(page, t.comebacks.saidIt).click()
    await expect(page.getByText(said.reply!.r, { exact: true }).last()).toBeVisible()
    await expect(page.getByText(said.reply!.km, { exact: true })).toBeVisible()
    await button(page, t.comebacks.mineWorked).click()
  }
  await expect(page.getByRole('heading', { name: t.round.score(10, 10) })).toBeVisible()
})
