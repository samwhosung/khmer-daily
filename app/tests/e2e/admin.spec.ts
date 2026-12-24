import type { Page } from '@playwright/test'
import type { AdminFlag, AdminOverview, DailyReport, Me } from '../../src/shared/api'
import { deck, expect, firstSession, signUp, start, test, toQuestion } from './helpers'

const today = new Date().toISOString().slice(0, 10)
const threeDaysAgo = new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10)
const hardNote = deck.notes.find((n) => n.dir === 'LS')!

const usage = [{ day: threeDaysAgo, devices: 14, reviews: 600, newCards: 150, minutes: 90, repeats: 400, repeatPasses: 340, accounts: 2, standalone: 7, practiceAnswers: 0, practicePasses: 0, practiceNew: 0 }]
const overview: AdminOverview = {
  generatedAt: Date.now(),
  needs: ['The disk is nearly full (300 MB).'],
  accounts: { total: 3, maxUsers: 25, newLast30: 2, active1: 1, active7: 2, active30: 3, refused7: 0 },
  accountDays: [{ day: today, users: 1 }],
  usage,
  usageByApp: { km: usage, en: [] },
  breakdown: { levels: { 'km:0': 9, 'km:2': 5 }, courses: { km: 14 }, apps: { abc1234: 14 }, paces: { 'km:6-10': 14 }, paceMinutes: { 'km:6-10': 90 } },
  firsts: { km: [{ week: '2026-10-05', marks: { opened: 50, answer: 30, back: 20, week: 10, month: 5 } }], en: [] },
  paceFirsts: { km: [{ pace: '6-10', answered: 30, back: { n: 12, of: 30 }, week: { n: 6, of: 30 }, month: { n: 3, of: 30 } }], en: [] },
  hardest: [{ cardId: `${hardNote.id}:say`, answers: 20, fails: 13 }],
  hardestMin: { km: 8, en: 8 },
  problems: [{ kind: 'sound', message: 'media error 4', count: 6, lastDay: today, courses: ['km'], builds: [['1223-abc1234', 6]], phones: [['Android, Chrome 131', 6]] }],
  flags: { open: 2 },
  decks: [{ file: 'deck.json', version: deck.version, notes: deck.notes.length, generatedAt: deck.generatedAt }],
  system: { dbBytes: 300_000, diskFreeBytes: 3e9, diskTotalBytes: 9e9, backups: [{ name: 'khmer-daily-20261025.sqlite', bytes: 256_000, mtime: Date.now() }], uptimeSec: 7200, rssBytes: 6e7, node: 'v24.0.0' },
}

const flag = { suggestion: null, deckVersion: deck.version, device: 1, fromDevice: 1, synced: false, phone: 'iPhone, Safari 18, app 1223-abc1234', createdAt: Date.now() - 3_600_000 }
const flags: AdminFlag[] = [
  { ...flag, id: 'flag-1', noteId: hardNote.id, kind: 'unnatural', text: 'Nobody says it like this', suggestion: 'something else' },
  { ...flag, id: 'flag-2', noteId: 'app', kind: 'comment', text: 'សួស្តី', suggestion: 'Telegram @bopha_99', device: 2 },
]

/** This account becomes an admin as far as the page knows; the admin API answers with fixtures. */
async function asAdmin(page: Page, inbox = flags) {
  await page.route('**/api/me', async (route) => {
    const res = await route.fetch()
    if (!res.ok()) return route.fulfill({ response: res })
    await route.fulfill({ response: res, json: { ...((await res.json()) as Me), isAdmin: true } })
  })
  await page.route('**/api/admin/overview', (route) => route.fulfill({ json: overview }))
  await page.route('**/api/admin/flags', (route) => route.fulfill({ json: inbox }))
  const cleared: string[][] = []
  await page.route('**/api/admin/flags/restore', (route) => route.fulfill({ json: { restored: 1 } }))
  await page.route('**/api/admin/flags/clear', async (route) => {
    cleared.push((route.request().postDataJSON() as { ids: string[] }).ids)
    await route.fulfill({ json: { cleared: 1, at: 7 } })
  })
  return cleared
}

