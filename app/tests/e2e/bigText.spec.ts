import cards from '../../src/web/lib/i18n/cards'
import common from '../../src/web/lib/i18n/common'
import intro from '../../src/web/lib/i18n/intro'
import people from '../../src/web/lib/i18n/people'
import settings from '../../src/web/lib/i18n/settings'
import study from '../../src/web/lib/i18n/study'
import { deck, deckEn, expect, firstCards, firstToSay, ORIGIN, pastTopics, seedAnswers, start, test, toLevel } from './helpers'

// The phone's text at 130 and 150 %: Chrome on Android shows a 360 px wide page as one of 277 or 240 px. Nothing
// may stick out at the side: the whole page would then slide about, and the tab bar with it.
const APPS = [
  { app: 'Khmer Daily', origin: ORIGIN, deck, t: intro.en, play: common.en.playAudio, lang: 'en' },
  { app: 'English Daily', origin: ORIGIN.replace('//', '//en.'), deck: deckEn, t: intro.km, play: common.km.playAudio, lang: 'km' },
] as const
for (const { app, origin, deck, t } of APPS)
  test(`big phone text, ${app}: no page is wider than the screen`, async ({ page }) => {
    await page.goto(`${origin}/`)
    await page.getByRole('dialog', { name: t.first.label }).getByRole('button', { name: t.skip }).click()
    await seedAnswers(page, firstCards(60, deck), 3)
    const talk = deck.notes.find((n) => n.lines && !n.adult)!
    // 213: 320 px wide at 150 %, the narrowest there is.
    for (const width of [277, 240, 213]) {
      await page.setViewportSize({ width, height: Math.round((width * 640) / 360) })
      for (const path of ['/', '/phrases', `/phrases?theme=${deck.themes[0].id}`, `/phrases/${deck.notes[0].id}`, `/phrases/${talk.id}`, '/stats', '/settings', `/sounds/${deck.sounds![0].id}`, ...(app === 'Khmer Daily' ? ['/emergency'] : [])]) {
        await page.goto(origin + path)
        await expect(page.locator('main :is(h1, h2, [data-roman]):visible').first()).toBeVisible()
        const wide = await page.evaluate(() => {
          const slides = (e: Element | null): boolean => !!e && (/auto|scroll|hidden|clip/.test(getComputedStyle(e).overflowX) || slides(e.parentElement))
          return [...document.querySelectorAll('#root *')]
            .filter((e) => e.getBoundingClientRect().width > 1 && e.getBoundingClientRect().right > document.documentElement.clientWidth + 1 && !slides(e.parentElement))
            .map((e) => e.textContent?.slice(0, 40))
        })
        expect(wide, `${path} at ${width} px`).toEqual([])
      }
    }
  })

for (const { app, origin, t, play } of APPS)
  test(`big phone text, ${app}: a new phrase shows its spelling, what it means and the play button above the big button`, async ({ page }) => {
    await page.setViewportSize({ width: 240, height: 411 })
    await page.goto(`${origin}/`)
    await page.getByRole('dialog', { name: t.first.label }).getByRole('button', { name: t.skip }).click()
    await page.goto(`${origin}/study`)
    await expect(page.locator('[data-task="look"]')).toBeVisible()
    await expect(page.locator('main .text-accent').first()).toBeInViewport({ ratio: 1 })
    await expect(page.locator('main').getByRole('button', { name: play, exact: true }).first()).toBeInViewport({ ratio: 1 })
    // The whole of "New phrase", also at 320 px and 150 %.
    for (const width of [240, 213]) {
      await page.setViewportSize({ width, height: 379 })
      const verb = await page.locator('.task-verb').evaluate((el) => {
        const text = document.createRange()
        text.selectNodeContents(el)
        return text.getBoundingClientRect().right
      })
      expect(verb, `${width} px`).toBeLessThanOrEqual(width - 8)
    }
  })

