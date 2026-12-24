import type { Page } from '@playwright/test'
import common from '../../src/web/lib/i18n/common'
import enapp from '../../src/web/lib/i18n/enapp'
import intro from '../../src/web/lib/i18n/intro'
import play from '../../src/web/lib/i18n/play'
import study from '../../src/web/lib/i18n/study'
import { isDialogue, type Dialogue } from '../../src/shared/content'
import { DEFAULT_SETTINGS } from '../../src/shared/api'
import { packSounds, saidToHim, showsReply } from '../../src/web/lib/play/packs'
import { deck, deckEn, expect, firstCards, noteById, ORIGIN, seedAnswers, start, storedEvents, test } from './helpers'

// Heading out (a set's page, Warm up, lines to send) and Your part.
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

const EN = ORIGIN.replace('//', '//en.')
const listen = (ids: string[]) => ids.map((id) => `${id}:${noteById(id).dir.includes('L') ? 'listen' : 'say'}`)
const pack = deck.packs!.find((p) => !p.adult && !p.send && noteById(p.notes[0]).reply?.audio)!
const said = pack.notes.map(noteById).filter((n) => !isDialogue(n) && saidToHim(pack, n) && n.reply)
const his = pack.notes.map(noteById).filter((n) => !isDialogue(n) && !saidToHim(pack, n))
const talk = pack.notes.map(noteById).find(isDialogue)!
const bar = (page: Page, name: string) => page.locator('footer').getByRole('button', { name: new RegExp(`^${name}`) })
const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name })

/** Every clip started on this page, and whether one is playing: call trackSound before the page opens. */
async function trackSound(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { kdSound: { plays: number; el?: HTMLMediaElement } }
    w.kdSound = { plays: 0 }
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      w.kdSound.plays++
      w.kdSound.el = this
      return play.call(this)
    }
  })
}
const sound = (page: Page) =>
  page.evaluate(() => {
    const { plays, el } = (window as unknown as { kdSound: { plays: number; el?: HTMLMediaElement } }).kdSound
    return { plays, playing: !!el && !el.paused && !el.ended }
  })

/** Go through a conversation with the big button until its transcript shows. */
async function playThrough(page: Page, t = study.en.dialogue) {
  // Only the conversation's own steps: the buttons that come after it are the test's to press.
  const steps = [t.start, t.skip, t.skipToEnd, t.showMyLine, t.goOn]
  const step = page.locator('footer').getByRole('button', { name: new RegExp(`^(${steps.join('|')})`) })
  const transcript = page.getByRole('list', { name: t.transcript })
  await expect(async () => {
    if (!(await transcript.isVisible())) await step.click({ timeout: 500 })
    await expect(transcript).toBeVisible({ timeout: 300 })
  }).toPass({ timeout: 30_000 })
}

test('a set warms up in its order: what people say to hear, his lines to say, then the conversation', async ({ page }) => {
  await start(page)
  // Nine phrases and the conversation (fewer, and it would show him new ones), answered in another order than the set's.
  const some = new Set([...said.slice(0, 2), ...his.slice(0, 7), talk])
  const notes = pack.notes.map(noteById).filter((n) => some.has(n))
  await seedAnswers(page, listen(notes.map((n) => n.id)).reverse())
  const before = await storedEvents(page)
  await page.goto('/packs')
  await page.getByRole('link', { name: `${pack.title} ${play.en.packs.met(10, pack.notes.length)}` }).click()
  await expect(heading(page, pack.title)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Learn \d+ of these next$/ })).toBeVisible()
  await page.getByRole('button', { name: 'Warm up' }).click()

  const round = page.getByRole('region', { name: 'Warm up' })
  for (const [i, n] of notes.entries()) {
    await expect(round.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i))
    if (isDialogue(n)) {
      await playThrough(page)
      await bar(page, 'Next').click() // nothing to rate: it isn't one phrase
      continue
    }
    if (saidToHim(pack, n)) {
      // By ear: nothing that gives the meaning away.
      await expect(round.locator('[data-task="listen"]').getByText('What does it mean?')).toBeVisible()
      await expect(round.locator('svg[data-art]')).toHaveCount(0)
      await expect(round.getByText(n.en, { exact: true })).toHaveCount(0)
    } else {
      await expect(round.getByText(n.en, { exact: true })).toBeVisible()
      await expect(round.getByText(n.r, { exact: true })).toHaveCount(0)
    }
    await bar(page, saidToHim(pack, n) ? 'Show the meaning' : 'Show the Khmer').click()
    await expect(round.getByText(n.r, { exact: true }).first()).toBeVisible()
    await expect(round.getByText(n.en, { exact: true }).first()).toBeVisible()
    // His answer, unless it is one of the next cards: that one asks him for it.
    const reply = round.getByRole('region', { name: 'Reply' })
    if (showsReply(pack, n, notes.slice(i + 1))) await expect(reply).toContainText(n.reply!.r)
    else await expect(reply).toHaveCount(0)
    await bar(page, i === 0 ? 'Not yet' : 'I had it').click()
  }

  await expect(heading(page, 'Go use one.')).toBeVisible()
  await expect(page.getByText('8 of 9', { exact: true })).toBeVisible()
  // The last two he says himself and had: one of them to go and use.
  const own = notes.slice(1).filter((n) => !saidToHim(pack, n)).slice(-2)
  for (const n of own) await expect(page.getByRole('button', { name: `Hear “${n.r}”` })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Missed today' }).getByRole('listitem')).toHaveCount(1)
  await expect(page.getByRole('region', { name: 'Missed today' })).toContainText(notes[0].r)
  await expect(page.getByText(play.en.round.justForFun)).toBeVisible()
  await page.getByRole('button', { name: 'Another round' }).click()
  await expect(round.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')
  await round.getByRole('button', { name: 'Close' }).click()
  await expect(page).toHaveURL(`${ORIGIN}/packs/${pack.id}`)
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page).toHaveURL(`${ORIGIN}/packs`)
  expect(await storedEvents(page)).toEqual(before)
})

