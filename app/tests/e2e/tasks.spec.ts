import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'
import { DEFAULT_SETTINGS, type StudyEvent } from '../../src/shared/api'
import { isDialogue, practicePrereqs, type Note, type PracticeKind } from '../../src/shared/content'
import cards from '../../src/web/lib/i18n/cards'
import study from '../../src/web/lib/i18n/study'
import { deck, deckEn, expect, gotIt, ORIGIN, seedAnswers, start, storedEvents, studyCounts, test } from './helpers'

// Every card says what to do before anything else is read (decisions/0024): its head, in both apps.

const DAY = 86_400_000
const ORIGINS = { km: ORIGIN, en: ORIGIN.replace('//', '//en.') }

for (const [course, d] of [['km', deck], ['en', deckEn]] as const)
  test(`${course === 'km' ? 'Khmer' : 'English'} Daily: every kind of front shows its task, and a screen reader hears it first`, async ({ page }) => {
    test.setTimeout(120_000)
    const t = cards[course === 'km' ? 'en' : 'km']
    const s = study[course === 'km' ? 'en' : 'km']
    const byPos = d.notes.filter((n) => !n.adult && !n.topic).sort((a, b) => a.pos - b.pos)
    const find = (id: string) => d.notes.find((n) => n.id === id)
    const used = new Set<string>()
    const one = (ok: (n: Note) => boolean) => {
      const n = byPos.find((x) => !used.has(x.id) && ok(x))!
      for (const id of [n.id, n.reply?.noteId, ...(n.lines ?? []).map((l) => l.noteId)]) if (id) used.add(id)
      return n
    }
    const wanted = [
      { task: 'turn', kind: 'turn', note: one((n) => isDialogue(n) && n.practice?.turn !== undefined && !n.lines[0].you) },
      { task: 'talk', kind: 'listen', note: one((n) => isDialogue(n)) },
      { task: 'reply', kind: 'reply', note: one((n) => n.practice?.reply !== undefined) },
      { task: 'scene', kind: 'scene', note: one((n) => n.practice?.scene !== undefined) },
      { task: 'listen', kind: 'listen', note: one((n) => n.dir.includes('L') && !n.lines) },
      { task: 'say', kind: 'say', note: one((n) => n.dir.includes('S') && !n.lines) },
    ] as const

    // Seen twice, a while ago: all of them due today, and nothing new. What a practice card builds on isn't due: it would hold it back.
    const seen = (cardId: string, days: number[]): StudyEvent[] => days.map((x) => ({ id: randomUUID(), cardId, kind: 'review', rating: 3, at: Date.now() - x * DAY, deviceId: 'seed' }))
    const events = wanted.flatMap(({ kind, note }) => [
      ...seen(`${note.id}:${kind}`, [20, 18]),
      ...(['reply', 'scene', 'turn'].includes(kind) ? practicePrereqs(note, kind as PracticeKind, find).flatMap((id) => seen(id, [40, 39, 20, 1])) : []),
    ])
    await page.route('**/__seed', (r) => r.fulfill({ contentType: 'text/html', body: '<title>seed</title>' }))
    await page.goto(`${ORIGINS[course]}/__seed`)
    await page.evaluate(
      ({ events, value }) =>
        new Promise<void>((done, no) => {
          const r = indexedDB.open('khmer-daily', 1)
          r.onupgradeneeded = () => {
            r.result.createObjectStore('events', { keyPath: 'id' })
            for (const s of ['deck', 'settings', 'meta']) r.result.createObjectStore(s)
            r.result.createObjectStore('outbox', { keyPath: 'id', autoIncrement: true })
          }
          r.onerror = () => no(r.error)
          r.onsuccess = () => {
            const tx = r.result.transaction(['events', 'settings'], 'readwrite')
            for (const e of events) tx.objectStore('events').put({ ...e, synced: false })
            tx.objectStore('settings').put({ value, updatedAt: Date.now(), dirty: false }, 'current')
            tx.oncomplete = () => (r.result.close(), done())
          }
          localStorage.setItem('kd-intro-seen', '1')
        }),
      { events, value: { ...DEFAULT_SETTINGS, autoplay: false, minutesPerDay: 0, newPerDay: 0, practicePerDay: 0, topics: [] } },
    )
    await page.goto(`${ORIGINS[course]}/study`)

    const head = page.locator('[data-task]')
    const bar = page.locator('footer').getByRole('button')
    const left = new Set<string>(wanted.map((w) => w.task))
    for (let i = 0; i < 25 && left.size; i++) {
      await expect(bar.first()).toBeVisible()
      let task = (await head.getAttribute('data-task')) as keyof typeof t.tasks
      const hears = page.getByRole('main').getByRole('heading', { level: 1 })
      if (task === 'theirTurn') {
        // They open the conversation: only to hear. Then it's his turn, and the head says so.
        await expect(head).toHaveAttribute('data-tone', 'theirs')
        await expect(hears).toContainText(t.tasks.theirTurn.line)
        await bar.filter({ hasText: s.dialogue.start }).click()
        await page.waitForTimeout(900) // the guard that keeps a late tap from cutting them off
        const skip = bar.filter({ hasText: s.dialogue.skip })
        if (await skip.isVisible()) await skip.click()
        await expect(head).toHaveAttribute('data-task', /^turn(Say)?$/)
      }
      // His own words, or exactly these.
      const asks = (await head.getAttribute('data-task')) as typeof task
      if (asks === 'turnSay' || asks === 'turn') task = 'turn'
      const { verb, line, back } = t.tasks[asks]
      await expect(head.getByText(verb, { exact: true })).toBeVisible()
      await expect(head.getByText(line, { exact: true })).toBeVisible()
      await expect(head).toHaveAttribute('data-tone', { listen: 'theirs', talk: 'theirs', say: 'given', reply: 'own', scene: 'own', turn: 'own' }[task as string]!)
      if (task !== 'turn') {
        await expect(hears).toBeFocused()
        await expect(hears).toHaveText(new RegExp(`^${(task === 'say' ? back : verb).replace(/[?.]/g, '\\$&')}`))
        await expect(bar).toContainText(t.show[task as keyof typeof t.show])
      } else await expect(page.getByRole('status').filter({ hasText: verb })).toHaveCount(1)
      // One sentence the first time a practice kind comes up, not to translate it.
      if (task === 'reply' || task === 'scene') await expect(page.getByText(t.first[task], { exact: true })).toHaveCount(left.has(task) ? 1 : 0)
      // His place in the talk, still empty.
      if (task === 'reply') await expect(page.getByRole('main').getByText(s.dialogue.you, { exact: true })).toBeVisible()
      left.delete(task)
      if (task === 'turn')
        for (let k = 0; k < 30 && (await bar.count()) < 2; k++) {
          await bar.first().click({ timeout: 2000 }).catch(() => undefined) // through the rest of the conversation
          await page.waitForTimeout(900)
        }
      else await page.keyboard.press('Space')
      await expect(bar).toHaveCount(2)
      // The answer side keeps the question. What "Got it" means where many answers are right is said to a screen reader too.
      await expect(head.getByText(back, { exact: true })).toBeVisible()
      if (task !== 'listen' && task !== 'say') await expect(hears).toContainText(back)
      await page.keyboard.press('2')
      // Still missing some at the end of the session? Then say which, below.
      if (left.size) await expect(bar.or(page.getByRole('heading', { name: s.end.complete }))).toHaveCount(1)
      if (!(await bar.count())) break
    }
    expect([...left], 'kinds that never came up').toEqual([])
  })