test('learners see no admin entry, and the page itself has nothing for them', async ({ page }) => {
  await signUp(page)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Privacy' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Dashboard' })).toHaveCount(0)
  await page.goto('/admin')
  await expect(page.getByText('open your admin link once in this browser')).toBeVisible()
  await expect(page.getByText('admin-link.sh')).toHaveCount(0)
  // The real server hides the admin API from this account.
  expect((await page.request.get('/api/admin/overview')).status()).toBe(404)
})

test('the admin dashboard shows usage, accounts, hard cards and flags, and clears a fixed flag', async ({ page }) => {
  await signUp(page)
  const cleared = await asAdmin(page)
  await page.reload()
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expect(page).toHaveURL(/\/admin$/)

  await expect(page.getByRole('region', { name: 'Needs you' })).toContainText('The disk is nearly full')
  await expect(page.getByText('Phones a day, last full week (50% on the Home Screen)')).toBeVisible()
  await expect(page.getByText('85%')).toBeVisible() // 340 of 400 repeats remembered
  await expect(page.getByText('2 / 3')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Who came, who stayed' }).getByRole('row', { name: /Oct 5/ })).toHaveText(/50\s*60%\s*40%\s*20%\s*10%/)
  await expect(page.getByRole('region', { name: /^How much a day/ }).getByRole('row', { name: /6 to 10/ })).toHaveText(/30\s*40%\s*20%\s*10%/)
  await expect(page.getByRole('region', { name: /^Who practiced/ })).toContainText('On a day someone studies: 11 new phrases, 6 minutes. (last 7 days)')
  await expect(page.getByRole('region', { name: /^Starting level/ })).toContainText('64%')
  await expect(page.getByRole('region', { name: /^Problems/ })).toContainText('A sound didn’t play')
  const hardest = page.getByRole('region', { name: 'Hardest cards (90 days)' })
  await expect(hardest).toContainText(hardNote.r)
  await expect(hardest).toContainText('65% of 20')

  const inbox = page.getByRole('region', { name: 'Inbox' })
  await expect(inbox.getByRole('link', { name: 'Translate' })).toHaveAttribute('href', /^https:\/\/translate\.google\.com\//)
  await expect(inbox.getByRole('link', { name: '@bopha_99' })).toHaveAttribute('href', 'https://t.me/bopha_99')
  await inbox.getByRole('radio', { name: 'Phrases 1' }).click()
  await expect(inbox).toContainText('Nobody says it like this')
  await inbox.getByRole('button', { name: /^Fixed/ }).click()
  await expect(inbox).toContainText('Nothing to fix')
  expect(cleared).toEqual([['flag-1']])
  await expect(page.getByRole('button', { name: /In the inbox/ })).toContainText('1')
  await inbox.getByRole('button', { name: 'Undo' }).click()
  await expect(inbox).toContainText('Nobody says it like this')
  await expect(page.getByRole('button', { name: /In the inbox/ })).toContainText('2')

  // One app at a time.
  await page.getByRole('radio', { name: 'English', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Who came, who stayed' })).toContainText('Nobody new yet')
  await expect(inbox.getByRole('radio', { name: 'Phrases', exact: true })).toBeVisible()

  await expect(page.getByRole('region', { name: 'Server' })).toContainText('khmer-daily-20261025.sqlite')
})

test('an older server, after a rollback: the dashboard says so instead of breaking', async ({ page }) => {
  await start(page)
  await asAdmin(page)
  // What the version before had: no list of what needs him, no numbers per app.
  const { generatedAt, accounts, accountDays, flags: open, system } = overview
  await page.route('**/api/admin/overview', (route) => route.fulfill({ json: { generatedAt, accounts, accountDays, usage, hardest: [], flags: open, deck: overview.decks[0], system } }))
  await page.goto('/admin')
  await expect(page.getByText('The server runs another version of the app. Reload this page.')).toBeVisible()
})

test('a double tap on Done clears one message, not the one that moves up as well', async ({ page }) => {
  await start(page)
  const cleared = await asAdmin(page, ['one', 'two', 'three'].map((text, i) => ({ ...flag, id: `flag-${text}`, noteId: 'app', kind: 'comment', text, device: i + 1 })))
  await page.goto('/admin')
  const inbox = page.getByRole('region', { name: 'Inbox' })
  const first = inbox.getByRole('button', { name: 'Done: one' })
  await first.hover() // waits until the page has stopped moving
  for (let i = 0; i < 2; i++) {
    await page.mouse.down()
    await page.waitForTimeout(40)
    await page.mouse.up()
  }
  await expect(first).toHaveCount(0)
  await page.waitForTimeout(700)
  expect(cleared).toEqual([['flag-one']])
  await expect(inbox.getByRole('button', { name: 'Undo' })).toBeEnabled() // nor did it hit Undo
  await inbox.getByRole('button', { name: 'Done: two' }).click()
  await expect.poll(() => cleared).toEqual([['flag-one'], ['flag-two']])
})

async function answerFirstCards(page: Page, n: number) {
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await expect(page).toHaveURL(/\/study$/)
  for (let i = 0; i < n; i++) {
    await toQuestion(page)
    await page.keyboard.press('Space')
    await expect(page.getByRole('button', { name: /^Got it/ })).toBeVisible()
    await page.keyboard.press('2')
  }
  await toQuestion(page)
}

test('a finished study day goes up once as an anonymous report, without cookies', async ({ page, context }) => {
  await page.clock.install({ time: new Date(`${today}T10:00:00`) })
  await signUp(page)
  await answerFirstCards(page, 3)
  await page.goto('/')

  const sent = page.waitForRequest('**/api/stats/daily')
  await page.clock.fastForward('24:00:00')
  await page.reload()
  const req = await sent
  expect(req.headers().cookie).toBeUndefined()
  const body = req.postDataJSON() as { reports: DailyReport[] }
  expect(body.reports).toEqual([
    expect.objectContaining({ day: today, reviews: 3, newCards: 3, course: 'km', level: 0, account: true }),
  ])
  expect(body.reports[0].cards.map((c) => c.id)).toEqual(firstSession(3).map((c) => `${c.note.id}:${c.kind}`))
  expect(JSON.stringify(body)).not.toContain('Sam')
  expect((await context.cookies()).length).toBeGreaterThan(0) // the session existed; it just wasn't sent
})

type Marks = { course: string; week: string; marks: string[]; pace?: string }

test('a new person’s firsts go up as they happen, each once, with nothing about him', async ({ page }) => {
  const seen: Marks[] = []
  page.on('request', (r) => {
    if (!r.url().endsWith('/api/stats/marks')) return
    expect(r.headers().cookie).toBeUndefined()
    seen.push(r.postDataJSON() as Marks)
  })
  const names = () => seen.flatMap((m) => m.marks)
  await page.clock.install({ time: new Date(`${today}T10:00:00`) })
  await page.goto('/')
  await expect.poll(names).toEqual(expect.arrayContaining(['opened', 'deck']))
  expect(seen[0].course).toBe('km')
  expect(new Date(`${seen[0].week}T00:00:00Z`).getUTCDay()).toBe(1)

  await page.clock.fastForward('24:00:00')
  await page.reload()
  await expect.poll(names).toContain('back')
  await page.reload()
  await page.waitForTimeout(500)
  expect(new Set(names()).size).toBe(names().length)
  expect(Object.keys(Object.assign({}, ...seen)).sort()).toEqual(['course', 'marks', 'week'])
})

test('two tabs open: coming back counts once', async ({ page, context }) => {
  const names: string[] = []
  context.on('request', (r) => r.url().endsWith('/api/stats/marks') && names.push(...(r.postDataJSON() as Marks).marks))
  await context.clock.install({ time: new Date(`${today}T10:00:00`) })
  await page.goto('/')
  await expect.poll(() => names).toContain('deck')
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.getByRole('heading', { level: 1 })).toBeVisible()
  await context.clock.fastForward('24:00:00')
  for (const p of [page, other]) await p.evaluate(() => void document.dispatchEvent(new Event('visibilitychange')))
  await expect.poll(() => names).toContain('back')
  await page.waitForTimeout(500)
  expect(names.filter((n) => n === 'back')).toHaveLength(1)
})

test('a full phone: an answer that wasn’t saved is reported, once', async ({ page }) => {
  const kinds: string[] = []
  page.on('request', (r) => r.url().endsWith('/api/stats/problem') && kinds.push((r.postDataJSON() as { kind: string }).kind))
  await start(page)
  await page.evaluate(() => void Promise.reject(new Error('something else, while there was room')))
  await expect.poll(() => kinds).toEqual(['crash'])
  // From here on nothing fits any more, neither answers nor the note of what was reported.
  await page.evaluate(() => {
    const full = () => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    }
    IDBObjectStore.prototype.put = full
    IDBObjectStore.prototype.add = full
    Storage.prototype.setItem = full
  })
  await answerFirstCards(page, 3)
  await expect.poll(() => kinds).toContain('save')
  await page.waitForTimeout(300)
  expect(kinds.filter((k) => k === 'save')).toHaveLength(1)
})

test('whoever used the app before firsts were counted never counts as new', async ({ page }) => {
  const sent: string[] = []
  page.on('request', (r) => r.url().endsWith('/api/stats/marks') && sent.push(r.postData() ?? ''))
  await start(page)
  await expect.poll(() => sent.join()).toContain('deck')
  // As it was with an older version of the app: his phrases are here, the note about firsts isn't.
  await page.evaluate(
    () =>
      new Promise<void>((done, fail) => {
        const open = indexedDB.open('khmer-daily')
        open.onerror = () => fail(open.error)
        open.onsuccess = () => {
          const tx = open.result.transaction('meta', 'readwrite')
          tx.objectStore('meta').delete('marks')
          tx.oncomplete = () => (open.result.close(), localStorage.clear(), done())
        }
      }),
  )
  sent.length = 0
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.waitForTimeout(1500)
  expect(sent).toEqual([])
})

test('an error on the phone is reported once, without cookies', async ({ page }) => {
  const seen: { kind: string; message: string; phone: string }[] = []
  page.on('request', (r) => {
    if (!r.url().endsWith('/api/stats/problem')) return
    expect(r.headers().cookie).toBeUndefined()
    seen.push(r.postDataJSON())
  })
  await start(page)
  for (let i = 0; i < 2; i++) await page.evaluate(() => void Promise.reject(new Error('lost bopha@example.com')))
  await expect.poll(() => seen.length).toBe(1)
  await page.waitForTimeout(300)
  expect(seen).toEqual([expect.objectContaining({ kind: 'crash', message: 'Error: lost (email)', phone: expect.stringMatching(/Chrome \d+/) })])
})

test('with sharing switched off, nothing is sent', async ({ page }) => {
  await page.clock.install({ time: new Date(`${today}T10:00:00`) })
  await start(page)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByRole('region', { name: 'Privacy' }).getByRole('switch').click()
  await page.getByRole('link', { name: 'Today', exact: true }).click()
  await answerFirstCards(page, 2)
  await page.goto('/')

  let sent = 0
  page.on('request', (r) => r.url().includes('/api/stats/') && sent++)
  await page.clock.fastForward('24:00:00')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.waitForTimeout(1000)
  expect(sent).toBe(0)
})

test('admin: the admin link opens the real dashboard in this browser, with no account, and Settings remembers it', async ({ page }) => {
  await start(page)
  await page.goto('/admin')
  await expect(page.getByText('open your admin link once in this browser')).toBeVisible()
  await page.goto('/api/admin-link/not-the-token-not-the-token-not-the-token')
  await expect(page.getByText('Not found')).toBeVisible()

  await page.goto('/api/admin-link/e2e-admin-link-token-0123456789abcdef')
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByRole('region', { name: /Hardest cards/ })).toBeVisible()
  const cookie = (await page.context().cookies()).find((c) => c.name === 'kd_admin')!
  expect(cookie.httpOnly).toBe(true)
  expect(cookie.value).not.toContain('e2e-admin-link-token')

  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expect(page).toHaveURL(/\/admin$/)
})
