import { devices, type Page } from '@playwright/test'
import stumbles from '../../src/web/lib/i18n/stumbles'
import { clearDrawings, deck, deckEn, expect, firstCards, noteById, ORIGIN, seedAnswers, shownNotes, start, storedEvents, test, toQuestion } from './helpers'

// What newcomers stumbled over in their first days: small things, each of which used to stop somebody for a minute.
// The phone is a common Android one inside Facebook's browser.
test.use({ viewport: { width: 360, height: 616 }, isMobile: true, hasTouch: true })
const EN = ORIGIN.replace('//', '//en.')
const howToRead = (page: Page) => page.getByRole('button', { name: stumbles.en.howToRead })

test('“How to read the spelling” under the first new phrases opens the guide in the session, and is gone after a few', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  const next = page.getByRole('button', { name: 'Next', exact: true })
  await expect(next).toBeVisible()
  const phrase = await page.locator('main [data-note-id], main h1, main h2').first().textContent()
  await howToRead(page).click()
  const guide = page.getByRole('dialog', { name: 'How this works' })
  await expect(guide.getByRole('heading', { name: 'Reading the spelling' })).toBeVisible()
  await expect(guide.getByRole('link', { name: 'Practice the hard ones' })).toBeVisible()
  // The session's keys are the guide's meanwhile, and he's back at the same phrase.
  await page.keyboard.press('Space')
  await page.keyboard.press('Escape')
  await expect(guide).toBeHidden()
  await expect(page).toHaveURL(/\/study/)
  expect(await page.locator('main [data-note-id], main h1, main h2').first().textContent()).toBe(phrase)

  await seedAnswers(page, firstCards(8).filter((id) => id.endsWith(':listen')), 1)
  await page.goto('/study')
  await toQuestion(page).catch(() => {}) // whichever comes first
  await expect(howToRead(page)).toHaveCount(0)
})

test('English Daily never offers a guide to its spelling', async ({ page }) => {
  await page.goto(`${EN}/`)
  await page.getByRole('button', { name: 'រំលង' }).click()
  await page.goto(`${EN}/study`)
  await expect(page.getByRole('button', { name: 'បន្ទាប់', exact: true })).toBeVisible()
  await expect(howToRead(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /អានបែបណា\?$/ })).toHaveCount(0)
})

test('the loudspeaker on baat only plays: nothing is chosen, the question stays', async ({ page }) => {
  await start(page, { keepIntro: true })
  const run = page.getByRole('dialog', { name: 'Getting started' })
  const sound = page.waitForRequest((r) => r.url().endsWith(`/content/audio/${deck.lexicon['បាទ'].audioM}`))
  await run.getByRole('button', { name: 'Hear baat' }).click()
  await sound
  await page.waitForTimeout(1500) // longer than a choice takes to go on
  await expect(run.getByRole('heading', { name: /Which one is yours\?$/ })).toBeVisible()
  await expect(run.getByRole('button', { name: /^baat/ })).toHaveAttribute('aria-pressed', 'false')
})

