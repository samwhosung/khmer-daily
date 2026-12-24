import type { Page } from '@playwright/test'
import type { ArtFile, Deck, DrillKind, Lexeme, Note, WordChip } from '../../src/shared/content'
import cards from '../../src/web/lib/i18n/cards'
import enapp from '../../src/web/lib/i18n/enapp'
import intro from '../../src/web/lib/i18n/intro'
import phrases from '../../src/web/lib/i18n/phrases'
import play from '../../src/web/lib/i18n/play'
import study from '../../src/web/lib/i18n/study'
import { deckEn, expect, firstCards, ORIGIN, seedAnswers, test } from './helpers'

// What English Daily shows as soon as its deck has it: words, the number drill, Sounds and Say it, the sets,
// Mix it up, Pictures. On the smallest phone, all in Khmer. The deck here is the built one with a little of
// everything put in, so the tests don't wait for the content.
const EN = ORIGIN.replace('//', '//en.')
const km = { ...enapp.km, intro: intro.km, phrases: phrases.km, play: play.km, study: study.km }
test.use({ viewport: { width: 320, height: 616 }, isMobile: true, hasTouch: true, locale: 'km-KH', serviceWorkers: 'block' })

const clip = deckEn.notes[0].audio
const lexicon: Record<string, Lexeme> = {}
const chips = (en: string): WordChip[] =>
  en.split(' ').map((w) => {
    const r = w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || w
    lexicon[r.toLowerCase()] = { km: r.toLowerCase(), r: r.toLowerCase(), g: 'ន័យពាក្យ', audio: clip, audioM: clip, sounds: ['test-s'] }
    return { km: r.toLowerCase(), r, g: 'ន័យពាក្យ' }
  })
const listen = deckEn.notes.filter((n) => !n.lines).sort((a, b) => a.pos - b.pos)
const notes: Note[] = deckEn.notes.map((n) => (n.lines ? n : { ...n, words: chips(n.r) }))
const number = (id: string, kind: DrillKind, display: string, wrong: string[], value: number) => ({
  id: `en-pr-${id}`, value, kind, display, wrong, km: '', r: `say ${display}`, spk: 'f' as const, ctx: '💵 តម្លៃ', audio: clip, audioSlow: clip,
}) // prettier-ignore
const guide = (n: number) => ({ km: `s${n}`, r: `rice${n}`, g: 'បាយ', audio: clip, audioM: clip })
const full: Deck = {
  ...deckEn,
  notes,
  lexicon,
  drill: {
    prices: Array.from({ length: 12 }, (_, i) => i + 3).flatMap((n) => [
      number(`usd${n}`, 'usd', `$${n}`, [`$${n}0`, `$${n + 20}`, `$${n + 40}`], n * 4000),
      number(`t${n}`, 'time', `${n % 12}:30`, [`${n % 12}:13`, `${n % 12}:45`, `${n % 12}:15`], n * 60 + 30),
      number(`tel${n}`, 'phone', `019 345 6${n + 10}`, [`019 345 7${n + 10}`, `019 435 6${n + 10}`, `019 395 6${n + 10}`], n),
    ]),
  },
  sounds: [
    {
      id: 'test-s', title: 'សំឡេង s នៅចុងពាក្យ', short: 'កុំលេបសំឡេងចុង', hard: [{ t: 'ពាក្យ ' }, { en: 'ice', audio: clip }, { t: ' មាន s នៅខាងចុង។' }],
      steps: [[{ t: 'និយាយឲ្យចប់ពាក្យ។' }]], trick: [{ t: 'គិតថាមានពស់។' }], check: [{ t: 'ដាក់ដៃមុខមាត់។' }],
      examples: [chips(listen[0].r)[0].km], pairs: [1, 2, 3].map((n) => ({ id: `en-snd-test-s-${n}`, a: guide(n), b: { ...guide(n), r: `rye${n}`, g: 'ផ្សេង' } })),
    },
  ],
  packs: [{ id: 'first-chat', emoji: '👋', title: 'ជួបជនបរទេសលើកដំបូង', blurb: 'និយាយគ្នាពីរបីនាទីដំបូង', cover: 'no-drawing', notes: listen.slice(0, 12).map((n) => n.id) }],
  patterns: [0, 1, 2].map((p) => ({
    id: `frame-${p}`, en: 'Hello _', r: 'Hello _', like: listen[p].id,
    items: listen.slice(p * 6, p * 6 + 6).map((n) => ({ id: `en-mx-${n.id}`, km: n.km, r: n.r, en: n.en, slot: [0, 1] as [number, number], words: chips(n.r), audio: clip })),
  })),
} // prettier-ignore
// Sixty shapes that don't look alike, all clear without words.
const drawn = listen.slice(0, 60).map((n) => n.id)
const art: ArtFile = { version: 'e2e-en', svg: Object.fromEntries(drawn.map((id, i) => [id, `<circle cx="${20 + i}" cy="60" r="${10 + i / 2}"/>`])), clear: drawn }

