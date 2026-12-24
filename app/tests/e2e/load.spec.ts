import type { Page } from '@playwright/test'
import common from '../../src/web/lib/i18n/common'
import load from '../../src/web/lib/i18n/load'
import offline from '../../src/web/lib/i18n/offline'
import { deck, dismissIntro, expect, firstCards, gotIt, ORIGIN, pastTopics, seedAnswers, SHOW, start, test, toLevel } from './helpers'

// A slow line and a phone that is full: what is loaded when, and what is kept.
test.use({ viewport: { width: 360, height: 616 } })
const EN = ORIGIN.replace('//', '//en.')

/** Every file under /content/ the page asks for, in order, and what came back. */
function contentFiles(page: Page) {
  const asked: { file: string; have?: string; status?: number }[] = []
  page.on('request', (r) => {
    const file = r.url().match(/\/content\/(.+)$/)?.[1]
    if (!file) return
    const one: (typeof asked)[number] = { file, have: r.headers()['if-none-match'] }
    asked.push(one)
    void r.response().then((res) => void (one.status = res?.status()), () => {})
  })
  return asked
}

/** How many clips are saved on this phone. */
const saved = (page: Page) => page.evaluate(async () => (await (await caches.open('kd-audio')).keys()).length)

/** How many files of phrases and drawings the phone has kept. */
const kept = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const open = indexedDB.open('khmer-daily')
        open.onupgradeneeded = () => open.transaction?.abort() // looked before the app has made it: leave that to the app
        open.onerror = () => resolve(0)
        open.onsuccess = () => {
          const db = open.result
          const q = db.transaction('deck').objectStore('deck').count()
          q.onsuccess = () => (db.close(), resolve(q.result))
        }
      }),
  )

test('a new person’s first phrase is heard before the drawings are asked for', async ({ page }) => {
  const asked = contentFiles(page)
  const art = () => asked.findIndex((a) => a.file.startsWith('art'))
  await page.goto('/')
  await page.waitForLoadState('networkidle') // the phrases are here, so he hears his baat
  await toLevel(page)
  await expect.poll(() => asked.some((a) => a.file.endsWith('.mp3'))).toBe(true) // the baat he tapped
  await page.getByRole('dialog').getByRole('button', { name: 'Next' }).click()
  await page.waitForTimeout(500)
  expect(art()).toBe(-1)
  await pastTopics(page)
  await expect.poll(art).toBeGreaterThan(0)
  // The clip he hears came first, and the answer has its drawing.
  expect(asked.slice(0, art()).filter((a) => a.file.endsWith('.mp3')).length).toBeGreaterThan(1)
  await page.getByRole('button', { name: /^Show the meaning/ }).click()
  await expect(page.getByRole('dialog').locator('[data-art]:visible')).toHaveCount(1)
})

test('jaa while the man’s phrases are still coming: only hers are finished', async ({ page }) => {
  let stopped = false
  await page.route('**/content/deck.json', () => {}) // never done
  page.on('requestfailed', (r) => void (stopped ||= r.url().endsWith('/deck.json')))
  const asked = contentFiles(page)
  await page.goto('/')
  await toLevel(page, 'jaa')
  await expect.poll(() => stopped).toBe(true)
  await page.getByRole('dialog').getByRole('button', { name: 'Next' }).click()
  await pastTopics(page)
  expect(asked.filter((a) => a.file.startsWith('deck')).map((a) => a.file)).toEqual(['deck.json', 'deck-woman.json'])
})