test('a first look: the big button is where it always is, as wide as ever, and a fast thumb sends nothing away', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 616 })
  await start(page)
  await page.goto('/study')
  const big = page.locator('footer').getByRole('button')
  const progress = page.getByRole('progressbar')
  const boxes = []
  for (let i = 0, look = true; look; i++) {
    await expect(big).toHaveCount(1)
    look = await big.filter({ hasText: 'Next' }).isVisible()
    boxes.push(await big.boundingBox())
    if (!look) break
    // The top row is the same one from card to card: its bar glides on.
    if (!i) await progress.evaluate((e) => e.setAttribute('data-first', ''))
    else await expect(progress).toHaveAttribute('data-first', '')
    const phrase = await page.getByRole('main').getByRole('heading', { level: 1 }).innerText()
    await page.waitForTimeout(400) // the bar's guard against double taps
    await page.mouse.click(40, boxes[0]!.y + 30) // a thumb on the left, where "Not yet" would be
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).not.toHaveText(phrase)
  }
  expect(boxes.length).toBeGreaterThan(1)
  for (const b of boxes) expect(b).toEqual(boxes[0])
  expect(await storedEvents(page), 'nothing was answered').toEqual([])
})

// A phone of today with the browser's bars around the page. It used to count as a small one, with the drawing squeezed in beside the
// play button and, on some phrases, a line above it that said nothing.
test('the drawing stands on top wherever a phrase is shown whole, and every new phrase begins the same way', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 660 })
  await start(page)
  await page.goto('/study')
  const main = page.getByRole('main')
  const onTop = async (where: string) => {
    const art = (await main.locator('svg[data-art]').first().boundingBox())!
    const words = (await main.locator('.text-accent').first().boundingBox())!
    const sound = (await main.getByRole('button', { name: 'Play audio', exact: true }).first().boundingBox())!
    expect(art.y + art.height, where).toBeLessThanOrEqual(words.y)
    expect(words.y + words.height, where).toBeLessThanOrEqual(sound.y)
    expect(Math.abs(art.x + art.width / 2 - 180), where).toBeLessThan(2)
    return Math.round(art.y)
  }
  const tops = new Set<number>()
  const next = page.locator('footer').getByRole('button', { name: study.en.firstLook.next })
  await expect(next).toBeVisible()
  for (let i = 0; i < 4 && (await page.locator('[data-task="look"]').count()); i++) {
    await page.waitForTimeout(400) // it rises into its place; also the bar's guard against double taps
    tops.add(await onTop(`first look ${i + 1}`))
    await expect(main.locator('[data-cue]').filter({ hasText: /you say this|anyone/ })).toHaveCount(0)
    await next.click()
    await expect.poll(async () => (await next.count()) === 0 || (await main.locator('svg[data-art]').count()) > 0).toBe(true)
  }
  expect(tops.size, 'the same place on every one').toBe(1)
  await page.goto('/phrases/how-much')
  await onTop('phrase page')
})

