import { readFileSync } from 'node:fs'
import { test as base, expect, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test'
import type { Rating, StudyEvent, SyncResponse } from '../../src/shared/api'
import { cueFor, deckCards, isDialogue, levelSkips, SAY_LEVEL, situationOf, type ArtFile, type Deck, type Note } from '../../src/shared/content'
import { withoutAdult } from '../../src/web/lib/adult'
import { planDeck } from '../../src/web/lib/plan'

export const ORIGIN = `http://localhost:${process.env.E2E_PORT ?? 8787}`

const builtDeck = JSON.parse(readFileSync(new URL('../../content/deck.json', import.meta.url), 'utf8')) as Deck
/** The deck in the order of someone who skipped the first run: everyday life, no topics (lib/plan.ts). */
export const deck = planDeck(builtDeck, [])
/** ...and as he sees it: the 18+ phrases start off (lib/adult.ts). */
export const shownNotes = planDeck(withoutAdult(builtDeck), []).notes
/** What the phrasebook counts under its title: conversations are no phrases. */
export const phrasesIn = (notes: Note[]): number => notes.filter((n) => !n.lines).length
/** ...from a starting level on: with topics, a level also changes the order of what's still to come. */
export const deckAtLevel = (level: number) => planDeck(withoutAdult(builtDeck), [], level)
/** The English course (deck/build_en.py), in the same order: that of someone who skipped the first run. */
export const deckEn = planDeck(JSON.parse(readFileSync(new URL('../../content/deck-en.json', import.meta.url), 'utf8')) as Deck, [])

/** The first phrase of someone who understands a lot and can't say it: after the basics. */
export const firstToSay = (d: Deck): Note => {
  const from = planDeck(withoutAdult(d), [], SAY_LEVEL)
  return from.notes.filter((n) => n.dir.includes('S') && !levelSkips(from, n, SAY_LEVEL)).sort((a, b) => a.pos - b.pos)[0]
}

type Credential = Awaited<ReturnType<Authenticator['credentials']>>[number]

export interface Authenticator {
  credentials: () => Promise<
    { credentialId: string; isResidentCredential: boolean; rpId?: string; privateKey: string; userHandle?: string; signCount: number }[]
  >
  addCredential: (credential: Credential) => Promise<void>
}

/**
 * A platform passkey authenticator (like a phone's) on this page, via CDP. It belongs
 * to the tab, so it survives reloads and navigations.
 */
export async function addAuthenticator(page: Page): Promise<Authenticator> {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  })
  return {
    credentials: async () => (await cdp.send('WebAuthn.getCredentials', { authenticatorId })).credentials,
    addCredential: async (credential) => {
      await cdp.send('WebAuthn.addCredential', { authenticatorId, credential })
    },
  }
}

let ipCounter = 0

/**
 * The server rate-limits /api/auth per client IP (30/min) and trusts the last
 * X-Forwarded-For hop (Caddy sets it in production). Give each test its own "IP" so a
 * parallel run doesn't trip the limiter.
 */
export function fakeIp(workerIndex: number) {
  ipCounter++
  return `10.${workerIndex % 250}.${Math.floor(ipCounter / 250) % 250}.${(ipCounter % 250) + 1}`
}

export const test = base.extend<{ ip: string }>({
  ip: async ({}, use, testInfo) => use(fakeIp(testInfo.workerIndex)),
  extraHTTPHeaders: async ({ ip }, use) => use({ 'x-forwarded-for': ip }),
})
export { expect }

/** What a question's big button may say (i18n/cards.ts `show`), as part of a pattern. */
export const SHOW = 'Show (the meaning|the Khmer|one answer)'

/** What the study screen's big button says, as rendered (its keyboard hint is part of the name). */
const bar = (page: Page, label: string) => page.locator('footer').getByRole('button', { name: new RegExp(`^${label}`) })

/** Go past any first looks (a new phrase is shown before it's asked) to the next question. */
export async function toQuestion(page: Page, { next, showAnswer } = { next: 'Next', showAnswer: SHOW }) {
  for (let i = 0; i < 4; i++) {
    await expect(bar(page, next).or(bar(page, showAnswer))).toBeVisible()
    if (await bar(page, showAnswer).isVisible()) return
    await bar(page, next).click()
  }
  throw new Error('More than 3 first looks in a row')
}

/** Answer the next question with Got it, by tapping. */
export async function gotIt(page: Page) {
  await toQuestion(page)
  await bar(page, SHOW).click()
  await bar(page, 'Got it').click()
}

/** A second device: a fresh browser context with its own authenticator. */
export async function newDevice(browser: Browser, ip: string, options: Parameters<Browser['newContext']>[0] = {}) {
  const context = await browser.newContext({
    baseURL: ORIGIN,
    serviceWorkers: 'block',
    extraHTTPHeaders: { 'x-forwarded-for': ip },
    ...options,
  })
  const page = await context.newPage()
  const auth = await addAuthenticator(page)
  return { context, page, auth }
}

