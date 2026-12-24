import type { Page } from '@playwright/test'
import type { AdminRecorder, AdminRecording, RecorderState } from '../../src/shared/api'
import { CONSENT_VERSION } from '../../src/web/components/record/strings'
import open from '../../src/web/lib/i18n/open'
import { expect, ORIGIN, test } from './helpers'

// Record mode: the maintainer makes a private link in /admin, a native speaker records on their phone, and
// /admin plays the clip and shows the skip reasons. The fake media device plays a tone, so the
// recorder's silence detection may never end a take: the test taps stop itself.

const ADMIN_LINK = '/api/admin-link/e2e-admin-link-token-0123456789abcdef' // playwright.config.ts ADMIN_TOKEN
const EN = ORIGIN.replace('//', '//en.')

/**
 * The recorder screen's controls, by the English half of their bilingual names (Khmer first,
 * from src/web/components/record/strings.ts). Kept in one place so the wording can change in
 * one edit.
 */
const REC = {
  record: /· Record$/, // the round button: "ថត · Record"
  stop: /· Stop recording$/,
  micGood: /Sounds good, start$/,
  keep: /Keep$/,
  skip: /Skip$/,
  reasonUnnatural: /We don’t say it like this/,
  confirmSkip: /Skip$/,
  revoked: /doesn’t work anymore/,
}

test.use({
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
  permissions: ['microphone'],
})

async function openAdmin(page: Page) {
  await page.goto(ADMIN_LINK)
  await expect(page).toHaveURL(/\/admin$/)
}

/** Admin → Recorders → new link for `name`. Returns the link shown on screen. */
async function createRecorder(page: Page, name: string, voice: 'Woman' | 'Man' = 'Woman', { adult = false } = {}) {
  const panel = page.getByRole('region', { name: /^Recorders/ })
  await expect(panel).toBeVisible()
  // With nobody there yet, the form is open by itself, once the list has come.
  const add = panel.getByRole('button', { name: '+ New recorder', disabled: false })
  const field = panel.getByLabel('Recorder’s name')
  await expect(add.or(field)).toBeVisible()
  if (await add.isVisible()) await add.click()
  await field.fill(name)
  await panel.getByRole('radio', { name: new RegExp(voice) }).click()
  if (adult) await panel.getByRole('checkbox', { name: /bedroom talk and swearing/ }).check()
  await panel.getByRole('button', { name: 'Create link' }).click()
  const invite = panel.getByRole('group', { name: `Invite ${name}` })
  await expect(invite).toBeVisible()
  const link = await invite.getByLabel('Private link').inputValue()
  expect(link).toMatch(new RegExp(`^${ORIGIN}/record/[A-Za-z0-9_-]{32}$`))
  await expect(invite).toContainText('To record, go somewhere quiet. Anyone can hear your voice in the app, but nobody sees your name. Thank you!')
  await expect(invite.getByRole('button', { name: 'Copy link' })).toBeVisible()
  await invite.getByRole('button', { name: 'Done' }).click()
  return link
}

const tokenOf = (link: string) => link.split('/record/')[1]

async function recorderState(page: Page, token: string): Promise<RecorderState> {
  const res = await page.request.get(`/api/rec/${token}`)
  expect(res.ok()).toBe(true)
  return (await res.json()) as RecorderState
}

/** Tap record, let the fake mic play a second or so, stop (unless the take already ended). */
async function recordTake(rec: Page, ms: number) {
  await rec.getByRole('button', { name: REC.record }).first().click()
  const stop = rec.getByRole('button', { name: REC.stop })
  await expect(stop).toBeVisible()
  await rec.waitForTimeout(ms)
  if (await stop.isVisible()) await stop.click()
}

/** Landing → microphone test (record, hear it back) → the first item. */
async function passLanding(rec: Page) {
  await recordTake(rec, 1200)
  await rec.getByRole('button', { name: REC.micGood }).click()
}

