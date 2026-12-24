import { readFileSync } from 'node:fs'
import type { Locator, Page, Route } from '@playwright/test'
import type { Deck, Note } from '../../src/shared/content'
import { TOPICS_CAME } from '../../src/web/lib/soFar'
import { splitPacks, splitThemes } from '../../src/web/lib/topics'
import intro from '../../src/web/lib/i18n/intro'
import people from '../../src/web/lib/i18n/people'
import trust from '../../src/web/lib/i18n/trust'
import { copyPasskeys, deckEn, expect, firstCards, newDevice, ORIGIN, pastTopics, seedAnswers, serverSettings, SHOW, signUp, start, storedEvents, test, toLevel } from './helpers'

// Who's learning (decisions/0016) and what for (0017): the first run's two questions, the same in
// Settings, the card for people from before, and what changes with the answers. Phone size.
test.use({ viewport: { width: 360, height: 616 }, isMobile: true, hasTouch: true })

/** So many days ago there were no topics yet: what was answered then says which ones he was in. */
const beforeTopics = () => Math.max(3, Math.ceil((Date.now() - TOPICS_CAME) / 86_400_000) + 2)

/** The settings of someone from before: a number of new phrases, no minutes, never asked for topics. */
const settingsFromBefore = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('khmer-daily')
        open.onsuccess = () => {
          const tx = open.result.transaction('settings', 'readwrite')
          tx.objectStore('settings').put({ value: { newPerDay: 5 }, updatedAt: 1000, dirty: false }, 'current')
          tx.oncomplete = () => (open.result.close(), resolve())
        }
      }),
  )

const read = (file: string) => JSON.parse(readFileSync(new URL(`../../content/${file}`, import.meta.url), 'utf8')) as Deck

/** Whether or not the built deck has topics yet: these, by theme. */
const TOPICS = [
  { id: 'partner', emoji: '❤️', title: 'Love & dating', blurb: 'Sweet talk, texting, arguments', themes: ['love', 'bedroom'], packs: ['sweet-texts', 'date-night'] },
  { id: 'kids', emoji: '🧒', title: 'Kids', blurb: 'Yours and the neighbors’', themes: ['kids'], packs: [] },
  { id: 'night', emoji: '🍻', title: 'Bars & nights out', blurb: 'Toasts, one more round', themes: ['bar', 'drinking'], packs: ['bar-night'] },
]
const withTopics = (deck: Deck): Deck => ({
  ...deck,
  version: `${deck.version}-topics`,
  topics: TOPICS.map(({ id, emoji, title, blurb }) => ({ id, emoji, title, blurb })),
  notes: deck.notes.map(({ topic: _, ...n }) => ({ ...n, topic: TOPICS.find((t) => t.themes.includes(n.theme))?.id }) as Note),
  packs: deck.packs?.map(({ topic: _, ...p }) => ({ ...p, topic: TOPICS.find((t) => t.packs.includes(p.id))?.id })),
})
const man = withTopics(read('deck.json'))
/** Said by him in his deck, only heard in hers, and the other way round. */
const plain = (n: Note) => !n.adult && !n.lines && !n.practice && n.theme === 'love'
const onlyHis = man.notes.find((n) => n.dir === 'S' && plain(n))!
const onlyHers = man.notes.find((n) => n.dir === 'L' && plain(n))!
const woman: Deck = {
  ...withTopics(read('deck-woman.json')),
  notes: withTopics(read('deck-woman.json')).notes.map((n) =>
    n.id === onlyHis.id ? { ...n, dir: 'L', sayAudio: undefined, sayAudioSlow: undefined } : n.id === onlyHers.id ? { ...n, dir: 'S', sayAudio: n.audio, sayAudioSlow: n.audioSlow } : n,
  ),
}
const both = man.notes.find((n) => n.dir === 'LS' && !n.topic && !n.adult && !n.lines && n.id !== 'hello')!

