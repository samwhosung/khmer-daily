import type { Page } from '@playwright/test'
import type { StudyEvent } from '../../src/shared/api'
import accounts from '../../src/web/lib/i18n/accounts'
import intro from '../../src/web/lib/i18n/intro'
import minutes from '../../src/web/lib/i18n/minutes'
import play from '../../src/web/lib/i18n/play'
import { copyPasskeys, expect, firstCards, firstSession, newDevice, ORIGIN, pastTopics, seedAnswers, serverSettings, signIn, signUp, start, studyCounts, test, todayCounts, toLevel, turnOnSync } from './helpers'

// Minutes a day (decisions/0019): the question on Today, its row in Settings, and that nobody from before is changed.
test.use({ viewport: { width: 360, height: 616 }, isMobile: true, hasTouch: true })

const t = minutes.en
const km = accounts.km
const EN = ORIGIN.replace('//', '//en.')
const card = (page: Page, s = t) => page.getByRole('region', { name: s.question })
const choice = (page: Page, name: string, s = t) => page.getByRole('radiogroup', { name: s.settings.label }).getByRole('radio', { name, exact: true })
const perDay = (page: Page) => page.getByRole('group', { name: 'New cards a day' })
const today = (page: Page) => page.getByRole('region', { name: /^(Your first session|Today’s session)$/ })
const toSettings = (page: Page) => page.getByRole('link', { name: 'Settings', exact: true }).click()
const toToday = (page: Page) => page.getByRole('link', { name: 'Today', exact: true }).click()

/** What the app has stored on this device. */
const stored = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Record<string, unknown>>((resolve) => {
        const open = indexedDB.open('khmer-daily')
        open.onsuccess = () => {
          const q = open.result.transaction('settings').objectStore('settings').get('current')
          q.onsuccess = () => (open.result.close(), resolve(q.result?.value ?? {}))
        }
      }),
  )

/** This device as an app from before minutes left it: these settings (none: it never saved any), then answers. */
async function before(page: Page, value: Record<string, unknown> | null, cards = firstCards(3), daysAgo = [9, 8, 7]) {
  await page.evaluate(
    (value) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('khmer-daily')
        open.onsuccess = () => {
          const tx = open.result.transaction('settings', 'readwrite')
          if (value) tx.objectStore('settings').put({ value, updatedAt: 1000, dirty: false }, 'current')
          else tx.objectStore('settings').clear()
          tx.oncomplete = () => (open.result.close(), resolve())
        }
      }),
    value,
  )
  for (const d of daysAgo) await seedAnswers(page, cards, d)
}

test('a new person: 10 minutes, and each choice shows at once what it brings', async ({ page }) => {
  await start(page)
  await expect(today(page)).toContainText(/7\s*new phrases/)
  await expect(card(page).getByRole('radio', { name: '10' })).toBeChecked()
  for (const [min, cards, month] of [[5, 5, 40], [20, 12, 150], [30, 16, 220], [10, 7, 75]] as const) {
    await card(page).getByRole('radio', { name: `${min}`, exact: true }).tap()
    await expect(today(page)).toContainText(new RegExp(`${cards}\\s*new phrases`))
    await expect(card(page)).toContainText(t.brings(min, month))
  }
})

test('right after the first run, the numbers count the phrase he has just learned', async ({ page }) => {
  await start(page, { keepIntro: true })
  const run = page.getByRole('dialog', { name: intro.en.first.label })
  await toLevel(page)
  await run.getByRole('button', { name: 'Next' }).click()
  await pastTopics(page)
  for (let i = 0; i < 2; i++) {
    await run.getByRole('button', { name: /^Show (the meaning|the Khmer|one answer)/ }).click()
    await run.getByRole('button', { name: /^Got it/ }).click()
  }
  await expect(run).toBeHidden()
  for (const [min, fresh] of [[10, 5], [5, 3], [20, 10], [30, 14]]) {
    await card(page).getByRole('radio', { name: `${min}`, exact: true }).tap()
    await expect(today(page)).toContainText(`${fresh} new phrases1 to review`)
  }
})

