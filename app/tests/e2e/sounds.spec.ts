import type { Page } from '@playwright/test'
import type { PairWord, SoundGuide, SoundPair } from '../../src/shared/content'
import play from '../../src/web/lib/i18n/play'
import { deck, expect, ORIGIN, seedAnswers, start, test } from './helpers'

// Sounds, the pronunciation coach, in Khmer Daily. English Daily's is in english-more.spec.ts.
const sounds: SoundGuide[] = deck.sounds ?? []
const pairs = new Map(sounds.flatMap((s) => s.pairs.map((p) => [p.id, p] as [string, SoundPair])))
const answers = (page: Page) => page.getByRole('group', { name: 'Answers' })
const played = (page: Page, file: string) => page.waitForRequest((r) => r.resourceType() === 'media' && r.url().endsWith(`/content/audio/${file}`))
const anyAudio = (page: Page) => page.waitForRequest((r) => r.resourceType() === 'media' && /\/content\/audio\//.test(r.url()))
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const label = (w: PairWord) => `${w.r}, ${w.g}`

/** Count play() calls: replaying the clip already loaded makes no new request, so the network can't show it. */
const spyPlays = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { __plays: string[] }
    w.__plays = []
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      w.__plays.push(this.src)
      return play.call(this)
    }
  })
const plays = (page: Page) => page.evaluate(() => (window as unknown as { __plays: string[] }).__plays)
/** Click, then expect exactly one more play() and that it played `file`. */
async function clickPlays(page: Page, click: () => Promise<void>, file: string) {
  const before = (await plays(page)).length
  await click()
  await expect.poll(async () => (await plays(page)).length).toBe(before + 1)
  expect((await plays(page)).at(-1)).toMatch(new RegExp(`/content/audio/${esc(file)}$`))
}

/** The round on screen: its pair, the word that played and the voice (the screen marks them for tests). */
async function current(page: Page, round: number, total = 16) {
  await expect(page.getByText(`Ear drill · ${round} / ${total}`)).toBeVisible()
  const el = page.locator('[data-pair]')
  const pair = pairs.get((await el.getAttribute('data-pair'))!)!
  const side = (await el.getAttribute('data-target')) as 'a' | 'b'
  const voice = (await el.getAttribute('data-voice')) as 'f' | 'm'
  const word = pair[side]
  const other = pair[side === 'a' ? 'b' : 'a']
  return { pair, word, other, voice, audio: voice === 'm' ? word.audioM : word.audio }
}

test.beforeAll(() => {
  expect(sounds.length, 'deck.json has sounds (deck/build.py)').toBeGreaterThanOrEqual(10)
  expect(sounds.at(-1)!.id).toBe('rhythm')
})