/** Open the app the way a new learner does: straight to Today, no account. Skips the first run. */
export async function start(page: Page, { keepIntro = false } = {}) {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hello')
  if (!keepIntro) await dismissIntro(page)
}

/** Settings → "Back it up" → name → passkey → the backup code. Returns to Today. */
export async function turnOnSync(page: Page, { name = 'Sam' } = {}): Promise<Authenticator> {
  const auth = await addAuthenticator(page)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  const setUp = page.getByRole('region', { name: 'Back up your progress' })
  await setUp.getByRole('button', { name: 'Back it up' }).click()
  await setUp.getByLabel('Your name').fill(name)
  await setUp.getByRole('button', { name: 'Save my progress' }).click()
  await page.getByRole('dialog', { name: 'Your backup code' }).getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('region', { name: 'Backup', exact: true })).toContainText(name)
  await page.getByRole('link', { name: 'Today', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(`Hello, ${name}`)
  return auth
}

/** A new learner who makes an account straight away (for tests that need the server). */
export async function signUp(page: Page, { name = 'Sam' } = {}): Promise<Authenticator> {
  await start(page)
  return turnOnSync(page, { name })
}

/** In the first run: past baat or jaa, to the level. */
export async function toLevel(page: Page, yes: 'baat' | 'jaa' = 'baat') {
  const intro = page.getByRole('dialog', { name: 'Getting started' })
  await intro.getByRole('button', { name: new RegExp(`^${yes}`) }).click()
  await expect(intro.getByRole('heading', { name: 'How much Khmer can you speak?' })).toBeVisible()
}

/** ...and after the level, past the topics (if the deck has some), to the first phrase. */
export async function pastTopics(page: Page) {
  const intro = page.getByRole('dialog', { name: 'Getting started' })
  const phrase = intro.getByRole('heading', { name: 'Your first phrase' })
  const none = intro.getByRole('button', { name: 'Just everyday life' })
  await expect(phrase.or(none)).toBeVisible()
  if (await none.isVisible()) await none.click()
  await expect(phrase).toBeVisible()
}

/** Skips the first run (baat or jaa, level, topics, first phrase). */
export async function dismissIntro(page: Page) {
  const intro = page.getByRole('dialog', { name: 'Getting started' })
  await expect(intro).toBeVisible()
  await intro.getByRole('button', { name: 'Skip' }).click()
  await expect(intro).toBeHidden()
}

/** Settings → "Sign in" with the passkey on this device → Today. Works on a fresh device too. */
export async function signIn(page: Page, name = 'Sam') {
  await page.goto('/settings')
  await page.getByRole('region', { name: 'Back up your progress' }).getByRole('button', { name: /Sign in$/ }).click()
  await page.getByRole('dialog', { name: 'Sign in' }).getByRole('button', { name: 'Fingerprint, face or PIN' }).click()
  await expect(page.getByRole('region', { name: 'Backup', exact: true })).toContainText(name)
  await page.getByRole('link', { name: 'Today', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(`Hello, ${name}`)
}

/** Copy every passkey from one authenticator to another (the same passkey on a second device). */
export async function copyPasskeys(from: Authenticator, to: Authenticator) {
  for (const c of await from.credentials()) await to.addCredential(c)
}

async function fromServer(context: BrowserContext): Promise<SyncResponse> {
  const res = await context.request.post(`${ORIGIN}/api/sync`, {
    data: { since: 0, events: [] },
    headers: { Origin: ORIGIN },
  })
  expect(res.ok()).toBe(true)
  return (await res.json()) as SyncResponse
}

/** The server's copy of this user's review log (uses the page's session cookie). */
export const serverEvents = async (context: BrowserContext) => (await fromServer(context)).events

/** ...and of the settings. */
export const serverSettings = async (context: BrowserContext) => (await fromServer(context)).settings

/** This device's own review log, oldest first (IndexedDB). */
export async function storedEvents(page: Page): Promise<StudyEvent[]> {
  const all = await page.evaluate(
    () =>
      new Promise<StudyEvent[]>((resolve, reject) => {
        const open = indexedDB.open('khmer-daily')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const q = open.result.transaction('events').objectStore('events').getAll()
          q.onsuccess = () => (open.result.close(), resolve(q.result as StudyEvent[]))
          q.onerror = () => reject(q.error)
        }
      }),
  )
  return all.sort((a, b) => a.at - b.at)
}

/** The cards that bring in a deck's first `n` phrases (no adult ones), for seedAnswers: someone about n / 15 days in. */
export const firstCards = (n: number, d: Deck = deck): string[] =>
  d.notes
    .filter((x) => !x.adult)
    .sort((a, b) => a.pos - b.pos)
    .slice(0, n)
    .map((x) => `${x.id}:${x.dir.includes('L') ? 'listen' : 'say'}`)

/** One to five, then a thousand: with those words Today offers the number drill in Say Khmer. */
export const firstNumbers = ['n1', 'n2', 'n3', 'n4', 'n5', 'price-1000'].map((id) => `${id}:listen`)

/** Three of four phrases have a drawing that is clear without words, whatever the built content says: Pictures needs ten. Before the page opens. */
export async function clearDrawings(page: Page) {
  const art = JSON.parse(readFileSync(new URL('../../content/art.json', import.meta.url), 'utf8')) as ArtFile
  const clear = deck.notes.filter((n, i) => i % 4 && art.svg[n.id]).map((n) => n.id)
  await page.route('**/content/art.json', (r) => r.fulfill({ json: { ...art, version: 'e2e-clear', clear } }))
}

/** Puts answers in this device's log, as if given `daysAgo`, and reloads. */
export async function seedAnswers(page: Page, cards: string[], daysAgo = 1, rating: Rating = 3) {
  await page.evaluate(
    ({ cards, at, rating }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('khmer-daily')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const tx = open.result.transaction('events', 'readwrite')
          cards.forEach((cardId, i) => tx.objectStore('events').put({ id: crypto.randomUUID(), cardId, kind: 'review', rating, at: at + i * 1000, deviceId: 'seed', synced: false }))
          tx.oncomplete = () => (open.result.close(), resolve())
          tx.onerror = () => reject(tx.error)
        }
      }),
    { cards, at: Date.now() - daysAgo * 86_400_000, rating },
  )
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

/**
 * A fixed number of new cards, as someone from before minutes a day (decisions/0019) has it: 15 and 5 practice
 * cards; no topics, the order of `deck` above. For tests that need a day longer than a new person's. Reloads.
 */
export async function keepNumber(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('khmer-daily')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const store = open.result.transaction('settings', 'readwrite').objectStore('settings')
          const q = store.get('current')
          q.onsuccess = () => {
            const value = { topics: [], ...q.result?.value, minutesPerDay: 0, newPerDay: 15, practicePerDay: 5 }
            store.put({ value, updatedAt: Date.now(), dirty: true }, 'current').onsuccess = () => (open.result.close(), resolve())
          }
        }
      }),
  )
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

