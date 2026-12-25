import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'
import { isDialogue, type Dialogue } from '../../src/shared/content'
import { deck, expect, ORIGIN, signUp, start, test } from './helpers'

/** A conversation whose lines all have different audio, so the order of requests says which line played. */
const dialogue = deck.notes.filter(isDialogue).find((d) => d.lines.length >= 3 && new Set(d.lines.map((l) => l.audio)).size === d.lines.length)!

/** Audio files the page asks for, in order (a media element can request one file several times). */
function audioLog(page: Page) {
  const files: string[] = []
  page.on('request', (r) => {
    const f = new URL(r.url()).pathname.match(/^\/content\/audio\/(.+)$/)?.[1]
    if (f && files.at(-1) !== f) files.push(f)
  })
  return files
}

const lineAudio = (d: Dialogue) => d.lines.map((l) => l.audio)

test.beforeAll(() => {
  expect(dialogue, 'deck.json has a dialogue with 3+ distinct lines').toBeTruthy()
})

test('a conversation’s page: the whole transcript, and play all goes line by line', async ({ page }) => {
  test.setTimeout(90_000)
  await start(page)
  await page.goto(`/phrases/${dialogue.id}`)
  await expect(page.getByText(dialogue.en, { exact: true }).last()).toBeVisible()
  await expect(page.getByText(dialogue.ctx, { exact: true })).toBeVisible()

  const transcript = page.getByRole('list', { name: 'Transcript' })
  await expect(transcript.getByRole('listitem')).toHaveCount(dialogue.lines.length)
  for (const [i, l] of dialogue.lines.entries()) {
    const row = transcript.getByRole('listitem').nth(i)
    await expect(row.getByText(l.who, { exact: true })).toBeVisible()
    await expect(row.getByText(l.r, { exact: true })).toBeVisible()
    await expect(row.getByText(l.en, { exact: true })).toBeVisible()
    await expect(row.getByText(l.km, { exact: true })).toBeVisible()
  }
  await expect(page.getByRole('button', { name: 'Flag a problem with this conversation' })).toBeVisible()

  // Play all: each line's clip, in order, one after another.
  const heard = audioLog(page)
  await page.getByRole('button', { name: 'Play the conversation' }).click()
  await expect.poll(() => heard.filter((f) => lineAudio(dialogue).includes(f)), { timeout: 60_000 }).toEqual(lineAudio(dialogue))
})

test('a conversation stops when he leaves; from its row to its page it plays on', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { plays: string[] }
    w.plays = []
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      w.plays.push(this.src.split('/').at(-1)!)
      return play.call(this)
    }
  })
  const plays = () => page.evaluate(() => (window as unknown as { plays: string[] }).plays)
  await start(page)
  await page.getByRole('link', { name: 'Phrases', exact: true }).click()
  await page.getByRole('link', { name: /^Conversations/ }).click()
  const row = page.locator(`li[data-note-id="${dialogue.id}"]`)
  await row.scrollIntoViewIfNeeded()
  await row.getByRole('button').click()
  await expect.poll(plays).toEqual([dialogue.lines[0].audio])
  await row.getByRole('link').click()
  await expect(page).toHaveURL(`/phrases/${dialogue.id}`)
  await expect.poll(async () => (await plays()).slice(0, 2), { timeout: 15_000 }).toEqual(lineAudio(dialogue).slice(0, 2)) // its page follows the lines
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
  const heard = await plays()
  await page.waitForTimeout(5000) // longer than a line and the gap after it
  expect(await plays()).toEqual(heard)
})

test('a conversation’s page: each line plays on its own', async ({ page }) => {
  await start(page)
  await page.goto(`/phrases/${dialogue.id}`)
  const line = dialogue.lines[1]
  const heard = audioLog(page)
  await page.getByRole('list', { name: 'Transcript' }).getByRole('button', { name: `Play “${line.r}”` }).click()
  await expect.poll(() => heard.filter((f) => lineAudio(dialogue).includes(f))).toEqual([line.audio])
})

test('a line opens to its words, like a phrase of its own; one line at a time', async ({ page }) => {
  await start(page)
  await page.goto(`/phrases/${dialogue.id}`)
  const rows = page.getByRole('list', { name: 'Transcript' }).getByRole('listitem')
  const [first, second] = dialogue.lines
  const chips = (row: number, l: (typeof dialogue.lines)[number]) => rows.nth(row).getByRole('button', { name: `${l.words![0].r} ${l.words![0].g}`, exact: true })
  await expect(chips(0, first).first()).toBeHidden()

  await rows.nth(0).getByRole('button', { expanded: false }).click()
  for (const w of first.words!) await expect(rows.nth(0).getByRole('button', { name: `${w.r} ${w.g}`, exact: true }).first()).toBeVisible()
  const slow = page.waitForRequest((r) => r.url().endsWith(`/content/audio/${first.audioSlow}`))
  await rows.nth(0).getByRole('button', { name: 'slow' }).click()
  await slow

  // A word opens its own page, and the line is still open after it.
  await chips(0, first).first().click()
  const word = page.getByRole('dialog')
  await expect(word.getByText(first.words![0].km, { exact: true })).toBeVisible()
  await page.goBack()
  await expect(word).toBeHidden()
  await expect(chips(0, first).first()).toBeVisible()

  await rows.nth(1).getByRole('button', { expanded: false }).click()
  await expect(chips(1, second).first()).toBeVisible()
  await expect(rows.nth(0).getByRole('button', { expanded: false })).toBeVisible()
  await rows.nth(1).getByRole('button', { expanded: true }).click()
  await expect(chips(1, second).first()).toBeHidden()
})

