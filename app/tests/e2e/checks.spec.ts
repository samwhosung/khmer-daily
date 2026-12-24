import type { Browser, Locator, Page } from '@playwright/test'
import type { AdminRecorder } from '../../src/shared/api'
import type { AdminCheck, CheckQuestion, CheckState } from '../../src/shared/checks'
import openTexts from '../../src/web/lib/i18n/open'
import { deck, deckEn, expect, ORIGIN, test } from './helpers'

// "Check phrases" on a recorder's link: a Khmer speaker taps through phrases on a small phone, the maintainer sees
// what they'd say differently.

const ADMIN_LINK = '/api/admin-link/e2e-admin-link-token-0123456789abcdef' // playwright.config.ts ADMIN_TOKEN
const RIGHT = /Right$/
const DIFFERENTLY = /Not quite$/
const WRITE = /Write it yourself/
const UNSURE = /Not sure$/

async function makeLink(page: Page, name: string, adult = false) {
  await page.goto(ADMIN_LINK)
  await expect(page).toHaveURL(/\/admin$/)
  const res = await page.request.post('/api/admin/recorders', { data: { name, voice: 'f', adult }, headers: { Origin: ORIGIN } })
  const { link } = (await res.json()) as AdminRecorder
  return { link, checks: async () => (await (await page.request.get(`/api/rec/${link.split('/record/')[1]}/checks`)).json()) as CheckState }
}

/** Facebook's browser on a common Android phone leaves this much. */
async function openPhone(browser: Browser, ip: string) {
  const phone = await browser.newContext({ baseURL: ORIGIN, serviceWorkers: 'block', viewport: { width: 360, height: 616 }, hasTouch: true, isMobile: true, extraHTTPHeaders: { 'x-forwarded-for': ip } })
  return phone.newPage()
}

const prompt = (p: Page) => p.getByRole('heading', { level: 1 })
/** What's asked now: the first line of the text. */
const shown = async (p: Page) => ((await p.getByRole('listitem').first().locator('p').first().textContent()) ?? '').trim()

test('a Khmer speaker checks phrases of both apps; the maintainer sees what they’d say differently', async ({ page, browser, ip }) => {
  const name = `Check ${Date.now().toString(36)}`
  const { link, checks } = await makeLink(page, name)
  const mine = async () => Object.values((await checks()).mine).map((m) => m.verdict).sort()

  const p = await openPhone(browser, ip)
  // One question of ours, about the first phrase that a man and a woman say the same way.
  const asked = deck.notes[3]
  const questions: CheckQuestion[] = [{ id: asked.id, ask: 'Would you say it to a stranger?', askKm: 'និយាយជាមួយអ្នកមិនស្គាល់បានទេ?' }]
  await p.route('**/api/rec/*/checks', async (route) => {
    const res = await route.fetch()
    await route.fulfill({ json: { ...((await res.json()) as CheckState), questions, checked: [], said: {} } })
  })
  await p.goto(link)
  await expect(p.getByText(`Hi ${name}!`)).toBeVisible()
  await p.getByRole('button', { name: /Check phrases/ }).click()

  // The question first, then the Emergency page's phrases, then the others in order.
  await expect(p.getByText('Would you say it to a stranger?')).toBeVisible()
  await expect(p.getByText('និយាយជាមួយអ្នកមិនស្គាល់បានទេ?')).toBeVisible()
  expect(await shown(p)).toBe(asked.lines?.[0].km ?? asked.km)
  await p.getByRole('button', { name: RIGHT }).click()
  const first = deck.notes.find((n) => n.id === deck.emergency?.[0].notes[0])!
  await expect.poll(() => shown(p)).toBe(first.lines?.[0].km ?? first.km)
  await expect(p.getByText('Would you say it to a stranger?')).toBeHidden()
  await expect(p.getByText('1 today · 1 in all')).toBeVisible()

  // Differently: nothing to send until something is different.
  await p.getByRole('button', { name: DIFFERENTLY }).click()
  await p.getByRole('button', { name: WRITE }).click()
  const send = p.getByRole('button', { name: /Send$/ })
  await expect(send).toBeDisabled()
  await expect(p.getByText(openTexts.en.reuse)).toBeVisible()
  await p.getByLabel(/How would you say it/).fill('ខ្ញុំថាអញ្ចេះវិញ')
  await p.getByLabel(/Anything else/).fill('sounds more friendly')
  await send.click()

  // One step back shows what they said; the last answer counts.
  await expect(p.getByText('2 today · 2 in all')).toBeVisible()
  await p.getByRole('button', { name: /· Back$/ }).click()
  await expect(p.getByRole('button', { name: DIFFERENTLY })).toHaveAttribute('aria-pressed', 'true')
  await p.getByRole('button', { name: DIFFERENTLY }).click()
  await p.getByRole('button', { name: WRITE }).click()
  await expect(p.getByLabel(/How would you say it/)).toHaveValue('ខ្ញុំថាអញ្ចេះវិញ')
  await send.click()
  await expect(prompt(p)).toBeFocused()

  // The other app: English, and its Khmer.
  await p.getByRole('radio', { name: /English/ }).click()
  await expect(p.getByText('Is the Khmer meaning right?')).toBeVisible()
  const text = await shown(p)
  expect(deckEn.notes.some((n) => n.en === text || n.lines?.[0].en === text)).toBe(true)
  await p.getByRole('button', { name: UNSURE }).click()
  await expect.poll(() => shown(p)).not.toBe(text)
  await expect(p.getByText('2 today · 2 in all')).toBeVisible() // "not sure" isn't a check
  await expect.poll(mine).toEqual(['change', 'ok', 'unsure'])

  await p.getByRole('button', { name: /Enough for today/ }).click()
  await expect(p.getByText('Phrases you checked today: 2.')).toBeVisible()

  // Opened again: it goes on after what's done.
  await p.goto(link)
  await p.getByRole('button', { name: /Check phrases/ }).click()
  await expect(p.getByText('2 today · 2 in all')).toBeVisible()
  expect(await shown(p)).not.toBe(asked.km)
  await p.context().close()

  // The maintainer: how many, and the one to look at.
  await page.reload()
  const row = page.getByRole('region', { name: /^Recorders/ }).getByRole('listitem', { name })
  await expect(row).toContainText('2 checked · 1 said differently · 1 not sure')
  const list = page.getByRole('region', { name: /^Said differently/ })
  const entry = list.getByRole('listitem').filter({ hasText: name })
  await expect(entry).toContainText('ខ្ញុំថាអញ្ចេះវិញ')
  await expect(entry).toContainText('sounds more friendly')
  await entry.getByRole('button', { name: /^Done/ }).click()
  await expect(entry.getByRole('button', { name: /^Undo/ })).toBeVisible()
  await list.getByRole('button', { name: 'Refresh' }).click()
  await expect(entry).toHaveCount(0)
  const open = (await (await page.request.get('/api/admin/checks')).json()) as AdminCheck[]
  expect(open.filter((c) => c.recorderName === name)).toEqual([])
})

