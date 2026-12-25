import type { Browser, Page } from '@playwright/test'
import { buildCheckItems, type HelpPile } from '../../src/shared/checkQueue'
import type { AdminCheck } from '../../src/shared/checks'
import { deck, expect, ORIGIN, test } from './helpers'

// /help (decisions/0022): somebody who speaks Khmer comes from a post, in Facebook's browser on a small phone.

const ADMIN_LINK = '/api/admin-link/e2e-admin-link-token-0123456789abcdef' // playwright.config.ts ADMIN_TOKEN
const RIGHT = /Right$/
/** Ten for the test that taps every kind of answer, and only for it: it reads in /admin what was said about them. */
const plain = deck.notes.filter((n) => !n.adult && !n.reply && !n.lines && n.km.length < 30).slice(0, 10)
/** Some phrase everybody has in the same words. */
const phrase = deck.notes.find((n) => n.id === 'less-sugar') ?? deck.notes.find((n) => !n.adult && !n.reply && !n.lines)!

/** The texts this test brings itself; or the server's, all of them to be answered with Right, whatever our questions are now. */
async function givePile(p: Page, items?: HelpPile['items']) {
  await p.route('**/api/rec/*/pile?*', async (route) => {
    const res = await route.fetch()
    if (!res.ok()) return route.fulfill({ response: res })
    const full = (await res.json()) as HelpPile
    await route.fulfill({ json: { ...full, items: items ?? full.items.filter((i) => !plain.some((n) => n.id === i.noteId)).map((i) => ({ ...i, or: undefined })) } })
  })
}

async function openPhone(browser: Browser, ip: string) {
  const context = await browser.newContext({ baseURL: ORIGIN, serviceWorkers: 'block', viewport: { width: 360, height: 616 }, hasTouch: true, isMobile: true, extraHTTPHeaders: { 'x-forwarded-for': ip } })
  return context.newPage()
}
const token = (p: Page) => p.evaluate(() => localStorage.getItem('kd-help'))
const pile = async (p: Page, q = '') => (await (await p.request.get(`/api/rec/${await token(p)}/pile${q}`)).json()) as HelpPile
/** So many are answered: the top shows which one of the round is asked now. */
const count = (p: Page, n: number) => expect(p.getByRole('group', { name: `phrase ${(n % 10) + 1} of 10` })).toBeVisible()

test('ten phrases, a thank-you, a name if they like, and ten more; no deck is loaded for it', async ({ browser, ip }) => {
  const p = await openPhone(browser, ip)
  const loaded: string[] = []
  p.on('request', (r) => loaded.push(new URL(r.url()).pathname))
  await givePile(p)
  await p.goto('/help?fbclid=x')
  await expect(p.getByRole('heading', { name: /Do you speak Khmer/ })).toBeVisible()
  await expect(p.getByRole('button', { name: /Start$/ })).toBeInViewport()
  await expect(p.getByText(/Only someone who speaks Khmer can tell/)).toBeInViewport({ ratio: 1 }) // why, without scrolling
  expect(await token(p)).toBeNull() // looking makes no link
  await p.getByRole('button', { name: /Start$/ }).click()
  for (let i = 0; i < 10; i++) {
    await count(p, i)
    await expect(p.locator('header').getByRole('status')).toHaveText('') // only when answers can't be sent
    await p.getByRole('button', { name: RIGHT }).click()
  }
  await expect(p.getByText('Thank you so much!')).toBeVisible()
  await expect(p.locator('input, textarea')).toHaveCount(0)
  await p.getByRole('button', { name: /thank-you list/ }).click()
  await p.getByLabel(/thank-you list/).fill('Bopha')
  await p.getByRole('button', { name: /Send$/ }).click()
  await expect(p.getByText(/Your name will be on this page/)).toBeVisible()
  await p.getByRole('button', { name: /Ten more$/ }).click()
  await count(p, 10)
  await p.getByRole('button', { name: RIGHT }).click()
  await count(p, 11)
  await expect.poll(async () => Object.keys((await pile(p)).mine).length).toBe(11)
  expect(loaded.filter((u) => u.endsWith('.json'))).toEqual([])
  expect(loaded).not.toContain('/api/stats')

  // The phone's Back goes to the first screen; the next visit goes on, with the same link.
  await p.goBack()
  await expect(p.getByText('You’ve helped with 11 phrases. Thank you!')).toBeVisible()
  const mine = await token(p)
  await p.goto('/help')
  await p.getByRole('button', { name: /Go on$/ }).click()
  await count(p, 11)
  expect(await token(p)).toBe(mine)
})

