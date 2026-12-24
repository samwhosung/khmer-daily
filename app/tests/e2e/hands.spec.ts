import type { Page } from '@playwright/test'
import { DEFAULT_SETTINGS, type Settings } from '../../src/shared/api'
import enapp from '../../src/web/lib/i18n/enapp'
import { deck, expect, firstCards, gotIt, ORIGIN, secondTap, SHOW, seedAnswers, start, test } from './helpers'

// What eyes and hands meet: a phone turned sideways, a screen reader's place in the games, a finger that taps twice.

const onHeading = (page: Page) => page.evaluate(() => (document.activeElement?.matches('h1') ? document.activeElement.textContent : null))
const settings = (page: Page, change: Partial<Settings>) =>
  page.evaluate(
    (value) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('khmer-daily')
        open.onsuccess = () => {
          const tx = open.result.transaction('settings', 'readwrite')
          tx.objectStore('settings').put({ value, updatedAt: Date.now(), dirty: false }, 'current')
          tx.oncomplete = () => (open.result.close(), resolve())
        }
      }),
    { ...DEFAULT_SETTINGS, ...change },
  )
/** Settings of someone in the middle of the course, who turned automatic sound off. */
const noAutoplay = (page: Page) => settings(page, { autoplay: false, levels: { km: 2 } })

test('Show someone: the Khmer is there, whole, on a phone turned sideways', async ({ page }) => {
  await start(page)
  for (const size of [{ width: 640, height: 280 }, { width: 732, height: 312 }]) {
    await page.setViewportSize(size)
    await page.goto('/phrases/so-delicious?big=1')
    const text = page.getByRole('dialog').locator('p[lang=km]')
    await expect(text).toBeInViewport({ ratio: 1 })
    const { px, cut } = await text.evaluate((p) => ({ px: parseFloat(getComputedStyle(p).fontSize), cut: p.scrollHeight - p.parentElement!.clientHeight }))
    expect(px).toBeGreaterThan(40)
    expect(cut).toBeLessThanOrEqual(0)
    // It doesn't run under the X.
    const [box, x] = await Promise.all([text.boundingBox(), page.getByRole('dialog').getByRole('button', { name: 'Close' }).boundingBox()])
    expect(box!.x + box!.width).toBeLessThanOrEqual(x!.x)
  }
})