/** In the ⋯ menu of a first look, and only there. */
async function iKnowThisOne(page: Page) {
  await page.getByRole('button', { name: study.en.topBar.more }).click()
  // One he also says is still asked for once: the line under it must not promise two weeks of rest.
  await page.getByRole('dialog').getByRole('button', { name: `${study.en.more.known} ${study.en.more.knownSay}` }).click()
}

test('a first look: “I know this one” is an ordinary Easy, isn’t asked again today, and Undo takes it back', async ({ page }) => {
  await start(page)
  await page.goto('/study')
  await expect(page.locator('[data-task="look"]').getByText('New phrase')).toBeVisible()
  const phrase = await page.getByRole('main').getByRole('heading', { level: 1 }).innerText()
  expect(phrase).toMatch(/^New phrase\. /) // for a screen reader
  const before = await studyCounts(page)
  await iKnowThisOne(page)
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).not.toHaveText(phrase)
  const [event, ...rest] = await storedEvents(page)
  expect(rest).toEqual([])
  expect(event).toMatchObject({ kind: 'review', rating: 4 })
  // Not a card to learn today: it comes back in a week or two.
  await expect.poll(async () => (await studyCounts(page)).learning).toBe(0)
  // It says that it's done, like the other rows of that menu, and its own Undo is for this.
  const message = page.getByRole('status').filter({ hasText: study.en.toast.known })
  await message.getByRole('button', { name: 'Undo' }).click()
  await expect(message).toHaveCount(0)
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(phrase)
  expect(await storedEvents(page)).toEqual([])
  expect(await studyCounts(page)).toEqual(before)
})

test('a phrase he said he knows is asked once on its Say side: his Got it there is an Easy', async ({ page }) => {
  await start(page)
  const known = deck.notes.filter((n) => n.dir === 'LS' && !n.adult).sort((a, b) => a.pos - b.pos).slice(0, 20)
  await seedAnswers(page, known.map((n) => `${n.id}:listen`), 2, 4)
  await page.goto('/study')
  const said = async () => (await storedEvents(page)).filter((e) => e.cardId.endsWith(':say'))
  for (let i = 0; i < 6 && !(await said()).length; i++) await gotIt(page)
  await expect.poll(async () => (await said())[0]?.rating).toBe(4)
})
