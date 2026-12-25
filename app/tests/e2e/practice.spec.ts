import { randomUUID } from 'node:crypto'
import { DEFAULT_SETTINGS, type StudyEvent } from '../../src/shared/api'
import { isDialogue, noteAudio, practicePrereqs, type Note, type PracticeKind } from '../../src/shared/content'
import { deck, expect, noteById, ORIGIN, serverEvents, signUp, test, todayPractice } from './helpers'

// Practice cards (decisions/0009): reply, scene and your-turn cards. A learner whose phrases were
// learned five days ago gets them; new phrases are off, so the session is only practice.

const DAY = 86_400_000

/** The first note in study order with this practice card. */
const firstWith = (kind: PracticeKind) => [...deck.notes].sort((a, b) => a.pos - b.pos).find((n) => n.practice?.[kind] !== undefined)!

/** Learned: introduced 5 days ago and answered on the two days after, so nothing is due today and practice has begun (it waits for three days of study). */
function learned(cardIds: string[]): StudyEvent[] {
  const t0 = Date.now() - 5 * DAY
  return cardIds.flatMap((cardId, i) =>
    [0, 10 * 60_000, DAY, 2 * DAY].map((d) => t0 + i * 1000 + d).map((at) => ({ id: randomUUID(), cardId, kind: 'review' as const, rating: 3 as const, at, deviceId: 'e2e-other' })),
  )
}

const audioLog = (page: import('@playwright/test').Page) => {
  const heard: string[] = []
  page.on('request', (r) => {
    const m = r.url().match(/\/content\/audio\/(.+)$/)
    if (m) heard.push(m[1])
  })
  return heard
}