test('ten answers with taps alone: which one they’d say, what isn’t right, and nothing to write', async ({ page, browser, ip }) => {
  const ways = Object.fromEntries(plain.map((n, i) => [n.id, [`ឃ្លា ${i} មួយទៀត`, `ឃ្លា ${i} ផ្សេង`]]))
  const questions = plain.filter((_, i) => i % 2 === 0).map((n) => ({ id: n.id, ask: `At home, ${n.id}`, askKm: 'អ្នកនៅផ្ទះ។', or: ways[n.id] }))
  const all = buildCheckItems('km', [{ notes: plain }], questions, false, ways)
  const items = plain.map((n) => all.find((i) => i.noteId === n.id)!)

  const p = await openPhone(browser, ip)
  await givePile(p, items)
  await p.goto('/help')
  await expect(p.getByText(/just tap\. No account/)).toBeInViewport()
  await p.getByRole('button', { name: /Start$/ }).click()
  const tap = async (name: string | RegExp) => {
    await p.getByRole('button', typeof name === 'string' ? { name, exact: true } : { name }).tap()
    await expect(p.locator('input, textarea')).toHaveCount(0)
  }
  // Five questions: nothing says which sentence is ours.
  const which = p.getByRole('heading', { name: /Which one do people say/ })
  const [q0, , q2, p3, , p5, q6, , , p9] = plain
  await expect(which).toContainText('អ្នកនៅផ្ទះ។')
  await tap(q0.km) // ours
  await expect(p.getByRole('heading', { name: /Do people say it like this/ })).toBeVisible()
  await tap(RIGHT)
  await tap(ways[q2.id][1]) // another one
  await tap(/Not quite$/)
  await tap(ways[p3.id][0]) // a ready-made other way
  await tap(/All are fine$/)
  await expect(p.getByText(p5.km, { exact: true })).toBeVisible()
  await tap(/Not quite$/)
  await tap(/Too formal, like in a book$/)
  // One step back shows it, and it can be another.
  await expect(which).toContainText(q6.id)
  await tap(/· Back$/)
  await expect(p.getByRole('button', { name: /Not quite$/ })).toHaveAttribute('aria-pressed', 'true')
  await tap(/Not quite$/)
  await expect(p.getByRole('button', { name: /Too formal/ })).toHaveAttribute('aria-pressed', 'true')
  await tap(/Not polite enough$/)
  await tap(/None of these$/)
  // They have just turned those down: still there to be read, not to be tapped.
  await expect(p.getByText(ways[q6.id][0], { exact: true })).toBeVisible()
  await expect(p.getByRole('button', { name: ways[q6.id][0], exact: true })).toHaveCount(0)
  await tap(/I’d say it another way$/)
  await tap(/· Back$/)
  await tap(/None of these$/)
  await expect(p.getByRole('button', { name: /another way$/ })).toHaveAttribute('aria-pressed', 'true')
  await tap(/another way$/)
  await tap(/Not sure$/)
  await tap(/Not sure$/)
  await expect(p.getByRole('button', { name: ways[p9.id][0], exact: true })).toHaveCount(0)
  await p.getByRole('button', { name: RIGHT }).tap()
  await expect(p.getByText('Thank you so much!')).toBeVisible()
  // "Not sure" is an answer too, and the last sentence they chose is named.
  await expect(p.getByText('Phrases you checked today: 10.')).toBeVisible()
  await expect(p.getByText(`“${ways[p3.id][0]}”`)).toBeVisible()
  await expect.poll(async () => Object.keys((await pile(p)).mine).length).toBe(10)

  await page.goto(ADMIN_LINK)
  const said = ((await (await page.request.get('/api/admin/checks')).json()) as AdminCheck[]).filter((c) => plain.some((n) => n.id === c.noteId) && (c.why || c.theirs?.startsWith('ឃ្លា') || c.noteId === q6.id))
  expect(said.map((c) => [c.noteId, c.why, c.theirs]).sort()).toEqual(
    [
      [q2.id, null, ways[q2.id][1]],
      [p3.id, null, ways[p3.id][0]],
      [p5.id, 'rude', null],
      [q6.id, null, null],
    ].sort(),
  )
  const row = page.getByRole('region', { name: /^Said differently/ }).getByRole('listitem', { name: q2.id, exact: true })
  await expect(row).toContainText(`We asked: At home, ${q2.id}1 would say:${ways[q2.id][1]}`)
})