test('leaving a session with the guide open leaves the guide too', async ({ page }) => {
  // An iPhone's swipe back: no CloseWatcher that closes the guide first.
  await page.addInitScript(() => delete (window as { CloseWatcher?: unknown }).CloseWatcher)
  await start(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await howToRead(page).click()
  await expect(page.getByRole('dialog', { name: 'How this works' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Let’s go' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('the first questions with big phone text: the loudspeaker and every topic’s name are inside their cards', async ({ page }) => {
  await page.setViewportSize({ width: 240, height: 411 })
  await start(page, { keepIntro: true })
  const run = page.getByRole('dialog', { name: 'Getting started' })
  for (const word of ['baat', 'jaa']) {
    const card = (await run.getByRole('button', { name: new RegExp(`^${word}`) }).boundingBox())!
    const sound = (await run.getByRole('button', { name: `Hear ${word}` }).boundingBox())!
    expect(sound.y + sound.height, word).toBeLessThanOrEqual(card.y + card.height)
  }
  await run.getByRole('button', { name: /^baat/ }).click()
  await run.getByRole('button', { name: 'Next', exact: true }).click()
  const topics = run.getByRole('listitem').getByRole('button')
  await expect(topics.first()).toBeVisible()
  const outside = (cards: Element[]) =>
    cards.filter((card) => {
      const [box, name] = [card, card.querySelector('span > span:last-child')!].map((el) => el.getBoundingClientRect())
      return name.top < box.top || name.bottom > box.bottom || name.left < box.left || name.right > box.right
    }).length
  expect(await topics.evaluateAll(outside)).toBe(0)
})

test('the backup line on Today asks for the name straight away, once', async ({ page }) => {
  await start(page)
  await seedAnswers(page, firstCards(60), 1) // enough to miss
  await page.goto('/')
  await page.getByRole('link', { name: /Back them up/ }).click()
  const name = page.getByRole('textbox', { name: 'Your name' })
  await expect(name).toBeInViewport()
  await expect(name).toBeFocused()
  // A reload is no second tap.
  await page.reload()
  await expect(page.getByRole('region', { name: 'Back up your progress' }).getByRole('button', { name: 'Back it up' })).toBeVisible()
  await expect(name).toHaveCount(0)
})

test.describe('on an iPhone', () => {
  const { userAgent, viewport } = devices['iPhone 13']
  test.use({ userAgent, viewport })
  test('after two study days the Home Screen tip is one line, which opens the steps', async ({ page }) => {
    await start(page)
    await page.evaluate(() => localStorage.setItem('kd-backup-line-hidden', String(Date.now() + 86_400_000)))
    for (const daysAgo of [3, 2]) await seedAnswers(page, firstCards(4), daysAgo)
    await page.goto('/')
    const line = page.getByRole('button', { name: /Put it on your Home Screen.*See how/ })
    await expect(line).toBeVisible()
    await expect(page.getByText('Add to Home Screen')).toHaveCount(0)
    await line.click()
    await expect(page.getByText('Add to Home Screen')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Put it on your Home Screen' })).toBeFocused()
  })
})

test('phrase page: play and “Show someone” are above the tab bar, on the longest phrases and with big phone text', async ({ page }) => {
  await start(page)
  const longest = shownNotes.filter((n) => !n.lines).sort((a, b) => b.r.length + b.en.length - (a.r.length + a.en.length)).slice(0, 4)
  for (const [size, notes] of [[{ width: 360, height: 616 }, longest], [{ width: 240, height: 411 }, [noteById('how-much'), noteById('im-sick')]]] as const) {
    await page.setViewportSize(size)
    for (const { id } of notes) {
      await page.goto(`/phrases/${id}`)
      const show = page.getByRole('button', { name: /^Show someone/ })
      await expect(show).toBeVisible()
      const tabs = (await page.getByRole('navigation').last().boundingBox())!
      const { y, height } = (await show.boundingBox())!
      expect(y + height, `${id} at ${size.width} px`).toBeLessThanOrEqual(tabs.y)
    }
  }
})

test('a theme with many headings: a tap on one goes there, also far down the list', async ({ page }) => {
  await start(page)
  const theme = deck.themes.find((t) => t.id === 'food')!
  await page.goto('/phrases?theme=food')
  const row = page.getByRole('navigation', { name: 'Jump to' })
  await expect(row.getByRole('button')).toHaveText(theme.groups!)
  const last = theme.groups!.at(-1)!
  await row.getByRole('button', { name: last, exact: true }).click()
  const heading = page.getByRole('heading', { name: last, exact: true })
  await expect(heading).toBeFocused()
  // Under the search box and the themes, its own first phrase right below it.
  const first = shownNotes.find((n) => n.theme === 'food' && n.group === last)!
  const search = (await page.getByRole('searchbox').boundingBox())!
  const at = (await heading.boundingBox())!
  const row1 = (await page.locator(`li[data-note-id="${first.id}"]`).boundingBox())!
  expect(at.y).toBeGreaterThan(search.y + search.height)
  expect(row1.y).toBeGreaterThanOrEqual(at.y + at.height - 1)
  expect(row1.y).toBeLessThan(300)
})

test('English Daily: the answer to send is copied from the phrase page, a line that isn’t his to send isn’t', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const his = deckEn.notes.find((n) => n.reply && n.reply.by !== 'them')!
  const theirs = deckEn.notes.find((n) => n.reply?.by === 'them')!
  await page.goto(`${EN}/`)
  await dismissEnglish(page)
  await page.goto(`${EN}/phrases/${his.id}`)
  await page.getByRole('button', { name: `ចម្លង: ${his.reply!.r}` }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(his.reply!.r)
  await page.goto(`${EN}/phrases/${theirs.id}`)
  await expect(page.getByRole('button', { name: /^ចម្លង/ })).toHaveCount(1) // the phrase itself
})
const dismissEnglish = (page: Page) => page.getByRole('button', { name: 'រំលង' }).click()

test('phrases about health and emergencies say that AI wrote them, others don’t', async ({ page }) => {
  await start(page)
  const line = page.getByText(/^AI wrote this/)
  await page.goto('/phrases/im-sick')
  await expect(line).toBeVisible()
  await page.goto('/phrases/how-much')
  await expect(page.getByRole('button', { name: /^Show someone/ })).toBeVisible()
  await expect(line).toHaveCount(0)
})

test('Pictures on a small phone and with big phone text: all four drawings in sight, and the answer after a tap', async ({ page }) => {
  await start(page)
  await clearDrawings(page)
  await seedAnswers(page, firstCards(60), 3)
  await page.goto('/play/pictures')
  await expect(page.getByText('Listen, then tap the right picture').last()).toBeVisible() // the heading for screen readers says the same
  for (const [width, height] of [[360, 616], [320, 568], [240, 411]]) {
    await page.setViewportSize({ width, height })
    for (let i = 1; i <= 4; i++) await expect(page.getByRole('button', { name: `Picture ${i}`, exact: true })).toBeInViewport({ ratio: 0.95 })
  }
  await page.getByRole('button', { name: 'Picture 1', exact: true }).click()
  await expect(page.locator('[data-item] [data-roman], [data-item] [role=status] > div')).toBeInViewport()
  expect(await storedEvents(page)).toHaveLength(60)
})
