// The pictures in the README: phones with a week or two of progress, and a strip of drawings. To make them again after
// the app or the drawings have changed, start the app (npm start), then in another window:
//   node docs/img/make.mjs [http://localhost:5173] [name of one picture]
// Look at every one before you commit it.
import { readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(new URL('../../app/package.json', import.meta.url))('@playwright/test')
const [site = 'http://localhost:5173', only] = process.argv.slice(2)
const read = (f) => JSON.parse(readFileSync(new URL(`../../app/content/${f}`, import.meta.url), 'utf8'))
const at = (f) => fileURLToPath(new URL(f, import.meta.url))

const DAY = 86_400_000
/** A Tuesday morning in Phnom Penh. The phones' clocks stand still there, so the pictures don't change by the day. */
const NOW = Date.parse('2027-01-12T08:10:00+07:00')
const SIZE = { width: 360, height: 660 }

const COURSES = {
  km: { deck: read('deck.json'), base: site, settings: { learner: 'man', topics: ['village', 'school'], adult: false } },
  en: { deck: read('deck-en.json'), base: site.replace('//', '//en.'), settings: { topics: ['drive', 'food'] } },
}

/**
 * Answers of someone who has studied every morning for `days` days, eight new cards a day, each asked again after 1, 3
 * and 7 days. `due` is a card that should surely come up this morning.
 */
function answers({ deck, settings }, days, due) {
  const notes = deck.notes
    .filter((n) => !n.adult && !n.lines && (!n.topic || settings.topics.includes(n.topic)))
    .sort((a, b) => a.pos - b.pos)
  const cards = notes.slice(0, days * 8).map((n) => `${n.id}:${n.dir.includes('L') ? 'listen' : 'say'}`).filter((id) => id !== due)
  const events = []
  cards.forEach((cardId, i) => {
    const met = Math.floor(i / 8)
    for (const after of [0, 1, 3, 7])
      if (met + after < days) events.push({ cardId, at: NOW - (days - met - after) * DAY + i * 9000 })
  })
  if (due) events.push({ cardId: due, at: NOW - 20 * DAY }, { cardId: due, at: NOW - 19 * DAY })
  return events
}

async function phone(browser, { course, days, due, path }) {
  const c = COURSES[course]
  const context = await browser.newContext({ viewport: SIZE, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'light', reducedMotion: 'reduce', timezoneId: 'Asia/Phnom_Penh', locale: 'en-US', serviceWorkers: 'block' })
  context.setDefaultTimeout(120_000) // right after npm start, the first page takes a while
  const page = await context.newPage()
  await page.clock.setFixedTime(NOW)
  await page.addInitScript(() => {
    // The same "chance" every time.
    let s = 7
    Math.random = () => ((s = (s * 48271) % 2147483647) - 1) / 2147483646
  })
  // The database is there once the app has opened.
  await page.goto(c.base)
  await page.getByRole('dialog').waitFor()
  await page.evaluate(
    ({ events, value, now }) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('khmer-daily')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const tx = open.result.transaction(['events', 'settings'], 'readwrite')
          for (const e of events) tx.objectStore('events').put({ id: crypto.randomUUID(), kind: 'review', rating: 3, durationMs: 6000, deviceId: 'pictures', synced: false, ...e })
          tx.objectStore('settings').put({ value, updatedAt: now, dirty: false }, 'current')
          tx.oncomplete = () => (open.result.close(), resolve())
          tx.onerror = () => reject(tx.error)
        }
      }),
    { events: answers(c, days, due), value: { ...c.settings, theme: 'light', minutesPerDay: 10, shareStats: false, levels: {} }, now: NOW },
  )
  await page.goto(c.base + path)
  return page
}

