import { existsSync } from 'node:fs'
import { chromium, webkit, type BrowserType, type Page } from '@playwright/test'
import about from '../../src/web/lib/i18n/about'
import common from '../../src/web/lib/i18n/common'
import open from '../../src/web/lib/i18n/open'
import settings from '../../src/web/lib/i18n/settings'
import stumbles from '../../src/web/lib/i18n/stumbles'
import study from '../../src/web/lib/i18n/study'
import trust from '../../src/web/lib/i18n/trust'
import { deck, deckEn, dismissIntro, expect, gotIt, noteById, ORIGIN, seedAnswers, serverEvents, signUp, start, test } from './helpers'

// Who is behind the app and what it keeps, and what people see when something goes wrong.
const EN = ORIGIN.replace('//', '//en.')
/** What Facebook's browser leaves on a common Android phone. */
test.use({ viewport: { width: 360, height: 616 } })

/** For what the two do differently. */
const ENGINES = [['Chrome', chromium], ['Safari', webkit]] as const
async function inEngine(engine: BrowserType, run: (page: Page) => Promise<void>) {
  test.skip(!existsSync(engine.executablePath()), `Playwright’s ${engine.name()} isn’t installed`)
  const browser = await engine.launch()
  try {
    await run(await browser.newPage({ baseURL: ORIGIN, serviceWorkers: 'block', viewport: { width: 320, height: 616 }, hasTouch: true }))
  } finally {
    await browser.close()
  }
}

const heading = (page: Page, name: string) => page.getByRole('heading', { name, level: 1 })

test('About and Privacy: at the bottom of Settings, and Back returns there', async ({ page }) => {
  await start(page)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByRole('link', { name: 'About', exact: true }).click()
  await expect(heading(page, about.en.about.title)).toBeVisible()
  await page.getByRole('link', { name: 'Privacy', exact: true }).click()
  await expect(heading(page, 'Privacy')).toBeVisible()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(heading(page, 'Settings')).toBeVisible()

  // The other ways in: under the stats switch, and where an account is made.
  await page.getByRole('link', { name: trust.en.privacyMore }).click()
  await expect(heading(page, 'Privacy')).toBeVisible()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('button', { name: 'Back it up' }).click()
  await page.getByRole('region', { name: 'Back up your progress' }).getByRole('link', { name: 'Privacy' }).click()
  await expect(heading(page, 'Privacy')).toBeVisible()
  // Straight to the form.
  await page.getByRole('link', { name: about.en.write }).click()
  const sheet = page.getByRole('dialog', { name: settings.en.feedback.row })
  await expect(sheet).toBeVisible()
  // Closed is closed: coming back to Settings doesn't open it again.
  await sheet.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('link', { name: 'About', exact: true }).click()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(heading(page, 'Settings')).toBeVisible()
  await expect(sheet).toBeHidden()
})

test('a shared link to them opens without a first run in the way, in Khmer on English Daily', async ({ page }) => {
  await page.goto(`${EN}/privacy`)
  await expect(heading(page, about.km.privacy.title)).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goto(`${EN}/about`)
  await expect(heading(page, about.km.about.title)).toBeVisible()
  const licenses = await page.request.get(`${ORIGIN}/licenses.txt`)
  expect(licenses.headers()['content-type']).toContain('text/plain')
  expect(await licenses.text()).toMatch(/## react-dom .*MIT/)
})

test('how far to trust the phrases stands on About and under the emergency phrases; the book to print opens beside the app', async ({ page }) => {
  await page.goto('/phrases/call-an-ambulance')
  await expect(page.getByText(stumbles.en.aiWrote)).toBeVisible()
  for (const [app, lang] of [[ORIGIN, 'en'], [EN, 'km']] as const) {
    await page.goto(`${app}/about`)
    await expect(page.getByText(open[lang].aiWrote)).toBeVisible()
    const { link } = about[lang].about.sections.find((s) => s.link?.href.startsWith('/files/'))!
    const book = page.getByRole('link', { name: link!.text })
    await expect(book).toHaveAttribute('href', link!.href)
    await expect(book).toHaveAttribute('target', '_blank')
  }
})

test('whoever says how they’d say it reads what becomes of that', async ({ page }) => {
  for (const [app, lang, id] of [[ORIGIN, 'en', 'too-expensive'], [EN, 'km', 'en-nice-to-meet-you']] as const) {
    await page.goto(`${app}/phrases/${id}`)
    await page.getByRole('button', { name: /^(Flag a problem|រាយការណ៍បញ្ហា)/ }).click()
    const sheet = page.getByRole('dialog')
    await expect(sheet.getByLabel(study[lang].flag.howSay)).toHaveAccessibleDescription(open[lang].reuse)
    await expect(sheet.getByText(open[lang].reuse)).toBeVisible()
  }
})

test('the first day says that AI wrote the phrases and where the flag is', async ({ page }) => {
  await start(page)
  await expect(page.getByText(trust.en.offSub)).toBeVisible()
})

test('feedback without a connection says that it waits, and what goes along', async ({ page, context }) => {
  await start(page)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByRole('button', { name: settings.en.feedback.row }).click()
  const sheet = page.getByRole('dialog', { name: settings.en.feedback.row })
  await expect(sheet.getByText(/^Sent with it, .*Chrome \d+, app [\w-]+$/)).toBeVisible()
  await context.setOffline(true)
  await sheet.getByLabel('Your message').fill('No sound')
  await sheet.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByRole('status').filter({ hasText: trust.en.waits })).toBeVisible()
})

