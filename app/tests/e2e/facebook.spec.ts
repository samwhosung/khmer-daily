import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { isDialogue, type Deck } from '../../src/shared/content'
import trust from '../../src/web/lib/i18n/trust'
import { dismissIntro, expect, firstCards, gotIt, noteByEnglish, ORIGIN, pastTopics, seedAnswers, shownNotes, signUp, start, storedEvents, test, toLevel } from './helpers'

// Coming from a post or a friend's link: Facebook's own browser and the way out of it (lib/inApp.ts, components/leave),
// a phrase someone shared, a slow first open and one where something doesn't arrive.
const phone = { viewport: { width: 360, height: 616 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
const CHROME = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36'
const ANDROID = `${CHROME} [FB_IAB/FB4A;FBAV/540.0.0.46.71;IABMV/1;]`
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23B85 [FBAN/FBIOS;FBAV/540.0.0.44.70;FBDV/iPhone14,5;FBLC/en_US;FBOP/5]'

const run = (page: Page) => page.getByRole('dialog', { name: 'Getting started' })
const leaveCard = (page: Page) => page.getByRole('region', { name: /^Keep your progress/ })
/** On Today until the first lesson is done: a link on Android, a button once that did nothing or there are answers to back up. */
const leaveLine = (page: Page) => page.getByRole('main').getByText(/^Keep your progress: Open in/)
const hello = (page: Page) => page.locator('#hello')
const backup = (page: Page) => page.getByRole('region', { name: 'Back up your progress' })
const settings = (page: Page) => page.getByRole('link', { name: 'Settings', exact: true }).click()

/** The first run, all of it. */
async function firstPhrase(page: Page) {
  await toLevel(page)
  await run(page).getByRole('button', { name: 'Next' }).click()
  await pastTopics(page)
  for (let i = 0; i < 2; i++) {
    await run(page).getByRole('button', { name: /^Show (the meaning|the Khmer|one answer)/ }).click()
    await run(page).getByRole('button', { name: /^Got it/ }).click()
  }
  await expect(run(page)).toHaveCount(0)
}

test.describe('in Facebook on Android', () => {
  test.use({ ...phone, userAgent: ANDROID })

  test('the first question has the way out in one line, and asks nothing of whoever stays', async ({ page }) => {
    await page.goto('/')
    const link = run(page).getByRole('link', { name: 'Keep your progress: Open in Chrome' })
    await expect(link).toBeInViewport({ ratio: 1 })
    await expect(link).toHaveAttribute('href', /^intent:.*package=com\.android\.chrome/)
    // It did nothing (here): the way by hand. Escape closes that, not the first run.
    await link.click()
    const sheet = page.getByRole('dialog', { name: 'Open in Chrome' })
    await expect(sheet.getByText('“Open in external browser”')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(run(page)).toBeVisible()
    // Only there: the next step has the way in for whoever has an account.
    await toLevel(page)
    await expect(run(page).getByText('Keep your progress:')).toHaveCount(0)
    await expect(run(page).getByRole('button', { name: /Sign in$/ })).toBeVisible()
    // Today has his cards, and that line under them. He has tried and stayed: now it opens the way by hand.
    await dismissIntro(page)
    const begin = page.getByRole('button', { name: 'Let’s go' })
    await expect(begin).toHaveClass(/bg-accent/)
    await expect(begin).toBeInViewport({ ratio: 1 })
    await expect(leaveCard(page)).toHaveCount(0)
    await leaveLine(page).click()
    await expect(sheet.getByText('Still here? Do it by hand:')).toBeVisible()
  })

  test('until the first lesson is done, one line under the button to start; with an answer, backing up comes first, on Today and in Settings', async ({ page }) => {
    await page.goto('/?fbclid=abc')
    await firstPhrase(page)
    const go = page.getByRole('button', { name: 'Continue', exact: true })
    await expect(go).toBeInViewport({ ratio: 1 })
    await expect(go).toHaveClass(/bg-accent/)
    await expect(leaveCard(page)).toHaveCount(0)
    await expect(leaveLine(page)).toBeInViewport({ ratio: 1 })
    await leaveLine(page).click()
    await expect(leaveCard(page)).toContainText('Your progress doesn’t come along by itself. Back it up here first')
    await expect(leaveCard(page).getByRole('link').first()).toHaveText('Back it up')
    const button = leaveCard(page).getByRole('link', { name: 'Open in Chrome' })
    await expect(button).toBeInViewport({ ratio: 1 })
    // Always the app's plain address: nothing of his goes along, and nobody else can end up with it.
    await expect(button).toHaveAttribute('href', `intent://${ORIGIN.slice(7)}/#Intent;scheme=http;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(`${ORIGIN}/`)};end`)
    await expect(page.getByRole('region', { name: /Home Screen|Install the app/ })).toHaveCount(0)

    // Where the button does nothing (here), the way by hand.
    await expect(leaveCard(page).getByRole('listitem')).toHaveCount(0)
    await button.click()
    await expect(leaveCard(page).getByText('“Open in external browser”')).toBeVisible()
    await expect(leaveCard(page).getByRole('button', { name: 'Copy link' })).toBeVisible()
    // Some versions answer the tap by loading the page again: the way by hand is still there.
    await page.reload()
    await leaveLine(page).click()
    await expect(leaveCard(page).getByText('Still here? Do it by hand:')).toBeVisible()
    await expect(leaveCard(page).getByRole('button', { name: 'Copy link' })).toBeVisible()
    await page.keyboard.press('Escape')

    // Staying is fine too.
    await go.click()
    await gotIt(page)
    expect((await storedEvents(page)).filter((e) => e.kind === 'review')).toHaveLength(3)
    await page.getByRole('button', { name: 'End session' }).click()

    // In Settings too, above the account: that works here as well, with the backup code.
    await settings(page)
    await expect(leaveCard(page)).toContainText('Back it up here first')
    await expect(leaveCard(page)).not.toContainText('switch now')
    await expect(backup(page)).toBeVisible()
    await expect(page.getByRole('region', { name: 'Sounds without signal' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^Put it on your Home Screen/ })).toHaveCount(0)
  })

  test('nothing learned yet: Settings says to switch now; Back it up in the line’s card leads to the form', async ({ page }) => {
    await start(page)
    await settings(page)
    await expect(leaveCard(page)).toContainText('You’ll start fresh in Chrome, so it’s best to switch now.')
    await page.goto('/')
    await seedAnswers(page, ['hello:listen'], 0)
    await leaveLine(page).click()
    await leaveCard(page).getByRole('link', { name: 'Back it up' }).click()
    await expect(page).toHaveURL(/\/settings#sync$/)
    await expect(backup(page).getByRole('textbox', { name: 'Your name' })).toBeVisible()
  })

  test('someone with a lot to lose is told to back it up first', async ({ page }) => {
    await start(page)
    await seedAnswers(page, firstCards(60), 1)
    await expect(leaveCard(page)).toContainText('Your progress doesn’t come along by itself. Back it up here first')
    await expect(leaveCard(page)).not.toContainText('switch now')
    await expect(leaveCard(page).getByRole('link').first()).toHaveText('Back it up')
    await expect(leaveCard(page).getByRole('link').first()).toHaveAttribute('href', '/settings#sync')
    // His cards come first again.
    const top = async (l: ReturnType<typeof leaveCard>) => (await l.boundingBox())!.y
    expect(await top(leaveCard(page))).toBeGreaterThan(await top(page.getByRole('button', { name: /^(Let’s go|Continue|Start)/ }).first()))
    // One tip at a time: the card says it already.
    await expect(page.getByText(/phrases are only on this device/)).toHaveCount(0)
    // And it leads there.
    await expect(leaveCard(page).getByRole('link', { name: 'Open in Chrome' })).toBeVisible()
    await leaveCard(page).getByRole('link', { name: 'Back it up' }).click()
    await expect(backup(page)).toBeInViewport()
    await expect(leaveCard(page).getByRole('link', { name: 'Back it up' })).toHaveCount(0) // the form is right below
  })

  test('with an account nothing gets lost: how to sign in over there, and his code to copy', async ({ page }) => {
    await signUp(page)
    await expect(leaveCard(page)).toHaveCount(0)
    const card = page.getByRole('region', { name: 'Open this in Chrome' })
    await expect(card).toContainText('Your progress is backed up. Copy your backup code first.')
    await expect(card).not.toContainText('get lost')
    await expect(card.getByRole('link', { name: 'Open in Chrome' })).toBeVisible()
    await card.getByRole('button', { name: 'Show my backup code' }).click()
    const sheet = page.getByRole('dialog', { name: 'Your backup code' })
    await expect(sheet.getByText(/\d{4}\D?\d{4}/)).toBeVisible()
    // These browsers may refuse the page the clipboard. Copying has to work all the same: that's what the card asks for.
    await page.evaluate(() => {
      navigator.clipboard.writeText = () => Promise.reject(new DOMException('no', 'NotAllowedError'))
    })
    await sheet.getByRole('button', { name: 'Copy', exact: true }).click()
    await expect(sheet.getByRole('button', { name: 'Copied' })).toBeVisible()
  })
})

test.describe('on Android, a browser that doesn’t say whose it is', () => {
  test.use({ ...phone, userAgent: CHROME })

  test('without sharing it’s inside some app; with it, it’s Chrome', async ({ page, context }) => {
    await page.addInitScript(() => void delete (Navigator.prototype as { share?: unknown }).share)
    await start(page)
    await expect(leaveLine(page)).toHaveText('Keep your progress: Open in Chrome')

    const chrome = await context.newPage()
    await chrome.addInitScript(() => void Object.defineProperty(navigator, 'share', { value: async () => {} }))
    await chrome.goto('/settings')
    await expect(leaveCard(chrome)).toHaveCount(0)
    // No Install button offered here: the browser's own menu.
    await chrome.getByRole('button', { name: /^Put it on your Home Screen/ }).click()
    await expect(chrome.getByText('Open the browser menu (⋮ or ☰)')).toBeVisible()
  })
})

test.describe('in Facebook on an iPhone', () => {
  test.use({ ...phone, userAgent: IPHONE, permissions: ['clipboard-read', 'clipboard-write'] })

  test('no button can do it there: the steps in words, and the link to copy', async ({ page }) => {
    await page.goto('/')
    // On the first question already, for whoever asks.
    await run(page).getByRole('button', { name: 'Keep your progress: Open in Safari' }).click()
    const sheet = page.getByRole('dialog', { name: 'Open in Safari' })
    await expect(sheet.getByRole('listitem')).toHaveCount(2)
    await expect(sheet.getByRole('button', { name: 'Copy link' })).toBeInViewport({ ratio: 1 })
    await sheet.getByRole('button', { name: 'Close' }).click()
    await firstPhrase(page)
    await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeInViewport({ ratio: 1 })
    await leaveLine(page).click()
    await expect(leaveCard(page).getByRole('heading', { name: 'Keep your progress: open this in Safari' })).toBeVisible()
    await expect(leaveCard(page).getByRole('listitem')).toHaveText(['1Tap ••• in the corner of the screen', '2Choose “Open in external browser” or “Open in Safari”'])
    await expect(leaveCard(page).getByRole('link')).toHaveText(['Back it up'])
    await leaveCard(page).getByRole('button', { name: 'Copy link' }).click()
    await expect(leaveCard(page).getByRole('button', { name: 'Copied' })).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${ORIGIN}/`)
  })

  test('copying refused: the link is there to hold and copy', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: undefined })
      document.execCommand = () => false
    })
    await start(page)
    await leaveLine(page).click()
    await leaveCard(page).getByRole('button', { name: 'Copy link' }).click()
    await expect(leaveCard(page).getByRole('textbox')).toHaveValue(`${ORIGIN}/`)
  })
})

/** Signing in with a passkey the browser refuses at once, without a dialog, as Facebook's on an iPhone does. */
async function refusedAtOnce(page: Page, tapped: boolean) {
  await page.addInitScript((tapped) => {
    navigator.credentials.get = () => Promise.reject(new DOMException('Not allowed', 'NotAllowedError'))
    if (!tapped) Object.defineProperty(navigator, 'userActivation', { value: { isActive: false } })
  }, tapped)
  await start(page)
  await settings(page)
  await backup(page).getByRole('button', { name: /Sign in$/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Sign in' })
  await sheet.getByRole('button', { name: 'Fingerprint, face or PIN' }).click()
  return sheet.getByRole('alert')
}

test('a passkey refused before anyone saw it: this browser can’t, and what to do', async ({ page }) => {
  await expect(await refusedAtOnce(page, true)).toContainText('doesn’t work in this browser. Use your backup code')
})

test('refused because the server was slow and the tap too long ago: he can try again, or use his code', async ({ page }) => {
  await expect(await refusedAtOnce(page, false)).toHaveText('That didn’t go through. It only works if you’ve set it up for this app. Try again, or type your backup code below.')
  // The filled button is the fingerprint's until there's something in the code's box.
  const sheet = page.getByRole('dialog', { name: 'Sign in' })
  const [finger, code] = [sheet.getByRole('button', { name: 'Fingerprint, face or PIN' }), sheet.getByRole('button', { name: 'Sign in with the code' })]
  await expect(finger).toHaveClass(/bg-accent/)
  await sheet.getByLabel(/^Backup code/).fill('1234')
  await expect(finger).not.toHaveClass(/bg-accent/)
  await expect(code).toHaveClass(/bg-accent/)
})

test('signed out on purpose: the app doesn’t sign him in again by itself', async ({ page, context }) => {
  await signUp(page)
  const cookies = await context.cookies()
  await settings(page)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.getByRole('dialog', { name: 'Sign out' }).getByRole('button', { name: /^Keep my progress/ }).click()
  await expect(backup(page)).toBeVisible()
  // Even with a login that still works.
  await context.addCookies(cookies)
  let asked = 0
  await page.route('**/api/me', (r) => (asked++, r.continue()))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.waitForTimeout(500)
  expect(asked).toBe(0)
  await settings(page)
  await expect(backup(page)).toBeVisible()
})

test('a shared phrase: a stranger reads what this is and can start; Send to a friend gives a clean link', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.addInitScript(() => Object.defineProperty(navigator, 'share', { value: undefined }))
  const note = noteByEnglish('How much?')
  await page.goto(`/phrases/${note.id}?fbclid=abc`)
  const line = page.getByRole('link', { name: /^Khmer Daily: [\d,]+ everyday phrases like this/ })
  await expect(line).toContainText((Math.floor(shownNotes.filter((n) => !isDialogue(n)).length / 100) * 100).toLocaleString('en-US'))
  await expect(page.getByRole('heading', { name: 'Your progress' })).toHaveCount(0) // he has none

  await page.getByRole('button', { name: 'Send to a friend' }).click()
  await expect(page.getByRole('button', { name: 'Link copied' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${ORIGIN}/phrases/${note.id}`)

  await line.click()
  await expect(run(page)).toBeVisible()
  await firstPhrase(page)
  await page.goto(`/phrases/${note.id}`)
  await expect(page.getByRole('button', { name: 'Send to a friend' })).toBeVisible()
  await expect(line).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Your progress' })).toBeVisible()
})

test('whoever skipped the first run and opens a phrase isn’t told what this is', async ({ page }) => {
  await page.goto('/')
  await run(page).getByRole('button', { name: 'Skip' }).click()
  await page.goto(`/phrases/${noteByEnglish('How much?').id}`)
  await expect(page.getByRole('heading', { name: 'Your progress' })).toBeVisible()
  await expect(page.getByRole('link', { name: /everyday phrases like this/ })).toHaveCount(0)
})

test('in by a friend’s phrase link: studying from Stats or the phrasebook, or the guide first, still brings the first run', async ({ page }) => {
  const link = (name: string) => page.getByRole('link', { name, exact: true })
  await page.goto('/phrases/how-much')
  await settings(page)
  await page.getByRole('button', { name: /How to read the spelling/ }).click()
  await page.getByRole('dialog', { name: 'How this works' }).getByRole('button', { name: 'Skip' }).click()
  await link('Stats').click()
  await link('Start your first session').click()
  await expect(run(page)).toBeVisible()

  await page.goto('/phrases?theme=food')
  await page.getByRole('button', { name: /^Learn \d+ of these next/ }).click()
  await link('Start now').click()
  await expect(run(page)).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
  await firstPhrase(page)
  // Once he has answers, straight in; and nobody tells him what's new since a time he wasn't here.
  await expect(page.getByRole('region', { name: 'New: phrases for your life here' })).toHaveCount(0)
  await page.goto('/study')
  await gotIt(page)
  // Taking back the very first answer doesn't end the session.
  await expect(page).toHaveURL(/\/study$/)
})

test('a shared phrase that isn’t in his deck, or is 18+: a stranger still reads what this is', async ({ page }) => {
  const read = (file: string) => (JSON.parse(readFileSync(new URL(`../../content/${file}`, import.meta.url), 'utf8')) as Deck).notes
  const his = new Set(read('deck.json').map((n) => n.id))
  const onlyHers = read('deck-woman.json').find((n) => !his.has(n.id) && !n.adult)!
  const line = page.getByRole('link', { name: /^Khmer Daily: [\d,]+ everyday phrases like this/ })
  await page.goto(`/phrases/${onlyHers.id}`)
  await expect(page.getByText('Can’t find this phrase')).toBeVisible()
  await expect(line).toBeVisible()
  // Phone text at 150 %: the words keep their room, and Start goes below them.
  await page.setViewportSize({ width: 240, height: 427 })
  const [words, begin] = [(await line.locator('span').first().boundingBox())!, (await line.getByText('Start', { exact: true }).boundingBox())!]
  expect(words.width).toBeGreaterThan(120)
  expect(begin.y).toBeGreaterThanOrEqual(words.y + words.height)
  await page.goto(`/phrases/${read('deck.json').find((n) => n.adult)!.id}`)
  await expect(page.getByText(/^This phrase is hidden/)).toBeVisible()
  await line.click()
  await expect(run(page)).toBeVisible()
})

test('Send to a friend hands the phone’s share sheet the phrase in words; closing it says nothing', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      value: (what: unknown) => {
        ;(window as unknown as { shared: unknown }).shared = what
        return Promise.reject(new DOMException('closed', 'AbortError'))
      },
    })
  })
  await start(page)
  const note = noteByEnglish('How much?')
  await page.goto(`/phrases/${note.id}`)
  await page.getByRole('button', { name: 'Send to a friend' }).click()
  const title = `“How much?” in Khmer: ${note.r}`
  await expect.poll(() => page.evaluate(() => (window as unknown as { shared: unknown }).shared)).toEqual({ title, text: title, url: `${ORIGIN}/phrases/${note.id}` })
  await expect(page.getByRole('button', { name: 'Send to a friend' })).toBeVisible()

  await page.goto('/settings')
  await page.getByRole('button', { name: /^Tell a friend/ }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { shared: { url: string } }).shared?.url)).toBe(`${ORIGIN}/`)
})