test('jaa when the man’s phrases are here already: her first phrase waits for hers', async ({ page }) => {
  const at: string[] = []
  await page.route('**/content/deck-woman.json', async (r) => {
    await new Promise((done) => setTimeout(done, 8000))
    at.push('hers')
    await r.continue()
  })
  page.on('request', (r) => void (r.url().endsWith('.mp3') && at.push('sound')))
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  await toLevel(page, 'jaa')
  await expect.poll(() => at.length).toBeGreaterThan(0) // the jaa he tapped
  at.length = 0
  await page.getByRole('dialog').getByRole('button', { name: 'Next' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Just everyday life' }).click()
  await expect.poll(() => at, { timeout: 15_000 }).toContain('sound')
  expect(at[0]).toBe('hers')
})

test('jaa, and her phrases can’t be loaded: her first phrase comes at once with what’s here', async ({ page }) => {
  await page.route('**/content/deck-woman.json', (r) => r.abort())
  await page.goto('/')
  await expect.poll(() => kept(page)).toBe(1) // what's here: the first phrases, before she says who she is
  await toLevel(page, 'jaa')
  await page.getByRole('dialog').getByRole('button', { name: 'Next' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Just everyday life' }).click()
  // Not after the 12 seconds a slow connection gets.
  await expect(page.getByRole('dialog').getByRole('button', { name: new RegExp(`^(Next|${SHOW})`) })).toBeVisible({ timeout: 6000 })
})

test('Skip: the drawings come then', async ({ page }) => {
  const asked = contentFiles(page)
  await page.goto('/')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.waitForTimeout(500)
  expect(asked.some((a) => a.file.startsWith('art'))).toBe(false)
  await dismissIntro(page)
  await expect.poll(() => asked.some((a) => a.file.startsWith('art'))).toBe(true)
})

test('the second open: nothing has changed, so nothing is downloaded again', async ({ page }) => {
  await start(page)
  await expect.poll(() => kept(page)).toBe(2) // the phrases and the drawings
  const asked = contentFiles(page)
  for (let i = 0; i < 2; i++) await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hello')
  const big = () => asked.filter((a) => a.file.endsWith('.json'))
  await expect.poll(() => big().filter((a) => a.status).length).toBeGreaterThanOrEqual(2)
  expect(big().every((a) => /^"[0-9a-f]{20}"$/.test(a.have ?? ''))).toBe(true)
  expect(big().filter((a) => a.status && a.status !== 304)).toEqual([])
})

test.describe('with the service worker', () => {
  test.use({ serviceWorkers: 'allow' })

  test('open at home, study on the bus: today’s cards have their sound', async ({ page, context }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { heard: string[] }
      w.heard = []
      const play = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function () {
        this.addEventListener('playing', () => w.heard.push(this.src), { once: true })
        return play.call(this)
      }
    })
    await start(page)
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload()
    const firstDay = page.getByRole('region', { name: 'Your first session' })
    const newToday = async () => Number((await firstDay.innerText()).match(/(\d+)\s+new/)?.[1])
    const few = await newToday()
    await expect.poll(() => saved(page), { timeout: 20_000 }).toBeGreaterThanOrEqual(few)
    // He has more time today: the sounds of the added cards too.
    await page.getByRole('radio', { name: '20' }).click()
    await expect.poll(newToday).toBeGreaterThan(few)
    const today = await newToday()
    await expect.poll(() => saved(page), { timeout: 20_000 }).toBeGreaterThanOrEqual(today)
    await context.setOffline(true)
    await page.getByRole('button', { name: 'Let’s go' }).click()
    const heard = () => page.evaluate(() => new Set((window as unknown as { heard: string[] }).heard).size)
    for (let i = 0; i < 6; i++) {
      await gotIt(page)
      await expect(page.locator('[data-sound-trouble]')).toHaveCount(0)
    }
    expect(await heard()).toBeGreaterThanOrEqual(6)
    // Only what plays by itself, not the slow ones too.
    const names = await page.evaluate(async () => (await (await caches.open('kd-audio')).keys()).map((r) => r.url.split('/').pop()))
    expect(names).toContain(deck.notes[today - 1].audio)
    expect(names).not.toContain(deck.notes[today - 1].audioSlow)
  })
})

test('not with the data saver on', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }))
  await start(page)
  await page.waitForTimeout(4500)
  expect(await saved(page)).toBe(0)
})