test('a conversation in study: the front plays it by itself, the back shows the transcript', async ({ page, context }) => {
  test.setTimeout(90_000)
  await signUp(page)
  // Put the conversation at the front of the new queue, from "another device".
  const res = await context.request.post(`${ORIGIN}/api/sync`, {
    data: { since: 0, events: [{ id: randomUUID(), cardId: `${dialogue.id}:listen`, kind: 'prioritize', at: Date.now(), deviceId: 'e2e-other' }] },
    headers: { Origin: ORIGIN },
  })
  expect(res.ok()).toBe(true)
  await page.reload()
  // Synced: the phrase page knows it's up next.
  await page.goto(`/phrases/${dialogue.id}`)
  await expect(page.getByText('Up next')).toBeVisible()
  await page.getByRole('link', { name: 'Today', exact: true }).click()

  const heard = audioLog(page)
  await page.getByRole('button', { name: /^(Let’s go|Start|Continue)$/ }).click()
  await expect(page).toHaveURL(/\/study$/)
  await expect(page.getByText(dialogue.ctx, { exact: true })).toBeVisible()
  await expect(page.locator('[data-task="talk"]').getByText('A conversation: what’s going on?')).toBeVisible()
  // Nothing to read on the front: no transcript, no title.
  await expect(page.getByRole('list', { name: 'Transcript' })).toBeHidden()
  await expect(page.getByText(dialogue.en, { exact: true })).toBeHidden()
  // Autoplay: line 1, then line 2 on its own.
  await expect.poll(() => heard.filter((f) => lineAudio(dialogue).includes(f)).slice(0, 2), { timeout: 30_000 }).toEqual(lineAudio(dialogue).slice(0, 2))

  // The slow version of the whole thing.
  const slow = page.waitForRequest((r) => r.url().endsWith(`/content/audio/${dialogue.lines[0].audioSlow}`))
  await page.getByRole('button', { name: 'slow' }).click()
  await slow

  await page.getByRole('button', { name: /^Show (the meaning|the Khmer|one answer)/ }).click()
  await expect(page.getByRole('button', { name: /^Got it/ })).toBeVisible()
  await expect(page.getByRole('main').getByText(dialogue.en, { exact: true }).last()).toBeVisible()
  const transcript = page.getByRole('list', { name: 'Transcript' })
  await expect(transcript.getByRole('listitem')).toHaveCount(dialogue.lines.length)
  for (const l of dialogue.lines) await expect(transcript.getByText(l.r, { exact: true })).toBeVisible()

  // A line opens to its words here too, and a word to its sheet; the card waits underneath.
  const { r, g, km } = dialogue.lines[0].words![0]
  await transcript.getByRole('button', { expanded: false }).first().click()
  await transcript.getByRole('button', { name: `${r} ${g}`, exact: true }).first().click()
  await expect(page.getByRole('dialog').getByText(km, { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()

  // Rated like any card.
  await page.getByRole('button', { name: /^Got it/ }).click()
  await expect(page.getByRole('list', { name: 'Transcript' })).toBeHidden()
})

test('the phrasebook’s Conversations theme lists the dialogues', async ({ page }) => {
  const all = deck.notes.filter(isDialogue).filter((n) => !n.adult).sort((a, b) => a.pos - b.pos)
  await start(page)
  await page.getByRole('link', { name: 'Phrases', exact: true }).click()
  await page.getByRole('main').getByRole('link', { name: /Conversations/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Conversations' })).toBeVisible()
  await expect(page.getByText(`${all.length} conversations`)).toBeVisible()
  const rows = page.getByRole('main').getByRole('listitem')
  await expect(rows.first()).toContainText(all[0].en)
  await expect(rows.first()).toContainText(all[0].lines[0].r)

  // Its play button plays the whole conversation, starting with line 1.
  const first = page.waitForRequest((r) => r.url().endsWith(`/content/audio/${all[0].lines[0].audio}`))
  await rows.first().getByRole('button', { name: `Play the conversation “${all[0].en}”` }).click()
  await first

  // Searchable by a line's English too.
  const line = dialogue.lines.find((l) => l.en.split(' ').length >= 3)!
  await page.getByRole('searchbox', { name: 'Search phrases' }).fill(line.en)
  await expect(page.getByRole('main').getByRole('link', { name: new RegExp(dialogue.en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) })).toBeVisible()
})