test('record mode: admin makes a link, a speaker records and skips, admin hears it and reads why', async ({ page, browser }) => {
  test.slow()
  await openAdmin(page)
  const name = `Rec ${Date.now().toString(36)}`
  const link = await createRecorder(page, name)
  const token = tokenOf(link)

  // The recorder: a phone, no account, the private link.
  const phone = await browser.newContext({
    baseURL: ORIGIN,
    serviceWorkers: 'block',
    viewport: { width: 375, height: 740 },
    hasTouch: true,
    isMobile: true,
    permissions: ['microphone'],
  })
  const rec = await phone.newPage()
  await rec.goto(link)
  await expect(rec.getByText(`Hi ${name}!`)).toBeVisible()
  await rec.getByRole('button', { name: /Record your voice/ }).click()
  await passLanding(rec)

  // Record one item: tap record, tap stop (the tone never goes quiet), keep.
  const upload = rec.waitForRequest((r) => r.url().endsWith(`/api/rec/${token}/clip`) && r.method() === 'POST')
  await recordTake(rec, 1500)
  await rec.getByRole('button', { name: REC.keep }).click()
  const sent = (await upload).postDataJSON() as { key: string; km: string; mime: string; ms: number }
  expect(sent.km).toMatch(/[ក-៿]/)
  expect(sent.mime).toMatch(/^audio\//)
  await expect.poll(async () => Object.values((await recorderState(page, token)).items).filter((i) => i.status === 'ok').length).toBe(1)

  // Skip the next one, with a reason.
  const skipped = rec.waitForRequest((r) => r.url().endsWith(`/api/rec/${token}/skip`) && r.method() === 'POST')
  await rec.getByRole('button', { name: REC.skip }).click()
  const sheet = rec.getByRole('dialog')
  await sheet.getByRole('radio', { name: REC.reasonUnnatural }).click()
  await expect(sheet.getByText(open.en.reuse)).toBeVisible()
  await sheet.getByRole('button', { name: REC.confirmSkip }).click()
  const skip = (await skipped).postDataJSON() as { key: string; km: string; reason: string }
  expect(skip.reason).toBe('unnatural')
  await expect.poll(async () => (await recorderState(page, token)).items[skip.key]?.status).toBe('skipped')
  await phone.close()

  // Back in admin: the counts, the clip (it plays), the skip reason.
  await page.reload()
  const recorders = page.getByRole('region', { name: /^Recorders/ })
  const row = recorders.getByRole('listitem', { name })
  await expect(row).toContainText('1 kept')
  await expect(row).toContainText('1 skipped')

  const clips = page.getByRole('region', { name: 'Recent clips' })
  await clips.getByLabel('Recorder').selectOption({ label: `${name} (woman)` })
  const clip = clips.getByRole('listitem', { name: sent.km })
  await expect(clip).toContainText('Kept')
  const audio = page.waitForResponse((r) => r.url().includes(`/api/admin/recordings/`) && r.url().includes('/audio'))
  await clip.getByRole('button', { name: `Play ${name}’s clip` }).click()
  const res = await audio
  expect(res.status()).toBe(200)
  expect(res.headers()['content-type']).toMatch(/^audio\//)

  await clips.getByRole('radio', { name: 'Skipped' }).click()
  const skippedClip = page.getByRole('region', { name: 'Skipped items' }).getByRole('listitem', { name: skip.km })
  await expect(skippedClip).toContainText('Skipped: Nobody says it like this')

  // Reject the kept clip, then restore it.
  await page.getByRole('region', { name: 'Skipped items' }).getByRole('radio', { name: 'Kept' }).click()
  const kept = page.getByRole('region', { name: 'Recent clips' }).getByRole('listitem', { name: sent.km })
  await kept.getByRole('button', { name: 'Reject' }).click()
  await expect(kept.getByRole('button', { name: 'Restore' })).toBeVisible()
  const list = (await (await page.request.get(`/api/admin/recordings?recorder=${encodeURIComponent((await adminRecorder(page, name)).id)}`)).json()) as AdminRecording[]
  expect(list.find((c) => c.key === sent.key)?.status).toBe('rejected')
  await kept.getByRole('button', { name: 'Restore' }).click()
  await expect(kept.getByRole('button', { name: 'Reject' })).toBeVisible()
})

async function adminRecorder(page: Page, name: string): Promise<AdminRecorder> {
  const all = (await (await page.request.get('/api/admin/recorders')).json()) as AdminRecorder[]
  return all.find((r) => r.name === name)!
}

test('record mode: bedroom and swearing is a last part, only on a link made for it; anyone can say no to a phrase', async ({ page, browser }) => {
  test.slow() // two people's pages, each with every phrase of the deck
  await openAdmin(page)
  const phone = await browser.newContext({ baseURL: ORIGIN, serviceWorkers: 'block', viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true, permissions: ['microphone'] })
  const parts = async (link: string) => {
    const rec = await phone.newPage()
    await rec.goto(`${link}?do=record`)
    await passLanding(rec)
    await rec.getByRole('button', { name: /Parts/ }).first().click()
    const sheet = rec.getByRole('dialog')
    await expect(sheet.getByRole('button', { name: /Phrases/ })).toBeVisible()
    return { rec, sheet }
  }
  const usual = await parts(await createRecorder(page, `Usual ${Date.now().toString(36)}`))
  await expect(usual.sheet.getByRole('button', { name: /Bedroom and swearing/ })).toHaveCount(0)

  const name = `Asked ${Date.now().toString(36)}`
  const link = await createRecorder(page, name, 'Woman', { adult: true })
  await expect(page.getByRole('region', { name: /^Recorders/ }).getByRole('listitem', { name })).toContainText('bedroom and swearing')
  const { rec, sheet } = await parts(link)
  await sheet.getByRole('button', { name: /Bedroom and swearing/ }).click()
  await expect(sheet).toBeHidden()
  // The next text slides in. That must not leave the page wider than the phone: Skip wouldn't be where one sees it.
  expect(await rec.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
  await rec.getByRole('button', { name: REC.skip }).click()
  const skipped = rec.waitForRequest((r) => r.url().endsWith('/skip') && r.method() === 'POST')
  await rec.getByRole('dialog').getByRole('radio', { name: /I’d rather not say this/ }).click()
  await rec.getByRole('dialog').getByRole('button', { name: REC.confirmSkip }).click()
  const skip = (await skipped).postDataJSON() as { key: string; reason: string }
  expect(skip.reason).toBe('rather-not')
  await expect.poll(async () => (await recorderState(page, tokenOf(link))).items[skip.key]?.status).toBe('skipped')
  await phone.close()
})

test('record mode: a revoked link says so kindly, and the API forgets it', async ({ page, browser }) => {
  await openAdmin(page)
  const name = `Gone ${Date.now().toString(36)}`
  const link = await createRecorder(page, name, 'Man')
  const row = page.getByRole('region', { name: /^Recorders/ }).getByRole('listitem', { name })
  await row.getByRole('button', { name: 'Revoke' }).click()
  await row.getByRole('button', { name: 'Yes, revoke' }).click()
  await expect(row).toContainText('Revoked')

  expect((await page.request.get(`/api/rec/${tokenOf(link)}`)).status()).toBe(404)
  const phone = await browser.newContext({ baseURL: ORIGIN, serviceWorkers: 'block', viewport: { width: 375, height: 740 } })
  const rec = await phone.newPage()
  await rec.goto(link)
  await expect(rec.getByText(REC.revoked).first()).toBeVisible()
  await phone.close()
})

test('a voice is taken out: asked once, everything of theirs is gone, and what they record offline meanwhile never arrives', async ({ page, browser }) => {
  test.slow()
  await openAdmin(page)
  const name = `Back ${Date.now().toString(36)}`
  const link = await createRecorder(page, name)
  const phone = await browser.newContext({ baseURL: ORIGIN, serviceWorkers: 'block', viewport: { width: 360, height: 616 }, hasTouch: true, isMobile: true, permissions: ['microphone'] })
  const rec = await phone.newPage()
  await rec.goto(`${link}?do=record`)
  await expect(rec.getByText('What someone has already saved on their phone, we can’t take back.')).toBeVisible()
  await passLanding(rec)
  const keepOne = async () => {
    await recordTake(rec, 1500)
    await rec.getByRole('button', { name: REC.keep }).click()
  }
  await keepOne()
  await expect.poll(async () => (await adminRecorder(page, name)).counts.ok).toBe(1)
  expect((await adminRecorder(page, name)).consent).toEqual({ version: CONSENT_VERSION, at: expect.any(Number) })

  await phone.setOffline(true)
  await keepOne()

  await page.reload()
  const row = page.getByRole('region', { name: /^Recorders/ }).getByRole('listitem', { name })
  const clips = page.getByRole('region', { name: 'Recent clips' })
  const theirs = clips.getByRole('listitem').filter({ hasText: name })
  await expect(row).toContainText('Agreed')
  await expect(theirs).toHaveCount(1)
  await row.getByRole('button', { name: 'Take this voice out' }).click()
  await expect(row).toContainText('is deleted from the server for good')
  await row.getByRole('button', { name: 'Cancel' }).click()
  expect((await adminRecorder(page, name)).counts.ok).toBe(1)
  await row.getByRole('button', { name: 'Take this voice out' }).click()
  await row.getByRole('button', { name: 'Yes, take it out' }).click()
  await expect(row).toContainText('Voice taken out')
  await expect(row).toContainText('0 kept')
  await expect(row).not.toContainText('Not started yet')
  await expect(row.getByRole('button')).toHaveCount(0)
  await expect(theirs).toHaveCount(0)

  // Back online, the phone learns that the link is off. Nothing arrives.
  await phone.setOffline(false)
  await expect(rec.getByText(REC.revoked).first()).toBeVisible({ timeout: 15_000 })
  expect((await adminRecorder(page, name)).counts).toEqual({ ok: 0, skipped: 0, rejected: 0 })
  await phone.close()
})

test('record mode is Khmer Daily only: English Daily sends /record/… home', async ({ page }) => {
  await page.goto(`${EN}/record/not-a-real-token-not-a-real-token`)
  await expect(page).toHaveURL(`${EN}/`)
})