test('a double tap on the way out goes back one screen, not two', async ({ page }) => {
  await start(page)
  await seedAnswers(page, listen([...said, ...his].slice(0, 6).map((n) => n.id)))
  await page.goto('/packs')
  // The page makes both taps itself: sent from here, the second can come late on a busy computer, and be a tap of its own.
  const twice = async (name: string) => {
    await page.getByRole('button', { name, exact: true }).evaluate(async (el) => {
      const box = el.getBoundingClientRect()
      const [clientX, clientY] = [box.x + box.width / 2, box.y + box.height / 2]
      const tap = (detail: number) => document.elementFromPoint(clientX, clientY)!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX, clientY, detail }))
      tap(1)
      await new Promise((r) => setTimeout(r, 90))
      tap(2)
    })
    // Longer than the second tap would take to open something.
    await page.waitForTimeout(500)
  }
  const warmUp = async () => {
    await page.getByRole('button', { name: 'Warm up' }).click()
    await expect(page.getByRole('region', { name: 'Warm up' })).toBeVisible()
  }
  await page.getByRole('link', { name: new RegExp(`^${pack.title}`) }).click()

  // The X: the set's Back arrow is in the same corner.
  await warmUp()
  await twice('Close')
  await expect(page).toHaveURL(`${ORIGIN}/packs/${pack.id}`)

  // Done: the set's rows are where it was.
  await warmUp()
  // Ten phrases, up to two presses each, on a busy computer.
  await expect(async () => {
    if (!(await heading(page, 'Go use one.').isVisible())) await page.keyboard.press(' ')
    await expect(heading(page, 'Go use one.')).toBeVisible({ timeout: 100 })
  }).toPass({ intervals: [100], timeout: 40_000 })
  await page.waitForTimeout(400) // its own tap guard
  await twice('Done')
  await expect(page).toHaveURL(`${ORIGIN}/packs/${pack.id}`)

  // Back on the set.
  await twice('Back')
  await expect(page).toHaveURL(`${ORIGIN}/packs`)

  // Your part, opened from the conversation's own page: its Back arrow is there too.
  await page.goto(`/phrases/${talk.id}`)
  await page.getByRole('button', { name: 'Play your part' }).click()
  await expect(page.getByRole('region', { name: 'Your part' })).toBeVisible()
  await twice('Close')
  await expect(page).toHaveURL(`${ORIGIN}/phrases/${talk.id}`)
})

