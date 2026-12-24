import type { Page } from '@playwright/test'
import { noteAudio, phrasebookSide } from '../../src/shared/content'
import { deck, expect, noteById, ORIGIN, pastTopics, seedAnswers, SHOW, test, toLevel } from './helpers'

// The Emergency page: one tap from the phrasebook, numbers that call, phrases to play and to show, without signal too.
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

const sections = deck.emergency!
const first = noteById(sections[0].notes[0])
const heading = (page: Page) => page.getByRole('heading', { level: 1, name: 'Emergency' })

test('from the phrasebook to a number or a phrase, and back', async ({ page }) => {
  await page.goto('/phrases')
  await page.getByRole('link', { name: 'Emergency' }).click()
  await expect(heading(page)).toBeVisible()
  for (const [who, number] of [['Ambulance', '119'], ['Police', '117'], ['Fire', '118']])
    await expect(page.getByRole('link', { name: `Call ${who}: ${number}` })).toHaveAttribute('href', `tel:${number}`)
  await expect(page.getByRole('link', { name: 'Police hotline for foreigners: 031 201 2345' })).toHaveAttribute('href', 'tel:+855312012345')
  await expect(page.getByRole('link', { name: 'Police hotline for foreigners: 031 601 2345' })).toHaveAttribute('href', 'tel:+855316012345')
  for (const s of sections) {
    const list = page.getByRole('region', { name: s.label })
    await expect(list.getByRole('listitem')).toHaveCount(s.notes.length)
  }

  // A tap shows it to whoever is there; the phone's Back closes that, not the page.
  await page.getByRole('button', { name: first.en }).first().click()
  const big = page.getByRole('dialog')
  await expect(big.locator('p[lang=km]')).toHaveText(first.km.replaceAll(' ', ''))
  await page.goBack()
  await expect(big).toBeHidden()
  await expect(heading(page)).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Phrases' })).toBeVisible()
})

test('the tile with the emergency phrases leads to the numbers too', async ({ page }) => {
  await page.goto('/phrases?theme=emergency')
  await page.getByRole('link', { name: 'Emergency numbers 119, 117, 118, and phrases to show someone' }).click()
  await expect(heading(page)).toBeVisible()
})

test('a search for the police or an ambulance has the numbers on top', async ({ page }) => {
  await page.goto('/phrases')
  const numbers = page.getByRole('link', { name: /^Emergency numbers 119, 117, 118/ })
  for (const [typed, there] of [['ambulance', 1], ['how much', 0], ['call the police', 1]] as const) {
    await page.getByRole('searchbox').fill(typed)
    await expect(page.getByText(/^[\d,]+ match(es)?$/).or(page.getByText('Close matches')).first()).toBeVisible()
    await expect(numbers).toHaveCount(there)
  }
  await numbers.click()
  await expect(heading(page)).toBeVisible()
})

test('its sounds are on the phone once someone has opened it, so it plays without signal', async ({ page, context }) => {
  await page.goto('/emergency')
  const file = `/content/audio/${noteAudio(first, phrasebookSide(first)).audio}`
  const kept = () => page.evaluate(async (url) => !!(await (await caches.open('kd-audio')).match(url)), file)
  await expect.poll(kept).toBe(true)
  const last = noteById(sections.at(-1)!.notes.at(-1)!)
  await expect.poll(() => page.evaluate(async (url) => !!(await (await caches.open('kd-audio')).match(url)), `/content/audio/${noteAudio(last, phrasebookSide(last)).audio}`)).toBe(true)
  await context.setOffline(true)
  await page.getByRole('button', { name: first.en }).first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('the numbers are there even when the phrases can’t load', async ({ page }) => {
  await page.route('**/content/deck.json', (r) => r.abort())
  await page.goto('/emergency')
  await expect(page.getByRole('link', { name: 'Call Ambulance: 119' })).toBeVisible()
  // The numbers are there before the phrases have failed: only then may they load again.
  const again = page.getByRole('button', { name: 'Try again' })
  await expect(again).toBeVisible()
  await page.unroute('**/content/deck.json')
  await again.click()
  await expect(page.getByRole('button', { name: first.en }).first()).toBeVisible()
})

test('someone who studies has the sounds without ever opening the page', async ({ page }) => {
  await page.goto('/')
  await seedAnswers(page, [`${first.id}:say`])
  const file = `/content/audio/${noteAudio(first, phrasebookSide(first)).audio}`
  // It waits a while first: the start of the app has the connection to itself (lib/nextSounds.ts).
  await expect.poll(() => page.evaluate(async (url) => !!(await (await caches.open('kd-audio')).match(url)), file), { timeout: 30_000 }).toBe(true)
})

test('a new person has them once the first run is done, before a session and without starting the app again', async ({ page }) => {
  await page.goto('/')
  await toLevel(page)
  const run = page.getByRole('dialog', { name: 'Getting started' })
  await run.getByRole('button', { name: 'Next' }).click()
  await pastTopics(page)
  // Longer than the look at the start waits (START_WAIT_MS): that one finds no answers yet.
  await page.waitForTimeout(16_000)
  for (let i = 0; i < 2; i++) {
    await run.getByRole('button', { name: new RegExp(`^${SHOW}`) }).click()
    await run.getByRole('button', { name: /^Got it/ }).click()
  }
  const files = sections.flatMap((s) => s.notes.map((id) => `/content/audio/${noteAudio(noteById(id), phrasebookSide(noteById(id))).audio}`))
  const missing = () =>
    page.evaluate(async (urls) => {
      const cache = await caches.open('kd-audio')
      return (await Promise.all(urls.map((u) => cache.match(u)))).filter((r) => !r).length
    }, files)
  await expect.poll(missing, { timeout: 30_000 }).toBe(0)
})

test('English Daily has no such page', async ({ page }) => {
  await page.goto(`${ORIGIN.replace('//', '//en.')}/emergency`)
  await expect(page).toHaveURL(/en\.localhost:\d+\/$/)
})