test('ten in all, also for who was interrupted; and a double tap answers one', async ({ browser, ip }) => {
  const p = await openPhone(browser, ip)
  await givePile(p)
  await p.goto('/help')
  await p.getByRole('button', { name: /Start$/ }).click()
  await count(p, 0)
  await expect(p.getByRole('radio')).toHaveCount(0) // which language isn't a question here
  const right = p.getByRole('button', { name: RIGHT })
  await right.dblclick({ delay: 20 })
  await count(p, 1)
  for (let i = 2; i <= 4; i++) {
    await right.click()
    await count(p, i)
  }
  await p.reload()
  await count(p, 4)
  // The phone's Back leads from "Not quite" to the phrase, whether they have been there before or not.
  await p.getByRole('button', { name: /Not quite$/ }).click()
  await p.getByRole('button', { name: /· Back$/ }).click()
  await p.getByRole('button', { name: /Not quite$/ }).click()
  await expect(p.getByText('What’s wrong with it?')).toBeVisible()
  await p.goBack()
  await expect(right).toBeVisible()
  await p.getByRole('button', { name: /Not quite$/ }).click()
  await p.getByRole('button', { name: /Too formal/ }).click()
  await count(p, 5)
  await expect(right).toBeVisible()
  for (let i = 5; i < 10; i++) {
    await count(p, i)
    await expect(p.getByText('Thank you so much!')).toHaveCount(0)
    if (i < 9) await right.click()
    else await right.dblclick({ delay: 20 }) // where the second tap lands there's a way to the English phrases now
  }
  await expect(p.getByText('Thank you so much!')).toBeVisible()
  await p.waitForTimeout(500)
  await expect(p.getByText('Phrases you checked today: 10.')).toBeVisible()
  await p.goBack()
  await expect(p.getByRole('button', { name: /Go on$/ })).toBeVisible()
})

test('answers given without a connection arrive later', async ({ browser, ip }) => {
  const p = await openPhone(browser, ip)
  await givePile(p)
  await p.goto('/help')
  await p.getByRole('button', { name: /Start$/ }).click()
  await count(p, 0)
  await expect(p.getByRole('heading', { level: 1 })).toBeFocused() // read out from the first one on
  await p.context().setOffline(true)
  await p.getByRole('button', { name: RIGHT }).click()
  await count(p, 1)
  await expect(p.getByRole('status').getByText('នឹងផ្ញើពេលមានអ៊ីនធឺណិត')).toBeVisible()
  await p.context().setOffline(false)
  await expect.poll(async () => Object.keys((await pile(p)).mine).length, { timeout: 30_000 }).toBe(1)
})