test('a slow first open: what this is, then baat or jaa and the level, all before the phrases are there', async ({ page }) => {
  let send = () => {}
  const wait = new Promise<void>((r) => (send = r))
  await page.route('**/content/deck.json', async (r) => (await wait, r.continue()))
  let arrive = () => {}
  const code = new Promise<void>((r) => (arrive = r))
  await page.route('**/assets/index-*.js', async (r) => (await code, r.continue()))
  await page.goto('/', { waitUntil: 'commit' })
  await expect(hello(page).getByText('Free. No account needed.')).toBeVisible()
  arrive()
  await toLevel(page)
  await expect(hello(page)).toBeHidden()
  await run(page).getByRole('radio', { name: /I know the basics/ }).click()
  await run(page).getByRole('button', { name: 'Next' }).click()
  // Now it takes the phrases; if they take long, it says so right here.
  await expect(run(page).getByRole('heading', { name: 'What do you need Khmer for?' })).toBeVisible()
  await expect(run(page).getByText(trust.en.slowPhrases)).toBeVisible({ timeout: 15_000 })
  await expect(run(page).getByRole('button', { name: 'Try again' })).toBeVisible()
  send()
  await pastTopics(page)
  await expect(run(page).getByRole('button', { name: /^Show (the meaning|the Khmer|one answer)/ })).toBeVisible()
})