test('a screen reader is told each question and answer in the games, and each question in the drills', async ({ page }) => {
  await start(page)
  await seedAnswers(page, firstCards(450))
  for (const [path, show, next] of [
    ['/play/mix', /^Show/, /^Not yet/],
    ['/play/comebacks', /^I said it/, /^Not yet/],
  ] as const) {
    await page.goto(path)
    await expect.poll(() => onHeading(page)).toBeTruthy()
    const question = await onHeading(page)
    // Small text on the orange head is as white as the big one.
    const head = page.locator('[data-tone=own]')
    if (path === '/play/comebacks') await expect(head.getByText('Comebacks · 1 / 10')).toHaveCSS('color', 'rgb(255, 255, 255)')
    await page.locator('footer').getByRole('button', { name: show }).click()
    await expect.poll(() => onHeading(page)).not.toBe(question)
    const answer = await onHeading(page)
    expect(answer).toBeTruthy()
    await page.locator('footer').getByRole('button', { name: next }).click()
    await expect.poll(() => onHeading(page)).not.toBe(answer)
    expect(await onHeading(page)).toBeTruthy()
  }
  await page.goto('/drill/prices')
  await expect.poll(() => onHeading(page)).toBe('What price did you hear?')
  await page.keyboard.press('1') // the keys still work from there
  await expect(page.getByRole('status')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Price drill · 2 / 10')).toBeVisible()
  await expect.poll(() => onHeading(page)).toBe('What price did you hear?')
  // An answer chosen with the Tab key keeps the focus, and Enter goes on from there.
  const answer = page.getByRole('group', { name: 'Answers' }).getByRole('button').first()
  await answer.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toBeVisible()
  await expect(answer).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Price drill · 3 / 10')).toBeVisible()
})

test('a drill says how it’s said where he sees it, also on a phone turned sideways and with big text', async ({ page }) => {
  await start(page)
  for (const size of [{ width: 640, height: 304 }, { width: 240, height: 427 }])
    for (const drill of ['/drill/prices', '/drill/sounds']) {
      await page.setViewportSize(size)
      await page.goto(drill)
      await page.getByRole('group').getByRole('button').first().click()
      await expect(page.getByRole('status').locator('div').first()).toBeInViewport({ ratio: 1 })
    }
})

test('with automatic sound off, the drill and the level check wait for a tap; Space plays when Play again has the focus', async ({ page }) => {
  const played: string[] = []
  page.on('request', (r) => r.resourceType() === 'media' && played.push(r.url()))
  await start(page)
  await noAutoplay(page)
  await page.goto('/drill/prices')
  await expect(page.getByText('Price drill · 1 / 10')).toBeVisible()
  await page.waitForTimeout(500)
  expect(played).toEqual([])
  await page.goto('/level-check')
  await expect(page.getByText('1 / 12')).toBeVisible()
  await page.waitForTimeout(500)
  expect(played).toEqual([])
  for (let i = 0; i < 6 && !(await page.getByRole('button', { name: 'Play again' }).evaluate((b) => b === document.activeElement)); i++) await page.keyboard.press('Tab')
  await page.keyboard.press('Space')
  await expect.poll(() => played.length).toBe(1)
  await expect(page.getByRole('button', { name: 'Show the meaning' })).toBeVisible()
})

test('a double tap: Back from a phrase stays in its theme, and the score isn’t left unread', async ({ page }) => {
  await start(page)
  const theme = deck.themes[0].id
  await page.goto(`/phrases?theme=${theme}`)
  await page.locator('a[href^="/phrases/"]').first().click()
  await expect(page).toHaveURL(/\/phrases\/[^?]+$/)
  await page.waitForTimeout(400) // Back has settled
  await secondTap(page, 'Back to Phrases')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.waitForTimeout(500)
  await expect(page).toHaveURL(new RegExp(`theme=${theme}$`))

  await page.goto('/drill/prices')
  // The answer, and Next where it was: one tap, one of them.
  await secondTap(page, 'Next')
  await page.getByRole('group', { name: 'Answers' }).getByRole('button').first().click()
  await page.waitForTimeout(500)
  await expect(page.getByText('Price drill · 1 / 10')).toBeVisible()
  await expect(page.getByRole('status')).toBeVisible()

  await page.goto('/drill/prices')
  for (let round = 1; round <= 10; round++) {
    await expect(page.getByText(`Price drill · ${round} / 10`)).toBeVisible()
    await page.keyboard.press('1')
    if (round < 10) await page.keyboard.press('Enter')
  }
  await secondTap(page, 'Done')
  await page.getByRole('button', { name: 'See your score' }).click()
  await page.waitForTimeout(500)
  await expect(page.getByLabel(/out of 10$/)).toBeVisible()
  expect(await onHeading(page)).toBe('Price drill') // and a screen reader goes on from there
})

test('a double tap on the X of a session doesn’t also press what lies under it on Today', async ({ page }) => {
  await start(page)
  await page.goto('/study')
  await page.getByRole('main').waitFor()
  // What a finger would meet in the moment the tabs are there.
  await page.evaluate(() => {
    new MutationObserver((_, watch) => {
      const tab = [...document.querySelectorAll('nav a[href="/stats"]')].find((a) => a.getBoundingClientRect().width)
      if (!tab) return
      watch.disconnect()
      const { left, top, width, height } = tab.getBoundingClientRect()
      document.body.dataset.met = String(!!document.elementFromPoint(left + width / 2, top + height / 2)?.closest('a'))
    }).observe(document.body, { childList: true, subtree: true })
  })
  await page.getByRole('button', { name: 'End session' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-met', 'false')
  await page.getByRole('link', { name: 'Stats', exact: true }).click()
  await expect(page).toHaveURL(/\/stats$/)
})

test('a double tap on the last “Got it” doesn’t start another session', async ({ page }) => {
  await start(page)
  await settings(page, { minutesPerDay: 0, newPerDay: 1 })
  await page.goto('/study')
  await page.locator('footer').getByRole('button', { name: /^Next/ }).click()
  await page.locator('footer').getByRole('button', { name: new RegExp(`^${SHOW}`) }).click()
  await secondTap(page, 'Check it now')
  await page.locator('footer').getByRole('button', { name: /^Got it/ }).click()
  await page.waitForTimeout(500)
  await expect(page.getByRole('heading', { name: 'Session complete' })).toBeVisible()
  await page.getByRole('button', { name: 'Check it now' }).dblclick() // the question comes up unanswered
  await secondTap(page, 'Done')
  await gotIt(page)
  await page.waitForTimeout(500)
  await expect(page.getByRole('heading', { name: 'Session complete' })).toBeVisible()
})

test('someone who only hid today’s last card can take it back from the end screen', async ({ page }) => {
  await start(page)
  await settings(page, { minutesPerDay: 0, newPerDay: 0, practicePerDay: 0 })
  await seedAnswers(page, firstCards(1), 5) // one review, and nothing else today
  await page.goto('/study')
  const show = page.locator('footer').getByRole('button', { name: new RegExp(`^${SHOW}`) })
  await expect(show).toBeVisible()
  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('dialog', { name: 'This card' }).getByRole('button', { name: /Don’t show this again/ }).click()
  await expect(page.getByRole('heading', { name: 'All done for today' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(show).toBeVisible()
})

test('on a phone turned sideways all four answers are in sight, in the drill and in Pictures', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 280 }) // 360 less what the browser takes
  await start(page)
  await seedAnswers(page, firstCards(450))
  for (const [path, answers] of [
    ['/drill/prices', page.getByRole('group', { name: 'Answers' }).getByRole('button')],
    ['/play/pictures', page.getByRole('button', { name: /^Picture \d/ })],
  ] as const) {
    await page.goto(path)
    await expect(answers).toHaveCount(4)
    for (const a of await answers.all()) await expect(a).toBeInViewport({ ratio: 1 })
    // In the drill Next comes up under the finger: its second tap doesn't skip the answer.
    if (path === '/drill/prices') await secondTap(page, 'Next')
    await answers.last().click()
    await page.waitForTimeout(500)
    await expect(page.locator('footer').getByRole('button', { name: /^Next/ })).toBeVisible()
    await expect(page.getByRole('status').filter({ hasText: /\w/ }).first()).toBeInViewport({ ratio: 0.9 }) // what it was, above the button
    // The next answers come up where Next was: its second tap doesn't pick one.
    await page.locator('footer').getByRole('button', { name: /^Next/ }).dblclick()
    await page.waitForTimeout(500)
    await expect(answers.last()).toBeEnabled()
    await expect(page.getByRole('button', { name: /^Next/ })).toHaveCount(0)
  }
  // English Daily has prices, times and phone numbers to choose from above the first question.
  await page.goto(`${ORIGIN.replace('//', '//en.')}/drill/prices`)
  const prices = page.getByRole('group', { name: enapp.km.drill.answers }).getByRole('button')
  await expect(prices).toHaveCount(4)
  for (const a of await prices.all()) await expect(a).toBeInViewport({ ratio: 1 })
  // The other way round, the amount he has to say.
  await page.getByRole('radio', { name: enapp.km.numbers.way.say, exact: true }).click()
  await expect(page.locator('[data-price] > div').last()).toBeInViewport({ ratio: 1 })
})

test('Back on a phrase from a friend’s link leaves nothing behind: the phone’s Back doesn’t open it again', async ({ page }) => {
  await start(page)
  await page.goto('/about')
  await page.goto('/phrases/hello')
  await page.waitForTimeout(400)
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page).toHaveURL(/\/phrases$/)
  await page.goBack()
  await expect(page).toHaveURL(/\/about$/)
})

test('“Sign in” over the first run keeps the Tab key to itself', async ({ page }) => {
  await start(page, { keepIntro: true })
  const run = page.getByRole('dialog', { name: 'Getting started' })
  await run.getByRole('button', { name: /Sign in/ }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('[role=dialog][aria-label="Getting started"]')).toHaveAttribute('inert')
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => !!document.activeElement?.closest('[inert]') || !!document.activeElement?.closest('[aria-label="Getting started"]'))).toBe(false)
  }
  await page.keyboard.press('Escape')
  await expect(run.getByRole('button', { name: /Sign in/ })).toBeFocused()
})