async function open(page: Page, deck: Deck = full, drawings: ArtFile | null = art) {
  await page.route('**/content/deck-en.json', (r) => r.fulfill({ json: deck }))
  await page.route('**/content/art-en.json', (r) => (drawings ? r.fulfill({ json: drawings }) : r.fulfill({ status: 404, json: { error: 'No drawings yet' } })))
  await page.goto(`${EN}/`)
  const sheet = page.getByRole('dialog', { name: km.intro.first.label })
  await sheet.getByRole('button', { name: km.intro.skip }).click()
  await expect(sheet).toBeHidden()
  await seedAnswers(page, firstCards(200, deckEn))
}
/** Nothing sticks out to the side, and nothing in Khmer is too small to read. */
async function fits(page: Page) {
  const found = await page.evaluate(() => {
    const small = [...document.querySelectorAll('body *')].filter(
      (e) => e.checkVisibility() && !e.closest('.sr-only') && [...e.childNodes].some((c) => c.nodeType === 3 && /[ក-៿]/.test(c.textContent!)) && parseFloat(getComputedStyle(e).fontSize) < 13,
    )
    return { wide: document.documentElement.scrollWidth - innerWidth, small: small.map((e) => e.textContent) }
  })
  expect(found, page.url()).toEqual({ wide: 0, small: [] })
}

test('english: every word opens with its Khmer meaning and its sound', async ({ page }) => {
  await open(page)
  const note = notes.find((n) => n.words.length === 3)!
  const word = note.words[1]
  await page.goto(`${EN}/phrases/${note.id}`)
  await fits(page)
  const chip = page.getByRole('main').getByRole('button', { name: new RegExp(`^${word.r}\\s*${word.g}$`) }).first()
  await expect(chip.getByText(word.r, { exact: true })).toHaveAttribute('lang', 'en')
  await chip.click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByText(lexicon[word.km].r, { exact: true }).first()).toHaveAttribute('lang', 'en')
  await expect(sheet.getByText('ន័យពាក្យ', { exact: true }).first()).toBeVisible()
  // The hard sound in it leads to its guide.
  await expect(sheet.getByRole('link', { name: new RegExp(full.sounds![0].title) })).toHaveAttribute('href', '/sounds/test-s')
  await fits(page)
})

test('english: the number drill has prices, times and phone numbers, in Khmer', async ({ page }) => {
  await open(page)
  await page.getByRole('link', { name: km.play.strip.numbers }).click()
  await expect(page).toHaveURL(`${EN}/drill/prices`)
  await expect(page.getByText(km.numbers.question.prices).last()).toBeVisible()
  const by = new Map(full.drill!.prices.map((p) => [p.id, p]))
  const answers = page.getByRole('group', { name: km.drill.answers })
  for (const set of ['phones', 'times'] as const) {
    await page.getByRole('radio', { name: km.numbers.short[set], exact: true }).click()
    await expect(page).toHaveURL(`${EN}/drill/${set}`)
    await expect(page.getByText(km.numbers.question[set]).last()).toBeVisible()
    await fits(page)
    const asked = by.get((await page.locator('[data-price]').getAttribute('data-price'))!)!
    expect(asked.kind).toBe(set === 'phones' ? 'phone' : 'time')
    for (const w of asked.wrong!) await expect(answers.getByRole('button', { name: w, exact: true })).toBeVisible()
  }
  const asked = by.get((await page.locator('[data-price]').getAttribute('data-price'))!)!
  await answers.getByRole('button', { name: asked.wrong![0], exact: true }).click()
  await expect(page.getByRole('status')).toContainText(km.drill.itWas(asked.display))
  await expect(page.getByText(asked.r, { exact: true })).toHaveAttribute('lang', 'en')
  // The switch stays while the first question does: the answers mustn't move under the finger that tapped one.
  await expect(page.getByRole('radio', { name: km.numbers.short.times, exact: true })).toBeVisible()
  await fits(page)
  // From the score to another drill.
  for (let i = 1; i < 10; i++) {
    await page.keyboard.press('Enter')
    await page.keyboard.press('1')
  }
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: km.drill.again })).toBeVisible()
  await fits(page)
  await page.getByRole('radio', { name: km.numbers.short.prices, exact: true }).click()
  await expect(page.getByText(km.numbers.question.prices).last()).toBeVisible()

  // The other way round: he sees it and says it. The same choice stands there.
  await page.getByRole('radio', { name: km.numbers.way.say, exact: true }).click()
  for (const set of ['times', 'phones', 'prices'] as const) {
    await page.getByRole('radio', { name: km.numbers.short[set], exact: true }).click()
    await expect(page).toHaveURL(`${EN}/drill/${set}/say`)
    const round = page.getByRole('region', { name: km.numbers.sayName[set] })
    const said = by.get((await round.locator('[data-price]').getAttribute('data-price'))!)!
    await expect(round.getByText(said.display, { exact: true })).toBeVisible()
    await fits(page)
    await round.getByRole('button', { name: cards.km.show.say }).click()
    await expect(round.locator('[data-price] [lang=en]').last()).toHaveText(said.r)
    await fits(page)
    await round.getByRole('button', { name: km.play.round.hadIt }).click()
    // Only on the first one: go back to it for the next choice.
    await page.goto(`${EN}/drill/${set}/say`)
  }
})