async function serve(page: Page) {
  await page.route('**/content/deck.json', (r) => r.fulfill({ json: man }))
  await page.route('**/content/deck-woman.json', (r) => r.fulfill({ json: woman }))
}
const settings = (page: Page) =>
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
const run = (page: Page) => page.getByRole('dialog', { name: 'Getting started' })
const sheet = (page: Page) => page.getByRole('dialog', { name: 'What do you need Khmer for?' })
const study = (page: Page) => page.getByRole('region', { name: 'Study' })
const go = (page: Page, tab: string) => page.getByRole('link', { name: tab, exact: true }).click()

test('first run: jaa and two topics, and the first phrase is hers', async ({ page }) => {
  await serve(page)
  await start(page, { keepIntro: true })
  const jaa = page.waitForRequest((r) => r.url().endsWith(`/content/audio/${man.lexicon['ចាស'].audio}`))
  await run(page).getByRole('button', { name: /^jaa/ }).click()
  await jaa

  // On by itself; back again, it's still picked, and changes with a tap.
  const level = run(page).getByRole('heading', { name: 'How much Khmer can you speak?' })
  await expect(level).toBeVisible()
  await run(page).getByRole('button', { name: 'Back' }).click()
  await expect(run(page).getByRole('button', { name: /^jaa/ })).toHaveAttribute('aria-pressed', 'true')
  await run(page).getByRole('button', { name: /^jaa/ }).click()
  await expect(level).toBeVisible()
  await run(page).getByRole('button', { name: 'Next' }).click()

  await expect(run(page).getByRole('heading', { name: 'What do you need Khmer for?' })).toBeVisible()
  await expect(run(page).getByRole('button', { name: 'Just everyday life' })).toBeVisible()
  await run(page).getByRole('button', { name: /Bars & nights out/ }).click()
  await run(page).getByRole('button', { name: /Kids/ }).click()
  await run(page).getByRole('button', { name: /Bars & nights out/ }).click()

  // The first phrase, from her deck: said in a woman's voice.
  const first = [...woman.notes].sort((a, b) => a.pos - b.pos).find((n) => n.dir === 'LS')!
  const heard = page.waitForRequest((r) => r.url().endsWith(`/content/audio/${first.audio}`))
  await run(page).getByRole('button', { name: 'Next' }).click()
  await heard
  expect(await settings(page)).toMatchObject({ learner: 'woman', topics: ['kids'] })
  await expect(run(page).getByRole('img', { name: 'Step 4 of 5' })).toBeVisible()
  await run(page).getByRole('button', { name: 'Skip' }).click()

  // New here: nothing to say about topics on Today.
  await expect(run(page)).toBeHidden()
  await seedAnswers(page, ['hello:listen'])
  await expect(page.getByRole('button', { name: 'Pick what fits' })).toHaveCount(0)
})

test('first run: the topics are all in sight above the button, and stay ticked on the way back', async ({ page }) => {
  await start(page, { keepIntro: true }) // the real deck, with all its topics
  await toLevel(page)
  await run(page).getByRole('button', { name: 'Next' }).click()
  const tiles = run(page).getByRole('listitem').getByRole('button')
  await expect(tiles).toHaveCount(read('deck.json').topics!.length)
  await expect(tiles.last()).toBeInViewport({ ratio: 1 })
  await expect(run(page).getByRole('button', { name: 'Just everyday life' })).toBeInViewport({ ratio: 1 })
  expect(await run(page).getByRole('main').evaluate((m) => m.scrollHeight - m.clientHeight)).toBe(0)

  await tiles.nth(1).click()
  await tiles.last().click()
  await run(page).getByRole('button', { name: 'Back' }).click()
  await run(page).getByRole('button', { name: 'Next' }).click()
  await expect(tiles.nth(1)).toHaveAttribute('aria-pressed', 'true')
  await expect(tiles.last()).toHaveAttribute('aria-pressed', 'true')
  await expect(tiles.first()).toHaveAttribute('aria-pressed', 'false')
})

