import { randomUUID } from 'node:crypto'
import { DEFAULT_SETTINGS, type StudyEvent } from '../../src/shared/api'
import type { ArtFile } from '../../src/shared/content'
import { deck, expect, ORIGIN, signUp, start, test } from './helpers'

// Drawings (decisions/0011): beside the English and with every answer, never on a card that asks
// for the meaning.

const DAY = 86_400_000
const byPos = [...deck.notes].sort((a, b) => a.pos - b.pos)
const plain = byPos.filter((n) => !n.lines && !n.practice && n.lead && !n.lead.say && !n.lead.answers)
const heard = plain.find((n) => n.dir.includes('L'))!
const said = plain.find((n) => n.dir.includes('S') && n.id !== heard.id && n.en.length < 40)!
const stepped = plain.find((n) => n.dir.includes('S') && n.chunks)!
const reply = byPos.find((n) => n.practice?.reply !== undefined && !n.reply?.noteId && ![heard.id, said.id].includes(n.id))!

const review = (cardId: string, daysAgo: number): StudyEvent => ({ id: randomUUID(), cardId, kind: 'review', rating: 3, at: Date.now() - daysAgo * DAY, deviceId: 'e2e-other' })
/** Passed at growing gaps, then left for a year: weeks of stability, and due again. */
const wellKnown = (cardId: string) => [400, 397, 387, 360].map((d) => review(cardId, d))
const art: ArtFile = { version: 'e2e', svg: Object.fromEntries(deck.notes.map((n) => [n.id, '<circle cx="60" cy="60" r="40" fill="var(--you)"/>'])), clear: [said.id] }

test('drawings: with the English and the answers, never before a listening or reply answer', async ({ page, context }) => {
  expect(heard && said && reply, 'the built deck has all three cards').toBeTruthy()
  await context.route('**/content/art.json', (r) => r.fulfill({ json: art }))
  await signUp(page)
  const events = [
    review(`${heard.id}:listen`, 30),
    // One he knows well: its English stays all the same.
    ...wellKnown(`${said.id}:say`),
    review(`${reply.id}:reply`, 30),
  ]
  const res = await context.request.post(`${ORIGIN}/api/sync`, {
    data: { since: 0, events, settings: { value: { ...DEFAULT_SETTINGS, minutesPerDay: 0, newPerDay: 0 }, updatedAt: Date.now() } },
    headers: { Origin: ORIGIN },
  })
  expect(res.ok()).toBe(true)
  await page.reload()

  // In the phrasebook: a small one in every row, a bigger one on the page.
  await page.goto(`/phrases/${said.id}`)
  await expect(page.locator(`[data-art="${said.id}"]:visible`)).toHaveCount(1)
  // On a short phone too, with and without "Build it up" in the row under it.
  const size = page.viewportSize()!
  await page.setViewportSize({ width: 375, height: 667 })
  for (const n of [said, stepped]) {
    await page.goto(`/phrases/${n.id}`)
    await expect(page.getByRole('button', { name: 'Build it up' })).toHaveCount(n === stepped ? 1 : 0)
    await expect(page.locator(`[data-art="${n.id}"]:visible`)).toHaveCount(1)
  }
  await page.setViewportSize(size)
  await page.goto(`/phrases?theme=${byPos[0].theme}`)
  await expect(page.locator(`li[data-note-id="${byPos[0].id}"] [data-art]`)).toBeVisible()

  await page.goto('/study')
  const main = page.getByRole('main')
  const drawings = main.locator('[data-art]:visible')
  const seen = new Set<string>()
  for (let i = 0; i < 6 && seen.size < 3; i++) {
    const show = page.getByRole('button', { name: /^Show (the meaning|the Khmer|one answer)/ })
    await expect(show).toBeVisible()
    if (await main.getByRole('heading', { name: /^Answer them/ }).count()) {
      seen.add('reply')
      await expect(drawings).toHaveCount(0)
    } else if (await main.getByRole('heading', { name: /^Listen/ }).count()) {
      seen.add('listen')
      await expect(drawings).toHaveCount(0)
    } else {
      seen.add('say')
      await expect(main.getByText(said.en, { exact: true })).toBeVisible()
      await expect(drawings).toHaveCount(1)
    }
    await page.keyboard.press('Space')
    // His answer's own drawing, if it's a phrase that has one: what they asked shows none, their drawing has the wrong one asking.
    if (await page.locator('[data-task="reply"]').count()) await expect(drawings).toHaveCount(reply.reply!.noteId ? 1 : 0)
    else await expect(drawings.first()).toBeVisible()
    await page.getByRole('button', { name: /^Got it/ }).click()
  }
  expect([...seen].sort()).toEqual(['listen', 'reply', 'say'])
})

test('the sound of a phrase is always in sight: where there’s little room its drawing gives way', async ({ page, context }) => {
  await context.route('**/content/art.json', (r) => r.fulfill({ json: art }))
  await start(page)
  await page.goto('/study')
  const task = page.locator('[data-task]').first()
  const sound = page.getByRole('main').getByRole('button', { name: 'Play audio', exact: true }).first()
  const drawing = page.getByRole('main').locator('[data-art]:visible')
  const next = page.locator('footer').getByRole('button').last()
  // What's below the footer's edge can't be tapped.
  const hidden = async () => {
    const [button, footer] = [(await sound.boundingBox())!, (await page.locator('footer').boundingBox())!]
    return Math.max(0, Math.round(button.y + button.height - footer.y))
  }
  let looks = 0
  for (let i = 0; i < 12 && looks < 6; i++) {
    if ((await task.getAttribute('data-task')) === 'look') looks++
    else await page.keyboard.press('Space')
    // An ordinary phone; the same with its text at 130 % (a page this small, in Chrome); the smallest iPhone; held sideways.
    for (const [width, height] of [[360, 660], [277, 508], [320, 568], [780, 330]]) {
      await page.setViewportSize({ width, height })
      await expect.poll(hidden, { message: `${await page.getByRole('main').getByRole('heading').first().innerText()} at ${width}×${height}` }).toBe(0)
      if (width === 360) await expect(drawing).toHaveCount(1)
    }
    await next.click()
  }
  expect(looks).toBe(6)
})

test('from baat to jaa and back: her own drawing beside a phrase, never his', async ({ page, context }) => {
  const his = byPos.find((n) => n.theme === 'love' && !n.adult && !n.lines)!
  const drawing = (r: number): ArtFile => ({ version: `r${r}`, svg: { [his.id]: `<circle cx="60" cy="60" r="${r}"/>` }, clear: [] })
  await context.route('**/content/art.json', (r) => r.fulfill({ json: drawing(11) }))
  await context.route('**/content/art-woman.json', (r) => r.fulfill({ json: drawing(22) }))
  const circle = page.locator(`[data-art="${his.id}"]:visible circle`)
  const turn = async (yes: 'baat' | 'jaa') => {
    await page.goto('/settings')
    await page.getByRole('region', { name: 'Study' }).getByRole('radio', { name: yes }).click()
    await page.getByRole('link', { name: 'Phrases', exact: true }).click()
    await page.goto(`/phrases/${his.id}`)
  }
  await start(page)
  await page.goto(`/phrases/${his.id}`)
  await expect(circle).toHaveAttribute('r', '11')
  await turn('jaa')
  await expect(circle).toHaveAttribute('r', '22')
  await context.setOffline(true)
  await page.getByRole('link', { name: 'Today', exact: true }).click()
  await page.goBack()
  await expect(circle).toHaveAttribute('r', '22')
  await context.setOffline(false)
  await turn('baat')
  await expect(circle).toHaveAttribute('r', '11')
})