test('reply, scene and your-turn cards: the situation is the cue, any answer that works counts', async ({ page, context }) => {
  // Three that share no phrase (else the same-day sibling rule rightly holds one back): a reply
  // that isn't a phrase of its own, a scene on another note, a dialogue with no linked lines.
  const byPos = [...deck.notes].sort((a, b) => a.pos - b.pos)
  const reply = byPos.find((n) => n.practice?.reply !== undefined && !n.reply?.noteId)!
  const scene = byPos.find((n) => n.practice?.scene !== undefined && n.id !== reply.id)!
  const turn = byPos.find((n) => n.practice?.turn !== undefined && !n.lines?.some((l) => l.noteId))!
  expect(reply && scene && turn, 'the built deck has all three kinds of practice card').toBeTruthy()
  const prereqs = [...new Set([reply, scene, turn].flatMap((n) => practicePrereqs(n, Object.keys(n.practice!)[0] as PracticeKind, noteById)))]

  await signUp(page)
  const res = await context.request.post(`${ORIGIN}/api/sync`, {
    data: { since: 0, events: learned(prereqs), settings: { value: { ...DEFAULT_SETTINGS, minutesPerDay: 0, newPerDay: 0 }, updatedAt: Date.now() } },
    headers: { Origin: ORIGIN },
  })
  expect(res.ok()).toBe(true)
  await page.reload()

  // Today counts them apart from new phrases and reviews.
  await expect.poll(() => todayPractice(page)).toBeGreaterThanOrEqual(3)
  const heard = audioLog(page)
  await page.getByRole('button', { name: /^(Let’s go|Start|Continue)$/ }).click()
  await expect(page).toHaveURL(/\/study$/)

  const seen = new Set<string>()
  for (let i = 0; i < 6 && seen.size < 3; i++) {
    // Their opening in a conversation is only to hear: his turn comes after it.
    const task = await page.locator('[data-task]').getAttribute('data-task')

    if (task === 'reply' && !seen.has('reply')) {
      seen.add('reply')
      // The first time, the card explains itself.
      await expect(page.getByText(/^Someone says this to you\. Don’t translate it/)).toBeVisible()
      await expect(page.getByRole('heading', { name: /^Answer them/ })).toBeVisible()
      // What they said plays; no English on the front until he asks.
      await expect.poll(() => heard).toContain(noteAudio(reply, 'reply').audio)
      await expect(page.getByText(reply.en, { exact: true })).toBeHidden()
      // What they said on the left, his own bubble still empty on the right: not the middle of a listen card (0024).
      const [theirs, his] = await Promise.all(['.their-bubble', '.their-bubble ~ *, :has(> .their-bubble) + *'].map((s) => page.getByRole('main').locator(s).last().boundingBox()))
      expect(his!.y).toBeGreaterThanOrEqual(theirs!.y + theirs!.height)
      expect(his!.x).toBeGreaterThan(theirs!.x + 24)
      await page.getByRole('button', { name: 'Show what they said' }).click()
      await expect(page.getByText(reply.r, { exact: true })).toBeVisible()
      // The button is gone: the focus is on what came in its place, and a screen reader reads it.
      expect(await page.evaluate(() => document.activeElement?.textContent)).toContain(reply.r)
      await page.getByRole('button', { name: /^Show (the meaning|the Khmer|one answer)/ }).click()
      await expect(page.getByText('You could say')).toBeVisible()
      await expect(page.getByText(reply.reply!.r, { exact: true }).first()).toBeVisible()
      await expect.poll(() => heard).toContain(reply.reply!.audio)
      // He peeked: Space is the honest Not yet.
      await page.keyboard.press('Space')
    } else if (task === 'scene' && !seen.has('scene')) {
      seen.add('scene')
      await expect(page.getByText(scene.scene!, { exact: true })).toBeVisible()
      // The scene is the situation: no other line (decisions/0010).
      await expect(page.getByRole('main').locator('[data-cue]')).toHaveCount(0)
      await expect(page.getByText(`“${scene.en}”`)).toBeHidden()
      // No r / s on a scene front: the audio would give the answer away.
      const before = heard.length
      await page.keyboard.press('r')
      await page.waitForTimeout(300)
      expect(heard.slice(before)).not.toContain(scene.sayAudio)
      await page.getByRole('button', { name: /^Show (the meaning|the Khmer|one answer)/ }).click()
      await expect(page.getByText(scene.r, { exact: true })).toBeVisible()
      await page.getByRole('button', { name: /^Got it/ }).click()
    } else if (/turn/i.test(task!) && !seen.has('turn')) {
      seen.add('turn')
      if (!isDialogue(turn)) throw new Error('turn card on a non-dialogue')
      const mine = turn.lines.findIndex((l) => l.you)
      // Their lines play, then it stops for his.
      await expect(page.getByText('Your turn', { exact: true })).toBeVisible({ timeout: 30_000 })
      expect(heard).toEqual(expect.arrayContaining(turn.lines.slice(0, mine).map((l) => l.audio)))
      // What he wants to say is there for free; how to say it isn't.
      await expect(page.getByText(turn.lines[mine].cue ?? `“${turn.lines[mine].en}”`, { exact: true })).toBeVisible()
      await expect(page.getByText(turn.lines[mine].r, { exact: true })).toBeHidden()
      // A stray tap on the card doesn't skip his turn.
      await page.getByRole('main').click({ position: { x: 10, y: 10 } })
      await expect(page.getByText('Your turn', { exact: true })).toBeVisible()
      // What they said is only dots until he has answered. Then his line stays, however long he compares, with their words.
      const asked = turn.lines[mine - 1]
      if (asked) await expect(page.getByText(asked.r, { exact: true })).toHaveCount(0)
      await page.getByRole('button', { name: /^Show my line/ }).click()
      await expect.poll(() => heard).toContain(turn.lines[mine].audio)
      await page.waitForTimeout(1500) // the test's clips are far shorter
      await expect(page.getByText(turn.lines[mine].r, { exact: true })).toBeVisible()
      if (asked) await expect(page.getByText(asked.r, { exact: true })).toBeVisible()
      // Each of his turns: Space shows (and plays) his line, then the conversation goes on.
      for (let k = 0; k < 40 && !(await page.getByRole('list', { name: 'Transcript' }).isVisible()); k++) {
        // The last clip can end, and the transcript come up, while this waits for its button.
        const step = page.getByRole('button', { name: /^(Show my line|Skip to|Go on|Start the conversation)/ })
        await step.click({ timeout: 3000 }).catch(() => undefined)
        await page.waitForTimeout(200)
      }
      await expect(page.getByRole('list', { name: 'Transcript' })).toBeVisible()
      await expect(page.locator('[data-task]').getByText('Could you have kept it going?')).toBeVisible()
      await expect(page.getByText(turn.lines[mine].r, { exact: true }).first()).toBeVisible()
      await page.getByRole('button', { name: /^Got it/ }).click()
    } else {
      await page.getByRole('button', { name: /^(Show (?:the meaning|the Khmer|one answer)|Skip to my turn|Show my line|Go on|Start the conversation)/ }).click()
      if (await page.getByRole('button', { name: /^Got it/ }).isVisible()) await page.getByRole('button', { name: /^Got it/ }).click()
    }
  }
  expect([...seen].sort()).toEqual(['reply', 'scene', 'turn'])

  // The phrase page shows how the practice cards are doing. (Leaving also sends the last answer.)
  await page.goto(`/phrases/${scene.id}`)
  await expect(page.getByText('In a situation')).toBeVisible()

  // Ordinary review events on the new card ids; the peeked reply was answered Not yet.
  await expect
    .poll(async () => (await serverEvents(context)).filter((e) => e.kind === 'review' && /:(reply|scene|turn)$/.test(e.cardId)).map((e) => [e.cardId, e.rating]))
    .toEqual(expect.arrayContaining([[`${reply.id}:reply`, 1], [`${scene.id}:scene`, 3], [`${turn.id}:turn`, 3]]))
})