test('english: Sounds and Say it, and what it says when the microphone is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'))
  })
  await open(page)
  await page.goto(`${EN}/sounds`)
  await expect(page.getByRole('heading', { level: 1, name: km.sounds.title })).toBeVisible()
  await fits(page)
  await page.getByRole('link', { name: new RegExp(full.sounds![0].title) }).click()
  for (const h of [km.sounds.whyHard, km.sounds.howTo, km.sounds.trick, km.sounds.check, km.sounds.difference]) await expect(page.getByRole('heading', { level: 2, name: h })).toBeVisible()
  await fits(page)
  await page.goto(`${EN}/drill/sounds/test-s`)
  await expect(page.getByText(km.sounds.drill.question).last()).toBeVisible()
  await fits(page)

  await page.goto(`${EN}/phrases/${listen.find((n) => n.dir.includes('S'))!.id}`)
  const say = page.getByRole('region', { name: km.sayIt.title })
  await say.getByRole('button', { name: km.sayIt.recordLabel }).click()
  await expect(say.getByText(km.sayIt.errors.denied)).toBeVisible()
})

test('english: the sets, Mix it up and Pictures are there with their content', async ({ page }) => {
  await open(page)
  const strip = page.getByRole('navigation', { name: km.play.strip.label })
  for (const name of ['packs', 'mix', 'comebacks', 'pictures', 'part', 'numbers', 'sounds'] as const) await expect(strip.getByRole('link', { name: km.play.strip[name], exact: true })).toHaveCount(1)
  await fits(page)

  // A set without a drawing shows its emoji.
  await page.goto(`${EN}/packs`)
  const set = page.getByRole('link', { name: new RegExp(full.packs![0].title) })
  await expect(set).toContainText('👋')
  await fits(page)
  await set.click()
  await expect(page.getByRole('link', { name: km.play.packs.warmUp }).or(page.getByRole('button', { name: km.play.packs.warmUp }))).toBeVisible()
  await fits(page)

  // The warm-up: a line said to him is one he understood, his own is one he could say.
  await page.getByRole('button', { name: km.play.packs.warmUp }).click()
  const footer = page.locator('footer')
  const asked = new Set<string>()
  for (let i = 0; i < 12; i++) {
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i))
    const task = (await page.locator('[data-task]').getAttribute('data-task'))!
    asked.add(task)
    await footer.getByRole('button').click()
    await expect(footer.getByRole('button', { name: new RegExp(`^${km.play.round[task === 'listen' ? 'notYetMeaning' : 'notYet']}`) })).toBeVisible()
    await footer.getByRole('button', { name: new RegExp(`^${km.play.round[task === 'listen' ? 'hadMeaning' : 'hadIt']}`) }).click()
  }
  expect([...asked].sort()).toEqual(['listen', 'say'])

  // Mix it up asks in Khmer and answers in English.
  await page.goto(`${EN}/play/mix`)
  const item = page.locator('[data-item]')
  const id = (await item.getAttribute('data-item'))!
  const sentence = full.patterns!.flatMap((p) => p.items).find((s) => s.id === id)!
  await expect(item.getByText(sentence.km, { exact: true })).toBeVisible()
  await page.locator('footer').getByRole('button', { name: new RegExp(`^${cards.km.show.say}`) }).click()
  await expect(item).toContainText(sentence.r)
  await fits(page)

  await page.goto(`${EN}/play/pictures`)
  await expect(page.getByRole('main').getByRole('button').locator('svg[data-art]')).toHaveCount(4)
  await fits(page)
})

test('english: without the content in the deck, no tile, no Say it link, and old links lead somewhere', async ({ page }) => {
  await open(page, { ...full, sounds: undefined, drill: undefined, packs: undefined, patterns: undefined, lexicon: {}, notes: deckEn.notes.map((n) => ({ ...n, words: [] })) }, null)
  const strip = page.getByRole('navigation', { name: km.play.strip.label })
  await expect(strip.getByRole('link', { name: km.play.strip.comebacks })).toBeVisible()
  for (const name of ['packs', 'mix', 'prices', 'numbers', 'sounds'] as const) await expect(strip.getByRole('link', { name: km.play.strip[name], exact: true })).toHaveCount(0)
  for (const path of ['/packs', '/play/mix', '/play/pictures']) {
    await page.goto(`${EN}${path}`)
    await expect(page).toHaveURL(`${EN}/`)
  }
  for (const [path, text] of [['/sounds', km.sounds.missing], ['/drill/prices', km.numbers.missing]]) {
    await page.goto(`${EN}${path}`)
    await expect(page.getByText(text)).toBeVisible()
    await expect(page.getByRole('button', { name: km.study.backToToday })).toBeVisible()
  }
})