test('the choice is kept, Settings has it too, and Off brings the number back; the question goes after three study days', async ({ page }) => {
  await start(page)
  await card(page).getByRole('radio', { name: '20' }).tap()
  await expect(today(page)).toContainText(/12\s*new phrases/)
  await page.reload()
  await expect(card(page).getByRole('radio', { name: '20' })).toBeChecked()

  await toSettings(page)
  await expect(choice(page, '20')).toBeChecked()
  await expect(perDay(page)).toHaveCount(0)
  await choice(page, 'Off').tap()
  await expect(page.getByText(t.settings.hintOff)).toBeVisible()
  await expect(perDay(page).getByRole('status')).toHaveText('5')
  await perDay(page).getByRole('button', { name: 'More new cards a day' }).tap()
  await expect(perDay(page).getByRole('status')).toHaveText('6')
  await toToday(page)
  await expect(today(page)).toContainText(/6\s*new phrases/)
  await expect(card(page)).toHaveCount(0) // he has a number of his own now
  await toSettings(page)
  await choice(page, '10').tap()
  await toToday(page)
  await expect(today(page)).toContainText(/7\s*new phrases/)
  await expect(card(page)).toBeVisible()
  expect(await stored(page)).toMatchObject({ minutesPerDay: 10, newPerDay: 6 }) // each keeps its own

  for (const d of [3, 2, 1]) await seedAnswers(page, firstCards(2), d)
  await expect(today(page)).toBeVisible()
  await expect(card(page)).toHaveCount(0)
  await toSettings(page)
  await expect(choice(page, '10')).toBeChecked()
})

test('someone from before with 15 keeps it: no question, Off in Settings, and nothing is written for him', async ({ page }) => {
  await start(page)
  await before(page, { newPerDay: 15 }, firstCards(3), [1])
  await expect(today(page)).toBeVisible()
  await expect(card(page)).toHaveCount(0) // even in his first days
  await expect.poll(() => todayCounts(page)).toMatchObject({ new: 15 })
  expect(await stored(page)).not.toHaveProperty('minutesPerDay')
  await toSettings(page)
  await expect(choice(page, 'Off')).toBeChecked()
  await perDay(page).getByRole('button', { name: 'More new cards a day' }).tap()
  await expect(perDay(page).getByRole('status')).toHaveText('16')
  // Trying minutes and going back brings his number back.
  await choice(page, '20').tap()
  await choice(page, 'Off').tap()
  await expect(perDay(page).getByRole('status')).toHaveText('16')
})

test('someone from before who never set anything keeps 15 and 5', async ({ page }) => {
  await start(page)
  await before(page, null)
  await expect(today(page)).toBeVisible()
  await toSettings(page)
  await expect(choice(page, 'Off')).toBeChecked()
  await expect(perDay(page).getByRole('status')).toHaveText('15')
  await expect(page.getByRole('group', { name: 'New real-life situations a day' }).getByRole('status')).toHaveText('5')
})

/** 80 phrases learned three weeks ago over ten days, eight a day. */
const pile = (now: number): StudyEvent[] =>
  firstCards(80).flatMap((cardId, i) =>
    [0, 12].map((m) => ({ id: crypto.randomUUID(), cardId, kind: 'review' as const, rating: 3 as const, at: now - (31 - Math.floor(i / 8)) * 86_400_000 + (i % 8) * 60_000 + m * 60_000, deviceId: 'e2e-other' })),
  )