test('the level step with big phone text: both buttons whole, one above the other', async ({ page }) => {
  await serve(page)
  await start(page, { keepIntro: true })
  await toLevel(page)
  await run(page).getByRole('radio', { name: /I know the basics/ }).click()
  const check = run(page).getByRole('button', { name: /^Quick check/ })
  const next = run(page).getByRole('button', { name: 'Next' })
  const places = async () => (await Promise.all([check.boundingBox(), next.boundingBox()])).map((b) => b!)
  const [a, b] = await places()
  expect(a.y).toBe(b.y) // side by side at the normal size
  // What Android's text size does in a web view.
  await run(page).evaluate((el) => {
    const all = [...el.querySelectorAll<HTMLElement>('*')]
    const sizes = all.map((e) => parseFloat(getComputedStyle(e).fontSize))
    all.forEach((e, i) => (e.style.fontSize = `${sizes[i] * 1.5}px`))
  })
  const [c, d] = await places()
  expect(d.y).toBeGreaterThan(c.y)
  for (const box of [c, d]) {
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(360)
  }
  await next.click()
  await pastTopics(page)
})

test('jaa without a connection: her phrases come once there is one', async ({ page, context }) => {
  await serve(page)
  await start(page)
  await go(page, 'Settings')
  await context.setOffline(true)
  // A route answers without a connection too, so this one has to fail by itself.
  const noSignal = (r: Route) => r.abort()
  await page.route('**/content/deck-woman.json', noSignal)
  const failed = page.waitForEvent('requestfailed')
  await study(page).getByRole('radio', { name: 'jaa' }).click()
  await failed
  await page.unroute('**/content/deck-woman.json', noSignal)
  await expect(study(page).getByRole('radio', { name: 'jaa' })).toHaveAttribute('aria-checked', 'true')
  await expect(study(page).getByRole('switch').first()).toBeVisible() // still working, with his deck
  const hers = page.waitForResponse((r) => r.url().endsWith('/content/deck-woman.json'))
  await context.setOffline(false)
  await hers
  await go(page, 'Phrases')
  await page.goto(`/phrases/${both.id}`)
  await expect(page.getByRole('radiogroup').getByRole('radio', { name: 'Her' })).toHaveAttribute('aria-checked', 'true')
})

test('first run: Skip means everyday life', async ({ page }) => {
  await serve(page)
  await start(page)
  await expect.poll(async () => (await settings(page)).topics).toEqual([])
  expect((await settings(page)).learner).toBeUndefined()
})

test('someone from before: nothing moves until he picks; the card on Today comes once', async ({ page }) => {
  await serve(page)
  await start(page)
  // As the app before topics left it.
  await settingsFromBefore(page)
  await seedAnswers(page, ['hello:listen', 'thanks:listen'], beforeTopics())
  const card = page.getByRole('region', { name: 'New: phrases for your life here' })
  await expect(card).toBeVisible()
  // Before the set it suggests, not under it.
  const set = page.locator('a[href^="/packs/"]').first()
  if (await set.isVisible()) expect((await card.boundingBox())!.y).toBeLessThan((await set.boundingBox())!.y)
  expect((await settings(page)).topics).toBeUndefined()
  await go(page, 'Phrases')
  await expect(page.getByRole('heading', { name: 'Topics' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'More topics' })).toHaveCount(0)
  await go(page, 'Settings')
  await expect(study(page).getByRole('button', { name: /What you need Khmer for/ })).toContainText('Not picked yet')

  // The sheet: only looking (or changing his mind) changes nothing.
  await go(page, 'Today')
  await card.getByRole('button', { name: 'Pick what fits' }).click()
  await sheet(page).getByRole('button', { name: /Kids/ }).click()
  await sheet(page).getByRole('button', { name: /Kids/ }).click()
  await sheet(page).getByRole('button', { name: 'Close' }).click()
  await expect(card).toBeVisible()
  expect((await settings(page)).topics).toBeUndefined()

  await card.getByRole('button', { name: 'Pick what fits' }).click()
  await expect(sheet(page).getByRole('button', { name: /Kids/ })).toHaveAttribute('aria-pressed', 'false')
  await sheet(page).getByRole('button', { name: /Kids/ }).click()
  await sheet(page).getByRole('button', { name: 'Save' }).click()
  await expect(card).toHaveCount(0)
  expect(await settings(page)).toMatchObject({ topics: ['kids'], newPerDay: 5 })
  expect(await storedEvents(page)).toHaveLength(2)

  // Closed without Save after a change: that counts too, as in the level sheet beside it.
  await go(page, 'Settings')
  await study(page).getByRole('button', { name: /What you need Khmer for/ }).click()
  await sheet(page).getByRole('button', { name: /Kids/ }).click()
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toHaveCount(0)
  await expect.poll(async () => (await settings(page)).topics).toEqual([])
})