test('big phone text: what opens over the app has its buttons on the screen', async ({ page }) => {
  // 320 px wide at 150 %: the narrowest there is.
  await page.setViewportSize({ width: 213, height: 379 })
  await page.goto(ORIGIN)
  const run = page.getByRole('dialog', { name: intro.en.first.label })
  await run.getByRole('button', { name: /^baat/ }).click()
  await expect(run.getByRole('button', { name: 'Back' })).toBeVisible()
  await expect(run.getByRole('button', { name: intro.en.skip })).toBeInViewport({ ratio: 1 })
  await run.getByRole('button', { name: intro.en.skip }).click()

  await page.goto(`${ORIGIN}/settings`)
  await page.getByRole('button', { name: settings.en.guide.romanization }).click()
  const guide = page.getByRole('dialog', { name: intro.en.label })
  for (const name of [intro.en.skip, intro.en.next]) await expect(guide.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 })
  for (const h of await guide.getByRole('heading').all()) expect((await h.boundingBox())!.width).toBeLessThanOrEqual(173)
  // Every page starts at its heading, also after the end of the one before, and nothing sticks out on the right.
  await guide.getByRole('button', { name: /^Step 1 of 4/ }).click()
  for (const { title } of [intro.en.newCards, intro.en.spelling, people.en.calling]) {
    await guide.getByRole('button', { name: intro.en.next, exact: true }).click()
    const heading = guide.getByRole('heading', { name: title })
    await expect(heading).toBeInViewport({ ratio: 1 })
    const scroller = heading.locator('xpath=ancestor::div[contains(@class, "overflow-y-auto")]')
    expect(await scroller.evaluate((el) => (el.scrollTo(0, el.scrollHeight), el.scrollWidth - el.clientWidth))).toBe(0)
  }

  await page.goto(`${ORIGIN}/phrases/how-much?big=1`)
  const big = page.getByRole('dialog')
  for (const name of [/^Play/, /slow/i, /^Copy/]) await expect(big.getByRole('button', { name }).first()).toBeInViewport({ ratio: 1 })
})

test('big phone text: the first phrase of the first run is there with what it means and its sound', async ({ page }) => {
  await page.setViewportSize({ width: 240, height: 411 })
  await start(page, { keepIntro: true })
  await toLevel(page)
  const run = page.getByRole('dialog', { name: intro.en.first.label })
  await run.getByRole('radio', { name: /I just can’t say it/ }).click()
  await run.getByRole('button', { name: intro.en.next, exact: true }).click()
  await pastTopics(page)
  await expect(run.locator('[data-task="look"]')).toBeInViewport({ ratio: 1 })
  const first = firstToSay(deck)
  for (const text of [first.r, first.en]) await expect(run.getByText(text, { exact: true })).toBeInViewport({ ratio: 1 })
  await expect(run.getByRole('button', { name: common.en.playAudio, exact: true })).toBeInViewport({ ratio: 1 })
})

for (const { app, origin, deck, t, lang } of APPS)
  test(`the first run, ${app}: what to say is in sight on a phone held sideways, and upright with very big text`, async ({ page }) => {
    await page.goto(`${origin}/`)
    const run = page.getByRole('dialog', { name: t.first.label })
    const tap = (name: string | RegExp) => run.getByRole('button', { name }).click()
    if (lang === 'en') await toLevel(page)
    await tap(t.next)
    await tap(people[lang].topics.everyday)
    // The first sound: the slow button under it isn't cut off by the line above the big button, also once the spelling stands there.
    const slow = run.getByRole('button', { name: common[lang].slow })
    const spelling = run.getByRole('button', { name: study[lang].faces.showSpelling })
    for (const [width, height] of [[640, 360], [240, 427]]) {
      await page.setViewportSize({ width, height })
      for (const button of [slow, spelling]) await expect(button, `${width}x${height}`).toBeInViewport({ ratio: 1 })
    }
    await spelling.click()
    for (const [width, height] of [[640, 360], [240, 427]]) {
      await page.setViewportSize({ width, height })
      await expect(slow, `${width}x${height}, with the spelling`).toBeInViewport({ ratio: 1 })
    }
    await tap(new RegExp(`^${cards[lang].show.listen}`))
    await tap(new RegExp(`^${study[lang].rating[3]}`))
    await expect(run.getByRole('heading', { name: t.first.say })).toBeVisible()
    const first = deck.notes.filter((n) => n.dir === 'LS' && !n.adult).sort((a, b) => a.pos - b.pos)[0]
    const say = run.getByText(lang === 'en' ? first.en : first.km, { exact: true })
    for (const [width, height] of [[568, 320], [640, 300], [640, 360], [844, 340], [240, 427]]) {
      await page.setViewportSize({ width, height })
      await expect(say, `${width}x${height}`).toBeInViewport({ ratio: 1 })
    }
  })