test('a full day: as much as fits, one new card, and nothing more while reviews are left', async ({ page }) => {
  await start(page)
  await page.evaluate(
    (rows) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('khmer-daily')
        open.onsuccess = () => {
          const tx = open.result.transaction('events', 'readwrite')
          for (const e of rows) tx.objectStore('events').put({ ...e, synced: false })
          tx.oncomplete = () => (open.result.close(), resolve())
        }
      }),
    pile(Date.now()),
  )
  await page.reload()
  await expect(today(page)).toContainText(/^Today’s sessionAbout \d+ minutes1 phrase to say for the first time35 to review/)
  await expect(today(page)).toContainText(t.fullDay(10))
  await expect(page.getByRole('link', { name: /^Learn \d+ more/ })).toHaveCount(0)

  // Five minutes: half as much. Done with those, what's left waits; new ones aren't offered on top.
  await toSettings(page)
  await choice(page, '5').tap()
  await toToday(page)
  await expect(today(page)).toContainText(/^Today’s sessionAbout \d+ minutes1 phrase to say for the first time16 to review/)
  await page.getByRole('button', { name: 'Start' }).tap()
  await expect.poll(() => studyCounts(page)).toEqual({ new: 1, learning: 0, due: 16 })
  const complete = page.getByRole('heading', { name: 'Session complete' })
  const button = page.getByRole('button', { name: /^(Next|Show (?:the meaning|the Khmer|one answer)|Got it|Check it now|Check them now)/ })
  for (let i = 0; i < 80 && !((await complete.isVisible()) && !(await button.isVisible())); i++) await button.first().click({ timeout: 3000 }).catch(() => {})
  await expect(complete).toBeVisible()
  await expect(page.getByText(/^1 phrase said for the first time · 16 reviewed · /)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Learn \d+ more/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Done', exact: true }).tap()
  await expect(page.getByRole('heading', { name: 'All done for today' })).toBeVisible()
  await expect(page.getByText('The rest can wait until tomorrow.')).toBeVisible()
  await expect(page.getByRole('link', { name: /^Learn \d+ more/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Do the rest now' }).tap()
  await expect(today(page)).toContainText(/64 phrases to review/)
  await expect(page.getByText(t.fullDay(5))).toHaveCount(0)
})

test('signing in on a new phone: an account from before keeps its number', async ({ page, browser, ip }) => {
  // Someone from before: his app sent answers and no word about minutes.
  const auth = await signUp(page)
  await page.goto('about:blank') // this phone has today's app: left open, it would write its own minutes into the account again
  await page.request.post('/api/sync', {
    data: { since: 0, events: firstCards(3).map((cardId, i) => ({ id: crypto.randomUUID(), cardId, kind: 'review', rating: 3, at: Date.now() - 5 * 86_400_000 + i * 1000, deviceId: 'old' })), settings: { value: { newPerDay: 15 }, updatedAt: Date.now() + 1000 } },
    headers: { Origin: ORIGIN },
  })
  const phone = await newDevice(browser, ip)
  await start(phone.page)
  await expect(card(phone.page)).toBeVisible()
  await copyPasskeys(auth, phone.auth)
  await signIn(phone.page)
  await expect(card(phone.page)).toHaveCount(0)
  await toSettings(phone.page)
  await expect(choice(phone.page, 'Off')).toBeChecked()
  await expect(perDay(phone.page).getByRole('status')).toHaveText('15')
  await phone.context.close()
})

test('a new person’s second phone has the minutes picked on the first', async ({ page, context, browser, ip }) => {
  await start(page)
  await card(page).getByRole('radio', { name: '20' }).click()
  const auth = await turnOnSync(page)
  await expect.poll(async () => (await serverSettings(context))?.value.minutesPerDay, { timeout: 15_000 }).toBe(20)
  const second = await newDevice(browser, ip)
  await start(second.page)
  await copyPasskeys(auth, second.auth)
  await signIn(second.page)
  await expect(card(second.page).getByRole('radio', { name: '20' })).toBeChecked()
  await second.context.close()
})

test('a new phone on an account from before that never set anything: 15 and 5, there and on the server', async ({ page, browser, ip }) => {
  await signUp(page)
  // Chrome has no passkeys at en.localhost: the backup code signs in there.
  await toSettings(page)
  await page.getByRole('button', { name: /^Your backup code/ }).click()
  const digits = page.getByRole('dialog', { name: 'Your backup code' }).getByText(/^\d( \d| {3}\d){15}$/)
  const code = (await digits.textContent())!.replace(/\D/g, '')
  // English Daily with that account: an answer, and no settings (an old app sent some only once he changed one).
  const events = [{ id: crypto.randomUUID(), cardId: 'en-hello:listen', kind: 'review', rating: 3, at: Date.now() - 5 * 86_400_000, deviceId: 'old' }]
  const sync = (events: object[]) => page.request.post(`${EN}/api/sync`, { data: { since: 0, events }, headers: { Origin: EN } })
  const cookies = (await page.context().cookies(ORIGIN)).map((c) => ({ ...c, domain: 'en.localhost' }))
  await page.context().addCookies(cookies)
  const old = await (await sync(events)).json()
  expect(old).toMatchObject({ settings: null })
  expect(old.events).toHaveLength(1)

  const phone = await newDevice(browser, ip, { baseURL: EN })
  await phone.page.goto('/')
  await phone.page.getByRole('dialog', { name: intro.km.first.label }).getByRole('button', { name: intro.km.skip }).click()
  await expect(card(phone.page, minutes.km)).toBeVisible()
  await phone.page.goto('/settings')
  await phone.page.getByRole('region', { name: km.backup.setUpTitle }).getByRole('button', { name: km.backup.signIn }).click()
  const sheet = phone.page.getByRole('dialog', { name: km.signIn.title })
  await sheet.getByLabel(new RegExp(`^${km.signIn.code}`)).fill(code)
  await sheet.getByRole('button', { name: km.signIn.go }).click()
  await expect(choice(phone.page, minutes.km.settings.off, minutes.km)).toBeChecked()
  await expect.poll(async () => (await (await sync([])).json()).settings?.value, { timeout: 15_000 }).toMatchObject({ minutesPerDay: 0, newPerDay: 15, practicePerDay: 5 })
  await phone.page.goto('/')
  await expect(phone.page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(card(phone.page, minutes.km)).toHaveCount(0)
  await phone.context.close()
})

test('English Daily at 320 px: nothing is cut off on Today or in Settings', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(EN)
  await page.getByRole('dialog', { name: intro.km.first.label }).getByRole('button', { name: intro.km.skip }).click()
  const inside = async (box: ReturnType<Page['locator']>) => {
    const b = (await box.boundingBox())!
    expect(b.x).toBeGreaterThanOrEqual(0)
    expect(b.x + b.width).toBeLessThanOrEqual(320)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    // Every label fits its button.
    for (const r of await box.getByRole('radio').all()) expect(await r.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
  }
  await expect(card(page, minutes.km)).toContainText(minutes.km.brings(10, 75))
  await inside(card(page, minutes.km).getByRole('radiogroup'))
  await page.goto(`${EN}/settings`)
  await inside(page.getByRole('radiogroup', { name: minutes.km.settings.label }))
  await choice(page, minutes.km.settings.off, minutes.km).tap()
  await expect(page.getByText(minutes.km.settings.hintOff)).toBeVisible()
})

test('two windows of the app on one phone: a level set in one, minutes in the other, both are kept', async ({ page, context }) => {
  await start(page)
  const other = await context.newPage()
  await other.goto('/settings')
  await expect(choice(other, '10')).toBeChecked()
  await toSettings(page)
  await expect(choice(page, '10')).toBeChecked()

  await page.getByRole('button', { name: /^Starting level/ }).click()
  await page.getByRole('radio', { name: /I know the basics/ }).click()
  // The other window hears of it without a reload.
  await expect(other.getByRole('button', { name: /^Starting level/ })).toContainText('I know the basics')
  await choice(other, '20').tap()
  await expect(choice(page, '20')).toBeChecked()

  await expect.poll(() => stored(page)).toMatchObject({ levels: { km: 1 }, minutesPerDay: 20 })
  for (const p of [page, other]) {
    await p.goto('/settings')
    await expect(choice(p, '20')).toBeChecked()
    await expect(p.getByRole('button', { name: /^Starting level/ })).toContainText('I know the basics')
  }
})

test('more minutes after the first lesson: new phrases come, and the set and the games stay where they are', async ({ page }) => {
  await start(page)
  await card(page).getByRole('radio', { name: '5', exact: true }).tap()
  const { new: cards } = await todayCounts(page)
  const games = page.getByRole('navigation', { name: play.en.strip.label })
  await expect(games).toHaveCount(0)
  await seedAnswers(page, firstSession(cards).map((c) => `${c.note.id}:${c.kind}`), 0)
  await expect(games).toBeVisible()
  await card(page).getByRole('radio', { name: '20', exact: true }).tap()
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeVisible()
  await expect(games).toBeVisible()
  await toSettings(page)
  await toToday(page)
  await expect(games).toBeVisible()
})

test.describe('inside Facebook’s browser', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/540.0.0.46.71;IABMV/1;]' })

  test('no question: he starts again elsewhere, and is asked there', async ({ page }) => {
    await start(page)
    await expect(today(page)).toContainText(/7\s*new phrases/) // a new person's day all the same
    await expect(page.getByRole('link', { name: 'Keep your progress: Open in Chrome' })).toBeVisible()
    await expect(card(page)).toHaveCount(0)
  })
})