test('a your-turn conversation picks up where he left it', async ({ page, context }) => {
  const turn = [...deck.notes].sort((a, b) => a.pos - b.pos).find((n) => n.practice?.turn !== undefined && !n.lines?.some((l) => l.noteId))!
  if (!isDialogue(turn)) throw new Error('turn card on a non-dialogue')
  await signUp(page)
  await context.request.post(`${ORIGIN}/api/sync`, {
    data: {
      since: 0,
      events: learned(practicePrereqs(turn, 'turn', noteById)),
      settings: { value: { ...DEFAULT_SETTINGS, minutesPerDay: 0, newPerDay: 0, autoplay: false }, updatedAt: Date.now() },
    },
    headers: { Origin: ORIGIN },
  })
  await page.reload()
  await expect.poll(() => todayPractice(page)).toBe(1)
  // With the phone sideways it begins at the top too: what's going on, and how this works.
  const upright = page.viewportSize()!
  await page.setViewportSize({ width: 640, height: 320 })
  await page.getByRole('button', { name: /^(Let’s go|Start)$/ }).click()
  await expect(page.locator('footer').getByRole('button', { name: 'Start the conversation' })).toBeVisible()
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => [scrollY, ...[...document.querySelectorAll('main, main *')].map((e) => e.scrollTop)].filter(Boolean))).toEqual([])
  await page.setViewportSize(upright)

  const mine = turn.lines.find((l) => l.you)!
  const bar = page.locator('footer')
  const showLine = bar.getByRole('button', { name: /^Show my line/ })
  // To his first line (their opening, if there is one, is skipped), and show it.
  for (let i = 0; i < 3 && !(await showLine.isVisible()); i++) {
    await bar.getByRole('button').click()
    await page.waitForTimeout(900) // the guard that keeps a late tap from cutting their reply off
  }
  await expect(showLine).toBeVisible()
  await page.route('**/content/audio/**', (r) => r.abort()) // nothing moves on by itself from here
  await showLine.click()
  await expect(page.getByText(mine.r, { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('link', { name: /Open in Phrases/ }).click()
  await expect(page).toHaveURL(new RegExp(`/phrases/${turn.id}$`))
  await expect(page.getByRole('button', { name: 'End session' })).toBeHidden() // the study screen is really gone
  await page.goBack()
  await expect(bar.getByRole('button', { name: /^Go on/ })).toBeVisible()
  await expect(page.getByRole('main').getByText(mine.r, { exact: true })).toBeVisible()
  // A screen reader hears where he is, not how the conversation starts.
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(/^Your line\./)
})

test('Settings: practice cards a day, and 0 turns them off', async ({ page, context }) => {
  const scene: Note = firstWith('scene')
  await signUp(page)
  await context.request.post(`${ORIGIN}/api/sync`, {
    data: { since: 0, events: learned(practicePrereqs(scene, 'scene', noteById)), settings: { value: { ...DEFAULT_SETTINGS, minutesPerDay: 0, newPerDay: 0 }, updatedAt: Date.now() } },
    headers: { Origin: ORIGIN },
  })
  await page.reload()
  await expect.poll(() => todayPractice(page)).toBe(1)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  const stepper = page.getByRole('group', { name: 'New real-life situations a day' })
  await expect(stepper.locator('output')).toHaveText('5')
  for (let i = 0; i < 5; i++) await stepper.getByRole('button').first().click()
  await expect(stepper.locator('output')).toHaveText('0')
  await page.getByRole('link', { name: 'Today', exact: true }).click()
  await expect.poll(() => todayPractice(page)).toBe(0)
})
