import { mkdirSync, writeFileSync } from 'node:fs'
import { devices, type Page } from '@playwright/test'
import type { StudyEvent } from '../../src/shared/api'
import { deckCards } from '../../src/shared/content'
import { deck, expect, keepNumber, noteByEnglish, ORIGIN, signUp, test } from './helpers'

// A mid-range Android: Pixel 7 screen and UA, with the CPU slowed 4×. Rough timings go to
// test-results/perf-*.json; the budgets only catch big regressions.
const { defaultBrowserType: _, ...pixel7 } = devices['Pixel 7']
test.use({ ...pixel7 })

const CPU_SLOWDOWN = 4

/** In-page helpers: time an action until a condition holds and the next frame has painted. */
const INSTRUMENT = () => {
  // When Today's Start button first exists (from navigation start).
  const mo = new MutationObserver(() => {
    if (document.querySelector('section[aria-labelledby="start-title"] button')) {
      performance.mark('kd:today-ready')
      mo.disconnect()
    }
  })
  mo.observe(document, { childList: true, subtree: true })
  const paint = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)))
  ;(window as unknown as Record<string, unknown>).__perf = {
    /** ms from `act()` until `until()` is true and the result has painted. */
    async time(act: () => void, until: () => boolean) {
      const t0 = performance.now()
      act()
      while (!until()) await new Promise((r) => requestAnimationFrame(r))
      await paint()
      return Math.round(performance.now() - t0)
    },
  }
}

type PerfWindow = { __perf: { time: (act: () => void, until: () => boolean) => Promise<number> } }
const stats = (xs: number[]) => ({ median: [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)], max: Math.max(...xs) })

async function throttle(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN })
}

/** Reload signed in, until Today's Start button exists. */
async function openApp(page: Page) {
  await page.reload()
  await expect(page.getByRole('button', { name: /^(Let’s go|Start|Continue)$/ })).toBeVisible({ timeout: 30_000 })
  return page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
    return {
      domContentLoaded: Math.round(nav.domContentLoadedEventEnd),
      firstContentfulPaint: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0),
      todayReady: Math.round(performance.getEntriesByName('kd:today-ready')[0]?.startTime ?? 0),
    }
  })
}

async function phrasebook(page: Page) {
  const open = await page.evaluate(() =>
    (window as unknown as PerfWindow).__perf.time(
      () => [...document.querySelectorAll<HTMLAnchorElement>('nav a[href="/phrases"]')].at(-1)!.click(),
      () => !!document.querySelector('main a[href^="/phrases?theme="]'),
    ),
  )
  // The longest theme with a tile of its own (those of topics are behind "More topics"), for the rows.
  const size = (id: string) => deck.notes.filter((n) => n.theme === id && !n.topic).length
  const longest = [...deck.themes].sort((a, b) => size(b.id) - size(a.id))[0].id
  const openTheme = await page.evaluate(
    (id) =>
      (window as unknown as PerfWindow).__perf.time(
        () => document.querySelector<HTMLAnchorElement>(`main a[href="/phrases?theme=${id}"]`)!.click(),
        () => document.querySelectorAll('main li').length >= 60,
      ),
    longest,
  )
  const scroll = await page.evaluate(async () => {
    const out: number[] = []
    for (let i = 0; i < 3; i++) {
      const before = document.querySelectorAll('main li').length
      out.push(
        await (window as unknown as PerfWindow).__perf.time(
          () => window.scrollTo(0, document.documentElement.scrollHeight),
          () => document.querySelectorAll('main li').length > before,
        ),
      )
    }
    window.scrollTo(0, 0)
    return out
  })
  // Search the whole deck, from the first page. Type like a person, then time the last keystroke to painted results (includes the 120 ms debounce).
  await page.getByRole('button', { name: 'Back to Phrases' }).click()
  const box = page.getByRole('searchbox', { name: 'Search phrases' })
  await box.pressSequentially('how muc', { delay: 90 })
  const setSearch = (value: string, until: string) =>
    page.evaluate(
      ([value, until]) => {
        const input = document.querySelector<HTMLInputElement>('input[type="search"]')!
        return (window as unknown as PerfWindow).__perf.time(
          () => {
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
            input.dispatchEvent(new Event('input', { bubbles: true }))
          },
          // Cleared: the themes are back.
          () => (until ? document.querySelector('main [data-roman]')?.textContent === until : !!document.querySelector('main a[href^="/phrases?theme="]')),
        )
      },
      [value, until] as const,
    )
  const search = await setSearch('how much', noteByEnglish('How much?').r)
  const clear = await setSearch('', '')
  await page.getByRole('button', { name: 'Cancel' }).click() // the tab bar is back
  return { openMs: open, openThemeMs: openTheme, growListMs: scroll, searchMs: search, clearSearchMs: clear }
}