test('someone from before: the card is there on the first visit too, when Today begins with the phrases kept on the phone', async ({ page }) => {
  let release = () => {}
  await page.route('**/content/deck.json', (r) => r.fulfill({ json: { ...man, version: 'before-topics', topics: undefined } }))
  await start(page)
  await settingsFromBefore(page)
  await seedAnswers(page, firstCards(60), beforeTopics())
  const card = page.getByRole('region', { name: 'New: phrases for your life here' })
  const backUp = page.getByText(/^Your \d+ phrases are only on this device\./)
  await expect(backUp).toBeVisible()
  await expect(card).toHaveCount(0)

  // The release: its phrases take a moment longer than the ones he has here.
  const out = new Promise<void>((resolve) => (release = resolve))
  await page.unroute('**/content/deck.json')
  await page.route('**/content/deck.json', async (r) => (await out, r.fulfill({ json: man })))
  await page.reload()
  await expect(backUp).toBeVisible()
  release()
  await expect(card).toBeVisible()
  await expect(backUp).toHaveCount(0)
  // Waved away, nothing comes up under his finger.
  await card.getByRole('button', { name: 'No thanks' }).click()
  await expect(card).toHaveCount(0)
  await expect(backUp).toHaveCount(0)
})

test('the card on Today can be waved away, for good', async ({ page }) => {
  await serve(page)
  await start(page)
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('khmer-daily')
        open.onsuccess = () => {
          const tx = open.result.transaction('settings', 'readwrite')
          tx.objectStore('settings').clear()
          tx.oncomplete = () => (open.result.close(), resolve())
        }
      }),
  )
  await seedAnswers(page, ['hello:listen'], beforeTopics())
  const card = page.getByRole('region', { name: 'New: phrases for your life here' })
  await card.getByRole('button', { name: 'No thanks' }).click()
  await expect(card).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('region', { name: 'Today’s session' })).toBeVisible()
  await expect(card).toHaveCount(0)
  expect((await settings(page)).topics).toBeUndefined()
})

test('someone who began after the topics came, past the first run, isn’t told what has changed', async ({ page }) => {
  await serve(page)
  await start(page, { keepIntro: true })
  await seedAnswers(page, ['hello:listen'], 0)
  await expect(page.getByRole('region', { name: 'Today’s session' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'How it works' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'New: phrases for your life here' })).toHaveCount(0)
})

test('after three days the topics card no longer keeps the reminder to back up from him', async ({ page }) => {
  await start(page)
  await settingsFromBefore(page)
  await seedAnswers(page, firstCards(60), beforeTopics())
  const card = page.getByRole('region', { name: 'New: phrases for your life here' })
  const backUp = page.getByText(/^Your \d+ phrases are only on this device\./)
  await expect(card).toBeVisible()
  await expect(backUp).toHaveCount(0)
  await page.evaluate(() => localStorage.setItem('kd-topics-since', String(Date.now() - 4 * 86_400_000)))
  await page.reload()
  await expect(backUp).toBeVisible()
  await expect(card).toHaveCount(0)
})