/** The kinds of problem the phone reports from now on (lib/problems.ts). */
function reported(page: Page): string[] {
  const kinds: string[] = []
  page.on('request', (r) => r.url().endsWith('/api/stats/problem') && kinds.push((r.postDataJSON() as { kind: string }).kind))
  return kinds
}

test.describe('a screen that breaks', () => {
  /** One phrase came out of a content deploy without its words. */
  const broken = { ...deck, version: 'e2e-broken', notes: deck.notes.map((n) => ({ ...n, words: undefined })) }

  test('one calm page, with a way back and a way to tell; repaired phrases bring it back', async ({ page }) => {
    let bad = true
    const kinds = reported(page)
    await page.route('**/content/deck.json', (r) => (bad ? r.fulfill({ json: broken }) : r.continue()))
    const id = noteById('how-much').id
    await page.goto(`/phrases/${id}`)
    await expect(heading(page, trust.en.broken.title)).toBeVisible()
    await expect(page.getByText(trust.en.broken.body)).toBeVisible()
    await expect(page.getByText('Unexpected Application Error')).toHaveCount(0)
    await expect(page.getByRole('link', { name: trust.en.broken.today })).toBeVisible()

    // The feedback form works here too, and carries the error.
    await page.getByRole('button', { name: trust.en.broken.tell }).click()
    const sheet = page.getByRole('dialog')
    await expect(sheet.getByText(/^Sent with it, .*TypeError/)).toBeVisible()
    await sheet.getByLabel('Your message').fill('It broke')
    const sent = page.waitForRequest((r) => r.url().endsWith('/api/flags'))
    await sheet.getByRole('button', { name: 'Send' }).click()
    expect((await sent).postDataJSON()).toMatchObject({ text: expect.stringMatching(/^It broke\n\n\(TypeError.*\)$/), phone: expect.stringMatching(/Chrome \d+, app /) })
    await expect(sheet).toBeHidden()
    expect(kinds).toEqual(['crash'])

    bad = false
    await page.getByRole('button', { name: 'Reload' }).click()
    await expect(page.getByRole('main').getByText('How much?', { exact: true })).toBeVisible()
  })

  for (const [name, engine] of ENGINES)
    test(`its code didn’t arrive, in ${name}’s engine: one reload by itself, and nobody notices`, async () => {
      await inEngine(engine, async (page) => {
        let missing = 1
        await page.route('**/assets/About-*.js', (r) => (missing-- > 0 ? r.fulfill({ status: 404, body: '' }) : r.continue()))
        await start(page)
        await page.goto('/settings')
        await page.getByRole('link', { name: 'About', exact: true }).click()
        await expect(heading(page, about.en.about.title)).toBeVisible()
        await expect(page).toHaveURL(/\/about$/)
      })
    })

  for (const [name, engine] of ENGINES)
    test(`its code never arrives, in ${name}’s engine: after that one reload it says so, in Khmer on English Daily`, async () => {
      await inEngine(engine, async (page) => {
        let down = true
        let opened = 0
        const kinds = reported(page)
        await page.route('**/assets/About-*.js', (r) => (down ? r.abort() : r.continue()))
        page.on('request', (r) => r.resourceType() === 'document' && opened++)
        await page.goto(`${EN}/about`)
        await expect(heading(page, trust.km.broken.codeTitle)).toBeVisible()
        expect(opened).toBe(2)
        expect(kinds).toEqual(['code'])
        // The connection is back. (Safari asks for a file that failed only when it's made to.)
        down = false
        await page.getByRole('button', { name: trust.km.broken.reload }).click()
        await expect(heading(page, about.km.about.title)).toBeVisible()
      })
    })
})

