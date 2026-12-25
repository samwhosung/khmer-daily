import type { Browser, BrowserContext, Locator, Page } from '@playwright/test'
import { addAuthenticator, deck, dismissIntro, expect, gotIt, newDevice, ORIGIN, seedAnswers, serverEvents, start, storedEvents, test, turnOnSync } from './helpers'

const cards = deck.notes.filter((n) => n.dir === 'LS' && !n.adult).map((n) => `${n.id}:listen`)

/** A browser that can't make passkeys at all (old phones), before the page opens. */
const withoutPasskeys = (page: Page) => page.addInitScript(() => delete (window as { PublicKeyCredential?: unknown }).PublicKeyCredential)

/** A browser that says it can and then refuses, after `ms`: at once in Facebook's browser, later when he closes the dialog. */
const refusing = (page: Page, ms: number) =>
  page.addInitScript((ms) => {
    PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = async () => true
    const refuse = () => new Promise<never>((_, no) => setTimeout(() => no(new DOMException('no', 'NotAllowedError')), ms))
    navigator.credentials.create = refuse
    navigator.credentials.get = refuse
  }, ms)

const setUp = (page: Page) => page.getByRole('region', { name: 'Back up your progress' })
const account = (page: Page) => page.getByRole('region', { name: 'Backup', exact: true })
const codeSheet = (page: Page) => page.getByRole('dialog', { name: 'Your backup code' })
const signInSheet = (page: Page) => page.getByRole('dialog', { name: 'Sign in' })
const toSettings = (page: Page) => page.getByRole('link', { name: 'Settings', exact: true }).click()

/** The code on screen, 16 digits. */
async function readCode(page: Page): Promise<string> {
  const digits = codeSheet(page).getByText(/^\d( \d| {3}\d){15}$/) // the one for screen readers, digit by digit
  await expect(digits).toBeAttached()
  return (await digits.textContent())!.replace(/\D/g, '')
}

/** Settings → Back it up → name → Save. */
async function saveProgress(page: Page, name: string) {
  await page.goto('/settings')
  await setUp(page).getByRole('button', { name: 'Back it up' }).click()
  await setUp(page).getByLabel('Your name').fill(name)
  await setUp(page).getByRole('button', { name: 'Save my progress' }).click()
}

/** An account made on a phone without passkeys; returns its code. The page is on Settings after it. */
async function accountWithCode(page: Page, name = 'Dara'): Promise<string> {
  await saveProgress(page, name)
  const code = await readCode(page)
  await codeSheet(page).getByRole('button', { name: 'Done' }).click()
  await expect(account(page)).toContainText(name)
  return code
}

async function signInWithCode(page: Page, typed: string) {
  // After a sign-out: let it finish. A page closed in the middle of it comes back with the old code in the field.
  // (Only that sheet: on a phone made as new, the first run is a dialog too, and it stays.)
  await expect(page.getByRole('dialog', { name: 'Sign out' })).toHaveCount(0)
  await page.goto('/settings')
  await setUp(page).getByRole('button', { name: /Sign in$/ }).click()
  await signInSheet(page).getByLabel(/^Backup code/).fill(typed)
  await signInSheet(page).getByRole('button', { name: 'Sign in with the code' }).click()
}

async function phone(browser: Browser, ip: string) {
  const context = await browser.newContext({ baseURL: ORIGIN, serviceWorkers: 'block', extraHTTPHeaders: { 'x-forwarded-for': ip } })
  const page = await context.newPage()
  await withoutPasskeys(page)
  return { context, page }
}

const answersThere = (context: BrowserContext) => expect.poll(async () => (await serverEvents(context)).length, { timeout: 15_000 })