test('“Ask a Khmer friend”: from a phrase to exactly that phrase', async ({ page, browser, ip }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: (d: ShareData) => Promise.resolve(void ((window as unknown as { sent: ShareData }).sent = d)) })
  })
  await page.goto(`/phrases/${phrase.id}`)
  await page.getByRole('button', { name: /Ask a Khmer friend/ }).click()
  const sent = await page.evaluate(() => (window as unknown as { sent: ShareData }).sent)
  expect(sent.url).toBe(`${ORIGIN}/help?p=${phrase.id}`)
  expect(sent.text).toContain(`«${phrase.km}»`) // so they can answer right in the chat

  const p = await openPhone(browser, ip)
  await givePile(p)
  await p.goto(sent.url!)
  await expect(p.getByRole('heading', { name: /asks about a phrase/ })).toBeVisible()
  await p.getByRole('button', { name: /See the phrase$/ }).click()
  await expect(p.getByText(phrase.km, { exact: true })).toBeVisible()
  await p.getByRole('button', { name: /Not quite$/ }).click()
  await p.getByRole('button', { name: /Write it yourself/ }).click()
  await p.getByLabel(/How would you say it/).fill('អញ្ចឹងវិញ')
  // The phone's Back leads one step back, and what was typed is still there.
  await p.goBack()
  await expect(p.getByRole('heading', { name: /How would you say it/ })).toBeVisible()
  await p.goBack()
  await expect(p.getByRole('button', { name: RIGHT })).toBeVisible()
  await p.getByRole('button', { name: /Not quite$/ }).click()
  await p.getByRole('button', { name: /Write it yourself/ }).click()
  await expect(p.getByLabel(/How would you say it/)).toHaveValue('អញ្ចឹងវិញ')
  await p.getByRole('button', { name: /Send$/ }).click()
  // In a man's words and a woman's, if they differ; then it's enough.
  const versions = (await pile(p, `?p=${phrase.id}`)).items.filter((i) => i.noteId === phrase.id).length
  for (let i = 1; i < versions; i++) {
    await expect(p.getByRole('group', { name: `phrase ${i + 1} of ${versions}` })).toBeVisible()
    await p.getByRole('button', { name: RIGHT }).click()
  }
  await expect(p.getByText('Thank you so much!')).toBeVisible()
  await expect(p.getByRole('button', { name: /Check ten more$/ })).toBeVisible()
  // The answer goes to whoever asked, as a message of its own: nobody else tells them.
  await p.evaluate(() => Object.defineProperty(navigator, 'share', { configurable: true, value: (d: ShareData) => Promise.resolve(void ((window as unknown as { sent: ShareData }).sent = d)) }))
  await expect(p.getByRole('button', { name: /Tell your friend$/ })).toBeInViewport({ ratio: 1 })
  await p.getByRole('button', { name: /Tell your friend$/ }).click()
  const answer = await p.evaluate(() => (window as unknown as { sent: ShareData }).sent)
  expect(answer.text).toContain('“អញ្ចឹងវិញ”')
  expect(answer.url).toBe(`${ORIGIN}/phrases/${phrase.id}`)
  // Over to English and back: it isn't asked again.
  await p.getByRole('button', { name: /Check English phrases$/ }).click()
  await expect(p.getByText('Is the Khmer meaning right?')).toBeVisible()
  await p.getByRole('button', { name: /Enough for today/ }).click()
  await p.getByRole('button', { name: /Check Khmer phrases$/ }).click()
  await expect(p.getByText('Do people say it like this?')).toBeVisible()
  await expect(p.getByText(phrase.km, { exact: true })).toHaveCount(0)
})

test('without a share sheet the message is copied along with the link', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined })
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (s: string) => Promise.resolve(void ((window as unknown as { copied: string }).copied = s)) } })
  })
  await page.goto(`/phrases/${phrase.id}`)
  await page.getByRole('button', { name: /Ask a Khmer friend/ }).click()
  await expect(page.getByText('Copied. Paste it into a chat')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toMatch(new RegExp(`^[\\u1780-\\u17ff].*\\n${ORIGIN}/help\\?p=${phrase.id}$`))
})

test('who stops before the first answer is thanked too, without a zero', async ({ browser, ip }) => {
  const p = await openPhone(browser, ip)
  await p.goto('/help')
  await p.getByRole('button', { name: /Start$/ }).click()
  await count(p, 0)
  await p.getByRole('button', { name: /Enough for today/ }).click()
  await expect(p.getByText('Thank you so much!')).toBeVisible()
  await expect(p.getByText(/^You can close this page/)).toBeVisible()
})