test('a browser that refuses storage: says so, everywhere, instead of loading forever', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('denied', 'SecurityError')
    }
  })
  for (const path of ['/', '/study', '/phrases']) {
    await page.goto(path)
    await expect(heading(page, trust.en.storage.title), path).toBeVisible()
  }
  await page.goto(`${EN}/`)
  await expect(heading(page, trust.km.storage.title)).toBeVisible()
})

for (const [name, engine] of ENGINES)
  test(`a phone that is full, in ${name}’s engine: the answers wait, the line stays until they’re saved`, async () => {
    await inEngine(engine, async (page) => {
      await start(page)
      // Every write of an answer fails, as on a full phone.
      await page.evaluate(() => {
        const w = window as unknown as { full: boolean }
        w.full = true
        const put = IDBObjectStore.prototype.put
        IDBObjectStore.prototype.put = function (...args) {
          if (w.full && this.name === 'events') throw new DOMException('full', 'QuotaExceededError')
          return put.apply(this, args)
        }
      })
      const onDisk = () =>
        page.evaluate(
          () =>
            new Promise<number>((done) => {
              const open = indexedDB.open('khmer-daily')
              open.onsuccess = () => {
                const count = open.result.transaction('events').objectStore('events').count()
                count.onsuccess = () => (open.result.close(), done(count.result))
              }
            }),
        )
      const line = page.getByRole('alert').filter({ hasText: trust.en.unsaved })
      const kinds = reported(page)

      await page.getByRole('button', { name: 'Let’s go' }).click()
      await expect(line).toHaveCount(0)
      await gotIt(page)
      await expect(line).toBeInViewport({ ratio: 1 })
      await gotIt(page)
      await expect(line).toBeVisible()
      // On Today too, and still there in the next session.
      await page.getByRole('button', { name: 'End session' }).click()
      await expect(line).toBeInViewport({ ratio: 1 })
      expect(await onDisk()).toBe(0)
      await page.getByRole('button', { name: /^(Let’s go|Continue|Study|Keep going)/ }).first().click()
      await expect(line).toBeVisible()

      // He makes room and goes on: the next answer takes the others along.
      await page.evaluate(() => void ((window as unknown as { full: boolean }).full = false))
      await gotIt(page)
      await expect(line).toHaveCount(0)
      expect(await onDisk()).toBe(3)
      expect(kinds).toEqual(['save'])
      await page.goto('/')
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Hello')
      await expect(line).toHaveCount(0)
    })
  })

test('a full phone with an account: once they’re up there, it says that his answers are safe', async ({ page, context }) => {
  await signUp(page)
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'events') throw new DOMException('full', 'QuotaExceededError')
      return put.apply(this, args)
    }
  })
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await gotIt(page)
  await expect(page.getByRole('alert').filter({ hasText: trust.en.unsaved })).toBeVisible()
  await page.getByRole('button', { name: 'End session' }).click()
  await expect(page.getByRole('alert').filter({ hasText: trust.en.unsavedInAccount })).toBeInViewport({ ratio: 1, timeout: 15_000 })
  await expect(page.getByRole('alert').filter({ hasText: trust.en.unsaved })).toHaveCount(0)
  expect(await serverEvents(context)).toHaveLength(1)
})