/** Space (reveal) → 2 (Got it) → next card, `n` times, timed in the page. First looks are passed by, untimed. */
async function studyLoop(page: Page, n: number) {
  await page.getByRole('link', { name: 'Today', exact: true }).click()
  await page.getByRole('button', { name: /^(Let’s go|Start|Continue)$/ }).click()
  await expect(page.getByRole('button', { name: /^(Show (?:the meaning|the Khmer|one answer)|Next)/ })).toBeVisible()
  const reveal: number[] = []
  const rate: number[] = []
  for (let i = 0; i < n; i++) {
    const [r1, r2] = await page.evaluate(async () => {
      const { time } = (window as unknown as PerfWindow).__perf
      const press = (key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      const ratings = () => !!document.querySelector('[aria-label="Did you get it?"]')
      const offers = (label: string) => [...document.querySelectorAll('footer button')].some((b) => b.textContent?.startsWith(label))
      const front = () => offers('Show ') || offers('Next')
      while (offers('Next')) await time(() => press(' '), front)
      return [await time(() => press(' '), ratings), await time(() => press('2'), front)]
    })
    reveal.push(r1)
    rate.push(r2)
  }
  return { revealMs: stats(reveal), rateToNextCardMs: stats(rate) }
}

function report(name: string, results: Record<string, unknown>) {
  console.log(`${name}:`, JSON.stringify(results, null, 2))
  mkdirSync('test-results', { recursive: true })
  writeFileSync(`test-results/perf-${name}.json`, JSON.stringify(results, null, 2))
}

test('mobile reality check, day one: open, Phrases, search, reveal → rate', async ({ page }) => {
  test.setTimeout(120_000)
  await page.addInitScript(INSTRUMENT)
  await signUp(page)
  await keepNumber(page)
  await throttle(page)

  const open = await openApp(page)
  const phrases = await phrasebook(page)
  const study = await studyLoop(page, 12)
  report('day-one', { device: `Pixel 7, CPU ${CPU_SLOWDOWN}× slower`, open, phrases, study })

  // Generous budgets: anything above these would feel broken on a phone.
  expect(open.todayReady).toBeLessThan(2000)
  expect(phrases.openMs).toBeLessThan(1000)
  expect(phrases.searchMs).toBeLessThan(600)
  expect(study.revealMs.median).toBeLessThan(250)
  expect(study.rateToNextCardMs.median).toBeLessThan(300)
})

/**
 * Six months in: every card introduced at 15 a day, each reviewed on a widening schedule,
 * about 17k events. Pushed to the server, then pulled by the app like a new phone would.
 */
function sixMonthsOfReviews(now: number): StudyEvent[] {
  const DAY = 86_400_000
  const events: StudyEvent[] = []
  const cards = deckCards(deck)
  const start = now - 180 * DAY
  cards.forEach((card, i) => {
    let at = start + Math.floor(i / 15) * DAY + (i % 15) * 60_000
    let n = 0
    for (const gap of [0, 10 * 60_000, DAY, 3 * DAY, 8 * DAY, 20 * DAY, 45 * DAY, 100 * DAY]) {
      at += gap
      if (at > now - DAY) break
      events.push({ id: `perf-${i}-${n++}`, cardId: card.id, kind: 'review', rating: n % 9 === 0 ? 1 : 3, at, durationMs: 4000, deviceId: 'perf' })
    }
  })
  return events
}

test('mobile reality check, six months in (~17k reviews): open, sync, reveal → rate', async ({ page, context }) => {
  test.setTimeout(180_000)
  await page.addInitScript(INSTRUMENT)
  await signUp(page)
  await keepNumber(page)
  const events = sixMonthsOfReviews(Date.now())
  for (let i = 0; i < events.length; i += 5000) {
    const res = await context.request.post(`${ORIGIN}/api/sync`, {
      data: { since: 0, events: events.slice(i, i + 5000) },
      headers: { Origin: ORIGIN },
    })
    expect(res.ok()).toBe(true)
  }
  await throttle(page)

  // First open after the reviews exist: pulls them all (3 pages) and replays.
  const firstOpen = await openApp(page)
  await expect(page.getByRole('button', { name: /^All backed up/ })).toBeVisible({ timeout: 30_000 })
  const syncedAt = await page.evaluate(() => Math.round(performance.now()))
  // Every later open: all local.
  const open = await openApp(page)
  await expect(page.getByRole('list', { name: 'Breakdown' })).toContainText('to review')
  const phrases = await phrasebook(page)
  const study = await studyLoop(page, 12)
  report('six-months', { device: `Pixel 7, CPU ${CPU_SLOWDOWN}× slower`, events: events.length, firstOpen: { ...firstOpen, allSynced: syncedAt }, open, phrases, study })

  expect(open.todayReady).toBeLessThan(3000)
  expect(study.revealMs.median).toBeLessThan(250)
  expect(study.rateToNextCardMs.median).toBeLessThan(400)
})