/** The new / learning / due breakdown behind a count's `data-*` attributes (NaN while it isn't there yet). */
async function countsOf(locator: Locator) {
  const d = await locator.evaluate((e: HTMLElement) => ({ ...e.dataset }))
  return { new: Number(d.new ?? NaN), learning: Number(d.learning ?? NaN), due: Number(d.due ?? NaN) }
}

/** The study screen's progress bar. The cards behind it are in its `data-*` attributes. */
export const sessionBar = (page: Page) => page.getByRole('progressbar', { name: 'Session progress' })
export const studyCounts = (page: Page) => countsOf(sessionBar(page))

/** What Today's session is made of, in cards (on screen it says phrases). */
const todaysSession = (page: Page) => page.getByRole('main').locator('section[data-new]')
export const todayCounts = (page: Page) => countsOf(todaysSession(page))

/** Today's practice cards (decisions/0009): 0 when there are none (or nothing to study). */
export async function todayPractice(page: Page): Promise<number> {
  const card = todaysSession(page)
  if (!(await card.count())) return 0
  return Number((await card.getAttribute('data-practice')) ?? 0)
}

/** The line a listen-type front shows above its prompt (decisions/0010): its `lead.hear`, or none, as for a phrase of his own. On a first look: its situation, in the box below. */
export async function expectHearLine(page: Page, note: Note, { look = false } = {}) {
  // An answer comes with the question on its first look, and with whoever asks it.
  const question = look && note.lead?.answers ? noteById(note.lead.answers) : undefined
  const hear = question ? question.lead?.hear : look && !isDialogue(note) ? situationOf(note) : cueFor(note, 'listen', () => undefined)?.line
  if (hear) await expect(page.getByRole('main').getByText(hear, { exact: true })).toBeVisible()
  else await expect(page.getByRole('main').locator('[data-cue]')).toHaveCount(0)
}

export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export const noteById = (id: string) => deck.notes.find((n) => n.id === id)!
export const noteByEnglish = (en: string) => deck.notes.find((n) => n.en === en)!

/**
 * A fresh account's first session, in order: new cards by deck order, where a say card waits
 * until its listen sibling has been introduced. Computed from content/deck.json, which is
 * regenerated as the deck evolves, so tests never hard-code which phrases come first.
 */
export function firstSession(n = 15): { note: Note; kind: 'listen' | 'say' }[] {
  // Practice cards (decisions/0009) never come in a first session: they wait for learned phrases.
  return deckCards(deck)
    .filter((c) => c.kind === 'listen' || (c.kind === 'say' && noteById(c.noteId).dir === 'S'))
    .slice(0, n)
    .map((c) => ({ note: noteById(c.noteId), kind: c.kind as 'listen' | 'say' }))
}

/** The second tap of a double tap: it lands on this button in the moment it appears. */
export const secondTap = (page: Page, name: string) =>
  page.evaluate((name) => {
    new MutationObserver((_, watch) => {
      const button = [...document.querySelectorAll('button')].find((b) => (b.ariaLabel ?? b.textContent) === name)
      if (!button) return
      watch.disconnect()
      button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }))
    }).observe(document.body, { childList: true, subtree: true })
  }, name)