test('with big text the phrase comes before our question and the buttons, and its voice stops when they leave', async ({ page, browser, ip }) => {
  const { link } = await makeLink(page, `Big ${Date.now().toString(36)}`)
  const p = await openPhone(browser, ip)
  const asked = deck.notes[3]
  await p.route('**/api/rec/*/checks', (route) =>
    route.fulfill({ json: { questions: [{ id: asked.id, ask: 'Would you say it to a stranger?' }], mine: {}, checked: [] } satisfies CheckState }),
  )
  await p.addInitScript(() => {
    const { play, pause } = HTMLMediaElement.prototype
    const w = window as unknown as { on: boolean }
    HTMLMediaElement.prototype.play = function () {
      w.on = true
      return play.call(this)
    }
    HTMLMediaElement.prototype.pause = function () {
      w.on = false
      return pause.call(this)
    }
  })
  // A 360 x 640 phone at 130 and 150 %.
  for (const [width, height] of [[277, 492], [240, 427]]) {
    await p.setViewportSize({ width, height })
    await p.goto(`${link}?do=check`)
    const phrase = p.getByRole('listitem').first().locator('p').first()
    await expect(phrase).toBeInViewport({ ratio: 1 })
    const top = async (l: Locator) => (await l.boundingBox())!.y
    const [text, question, right] = await Promise.all([top(phrase), top(p.getByText('Would you say it to a stranger?')), top(p.getByRole('button', { name: RIGHT }))])
    expect(text).toBeLessThan(question)
    expect(question).toBeLessThan(right)
  }
  await p.getByRole('listitem').first().getByRole('button').click()
  await expect.poll(() => p.evaluate(() => (window as unknown as { on: boolean }).on)).toBe(true)
  await p.getByRole('button', { name: /· Back$/ }).first().click()
  await expect(p.getByRole('button', { name: /Check phrases/ })).toBeVisible()
  expect(await p.evaluate(() => (window as unknown as { on: boolean }).on)).toBe(false)
  await p.context().close()
})

test('answers given without a connection are sent later, also after closing the page', async ({ page, browser, ip }) => {
  const { link, checks } = await makeLink(page, `Offline ${Date.now().toString(36)}`)
  const p = await openPhone(browser, ip)
  await p.route('**/api/rec/*/checks', (route) => route.fulfill({ json: { questions: [], mine: {}, checked: [] } satisfies CheckState }))
  await p.goto(`${link}?do=check`)
  await expect(prompt(p)).toBeVisible()
  await p.route('**/api/rec/*/check', (r) => r.abort())
  await p.getByRole('button', { name: RIGHT }).click()
  await expect(p.getByText('1 today · 1 in all')).toBeVisible()
  await expect(p.getByText('Offline, will retry')).toBeVisible()
  expect(Object.keys((await checks()).mine)).toHaveLength(0)
  await p.unroute('**/api/rec/*/check')
  await p.reload()
  await expect.poll(async () => Object.keys((await checks()).mine).length).toBe(1)
  await p.context().close()
})

test('when all of one app’s phrases are checked, the other app’s are a tap away', async ({ page, browser, ip }) => {
  const { link } = await makeLink(page, `All ${Date.now().toString(36)}`)
  const p = await openPhone(browser, ip)
  await p.route('**/content/deck*.json', async (route) => {
    const full = (await (await route.fetch()).json()) as typeof deck
    await route.fulfill({ json: route.request().url().includes('deck-en') ? full : { ...full, notes: [] } })
  })
  await p.route('**/api/rec/*/checks', (route) => route.fulfill({ json: { questions: [], mine: {}, checked: [] } satisfies CheckState }))
  await p.goto(`${link}?do=check`)
  await expect(p.getByRole('heading', { name: /That’s all of them!/ })).toBeVisible()
  await p.getByRole('radio', { name: /English/ }).click()
  await expect(p.getByText('Is the Khmer meaning right?')).toBeVisible()
  await p.context().close()
})