test('with automatic sound off, nothing plays until he taps', async ({ page }) => {
  await trackSound(page)
  await start(page)
  await page.evaluate(
    (value) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('khmer-daily')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const tx = open.result.transaction('settings', 'readwrite')
          tx.objectStore('settings').put({ value, updatedAt: Date.now(), dirty: false }, 'current')
          tx.oncomplete = () => (open.result.close(), resolve())
          tx.onerror = () => reject(tx.error)
        }
      }),
    { ...DEFAULT_SETTINGS, autoplay: false },
  )
  await seedAnswers(page, listen(pack.notes))
  await page.goto(`/packs/${pack.id}/warm-up`)
  const round = page.getByRole('region', { name: 'Warm up' })
  await expect(round.locator('[data-task="listen"]').getByText('What does it mean?')).toBeVisible()
  await page.waitForTimeout(500)
  expect(await sound(page)).toEqual({ plays: 0, playing: false })
  await round.getByRole('button', { name: study.en.faces.playAgain, exact: true }).click()
  await expect.poll(async () => (await sound(page)).plays).toBe(1)
  // Nor does a line of his own as it's shown.
  const show = bar(page, 'Show the Khmer')
  for (let i = 0; i < pack.notes.length && !(await show.isVisible()); i++) {
    await bar(page, 'Show the meaning').click()
    await bar(page, 'I had it').click()
    await expect(show.or(bar(page, 'Show the meaning'))).toBeVisible()
  }
  await show.click()
  await expect(bar(page, 'I had it')).toBeVisible()
  await page.waitForTimeout(500)
  expect((await sound(page)).plays).toBe(1)

  await page.goto(`/play/part/${talk.id}`)
  const mine = bar(page, study.en.dialogue.showMyLine)
  await expect(bar(page, study.en.dialogue.start).or(mine)).toBeVisible()
  await page.waitForTimeout(500)
  expect(await sound(page)).toEqual({ plays: 0, playing: false })
  // Start is a tap for sound; to show his own line isn't.
  if (!(await mine.isVisible())) await bar(page, study.en.dialogue.start).click()
  await expect(mine).toBeVisible({ timeout: 20_000 })
  const { plays } = await sound(page)
  await mine.click()
  await expect(bar(page, study.en.dialogue.goOn)).toBeVisible()
  await page.waitForTimeout(500)
  expect(await sound(page)).toEqual({ plays, playing: false })
})

test('a set helps a newcomer on the first evening: its phrases are shown to him, then asked', async ({ page }) => {
  await start(page)
  await page.goto('/phrases')
  await page.getByRole('link', { name: /^Phrases by situation/ }).click()
  await page.goto(`/packs/${pack.id}`)
  await page.getByRole('button', { name: 'Warm up' }).click()
  // Ten to hear and repeat, with nothing to answer.
  const next = page.locator('footer').getByRole('button', { name: /^Next/ })
  for (let i = 0; i < 10; i++) {
    await expect(page.locator('[data-task="look"]')).toBeVisible()
    await expect(bar(page, 'I had it')).toHaveCount(0)
    await next.click()
  }
  // The first half: no score, and the big button goes on to the second.
  await expect(heading(page, play.en.packs.seen(10))).toBeVisible()
  await expect(page.getByText(/^\d+ of \d+$/)).toHaveCount(0)
  // Only shown so far, not asked: this set isn't behind him yet.
  const warmed = () => page.evaluate(() => localStorage.getItem('kd-play-packs') ?? '')
  expect(await warmed()).not.toContain(pack.id)
  // He leaves here and comes back another time: now they're asked, not shown as new again.
  await page.getByRole('button', { name: common.en.done, exact: true }).click()
  await page.reload()
  await page.getByRole('button', { name: 'Warm up' }).click()
  await bar(page, 'Show').click()
  for (let i = 0; i < 10; i++) {
    if (i) await bar(page, 'Show').click()
    await bar(page, 'I had it').click()
  }
  await expect(page.getByText('10 of 10', { exact: true })).toBeVisible()
  expect(await warmed()).toContain(pack.id)
  expect(await storedEvents(page)).toEqual([]) // a game, no review
})

test('the first half of a warm-up leads straight on to the second', async ({ page }) => {
  await start(page)
  await page.goto(`/packs/${pack.id}/warm-up`)
  for (let i = 0; i < 10; i++) await bar(page, 'Next').click()
  await page.getByRole('button', { name: play.en.packs.sayThem }).click()
  for (let i = 0; i < 10; i++) {
    await bar(page, 'Show').click()
    await bar(page, i ? 'I had it' : 'Not yet').click()
  }
  await expect(page.getByText('9 of 10', { exact: true })).toBeVisible()
})