test('one tip at a time: topics, then the Home Screen, then the backup, each on another visit', async ({ page }) => {
  await page.addInitScript(() => {
    // An iPhone's Safari, as far as the tips can tell.
    Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1' })
    if (!('serviceWorker' in navigator)) Object.defineProperty(navigator, 'serviceWorker', { value: {} })
  })
  await serve(page)
  await start(page)
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('khmer-daily')
        open.onsuccess = () => {
          const tx = open.result.transaction('settings', 'readwrite')
          tx.objectStore('settings').clear()
          tx.oncomplete = () => (open.result.close(), resolve())
        }
      }),
  )
  await seedAnswers(page, firstCards(60), beforeTopics())
  const topics = page.getByRole('region', { name: 'New: phrases for your life here' })
  const install = page.getByRole('region', { name: 'Put it on your Home Screen' })
  const backUp = page.getByText(/Safari may delete your \d+ phrases\./)
  const session = page.getByRole('region', { name: 'Today’s session' })
  /** Only this one, and once it's waved away nothing comes up in its place. */
  const only = async (tip: Locator, away: Locator) => {
    await expect(tip).toBeVisible()
    expect(await Promise.all([topics, install, backUp].map((t) => t.count()))).toEqual([topics, install, backUp].map((t) => (t === tip ? 1 : 0)))
    await away.click()
    await expect(tip).toHaveCount(0)
    expect(await Promise.all([topics, install, backUp].map((t) => t.count()))).toEqual([0, 0, 0])
    await go(page, 'Stats')
    await go(page, 'Today')
    await expect(session).toBeVisible()
  }
  await only(topics, topics.getByRole('button', { name: 'No thanks' }))
  await only(install, install.getByRole('button', { name: 'Not now' }))
  await only(backUp, page.getByRole('button', { name: 'Not now' }))
  expect(await Promise.all([topics, install, backUp].map((t) => t.count()))).toEqual([0, 0, 0])
})

test('phrasebook and Heading out: his topics with everyone’s, the others one tap away, and search finds them all', async ({ page }) => {
  await serve(page)
  await start(page, { keepIntro: true })
  await toLevel(page)
  await run(page).getByRole('button', { name: 'Next' }).click()
  await run(page).getByRole('button', { name: /Kids/ }).click()
  await run(page).getByRole('button', { name: 'Next' }).click()
  await run(page).getByRole('button', { name: 'Skip' }).click()
  await expect(run(page)).toBeHidden()

  const themes = splitThemes(man, ['kids'])
  expect(themes.more.map((t) => t.id)).toEqual(expect.arrayContaining(['love', 'bar', 'drinking']))
  const love = page.getByRole('link', { name: new RegExp(`^${man.themes.find((t) => t.id === 'love')!.label}`) })
  await go(page, 'Phrases')
  await expect(page.getByRole('link', { name: /^Kids/ })).toBeVisible()
  await expect(love).toHaveCount(0)
  const more = page.getByRole('button', { name: 'More topics' })
  await expect(more).toHaveAttribute('aria-expanded', 'false')
  await more.click()
  await love.click()
  await expect(page).toHaveURL(/theme=love$/)
  // Back: still open, at the same place.
  await page.goBack()
  await expect(more).toHaveAttribute('aria-expanded', 'true')
  await expect(love).toBeInViewport()

  // Search doesn't care.
  await page.getByRole('searchbox').click()
  await page.getByRole('searchbox').fill(onlyHis.en)
  await expect(page.getByRole('link', { name: new RegExp(onlyHis.r.replace(/[?.!]/g, '.')) }).first()).toBeVisible()

  await page.goto('/packs')
  const sets = splitPacks(man, ['kids'])
  await expect(page.getByRole('link', { name: new RegExp(`^${sets.mine[0].title}`) })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Sweet texts/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'More topics' }).click()
  await page.getByRole('link', { name: /^Sweet texts/ }).click()
  await expect(page).toHaveURL(/\/packs\/sweet-texts$/)
})