// Whoever holds out the phone can't read that half is missing.
for (const { app, origin, deck } of APPS)
  test(`big phone text, ${app}: Show someone has the whole phrase on the screen, also the longest`, async ({ page }) => {
    await page.setViewportSize({ width: 240, height: 427 })
    const said = deck.notes.filter((n) => !n.lines && !n.adult)
    const long = (n: (typeof said)[number]) => (app === 'Khmer Daily' ? n.km.replaceAll(' ', '') : n.r).length
    const longest = said.sort((a, b) => long(b) - long(a)).slice(0, 10)
    const text = page.getByRole('dialog').locator('p').first()
    const cut = () =>
      text.evaluate(async (p) => {
        await document.fonts.ready
        return p.scrollHeight - p.parentElement!.clientHeight
      })
    for (const { id } of longest) {
      await page.goto(`${origin}/phrases/${id}?big=1`)
      await expect.poll(cut, id).toBeLessThanOrEqual(0)
      // The phone turned sideways, and back.
      await page.setViewportSize({ width: 427, height: 240 })
      await expect.poll(cut, `${id}, sideways`).toBeLessThanOrEqual(0)
      await page.setViewportSize({ width: 240, height: 427 })
    }
    if (!deck.emergency) return
    await page.goto(`${origin}/emergency`)
    const byId = new Map(deck.notes.map((n) => [n.id, n]))
    for (const { en, km } of deck.emergency.flatMap((s) => s.notes.map((id) => byId.get(id)!))) {
      await page.getByRole('listitem').getByRole('button', { name: en }).first().click()
      await expect(text).toHaveText(km.replaceAll(' ', ''))
      await expect.poll(cut, en).toBeLessThanOrEqual(0)
      await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
    }
  })

test('letters of the usual size: every theme’s name has room beside its drawing, also “Conversations”', async ({ page }) => {
  await page.goto(`${ORIGIN}/phrases`)
  const tile = page.locator('main a[href^="/phrases?theme="]')
  await expect(tile.first().locator('[data-art]')).toBeVisible()
  for (const width of [320, 360, 390, 412]) {
    await page.setViewportSize({ width, height: 800 })
    // A word that doesn't fit goes below the drawing.
    const below = await tile.evaluateAll((all) =>
      all.filter(({ children: [art, name] }) => name.getBoundingClientRect().top >= art.getBoundingClientRect().bottom).map((a) => a.textContent),
    )
    expect(below, `at ${width} px`).toEqual([])
  }
})

test('big phone text: the drills bring what it was into sight', async ({ page }) => {
  await page.setViewportSize({ width: 240, height: 427 })
  await start(page)
  await page.goto(`${ORIGIN}/drill/prices`)
  await page.getByRole('group', { name: 'Answers' }).getByRole('button').first().click()
  await expect(page.getByRole('status').locator('.text-accent')).toBeInViewport({ ratio: 1 })
  await page.goto(`${ORIGIN}/drill/sounds`)
  await page.getByRole('group', { name: 'Answers' }).getByRole('button').first().click()
  await expect(page.getByRole('status').locator('p').last()).toBeInViewport({ ratio: 1 })
})