test('a set he has opened has its sounds without a signal, and says which lines he hears', async ({ page, context }) => {
  await start(page)
  await page.goto(`/packs/${pack.id}`)
  const saved = () => page.evaluate(async () => (await (await caches.open('kd-audio')).keys()).map((r) => r.url.split('/').at(-1)!))
  await expect.poll(async () => { const has = await saved(); return packSounds(deck, pack).filter((f) => !has.includes(f)) }, { timeout: 30_000 }).toEqual([])
  const row = (id: string) => page.locator(`li[data-note-id="${id}"]`)
  await expect(row(said[0].id)).toContainText('you hear')
  await expect(row(said[0].id)).toContainText(`${study.en.faces.youCouldSay}: ${said[0].reply!.r}`)
  await expect(row(his[0].id)).not.toContainText(/you (hear|(could )?say)/i)
  await context.setOffline(true)
  await row(said[0].id).getByRole('button').click()
  await page.waitForTimeout(700)
  await expect(page.getByText(/isn’t saved on your device/)).toHaveCount(0)
})

test('the number drill opened from a set leads back to it, also after another kind of number', async ({ page }) => {
  await start(page)
  await page.goto(`${EN}/packs/phone-at-work`)
  await page.getByRole('main').locator('a[href="/drill/phones"]').click()
  await expect(page).toHaveURL(`${EN}/drill/phones`)
  await page.getByRole('radio', { name: enapp.km.numbers.short.times, exact: true }).click()
  await expect(page).toHaveURL(`${EN}/drill/times`)
  await page.getByRole('button', { name: enapp.km.drill.end }).click()
  await expect(page).toHaveURL(`${EN}/packs/phone-at-work`)
})

test('Today offers another set the next day, and the same one all day', async ({ page }) => {
  await start(page)
  await seedAnswers(page, firstCards(5))
  const card = page.getByRole('main').locator('a[href^="/packs/"]')
  const offered = async () => (await expect(card).toHaveCount(1), card.getAttribute('href'))
  const first = await offered()
  await page.reload()
  expect(await offered()).toBe(first)
  await page.clock.install({ time: Date.now() + 86_400_000 })
  await page.reload()
  expect(await offered()).not.toBe(first)
})

test('learn ten of a set next: start right away, or undo', async ({ page }) => {
  await start(page)
  await page.goto(`/packs/${pack.id}`)
  await page.getByRole('button', { name: 'Learn 10 of these next' }).click()
  await expect(page.getByText('Up next: 10 phrases')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Start now' })).toHaveAttribute('href', '/study')
  await expect(page.locator('li[data-note-id]').getByText('next', { exact: true })).toHaveCount(10)
  await expect.poll(async () => (await storedEvents(page)).filter((e) => e.kind === 'prioritize').length).toBe(10)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: 'Learn 10 of these next' })).toBeVisible()
  await expect.poll(async () => (await storedEvents(page)).filter((e) => e.kind === 'prioritize').length).toBe(0)
})

test('a phrase opened from a set swipes through the set, and Back is where he was', async ({ page }) => {
  await start(page)
  await seedAnswers(page, firstCards(20))
  await page.goto(`/packs/${pack.id}`)
  const row = page.locator(`li[data-note-id="${pack.notes[12]}"]`)
  await row.scrollIntoViewIfNeeded()
  await row.getByRole('link').click()
  await expect(page.getByText(`13 / ${pack.notes.length}`)).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(`${ORIGIN}/phrases/${pack.notes[13]}`)
  await page.goBack()
  await expect(page.locator(`li[data-note-id="${pack.notes[13]}"]`)).toBeInViewport()
  // Opened afresh, it starts at the top.
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('link', { name: new RegExp(`^${pack.title}`) }).click()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
})