test('from baat to jaa and back: what he learned is all there, in every number', async ({ page }) => {
  await serve(page)
  await start(page)
  // Learned over the last days: a phrase in both decks, and one card that only his has.
  const cards = [`${both.id}:listen`, `${both.id}:say`, `${onlyHis.id}:say`]
  for (const daysAgo of [9, 8, 4, 3]) await seedAnswers(page, cards, daysAgo)
  const events = await storedEvents(page)
  expect(events).toHaveLength(12)

  const numbers = async () => {
    await go(page, 'Stats')
    await expect(page.getByRole('heading', { level: 1, name: 'Stats' })).toBeVisible()
    const stats = await page.getByRole('main').innerText()
    await go(page, 'Today')
    await expect(page.getByRole('region', { name: 'Today’s session' })).toBeVisible()
    return [stats, await page.getByRole('main').innerText()]
  }
  const before = await numbers()
  const yes = study(page).getByRole('radiogroup', { name: 'Your yes' })
  const turn = async (to: 'baat' | 'jaa') => {
    await go(page, 'Settings')
    const deck = page.waitForResponse((r) => r.url().endsWith(to === 'jaa' ? '/content/deck-woman.json' : '/content/deck.json'))
    await yes.getByRole('radio', { name: to }).click()
    await deck
    await expect(yes.getByRole('radio', { name: to })).toHaveAttribute('aria-checked', 'true')
  }

  await turn('jaa')
  await numbers()
  // Known here, known there: her page of it plays a woman first, and it isn't new.
  await page.goto(`/phrases/${both.id}`)
  await expect(page.getByRole('radiogroup').getByRole('radio', { name: 'Her' })).toHaveAttribute('aria-checked', 'true')
  await go(page, 'Phrases')
  await page.goto('/phrases?show=known')
  await expect(page.locator(`[data-note-id="${both.id}"]`)).toHaveCount(1)
  // The card only his deck has is out of sight, and no harm done: studying works.
  await go(page, 'Today')
  await page.getByRole('region', { name: 'Today’s session' }).getByRole('button', { name: /^(Start|Continue)$/ }).click()
  await expect(page.getByRole('button', { name: /^(Next|Show (?:the meaning|the Khmer|one answer))/ })).toBeVisible()
  await page.goto('/')

  await turn('baat')
  expect(await numbers()).toEqual(before)
  expect(await storedEvents(page)).toEqual(events)
})

test('jaa and the topics come along to the next phone', async ({ page, browser, ip }) => {
  await serve(page)
  const passkey = await signUp(page)
  await go(page, 'Settings')
  await study(page).getByRole('radio', { name: 'jaa' }).click()
  await study(page).getByRole('button', { name: /What you need Khmer for/ }).click()
  await sheet(page).getByRole('button', { name: /Kids/ }).click()
  await sheet(page).getByRole('button', { name: 'Save' }).click()
  await expect.poll(async () => (await serverSettings(page.context()))?.value, { timeout: 15_000 }).toMatchObject({ learner: 'woman', topics: ['kids'] })

  const phone = await newDevice(browser, ip)
  await serve(phone.page)
  await copyPasskeys(passkey, phone.auth)
  await start(phone.page, { keepIntro: true })
  await toLevel(phone.page) // tapped through before signing in
  await run(phone.page).getByRole('button', { name: /Sign in$/ }).click()
  await phone.page.getByRole('dialog', { name: 'Sign in' }).getByRole('button', { name: 'Fingerprint, face or PIN' }).click()
  await expect(run(phone.page)).toBeHidden()
  await go(phone.page, 'Settings')
  await expect(study(phone.page).getByRole('radio', { name: 'jaa' })).toHaveAttribute('aria-checked', 'true')
  await expect(study(phone.page).getByRole('button', { name: /What you need Khmer for/ })).toContainText('Kids')
  await phone.context.close()
})