test('a phone without passkeys: a name, then the code; the code brings everything to another phone', async ({ page, context, browser, ip }) => {
  await withoutPasskeys(page)
  await start(page)
  await seedAnswers(page, cards.slice(0, 20))
  // The name form says where what's on this phone goes: it may be somebody else's.
  await page.goto('/settings')
  await setUp(page).getByRole('button', { name: 'Back it up' }).click()
  await expect(setUp(page)).toContainText(/The \d+ phrases you’ve started on this device go into this account\./)
  await expect(setUp(page).getByRole('button', { name: 'Save my progress' })).toBeInViewport({ ratio: 1 })
  const code = await accountWithCode(page)
  await expect(account(page)).toContainText('Backed up')
  await answersThere(context).toBe(20)
  // Settings knows it again later, behind a tap.
  await page.reload()
  await account(page).getByRole('button', { name: /^Your backup code/ }).click()
  expect(await readCode(page)).toBe(code)

  const other = await phone(browser, ip)
  await other.page.goto('/')
  await other.page.getByRole('dialog', { name: 'Getting started' }).getByRole('button', { name: /Sign in$/ }).click()
  const sheet = signInSheet(other.page)
  await expect(sheet.getByRole('button', { name: 'Fingerprint, face or PIN' })).toHaveCount(0)
  const field = sheet.getByLabel(/^Backup code/)
  const go = sheet.getByRole('button', { name: 'Sign in with the code' })
  // Typed: it groups itself.
  await field.pressSequentially('0000000000000000')
  await expect(field).toHaveValue('0000 0000 0000 0000')
  await go.click()
  const wrong = sheet.getByRole('alert')
  await expect(wrong).toHaveText('That code doesn’t match an account. Check the digits.')
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  // Between the digits and the button, and gone as soon as he changes them.
  const top = async (l: Locator) => (await l.boundingBox())!.y
  expect(await top(wrong)).toBeGreaterThan(await top(field))
  expect(await top(wrong)).toBeLessThan(await top(go))
  await field.fill('0000 0000 0000 000')
  await expect(wrong).toHaveCount(0)
  // Pasted with everything around it, in Khmer digits.
  const khmer = code.replace(/\d/g, (d) => String.fromCharCode(0x17e0 + Number(d)))
  await field.fill(`Say Khmer backup code: ${khmer.slice(0, 8)}-${khmer.slice(8)}`)
  await go.click()
  await expect(other.page.getByRole('dialog')).toHaveCount(0) // the first run is over too
  await expect(other.page.getByRole('heading', { level: 1 })).toContainText('Hello, Dara')
  await expect.poll(async () => (await storedEvents(other.page)).length).toBe(20)
  await other.context.close()
})

test('a passkey refused without a dialog doesn’t get in the way; one he closed offers the code', async ({ page, browser, ip }) => {
  await refusing(page, 5)
  await page.goto('/settings')
  await accountWithCode(page, 'Facebook')

  const other = await browser.newContext({ baseURL: ORIGIN, serviceWorkers: 'block', extraHTTPHeaders: { 'x-forwarded-for': ip } })
  const p = await other.newPage()
  await refusing(p, 1200)
  await saveProgress(p, 'Closer')
  await expect(setUp(p).getByRole('alert')).toHaveText('That didn’t go through. Try again whenever you’re ready.')
  await expect(setUp(p).getByRole('button', { name: 'Try again' })).toBeEnabled()
  await setUp(p).getByRole('button', { name: 'Make a backup code instead' }).click()
  await readCode(p)
  await other.close()
})