test('Sweet texts: one line at a time, to copy into a chat', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const texts = deck.packs!.find((p) => p.send)!
  const notes = texts.notes.map(noteById)
  await trackSound(page)
  await start(page)
  await seedAnswers(page, firstCards(20))
  await page.goto(`/packs/${texts.id}`)
  await expect(page.getByRole('button', { name: 'Warm up' })).toHaveCount(0)
  const card = page.getByRole('main').locator('section').first()
  const seen: string[] = []
  // All of them come up, met or not, before any comes back.
  for (let i = 0; i < notes.length; i++) {
    const script = (await card.locator('[lang=km]').textContent())!
    const note = notes.find((n) => n.km === script)!
    seen.push(note.id)
    if (i === 0) {
      await expect(card.getByText(note.r, { exact: true })).toBeVisible()
      await card.getByRole('button', { name: 'Copy' }).click()
      await expect(card.getByRole('button', { name: 'Copied' })).toBeVisible()
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(note.km)
    }
    await card.getByRole('button', { name: 'Another' }).click()
    await expect(card.getByRole('button', { name: 'Copy' })).toBeVisible()
  }
  expect(new Set(seen).size).toBe(notes.length)

  // Browsers inside other apps refuse the clipboard: it's copied another way, or the button says that it can't.
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new DOMException('no', 'NotAllowedError'))
  })
  await card.getByRole('button', { name: 'Copy' }).click()
  await expect(card.getByRole('button', { name: 'Copied' })).toBeFocused()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await card.locator('[lang=km]').textContent())
  await page.evaluate(() => void (document.execCommand = () => false))
  await card.getByRole('button', { name: 'Another' }).click()
  await card.getByRole('button', { name: 'Copy' }).click()
  await expect(card.getByRole('button', { name: 'Can’t copy' })).toBeVisible()

  // The next line comes up in silence: he mustn't hear the last one under it.
  await card.getByRole('button', { name: common.en.playAudio, exact: true }).click()
  await expect.poll(async () => (await sound(page)).playing).toBe(true)
  await card.getByRole('button', { name: 'Another' }).click()
  expect((await sound(page)).playing).toBe(false)
})

test('Your part: his role in a conversation, then all of it, and the next one', async ({ page }) => {
  await start(page)
  await seedAnswers(page, firstCards(450))
  const mine = [...deck.notes].filter((n): n is Dialogue => isDialogue(n) && firstCards(450).includes(`${n.id}:listen`) && n.practice?.turn !== undefined)
  await page.goto('/play/part')
  const rows = page.getByRole('main').getByRole('listitem')
  await expect(rows).toHaveCount(mine.length)
  await expect(rows.first()).toContainText(mine[0].en)
  await expect(rows.first()).toContainText(play.en.part.yourLines(mine[0].lines.filter((l) => l.you).length))
  await rows.first().getByRole('link').click()

  const line = mine[0].lines.find((l) => l.you)!
  await expect(page.getByText('Your turn', { exact: true }).last()).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(line.cue ?? `“${line.en}”`, { exact: true })).toBeVisible()
  await expect(page.locator('svg[data-art]')).toHaveCount(0)
  // A screen reader hears what he wants to say, not only that it's his turn.
  await expect(page.getByRole('status').filter({ hasText: 'Your turn' })).toContainText(line.cue ?? line.en)
  await playThrough(page)
  await expect(heading(page, 'The whole conversation')).toBeFocused()
  await expect(page.getByText(play.en.round.justForFun)).toBeVisible()

  await page.getByRole('button', { name: 'Again', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Your part' })).toBeVisible()
  await playThrough(page)
  await page.getByRole('button', { name: 'Next conversation' }).click()
  await expect(page).toHaveURL(`${ORIGIN}/play/part/${mine[1].id}`)
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page).toHaveURL(`${ORIGIN}/play/part`)
  // The one he has played is at the end now.
  await expect(rows.first()).toContainText(mine[1].en)
  await expect(rows.last()).toContainText(mine[0].en)
})

test('a conversation’s page offers his part, met or not; closing returns there', async ({ page }) => {
  await start(page)
  await page.goto(`/phrases/${talk.id}`)
  await page.getByRole('button', { name: 'Play your part' }).click()
  await expect(page).toHaveURL(`${ORIGIN}/play/part/${talk.id}`)
  // The page he came from has the transcript too: wait until it's gone.
  await expect(page.getByRole('region', { name: 'Your part' })).toBeVisible()
  await playThrough(page)
  // Nothing met yet, so no other to go on to.
  await expect(page.getByRole('button', { name: 'Next conversation' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Again', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page).toHaveURL(`${ORIGIN}/phrases/${talk.id}`)
  expect(await storedEvents(page)).toEqual([])
})

test('English Daily: his part in an English conversation', async ({ page }) => {
  await page.goto(`${EN}/`)
  await page.getByRole('dialog', { name: intro.km.first.label }).getByRole('button', { name: intro.km.skip }).click()
  await seedAnswers(page, firstCards(200, deckEn))
  await page.goto(`${EN}/play/part`)
  const first = page.getByRole('main').getByRole('listitem').first()
  await expect(first).toContainText(deckEn.notes.find((n) => n.practice?.turn !== undefined)!.km)
  await first.getByRole('link').click()
  await playThrough(page, study.km.dialogue)
  await expect(heading(page, play.km.part.whole)).toBeVisible()
  await page.getByRole('button', { name: common.km.close }).click()
  await expect(page).toHaveURL(`${EN}/play/part`)
})