test('English Daily: no baat or jaa, but what he needs English for, from its own deck', async ({ page }) => {
  test.skip(!deckEn.topics?.length, 'the built deck has no topics yet')
  await page.goto(`${ORIGIN.replace('//', '//en.')}/`)
  const first = page.getByRole('dialog', { name: intro.km.first.label })
  await expect(first.getByRole('heading', { name: intro.km.first.level })).toBeVisible()
  await expect(first.getByText(people.km.free)).toBeVisible() // the very first screen, so it says what this is
  await first.getByRole('button', { name: intro.km.next }).click()
  await expect(first.getByRole('heading', { name: people.km.topics.title })).toBeVisible()
  await first.getByRole('button', { name: deckEn.topics![0].title }).click()
  await first.getByRole('button', { name: intro.km.next }).click()
  await expect(first.getByRole('heading', { name: intro.km.first.hear })).toBeVisible()
  expect((await settings(page)).topics).toEqual([deckEn.topics![0].id])
})

test('first run on a full phone: it says that jaa wasn’t kept, the line can be closed, and next time it asks again', async ({ page }) => {
  await serve(page)
  await start(page, { keepIntro: true })
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name !== 'deck') throw new DOMException('full', 'QuotaExceededError')
      return put.apply(this, args)
    }
  })
  await run(page).getByRole('button', { name: /^jaa/ }).click()
  const line = page.getByRole('alert').filter({ hasText: trust.en.settingNotSaved })
  await line.getByRole('button', { name: 'Close' }).click()
  await expect(line).toHaveCount(0)
  // Away and back: the settings on the phone, still without her jaa, don't replace it. The closed line stays closed.
  const kept = await settings(page)
  expect(kept.minutesPerDay).toBeDefined()
  expect(kept.learner).toBeUndefined()
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(line).toHaveCount(0)
  // For now it counts all the same.
  await expect(run(page).getByRole('heading', { name: 'How much Khmer can you speak?' })).toBeVisible()
  await run(page).getByRole('button', { name: 'Next' }).click()
  await pastTopics(page)
  for (let i = 0; i < 2; i++) {
    await run(page).getByRole('button', { name: new RegExp(`^${SHOW}`) }).click()
    await run(page).getByRole('button', { name: /^Got it/ }).click()
  }
  await expect(run(page)).toHaveCount(0)
  // The answers matter more, and their line is in sight: nothing on top of it.
  await expect(page.getByRole('alert').filter({ hasText: trust.en.unsaved })).toBeVisible()
  await expect(line).toHaveCount(0)
  // Settings hasn't got that line: there this one says it.
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(line).toBeVisible()
  await expect(study(page).getByRole('radio', { name: 'jaa' })).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('link', { name: 'Today', exact: true }).click()
  await expect(line).toHaveCount(0)
  // Nothing of it was kept, so the next start is a first one.
  await page.reload()
  await expect(run(page).getByRole('button', { name: /^jaa/ })).toBeVisible()
})

test('a first run that breaks leaves the calm screen, not a dead one', async ({ page }) => {
  let bad = true
  await page.route('**/content/deck.json', (r) => r.fulfill({ json: bad ? { ...man, version: 'e2e-broken', lexicon: undefined } : man }))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: trust.en.broken.title })).toBeVisible()
  await expect(run(page)).toHaveCount(0)
  bad = false
  await page.getByRole('button', { name: trust.en.broken.reload }).click()
  await expect(run(page).getByRole('button', { name: /^jaa/ })).toBeVisible()
})