/** The screen as a phone's: round corners and a thin edge, so that it stands out on a light and on a dark page. */
async function frame(browser, png, file) {
  const [w, h] = [SIZE.width + 12, SIZE.height + 12]
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })
  await page.setContent(`<style>body{margin:0}div{box-sizing:border-box;width:${w}px;height:${h}px;border:6px solid #2b2824;border-radius:38px;overflow:hidden;background:#fbf8f3}img{display:block;width:${SIZE.width}px}</style>
    <div><img src="data:image/png;base64,${png.toString('base64')}"></div>`)
  await page.locator('img').evaluate((i) => i.decode())
  await page.screenshot({ path: file, omitBackground: true })
  await page.close()
}

/** Studies until this phrase is on the screen with its answer. */
const answer = (words) => async (page) => {
  for (let i = 0; i < 20; i++) {
    await page.locator('footer').getByRole('button', { name: /^(Show|បង្ហាញ|Next|បន្ទាប់)/ }).click()
    await page.waitForTimeout(500)
    if (await page.getByText(words, { exact: true }).first().isVisible()) return
    const gotIt = page.getByRole('button', { name: /^(Got it|ចាំបាន)/ })
    if (await gotIt.isVisible()) await gotIt.click()
    await page.waitForTimeout(500)
  }
  throw new Error(`"${words}" didn't come up`)
}
/** Taps the right picture, so that the phrase shows. */
async function guess(page) {
  const id = await page.locator('[data-item]').getAttribute('data-item')
  await page.locator(`[data-item] button:has(svg[data-art="${id}"])`).click()
}
/** Without the line about a backup, and without Sounds, which Khmer Daily's own site doesn't show yet. */
async function tidy(page) {
  await page.getByRole('button', { name: /^(Not now|ពេលក្រោយ)$/ }).click()
  if (!page.url().includes('//en.')) await page.locator('li:has(a[href="/sounds"])').evaluateAll((all) => all.forEach((x) => x.remove()))
}
const PHONES = {
  'today.png': { course: 'km', days: 9, path: '/', then: tidy },
  'answer.png': { course: 'km', days: 9, due: 'like-cambodia:listen', path: '/study', then: answer('Do you like Cambodia?') },
  'phrasebook.png': { course: 'km', days: 9, path: '/phrases' },
  'game.png': { course: 'km', days: 14, path: '/play/pictures', then: guess },
  'english-today.png': { course: 'en', days: 9, path: '/', then: tidy },
  'english-answer.png': { course: 'en', days: 9, due: 'en-ride-where-to:listen', path: '/study', then: answer('Where do you want to go?') },
}
const STRIP = ['its-raining', 'take-one', 'drive-slower', 'shoes-off', 'what-meat-is-this-q', 'so-cute-baby']

const browser = await chromium.launch()
const wanted = (name) => !only || only === name
for (const [name, p] of Object.entries(PHONES)) {
  if (!wanted(name)) continue
  const page = await phone(browser, p)
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(800)
  if (p.then) await p.then(page)
  await page.waitForTimeout(1200)
  await frame(browser, await page.screenshot(), at(name))
  await page.context().close()
}
if (wanted('drawings.png')) {
  const { svg } = read('art.json')
  const page = await browser.newPage({ viewport: { width: 1200, height: 216 }, deviceScaleFactor: 1.5 })
  await page.setContent(`<style>body{margin:0;--ink:#1c1a17;--you:#c2410c;--soft:#fde9dc;--paper:#fbf8f3;--tint:#e9e1d5}div{height:216px;box-sizing:border-box;display:flex;justify-content:space-between;align-items:center;padding:0 28px;background:var(--paper);border-radius:24px}svg{width:172px;height:172px}</style>
    <div>${STRIP.map((id) => `<svg viewBox="0 0 120 120" fill="none" stroke="var(--ink)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${svg[id]}</svg>`).join('')}</div>`)
  await page.screenshot({ path: at('drawings.png'), omitBackground: true })
}
await browser.close()
for (const name of [...Object.keys(PHONES), 'drawings.png']) if (wanted(name)) console.log(`docs/img/${name}  ${Math.round(statSync(at(name)).size / 1024)} KB`)