test('a switch is one stop for the Tab key, and the arrow keys choose', async ({ page }) => {
  await start(page)
  await page.goto('/settings')
  const theme = page.getByRole('radiogroup', { name: 'Theme' })
  await theme.getByRole('radio', { checked: true }).focus()
  const before = await theme.getByRole('radio', { checked: true }).textContent()
  await page.keyboard.press('ArrowRight')
  const now = theme.getByRole('radio', { checked: true })
  await expect(now).not.toHaveText(before!)
  await expect(now).toBeFocused()
  await expect(theme.locator('[tabindex="0"]')).toHaveCount(1)
})

test('on a phone or a zoomed-in page, what the Tab key reaches isn’t under the tab bar', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await start(page)
  await page.goto('/settings')
  await expect(page.getByRole('radiogroup', { name: 'Theme' })).toBeVisible()
  const bar = (await page.locator('nav').filter({ visible: true }).boundingBox())!.y
  const under: string[] = []
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab')
    const { bottom, name } = await page.evaluate(() => {
      const at = document.activeElement!
      return { bottom: at.closest('main') ? at.getBoundingClientRect().bottom : 0, name: at.textContent! }
    })
    if (bottom > bar) under.push(name)
  }
  expect(under).toEqual([])
})

test('a phrase opened from a word, left with Back and opened again with the browser’s Forward: Back works again', async ({ page }) => {
  await start(page)
  const plain = deck.notes.filter((n) => !n.adult && !n.lines && n.words.length > 1)
  const from = plain.find((n) => plain.some((m) => m !== n && m.words.some((w) => w.km === n.words[0].km)))!
  await page.goto(`/phrases/${from.id}?word=${encodeURIComponent(from.words[0].km)}`)
  await page.getByRole('dialog').locator('a[href^="/phrases/"]').first().click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const back = page.getByRole('button', { name: 'Back', exact: true })
  await page.waitForTimeout(400)
  await back.click()
  await expect(page).toHaveURL(/word=/)
  await page.goForward()
  await expect(page).not.toHaveURL(/word=/)
  await back.click()
  await expect(page).toHaveURL(/word=/)
})