test('a phone that is still full when the app opens again: Today says that the last answers are gone, and why', async ({ page }) => {
  // Full from the second open on, whatever is written.
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      if (localStorage.getItem('e2e-full')) throw new DOMException('full', 'QuotaExceededError')
      return put.apply(this, args)
    }
  })
  await start(page)
  await page.evaluate(() => localStorage.setItem('e2e-full', '1'))
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await gotIt(page)
  await expect(page.getByRole('alert').filter({ hasText: trust.en.unsaved })).toBeVisible()
  await page.goto('/')
  await expect(page.getByRole('alert').filter({ hasText: trust.en.fullNow(true) })).toBeInViewport({ ratio: 1 })
  // He made room, and closed the app for it.
  await page.evaluate(() => localStorage.removeItem('e2e-full'))
  await page.reload()
  const lost = page.getByRole('alert').filter({ hasText: trust.en.lost })
  await expect(lost).toBeVisible()
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await gotIt(page)
  await page.getByRole('button', { name: 'End session' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hello')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('a setting the full phone can’t keep: says so', async ({ page }) => {
  await start(page)
  await page.goto('/settings')
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'settings') throw new DOMException('full', 'QuotaExceededError')
      return put.apply(this, args)
    }
  })
  await page.getByRole('switch').first().click()
  await expect(page.getByRole('alert').filter({ hasText: trust.en.settingNotSaved })).toBeVisible()
})

test.describe('when the app doesn’t start', () => {
  for (const [name, at, lang, again] of [
    ['Khmer Daily', ORIGIN, 'en', common.en.tryAgain],
    ['English Daily', EN, 'km', common.km.tryAgain],
  ] as const)
    test(`${name}: a plain line after 10 seconds, and Try again`, async ({ page }) => {
      let down = true
      await page.route('**/assets/index-*.js', (r) => (down ? r.abort() : r.continue()))
      await page.clock.install()
      await page.goto(`${at}/`)
      const late = page.locator('#late')
      await page.clock.fastForward(9_000)
      await expect(late).toBeHidden()
      await page.clock.fastForward(1_500)
      await expect(late).toBeInViewport({ ratio: 1 })
      await expect(page.locator('html')).toHaveAttribute('lang', lang)
      down = false
      await late.getByRole('link', { name: again }).click()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(late).toBeHidden()
    })

  test('it was only late: the line goes as soon as the app is there', async ({ page }) => {
    let go = () => {}
    const wait = new Promise<void>((r) => (go = r))
    await page.route('**/assets/index-*.js', async (r) => (await wait, r.continue()))
    await page.clock.install()
    await page.goto('/', { waitUntil: 'commit' })
    await expect(page.locator('#late')).toBeAttached()
    await page.clock.fastForward(10_500)
    await expect(page.locator('#late')).toBeVisible()
    go()
    await dismissIntro(page)
    await expect(page.locator('#late')).toBeHidden()
  })
})

test('the phrases take long: every screen says so, and Try again starts over', async ({ page }) => {
  let stuck = true
  await page.route('**/content/deck.json', (r) => (stuck ? undefined : r.continue()))
  await page.clock.install()
  for (const path of ['/', '/phrases', '/phrases/how-much', '/study', '/drill/prices', '/stats']) {
    await page.goto(path)
    await expect(page.locator('#root')).not.toBeEmpty()
    await page.clock.fastForward(8_100)
    await expect(page.getByText(trust.en.slowPhrases), path).toBeVisible()
    // Not under the tab bar.
    expect((await page.getByRole('button', { name: 'Try again' }).boundingBox())!.y, path).toBeLessThan(616 - 64 - 44)
  }
  stuck = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText(trust.en.slowPhrases)).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Stats', level: 1 })).toBeVisible()
})