test('a new code signs out the phone that came in with the old one; Today says so there', async ({ page, browser, ip }) => {
  await withoutPasskeys(page)
  const old = await accountWithCode(page)
  const lost = await phone(browser, ip)
  await signInWithCode(lost.page, old)
  await expect(account(lost.page)).toContainText('Dara')

  await page.setViewportSize({ width: 360, height: 640 }) // where the button would lie below the edge
  await account(page).getByRole('button', { name: /^Your backup code/ }).click()
  await codeSheet(page).getByRole('button', { name: 'Make a new code' }).click()
  await expect(codeSheet(page)).toContainText('The old code stops working at once')
  await expect(codeSheet(page).getByRole('button', { name: 'Make a new code' })).toBeInViewport({ ratio: 1 })
  await codeSheet(page).getByRole('button', { name: 'Make a new code' }).click()
  await expect(codeSheet(page).getByRole('button', { name: 'Cancel' })).toHaveCount(0)
  const fresh = await readCode(page)
  expect(fresh).not.toBe(old)
  await page.reload()
  await expect(account(page)).toContainText('Backed up')

  await lost.page.goto('/')
  const line = lost.page.getByRole('button', { name: /^You’ve been signed out, so new answers aren’t backed up/ })
  await expect(line).toBeVisible()
  await lost.page.reload()
  await line.click()
  const field = signInSheet(lost.page).getByLabel(/^Backup code/)
  // The old code is there from before. Pasted over it, the new one takes its place.
  await expect(field).toHaveValue(old.replace(/(\d{4})(?=\d)/g, '$1 '))
  await field.focus()
  await lost.page.keyboard.insertText(fresh.replace(/\D/g, ''))
  await expect(field).toHaveValue(fresh.replace(/\D/g, '').replace(/(\d{4})(?=\d)/g, '$1 '))
  await signInSheet(lost.page).getByRole('button', { name: 'Sign in with the code' }).click()
  await expect(lost.page.getByRole('heading', { level: 1 })).toContainText('Hello, Dara')
  await expect(line).toHaveCount(0)
  await lost.context.close()
})

test('a shared phone: the next person is asked whose answers these are, and nothing mixes by itself', async ({ page, context }) => {
  await withoutPasskeys(page)
  await start(page)
  await seedAnswers(page, cards.slice(0, 12))
  const sister = await accountWithCode(page, 'Sister')
  await expect(account(page)).toContainText('Backed up')
  await account(page).getByRole('button', { name: 'Sign out' }).click()
  const out = page.getByRole('dialog', { name: 'Sign out' })
  await expect(out).toContainText('Only your backup code gets you back in')
  await out.getByRole('button', { name: /^Keep my progress/ }).click()
  await expect(setUp(page)).toBeVisible()

  // Brother: "No, remove them". His account starts empty, hers has it all.
  await saveProgress(page, 'Brother')
  const ask = page.getByRole('dialog', { name: 'Are these answers yours?' })
  await expect(ask).toContainText('This device has 12 answers from another account.')
  await expect(ask).toContainText('They stay in the other account.')
  await ask.getByRole('button', { name: /^No, remove them/ }).click()
  await codeSheet(page).getByRole('button', { name: 'Done' }).click()
  // The app starts again: nothing of hers stays in its memory, and he is asked what every new person is. Also after a reload.
  await expect(page.getByRole('dialog', { name: 'Getting started' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Already have an account/ })).toHaveCount(0) // he's in his
  await page.reload()
  await dismissIntro(page)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hello, Brother')
  await toSettings(page)
  await expect(account(page)).toContainText('Brother')
  await expect.poll(async () => (await storedEvents(page)).length).toBe(0)
  await expect(account(page)).toContainText('Backed up')
  expect(await serverEvents(context)).toHaveLength(0)

  // Sister again, on his empty phone: no question, and hers come back.
  await account(page).getByRole('button', { name: 'Sign out' }).click()
  await out.getByRole('button', { name: /^Keep my progress/ }).click()
  await signInWithCode(page, sister)
  await expect(account(page)).toContainText('Sister')
  await expect.poll(async () => (await storedEvents(page)).length).toBe(12)
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hello, Sister')
  await expect(page.getByRole('dialog', { name: 'Getting started' })).toHaveCount(0)
  await toSettings(page)

  // A new account, and this time they are hers.
  await account(page).getByRole('button', { name: 'Sign out' }).click()
  await out.getByRole('button', { name: /^Keep my progress/ }).click()
  await expect(setUp(page)).toBeVisible() // signed out: the next line opens the page anew
  await saveProgress(page, 'Sister 2')
  await ask.getByRole('button', { name: /^Yes, add them/ }).click()
  await codeSheet(page).getByRole('button', { name: 'Done' }).click()
  await answersThere(context).toBe(12)
})