test('a link that is gone is made again, one that was switched off isn’t', async ({ page, browser, ip }) => {
  const p = await openPhone(browser, ip)
  await givePile(p)
  await p.addInitScript(() => localStorage.getItem('kd-help') ?? localStorage.setItem('kd-help', 'x'.repeat(32)))
  await p.goto('/help')
  await p.getByRole('button', { name: /Start$/ }).click()
  // Nobody notices: the same link once more, so that answers waiting on the phone still arrive.
  await count(p, 0)
  expect(await token(p)).toBe('x'.repeat(32))
  await p.getByRole('button', { name: RIGHT }).click()
  await expect.poll(async () => Object.keys((await pile(p)).mine).length).toBe(1)
  await p.request.post(`/api/rec/${await token(p)}/thanks`, { data: { name: `Off ${ip}` }, headers: { Origin: ORIGIN } })

  await page.goto(ADMIN_LINK)
  const helpers = page.getByRole('region', { name: 'Helpers on /help' })
  await helpers.getByRole('button', { name: 'Show', exact: true }).click()
  const row = helpers.getByRole('listitem', { name: `Off ${ip}` })
  await row.getByRole('button', { name: 'Switch off' }).click()
  await row.getByRole('button', { name: /Yes, drop/ }).click()
  await expect(row).toHaveCount(0)

  await p.goto('/help')
  await p.getByRole('button', { name: /Go on$/ }).click()
  await expect(p.getByRole('alert')).toContainText('This link was turned off')
})

test('the ways to it: Settings and About in both apps', async ({ page }) => {
  await page.goto('/about')
  await expect(page.getByRole('link', { name: /Check 10 phrases/ })).toHaveAttribute('href', '/help')
  await page.goto('/settings')
  await expect(page.getByRole('button', { name: /Ask a Khmer speaker to help/ })).toBeVisible()
  await page.goto(`${ORIGIN.replace('//', '//en.')}/settings`)
  await page.getByRole('link', { name: /ជួយពិនិត្យ 10 ឃ្លា/ }).click()
  await expect(page).toHaveURL(`${ORIGIN}/help?app=en`)
  await givePile(page)
  await page.getByRole('button', { name: /Start$/ }).click()
  await expect(page.getByText('Is the Khmer meaning right?')).toBeVisible()
})

test('the situation in Khmer, who answers what, who says it; and passing the page on', async ({ browser, ip }) => {
  const p = await openPhone(browser, ip)
  await p.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined })
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (s: string) => Promise.resolve(void ((window as unknown as { copied: string }).copied = s)) } })
  })
  const line = (km: string, en: string) => ({ km, en })
  await givePile(p, [
    { key: 'a#1', noteId: 'a', lines: [line('ដេកលក់ស្រួលទេ?', 'Did you sleep well?'), line('លក់ស្រួលណាស់', 'Very well')], ask: 'In the morning', askKm: 'ព្រឹកឡើង។', or: ['គេងលក់ស្រួលទេ?'] },
    { key: 'b#1', noteId: 'b', lines: [line('ទៅហើយហ្អេ?', 'Leaving?'), line('ទៅហើយ', 'Leaving')], ask: 'A friend gets up', askKm: 'មិត្តក្រោកឡើង។', or: ['ទៅហើយ!'] },
    { key: 'c#1', noteId: 'c', lines: [line('ប៉ុន្មាន?', 'How much?')], ctx: '🛒 you, at the market', ctxKm: 'អ្នកសួរអ្នកលក់', learner: 'woman', heard: true },
  ])
  await p.goto('/help')
  await p.getByText('What is Say Khmer?').click()
  await expect(p.getByText(/It’s free, with nothing to buy/)).toBeVisible()
  await p.getByRole('button', { name: /Start$/ }).click()
  await expect(p.getByRole('heading', { name: /គេឆ្លើយថា៖ លក់ស្រួលណាស់.*Which one do people say/ })).toBeVisible()
  await p.getByRole('button', { name: 'គេងលក់ស្រួលទេ?' }).click()
  await expect(p.getByRole('heading', { name: /A friend gets up/ })).toBeVisible()
  await expect(p.getByText(/They answer/)).toHaveCount(0) // one of the choices says the same
  await p.getByRole('button', { name: /Not sure$/ }).click()
  await expect(p.getByText('🛒 អ្នកសួរអ្នកលក់', { exact: true })).toBeVisible()
  await expect(p.getByText('you, at the market', { exact: true })).toBeVisible()
  await expect(p.getByText('Said to a woman')).toBeVisible()
  await p.getByRole('button', { name: /Enough for today/ }).click()
  await p.getByRole('button', { name: /Send to a friend$/ }).click()
  await expect(p.getByText('Copied. Paste it into a chat')).toBeVisible()
  expect(await p.evaluate(() => (window as unknown as { copied: string }).copied)).toMatch(new RegExp(`^[\\u1780-\\u17ff].*\\n${ORIGIN}/help$`))
})