test.describe('downloading the sounds', () => {
  test.describe.configure({ timeout: 180_000 })
  const t = offline.en
  const button = (page: Page, set: 'soon' | 'topics' | 'all', name = t) => page.getByRole('button', { name: `${name.download}: ${name[set]}`, exact: true })
  const region = (page: Page) => page.getByRole('region', { name: t.title })
  const toSettings = (page: Page) => page.getByRole('link', { name: common.en.nav.settings, exact: true }).click()

  test('the small one is a tap; everything says its size and asks; what’s here counts for both', async ({ page }) => {
    await page.route('**/content/audio/*', (r) => r.fulfill({ body: 'mp3', contentType: 'audio/mpeg' }))
    await start(page)
    await toSettings(page)
    // No topics picked: no row for them.
    await expect(button(page, 'soon')).toBeEnabled()
    await expect(button(page, 'topics')).toHaveCount(0)
    const mb = async () => Number((await region(page).innerText()).match(/About (\d+)[^\d]*$/)?.[1])
    const before = await mb()
    expect(before).toBeGreaterThan(100)
    await button(page, 'all').click()
    const sure = page.getByRole('group', { name: t.sure(before) })
    await expect(sure).toBeInViewport({ ratio: 1 })
    await page.waitForTimeout(500)
    await expect(region(page).getByRole('progressbar')).toHaveCount(0)
    await sure.getByRole('button', { name: 'Cancel' }).click()
    await expect(sure).toHaveCount(0)
    await button(page, 'soon').click()
    await expect(region(page).getByText(t.saved)).toBeVisible({ timeout: 100_000 }) // some 400 clips, slow on a busy computer
    await expect(button(page, 'soon')).toHaveCount(0)
    expect(await saved(page)).toBeLessThan(1500)
    expect(await mb()).toBeLessThan(before)
  })

  test('from the second study day on Today offers them once; one tap starts it, and then the offer is gone', async ({ page }) => {
    await page.route('**/content/audio/*', (r) => r.fulfill({ body: 'mp3', contentType: 'audio/mpeg' }))
    await start(page)
    const tip = page.getByRole('region', { name: t.tip.title })
    const today = page.getByRole('link', { name: common.en.nav.today, exact: true })
    await seedAnswers(page, firstCards(5))
    await page.waitForTimeout(6000) // worked out by now, but nothing moves while he's looking
    await expect(tip).toHaveCount(0)
    await toSettings(page)
    await today.click()
    await expect(tip).toContainText(/two weeks \(\d+\sMB\)/)
    await page.context().setOffline(true)
    await expect(tip).toHaveCount(0)
    await page.context().setOffline(false)
    await tip.scrollIntoViewIfNeeded()
    await page.screenshot({ path: 'test-results/sounds-tip.png' })
    await tip.getByRole('button', { name: t.tip.save }).click()
    await expect(page).toHaveURL(/\/settings#offline$/)
    await expect(region(page).getByText(t.saved)).toBeVisible({ timeout: 100_000 })
    await today.click()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(tip).toHaveCount(0)
  })

  test('goes on while he is elsewhere in the app; Stop keeps what is there', async ({ page }) => {
    await page.route('**/content/audio/*', async (r) => {
      await new Promise((ok) => setTimeout(ok, 40))
      await r.fulfill({ body: 'mp3', contentType: 'audio/mpeg' })
    })
    await start(page)
    await toSettings(page)
    await button(page, 'soon').dblclick() // the second tap isn't for Stop, which is there now
    await expect(region(page).getByRole('progressbar')).toBeVisible()
    await page.getByRole('link', { name: common.en.nav.today, exact: true }).click()
    const before = await saved(page)
    await expect.poll(() => saved(page)).toBeGreaterThan(before + 20)
    await toSettings(page)
    const bar = region(page).getByRole('progressbar')
    await expect.poll(async () => Number(await bar.getAttribute('aria-valuenow'))).toBeGreaterThan(before + 20)
    await region(page).getByRole('button', { name: load.en.stop }).dblclick() // nor this one for Download
    await expect(bar).toBeHidden()
    const kept = await saved(page)
    await expect(button(page, 'soon')).toBeVisible()
    await page.waitForTimeout(500)
    expect(await saved(page)).toBe(kept)
  })

  for (const [app, origin] of [['Khmer Daily', ORIGIN], ['English Daily', EN]] as const)
    test(`a full phone, ${app}: it stops, says so, and an answer still fits`, async ({ page }) => {
      const lang = app === 'Khmer Daily' ? 'en' : 'km'
      const s = offline[lang]
      let clips = 0
      await page.route('**/content/audio/*', (r) => (clips++, r.fulfill({ body: Buffer.alloc(15_000), contentType: 'audio/mpeg' })))
      await page.addInitScript(() => localStorage.setItem('kd-intro-seen', '1'))
      await page.goto(`${origin}/settings#offline`)
      const box = page.getByRole('region', { name: s.title })
      await expect(button(page, 'all', s)).toBeEnabled()
      const cdp = await page.context().newCDPSession(page)
      const { usage } = await cdp.send('Storage.getUsageAndQuota', { origin })
      await cdp.send('Storage.overrideQuotaForOrigin', { origin, quotaSize: usage + 5_000_000 })
      await button(page, 'all', s).click()
      await box.getByRole('button', { name: s.download, exact: true }).click()
      const words = load[lang].full('#', '#').split('#')
      await expect(box).toContainText(words[0], { timeout: 100_000 }) // it saves some 300 clips first
      await expect(box).toContainText(words[2])
      expect(clips).toBeLessThan(600)
      await page.screenshot({ path: `test-results/full-${lang}.png` })
      const fits = await page.evaluate(
        () =>
          new Promise<boolean>((resolve) => {
            const open = indexedDB.open('khmer-daily')
            open.onsuccess = () => {
              const tx = open.result.transaction('meta', 'readwrite')
              tx.objectStore('meta').put('x'.repeat(20_000), 'e2e')
              tx.oncomplete = () => resolve(true)
              tx.onabort = () => resolve(false)
            }
          }),
      )
      expect(fits).toBe(true)
    })
})
