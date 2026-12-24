import { spawn } from 'node:child_process'
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { createServer, type AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import trust from '../../src/web/lib/i18n/trust'
import { deck, dismissIntro, expect, gotIt, noteByEnglish, start, studyCounts, test, todayCounts, ORIGIN } from './helpers'

test.use({ serviceWorkers: 'allow' })

test('service worker: installable, and the app opens and works offline after the first visit', async ({ page, context }) => {
  // The first visit installs the worker, without a word: its sounds aren't there yet.
  await start(page)
  await page.evaluate(() => navigator.serviceWorker.ready)

  // Registered and active; the manifest is linked.
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)
  expect(scope).toBe(`${ORIGIN}/`)
  const manifest = await page.evaluate(async () => {
    const href = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')?.href
    return href ? ((await (await fetch(href)).json()) as { name: string; display: string; icons: unknown[] }) : null
  })
  expect(manifest).toMatchObject({ name: 'Khmer Daily', display: 'standalone' })
  expect(manifest!.icons.length).toBeGreaterThanOrEqual(3)

  // Offline from here on: a cold reload, then every tab.
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hello')
  await expect(page.getByRole('button', { name: 'Let’s go' })).toBeVisible()
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)

  await page.getByRole('link', { name: 'Phrases', exact: true }).click()
  await page.getByRole('searchbox', { name: 'Search phrases' }).fill('how much')
  await expect(page.getByRole('main').getByRole('link').first()).toContainText(noteByEnglish('How much?').r)
  await page.getByRole('link', { name: 'Stats', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Stats', level: 1 })).toBeVisible()

  // A deep link straight into the app while offline (navigateFallback).
  await page.goto(`/phrases/${deck.notes[0].id}`)
  await expect(page.getByRole('heading', { name: 'Your progress' })).toBeVisible()

  // Study offline.
  await page.goto('/study')
  await gotIt(page)
  await expect.poll(() => studyCounts(page)).toEqual({ new: 6, learning: 1, due: 0 })
  await page.getByRole('button', { name: 'End session' }).click()
  await page.reload()
  await expect.poll(() => todayCounts(page)).toEqual({ new: 6, learning: 1, due: 0 })
})

test('coming back to the foreground looks for a new version of the app', async ({ page }) => {
  await start(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  const checks = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    let n = 0
    const update = registration.update.bind(registration)
    registration.update = () => (n++, update())
    document.dispatchEvent(new Event('visibilitychange'))
    return n
  })
  expect(checks).toBe(1)
})

test('service worker: the admin link still reaches the server once the worker controls the page', async ({ page }) => {
  await start(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await page.goto('/api/admin-link/e2e-admin-link-token-0123456789abcdef')
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByRole('region', { name: /Hardest cards/ })).toBeVisible()
})

test('an update on someone’s very first visit, still open: Reload starts the new version', async ({ page }) => {
  // Its own server on a copy of the client, so that a new version can come out.
  const dir = mkdtempSync(path.join(tmpdir(), 'kd-update-'))
  const web = path.join(dir, 'web')
  cpSync('dist/web', web, { recursive: true })
  mkdirSync(path.join(dir, 'data'))
  const port = await new Promise<number>((done) => {
    const s = createServer().listen(0, () => {
      const { port } = s.address() as AddressInfo
      s.close(() => done(port))
    })
  })
  const origin = `http://localhost:${port}`
  const server = spawn(process.execPath, ['--experimental-sqlite', '--import', './tests/e2e/tone.mjs', 'dist/server/index.mjs'], {
    env: { ...process.env, NODE_ENV: 'production', PORT: String(port), RP_ID: 'localhost', ORIGIN: origin, DATA_DIR: path.join(dir, 'data'), CONTENT_DIR: './content', WEB_DIR: web },
  })
  try {
    await expect.poll(() => fetch(`${origin}/healthz`).then((r) => r.ok, () => false)).toBe(true)
    await page.goto(origin)
    await dismissIntro(page)
    await page.evaluate(() => navigator.serviceWorker.ready)

    // It comes out during his session: no word of it until he's back on Today.
    await page.getByRole('button', { name: 'Let’s go' }).click()
    await expect(page.getByRole('button', { name: 'End session' })).toBeVisible()
    appendFileSync(path.join(web, 'sw.js'), '\n// a new version')
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      const arrived = new Promise<void>((done) =>
        registration.addEventListener('updatefound', () => {
          const worker = registration.installing!
          worker.addEventListener('statechange', () => worker.state !== 'installing' && done())
        }),
      )
      document.dispatchEvent(new Event('visibilitychange'))
      await arrived
    })
    const message = page.getByRole('status').filter({ hasText: 'New version available' })
    await page.waitForTimeout(300)
    await expect(message).toHaveCount(0)
    await page.getByRole('button', { name: 'End session' }).click()
    await expect(message).toBeVisible()
    // At 130 and 150 % phone text both its buttons are still on the screen.
    for (const width of [277, 240]) {
      await page.setViewportSize({ width, height: 427 })
      for (const name of ['Reload', 'Later']) await expect(message.getByRole('button', { name })).toBeInViewport({ ratio: 1 })
    }

    // A sound that won't load is said in the same place: one line at a time, or its ✕ and Reload would lie on each other.
    await page.setViewportSize({ width: 390, height: 844 }) // the tabs are at the bottom there
    await page.getByRole('link', { name: 'Phrases', exact: true }).click()
    await page.getByRole('link', { name: /^Basics/ }).click()
    await page.context().route('**/content/audio/**', (r) => r.abort())
    await page.evaluate(() => caches.delete('kd-audio'))
    await page.getByRole('main').getByRole('button', { name: /^Play/ }).first().click()
    const silent = page.getByRole('status').filter({ hasText: trust.en.noSound })
    await expect(silent).toBeVisible()
    await expect(message).toHaveCount(0)
    await silent.getByRole('button', { name: 'Close' }).click()
    await expect(message).toBeVisible()

    // A full phone: that a setting wasn't kept is said in the same place, and comes first.
    await page.evaluate(() => {
      const { put } = IDBObjectStore.prototype
      IDBObjectStore.prototype.put = function (...args) {
        if (this.name === 'settings') throw new DOMException('full', 'QuotaExceededError')
        return put.apply(this, args)
      }
    })
    await page.getByRole('link', { name: 'Settings', exact: true }).click()
    await page.getByRole('radio', { name: 'Dark' }).click()
    const unsaved = page.getByRole('alert').filter({ hasText: trust.en.settingNotSaved })
    await expect(unsaved).toBeVisible()
    await expect(message).toHaveCount(0)
    await unsaved.getByRole('button', { name: 'Close' }).click()
    await expect(message).toBeVisible()
    await Promise.all([page.waitForEvent('load', { timeout: 10_000 }), message.getByRole('button', { name: 'Reload' }).click()])
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings')
    await expect(message).toHaveCount(0)
  } finally {
    server.kill()
    rmSync(dir, { recursive: true, force: true })
  }
})