test.describe('sounds without a connection', () => {
  const saved = (page: Page) => page.evaluate(async () => (await (await caches.open('kd-audio')).keys()).length)

  test('after a session the next ones are saved, so tomorrow has its voice offline', async ({ page }) => {
    await start(page)
    // Five minutes a day, so that a session is short.
    await page.getByRole('region', { name: 'How many minutes a day do you have?' }).getByRole('radio', { name: '5', exact: true }).click()
    await page.goto('/study')
    for (let i = 0; i < 200 && !(await page.getByRole('heading', { name: 'Session complete' }).isVisible()); i++) {
      const button = page.getByRole('button', { name: /^(Next|Show (?:the meaning|the Khmer|one answer)|Got it|Check (it|them) now)/ })
      await button.first().click({ timeout: 3000 }).catch(() => {})
    }
    await expect(page.getByRole('heading', { name: 'Session complete' })).toBeVisible()
    const before = await saved(page)
    await expect.poll(() => saved(page), { timeout: 30_000 }).toBeGreaterThan(before + 20)
  })

  test('a play button that can’t: said once, not at every tap', async ({ page, context }) => {
    await start(page)
    await seedAnswers(page, ['how-much:listen'])
    await page.goto('/phrases')
    await page.getByRole('searchbox').fill('how much')
    const play = page.locator('main li[data-note-id] button')
    await expect(play.nth(1)).toBeVisible()
    await page.evaluate(() => caches.delete('kd-audio'))
    await context.route('**/content/audio/**', (r) => r.abort())
    await context.setOffline(true)
    const note = page.getByRole('status').filter({ hasText: trust.en.noSoundOffline })
    await play.first().click()
    await expect(note).toBeVisible()
    await note.getByRole('button', { name: 'Close' }).click()
    await play.nth(1).click()
    await page.waitForTimeout(3000)
    await expect(note).toHaveCount(0)
  })

  test('what a play button said goes with its screen', async ({ page, context }) => {
    await start(page)
    await page.goto(`/phrases?theme=${noteById('how-much').theme}`)
    const play = page.locator('main li[data-note-id] button').first()
    await expect(play).toBeVisible()
    await page.evaluate(() => caches.delete('kd-audio'))
    await context.route('**/content/audio/**', (r) => r.abort())
    await context.setOffline(true)
    await play.click()
    const note = page.getByRole('status').filter({ hasText: trust.en.noSoundOffline })
    await expect(note).toBeVisible()
    await page.getByRole('link', { name: 'Settings', exact: true }).click()
    await expect(heading(page, 'Settings')).toBeVisible()
    await expect(note).toHaveCount(0, { timeout: 2000 }) // by itself it would take nine seconds
  })

  for (const [app, at, lang] of [['Khmer Daily', ORIGIN, 'en'], ['English Daily', EN, 'km']] as const)
    test(`the way out where a phrase won’t play, ${app}: show it instead, and nothing lies on it`, async ({ page, context }) => {
      const t = trust[lang]
      const id = app === 'Khmer Daily' ? 'how-much' : 'en-wait-for-me'
      const theme = (app === 'Khmer Daily' ? deck : deckEn).notes.find((n) => n.id === id)!.theme
      await page.addInitScript(() => localStorage.setItem('kd-intro-seen', '1'))
      await page.goto(`${at}/phrases/${id}`)
      await page.waitForLoadState('networkidle')
      await context.route('**/content/audio/**', (r) => r.abort())
      const line = page.locator('[data-sound-trouble]')
      const note = (more = '') => page.getByRole('status').filter({ hasText: `${t.noSoundOffline} ${more}`.trim() })
      const slow = page.getByRole('main').getByRole('button', { name: /🐢|slow|យឺត/ }).first()
      await expect(slow).toBeVisible() // the page is a file of its own: on a busy computer the network is quiet before that is asked for
      await context.setOffline(true)
      await slow.click()
      await expect(line).toBeInViewport({ ratio: 1 })
      await expect(line.getByRole('link')).toHaveAttribute('href', '/settings#offline')
      await expect(note()).toHaveCount(0)
      await page.screenshot({ path: `test-results/no-sound-${lang}.png` })
      await context.setOffline(false)
      await page.goto(`${at}/phrases?theme=${theme}`)
      await context.setOffline(true)
      const row = page.locator('main li[data-note-id]').first()
      await row.getByRole('button').click()
      await expect(note(t.showInList)).toBeInViewport({ ratio: 1 })
      await row.getByRole('link').click() // as it says: there it's said under the button, and the line on top is gone
      await expect(line).toBeInViewport({ ratio: 1 })
      await expect(note()).toHaveCount(0)
      await context.setOffline(false)
      await page.goto(`${at}/packs/${(app === 'Khmer Daily' ? deck : deckEn).packs![0].id}`)
      await context.setOffline(true)
      await page.locator('main li[data-note-id] button').first().click()
      await expect(note(t.showInList)).toBeInViewport({ ratio: 1 })
    })
})