test('Skip before the phrases are there means everyday life too', async ({ page }) => {
  let send = () => {}
  const wait = new Promise<void>((r) => (send = r))
  await page.route('**/content/deck.json', async (r) => (await wait, r.continue()))
  await page.goto('/')
  await dismissIntro(page)
  send()
  await expect(page.getByRole('button', { name: 'Let’s go' })).toBeVisible()
  const topics = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const open = indexedDB.open('khmer-daily')
        open.onsuccess = () => {
          const q = open.result.transaction('settings').objectStore('settings').get('current')
          q.onsuccess = () => (open.result.close(), resolve(q.result?.value.topics))
        }
      }),
  )
  expect(topics).toEqual([])
})

// The start screen (index.html), when something doesn't arrive.
for (const [what, stuck] of [
  ['code', '**/assets/index-*.js'],
  ['stylesheet', '**/assets/index-*.css'],
] as const)
  test(`the ${what} never comes: the words, then after 10 seconds what to do in their place`, async ({ page }) => {
    await page.clock.install()
    await page.route(stuck, () => {})
    await page.goto('/', { waitUntil: 'commit' })
    await expect(hello(page).getByText('Free. No account needed.')).toBeInViewport({ ratio: 1 })
    await page.clock.fastForward(10_500)
    await expect(hello(page).getByRole('link', { name: 'Try again' })).toBeInViewport({ ratio: 1 })
    await expect(hello(page).getByText('Free. No account needed.')).toBeHidden()
  })

test('someone who has been here before sees no welcome while it loads, but does hear when it doesn’t come', async ({ page }) => {
  await start(page)
  await page.clock.install()
  await page.route('**/assets/index-*.js', (r) => r.abort())
  await page.reload({ waitUntil: 'commit' })
  await expect(hello(page).getByText('Free. No account needed.')).toBeAttached()
  await expect(hello(page).getByText('Free. No account needed.')).toBeHidden()
  await page.clock.fastForward(10_500)
  await expect(hello(page).getByRole('link', { name: 'Try again' })).toBeVisible()
  await expect(hello(page).getByText('Khmer Daily')).toBeVisible()
})