test('a shared phone, and the code can’t be made: the app starts again for the next person all the same', async ({ page, context }) => {
  await start(page)
  await seedAnswers(page, cards.slice(0, 5))
  await turnOnSync(page, { name: 'Sister' })
  await answersThere(context).toBe(5)
  await toSettings(page)
  await account(page).getByRole('button', { name: 'Sign out' }).click()
  await page.getByRole('dialog', { name: 'Sign out' }).getByRole('button', { name: /^Keep my progress/ }).click()
  await expect(setUp(page)).toBeVisible()
  await page.route('**/api/auth/code', (r) => r.abort())
  await setUp(page).getByRole('button', { name: 'Back it up' }).click()
  await setUp(page).getByLabel('Your name').fill('Brother')
  await setUp(page).getByRole('button', { name: 'Save my progress' }).click()
  await page.getByRole('dialog', { name: 'Are these answers yours?' }).getByRole('button', { name: /^No, remove them/ }).click()
  await dismissIntro(page)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hello, Brother')
  await expect.poll(async () => (await storedEvents(page)).length).toBe(0)
})

for (const how of ['✕', 'Escape', 'a reload'])
  test(`${how} at the question stops the sign-in, on the server too`, async ({ page, browser, ip, context }) => {
    const other = await phone(browser, ip)
    const code = await accountWithCode(other.page, 'Other')

    await withoutPasskeys(page)
    await start(page)
    await seedAnswers(page, cards.slice(0, 5))
    await accountWithCode(page, 'Dara')
    await answersThere(context).toBe(5)
    await account(page).getByRole('button', { name: 'Sign out' }).click()
    await page.getByRole('button', { name: /^Keep my progress/ }).click()
    await signInWithCode(page, code)
    const ask = page.getByRole('dialog', { name: 'Are these answers yours?' })
    await expect(ask).toBeVisible()
    // The app comes back to the front, which syncs: not with the wrong account.
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await page.waitForTimeout(500)
    if (how !== 'a reload') {
      if (how === '✕') await ask.getByRole('button', { name: 'Close' }).click()
      else await page.keyboard.press('Escape')
      await expect(ask).toBeHidden()
      await expect(signInSheet(page)).toBeVisible() // only the top one closed
      await expect(signInSheet(page).getByRole('alert')).toHaveCount(0)
    } else await page.goto('/')
    await expect.poll(async () => (await context.request.get('/api/me')).status()).toBe(401)
    expect(await storedEvents(page)).toHaveLength(5)
    expect(await serverEvents(other.context)).toHaveLength(0)
    await other.context.close()
  })

test('open twice (a tab beside the Home Screen app): signing out and in again reaches both', async ({ page, context }) => {
  await withoutPasskeys(page)
  await start(page)
  await seedAnswers(page, cards.slice(0, 6))
  await accountWithCode(page, 'Sister')
  await expect(account(page)).toContainText('Backed up')
  const second = await context.newPage()
  await withoutPasskeys(second)
  await second.goto('/')
  await expect(second.getByRole('heading', { level: 1 })).toContainText('Hello, Sister')

  await account(page).getByRole('button', { name: 'Sign out' }).click()
  await page.getByRole('button', { name: /^Remove it from this device/ }).click()
  await expect(second.getByRole('dialog', { name: 'Getting started' })).toBeVisible()
  await page.getByRole('dialog', { name: 'Getting started' }).waitFor()
  await accountWithCode(page, 'Brother')
  await expect(second.getByRole('heading', { level: 1 })).toContainText('Hello, Brother')
  await second.evaluate(() => window.dispatchEvent(new Event('online'))) // a sync of the second one
  await expect(account(page)).toContainText('Backed up')
  await page.reload()
  await expect(account(page)).toContainText('Brother')
  expect(await serverEvents(context)).toHaveLength(0)
  expect(await storedEvents(page)).toHaveLength(0)
})

