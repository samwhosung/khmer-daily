import type { Page } from '@playwright/test'
import { noteAudio, phrasebookSide } from '../../src/shared/content'
import { deck, expect, noteById, ORIGIN, pastTopics, seedAnswers, SHOW, test, toLevel } from './helpers'

// In an emergency: the numbers to call on top of the emergencies theme and of a search, and phrases that play without signal.
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

const sections = deck.emergency!
const first = noteById(sections[0].notes[0])
const numbers = (page: Page) => page.getByRole('region', { name: 'Emergency numbers' })
const kept = (page: Page, file: string) => page.evaluate(async (url) => !!(await (await caches.open('kd-audio')).match(url)), `/content/audio/${file}`)

test('the topic with the emergency phrases has the numbers to call on top', async ({ page }) => {
  await page.goto('/phrases')
  await page.getByRole('link', { name: /Emergencies/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Emergencies' })).toBeVisible()
  for (const [who, number] of [['Ambulance', '119'], ['Police', '117'], ['Fire', '118']])
    await expect(numbers(page).getByRole('link', { name: `Call ${who}: ${number}` })).toHaveAttribute('href', `tel:${number}`)
  await expect(page.getByRole('link', { name: 'Police hotline for foreigners: 031 201 2345' })).toHaveAttribute('href', 'tel:+855312012345')
  await expect(page.getByRole('link', { name: 'Police hotline for foreigners: 031 601 2345' })).toHaveAttribute('href', 'tel:+855316012345')
})

test('the page it had before leads there; in English Daily, home', async ({ page }) => {
  await page.goto('/emergency')
  await expect(page).toHaveURL(/\/phrases\?theme=emergency$/)
  await expect(numbers(page)).toBeVisible()
  await page.goto(`${ORIGIN.replace('//', '//en.')}/emergency`)
  await expect(page).toHaveURL(/en\.localhost:\d+\/$/)
})

test('a search for the police or an ambulance has the numbers on top', async ({ page }) => {
  await page.goto('/phrases')
  for (const [typed, there] of [['ambulance', 1], ['how much', 0], ['call the police', 1]] as const) {
    await page.getByRole('searchbox').fill(typed)
    await expect(page.getByText(/^[\d,]+ match(es)?$/).or(page.getByText('Close matches')).first()).toBeVisible()
    await expect(numbers(page)).toHaveCount(there)
  }
  await expect(numbers(page).getByRole('link', { name: 'Call Police: 117' })).toBeVisible()
})

test('its sounds are on the phone once someone has opened it, so they play without signal', async ({ page }) => {
  await page.goto('/phrases?theme=emergency')
  const last = noteById(sections.at(-1)!.notes.at(-1)!)
  for (const n of [first, last]) await expect.poll(() => kept(page, noteAudio(n, phrasebookSide(n)).audio)).toBe(true)
})

test('someone who studies has the sounds without ever opening the topic', async ({ page }) => {
  await page.goto('/')
  await seedAnswers(page, [`${first.id}:say`])
  // It waits a while first: the start of the app has the connection to itself (lib/nextSounds.ts).
  await expect.poll(() => kept(page, noteAudio(first, phrasebookSide(first)).audio), { timeout: 30_000 }).toBe(true)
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