test('Today → Sounds → a guide: steps, examples, hear the difference in both voices', async ({ page }) => {
  await start(page)
  await seedAnswers(page, ['hello:listen']) // the strip on Today waits until the first day is done
  await page.getByRole('link', { name: new RegExp(`^${play.en.strip.sounds}`) }).click()
  await expect(page).toHaveURL(/\/sounds$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Sounds' })).toBeVisible()
  // Every guide is listed, the rhythm guide last.
  const guides = page.getByRole('list', { name: 'Guides' }).getByRole('link')
  await expect(guides).toHaveCount(sounds.length)
  await expect(guides.last()).toContainText(sounds.at(-1)!.title)
  await expect(page.getByRole('link', { name: /Ear drill: all sounds/ })).toBeVisible()

  const guide = sounds.find((s) => s.pairs.length)!
  await guides.filter({ hasText: guide.title }).first().click()
  await expect(page).toHaveURL(`${ORIGIN}/sounds/${guide.id}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(guide.title)
  for (const h of ['Why it’s hard', 'How to make it', 'Trick', 'Check yourself', 'Hear the difference'])
    await expect(page.getByRole('heading', { level: 2, name: h })).toBeVisible()

  // An example word in the man's voice.
  const ex = guide.examples.map((km) => deck.lexicon[km]).find((w) => w?.audioM)
  if (ex) {
    const man = played(page, ex.audioM!)
    await page.getByRole('button', { name: `Hear ${ex.r}, man’s voice` }).first().click()
    await man
  }

  // A pair: each half plays its own word, in the voice picked.
  const pair = guide.pairs[0]
  const card = page.locator(`[data-pair="${pair.id}"]`)
  const a = played(page, pair.a.audio)
  await card.getByRole('button', { name: `Hear ${label(pair.a)}` }).click()
  await a
  await page.getByRole('radio', { name: 'Man', exact: true }).click()
  const b = played(page, pair.b.audioM)
  await card.getByRole('button', { name: `Hear ${label(pair.b)}` }).click()
  await b

  await page.getByRole('link', { name: 'Ear drill: this sound' }).click()
  await expect(page).toHaveURL(`${ORIGIN}/drill/sounds/${guide.id}`)
})

test('Ear drill: hear a word, pick it, right and wrong, compare, sixteen rounds, the score', async ({ page }) => {
  await spyPlays(page)
  await start(page)
  const guide = sounds.find((s) => s.pairs.length >= 2)!
  const first = anyAudio(page)
  await page.goto(`/drill/sounds/${guide.id}`)

  // Round 1 says its word by itself.
  let r = await current(page, 1)
  expect(r.pair.id.startsWith(`snd-${guide.id}-`)).toBe(true)
  expect((await first).url()).toContain(r.audio)
  await expect(answers(page).getByRole('button')).toHaveCount(2)
  await expect(page.getByRole('button', { name: /^(Next|See your score)$/ })).toBeHidden()
  await clickPlays(page, () => page.getByRole('button', { name: 'Play the word again' }).click(), r.audio)

  // Right, then both words play to compare.
  await answers(page).getByRole('button', { name: label(r.word), exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Right!')
  // No guide link mid-drill (it would throw the session away); the score screen has them.
  await expect(page.getByRole('status').getByRole('link')).toHaveCount(0)
  await clickPlays(
    page,
    () => answers(page).getByRole('button', { name: new RegExp(`^${esc(r.other.r)}, `) }).click(),
    r.voice === 'm' ? r.other.audioM : r.other.audio,
  )
  await page.keyboard.press('Enter')

  // Wrong.
  r = await current(page, 2)
  await answers(page).getByRole('button', { name: label(r.other), exact: true }).click()
  await expect(page.getByRole('status')).toContainText(`It was ${r.word.r} (${r.word.g})`)
  await page.getByRole('button', { name: 'Next', exact: true }).click()

  // The rest from the keyboard: 1 answers, Enter goes on.
  for (let i = 3; i <= 16; i++) {
    await current(page, i)
    await page.keyboard.press('1')
    await expect(page.getByRole('status')).toBeVisible()
    await page.keyboard.press('Enter')
  }
  await expect(page.getByRole('heading', { level: 1 })).toContainText(`Ear drill · ${guide.title}`)
  await expect(page.getByText(/^\d+\/16$/)).toBeVisible()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page).toHaveURL(`${ORIGIN}/sounds/${guide.id}`)
  // The best score shows on the list.
  await page.goto('/sounds')
  await expect(page.getByRole('link', { name: new RegExp(esc(guide.title)) }).first()).toContainText(/Best \d+\/16/)
})

test('Back from the drill returns to the list, and the list’s back arrow goes to Today (not the drill)', async ({ page }) => {
  await start(page)
  await seedAnswers(page, ['hello:listen']) // the strip on Today waits until the first day is done
  await page.getByRole('link', { name: new RegExp(`^${play.en.strip.sounds}`) }).click()
  await page.getByRole('link', { name: /Ear drill: all sounds/ }).click()
  await expect(page).toHaveURL(/\/drill\/sounds$/)
  await page.getByRole('button', { name: 'End drill' }).click()
  await expect(page).toHaveURL(`${ORIGIN}/sounds`)
  await page.getByRole('button', { name: 'Back to Today' }).click()
  await expect(page).toHaveURL(`${ORIGIN}/`)
})

test('Phrase page and word sheet: Say it, and the tricky sounds link to their guides', async ({ page }) => {
  const soundsOf = (km: string) => deck.lexicon[km]?.sounds ?? []
  const note = deck.notes.find((n) => !n.lines && n.words.length > 1 && n.words.some((w) => soundsOf(w.km).length))!
  const word = note.words.find((w) => soundsOf(w.km).length)!
  const guide = sounds.find((s) => s.id === soundsOf(word.km)[0])!
  await start(page)
  await page.goto(`/phrases/${note.id}`)
  await expect(page.getByRole('region', { name: 'Say it' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Say it' })).toHaveCount(0) // one title, SayIt's own
  await expect(page.getByRole('list', { name: 'Tricky sounds' }).first().getByRole('link')).not.toHaveCount(0)

  await page.getByRole('button', { name: new RegExp(`^${esc(word.r)}\\s*${esc(word.g)}$`) }).first().click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('link', { name: new RegExp(`Tricky: ${esc(guide.title)}`) }).click()
  await expect(page).toHaveURL(`${ORIGIN}/sounds/${guide.id}`)
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(guide.title)
  // Back returns to the phrase it came from, not the Sounds list.
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page).toHaveURL(`${ORIGIN}/phrases/${note.id}?${new URLSearchParams({ word: word.km })}`)
  await expect(sheet).toBeVisible()
})