test('open twice, no account: the old tab knows the answers given in the Home Screen app, and its account gets them', async ({ page, context }) => {
  await withoutPasskeys(page)
  await start(page)
  const welcome = page.getByText('Let’s learn your first phrases')
  await expect(welcome).toBeVisible()
  const app = await context.newPage()
  await app.goto('/')
  await seedAnswers(app, cards.slice(0, 8))
  await app.close()
  // He comes back to the tab (which was never closed, so nothing may load it again from here on).
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(welcome).toHaveCount(0)

  await toSettings(page)
  await setUp(page).getByRole('button', { name: 'Back it up' }).click()
  await setUp(page).getByLabel('Your name').fill('Dara')
  await setUp(page).getByRole('button', { name: 'Save my progress' }).click()
  await codeSheet(page).getByRole('button', { name: 'Done' }).click()
  await expect(account(page)).toContainText('Backed up')
  await answersThere(context).toBe(8)
})

test('sign out and remove: the phone is as new, and the code brings it all back', async ({ page }) => {
  await withoutPasskeys(page)
  await start(page)
  await seedAnswers(page, cards.slice(0, 8))
  const code = await accountWithCode(page)
  await expect(account(page)).toContainText('Backed up')
  await account(page).getByRole('button', { name: 'Sign out' }).click()
  await page.getByRole('button', { name: /^Remove it from this device/ }).click()
  await expect(page.getByRole('dialog', { name: 'Getting started' })).toBeVisible()
  expect(await storedEvents(page)).toHaveLength(0)
  await page.reload()
  await expect(page.getByRole('dialog', { name: 'Getting started' })).toBeVisible()

  await signInWithCode(page, code)
  await expect(account(page)).toContainText('Dara')
  await expect.poll(async () => (await storedEvents(page)).length).toBe(8)
})

test('signing out without a connection is finished later, before the next person comes', async ({ page, context }) => {
  await withoutPasskeys(page)
  await accountWithCode(page, 'Sister')
  // Only the server is out of reach, so that the page itself can still reload.
  await page.route('**/api/**', (r) => r.abort('internetdisconnected'))
  await account(page).getByRole('button', { name: 'Sign out' }).click()
  await page.getByRole('button', { name: /^Remove it from this device/ }).click()
  await expect(page.getByRole('dialog', { name: 'Getting started' })).toBeVisible()
  expect((await context.request.get('/api/me')).status()).toBe(200) // still alive on the server

  await page.unroute('**/api/**')
  await page.reload()
  await expect(page.getByRole('dialog', { name: 'Getting started' })).toBeVisible()
  await expect.poll(async () => (await context.request.get('/api/me')).status()).toBe(401)
  await accountWithCode(page, 'Brother')
})

test('the browser cleared the phone but the login lives on: everything comes back by itself', async ({ page }) => {
  await withoutPasskeys(page)
  await start(page)
  await seedAnswers(page, cards.slice(0, 30))
  await accountWithCode(page)
  await expect(account(page)).toContainText('Backed up')
  await page.goto('/manifest.webmanifest') // nothing holds the database open here
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        localStorage.clear()
        const gone = indexedDB.deleteDatabase('khmer-daily')
        gone.onsuccess = () => resolve()
        gone.onerror = gone.onblocked = () => reject(new Error('still open'))
      }),
  )
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hello, Dara')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect.poll(async () => (await storedEvents(page)).length).toBe(30)
  // The code itself is gone from this phone, and Settings says what to do.
  await toSettings(page)
  await account(page).getByRole('button', { name: /^Your backup code/ }).click()
  await expect(codeSheet(page)).toContainText('This device doesn’t know your code')
})

test('delete the account: gone from the server and the phone', async ({ page, context }) => {
  await start(page)
  await seedAnswers(page, cards.slice(0, 5))
  await turnOnSync(page)
  await answersThere(context).toBe(5)
  await toSettings(page)
  await page.getByRole('button', { name: 'Delete my account and progress' }).click()
  const sheet = page.getByRole('dialog', { name: 'Delete my account and progress' })
  await expect(sheet).toContainText('for Say Khmer and Say English')
  await sheet.getByRole('button', { name: 'Delete everything' }).click()
  await expect(page.getByRole('dialog', { name: 'Getting started' })).toBeVisible()
  expect(await storedEvents(page)).toHaveLength(0)
  expect((await context.request.get('/api/me')).status()).toBe(401)
  // The passkey is still in the phone's settings, but opens nothing.
  await page.goto('/settings')
  await setUp(page).getByRole('button', { name: /Sign in$/ }).click()
  await signInSheet(page).getByRole('button', { name: 'Fingerprint, face or PIN' }).click()
  await expect(signInSheet(page).getByRole('alert')).toContainText('This passkey isn')
})

test('without an account: delete the answers on this phone', async ({ page }) => {
  await page.goto('/settings')
  await expect(setUp(page)).toBeVisible()
  await expect(page.getByRole('region', { name: 'Your data' })).toHaveCount(0) // nothing yet
  await seedAnswers(page, cards.slice(0, 4))
  await page.getByRole('button', { name: 'Delete my progress on this device' }).click()
  const sheet = page.getByRole('dialog', { name: 'Delete my progress on this device' })
  await expect(sheet).toContainText('Your 4 answers')
  await sheet.getByRole('button', { name: 'Delete everything' }).click()
  await expect(page.getByRole('dialog', { name: 'Getting started' })).toBeVisible()
  expect(await storedEvents(page)).toHaveLength(0)
})

test('an account without a code gets a line on Today until it has one', async ({ page }) => {
  await start(page)
  await addAuthenticator(page)
  // The connection goes right after the passkey: an account from before the codes looks the same.
  await page.route('**/api/auth/code', (r) => r.abort())
  await saveProgress(page, 'Sam')
  await expect(account(page)).toContainText('Sam')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.unroute('**/api/auth/code')
  await page.goto('/')
  await page.getByRole('button', { name: /^If you lose this device, you could lose your account/ }).click()
  await page.getByRole('dialog', { name: 'Make a backup code' }).getByRole('button', { name: 'Make a backup code' }).click()
  await readCode(page)
  await codeSheet(page).getByRole('button', { name: 'Close' }).click()
  await expect(page.getByText(/^If you lose this device, you could/)).toHaveCount(0)
})

test('no room on the server: he hears it before he types his name', async ({ page }) => {
  await page.route('**/api/auth/open', (r) => r.fulfill({ status: 403, json: { error: 'There’s no room for new accounts right now. Your progress stays on this device.' } }))
  await page.goto('/settings')
  await setUp(page).getByRole('button', { name: 'Back it up' }).click()
  await expect(setUp(page).getByRole('alert')).toContainText('Your progress stays on this device.')
  await expect(setUp(page).getByLabel('Your name')).toHaveCount(0)
})

test('the clock jumps back during a card: the answer counts, and the backup goes on', async ({ page, context }) => {
  await page.clock.install()
  await start(page)
  await turnOnSync(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await gotIt(page)
  await expect(page.locator('footer').getByRole('button', { name: /^(Next|Show (?:the meaning|the Khmer|one answer))/ })).toBeVisible()
  await page.clock.setSystemTime(Date.now() - 90_000)
  await gotIt(page)
  await page.getByRole('button', { name: 'End session' }).click()
  await answersThere(context).toBe(2)
  for (const e of await storedEvents(page)) expect(e.durationMs).toBeGreaterThanOrEqual(0)
})

// The address en.localhost can't have a passkey for localhost (en.example.com can for example.com): the code steps in by itself.
test('Say English says it all in Khmer', async ({ browser, ip }) => {
  const other = await newDevice(browser, ip, { baseURL: ORIGIN.replace('//', '//en.') })
  await other.page.goto('/settings')
  await other.page.getByRole('button', { name: 'បម្រុងទុក', exact: true }).click()
  await other.page.getByLabel('ឈ្មោះរបស់អ្នក').fill('ដារ៉ា')
  await other.page.getByRole('button', { name: 'បម្រុងទុក', exact: true }).click()
  await other.page.getByRole('dialog', { name: 'លេខកូដបម្រុងរបស់អ្នក' }).getByRole('button', { name: 'រួចរាល់' }).click()
  await expect(other.page.getByRole('region', { name: 'ការបម្រុងទុក', exact: true })).toContainText('ដារ៉ា')
  await other.context.close()
})
