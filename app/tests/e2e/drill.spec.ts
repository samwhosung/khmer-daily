import type { Page } from '@playwright/test'
import type { DrillPrice } from '../../src/shared/content'
import { deck, expect, firstNumbers, seedAnswers, start, storedEvents, test } from './helpers'

const prices = new Map((deck.drill?.prices ?? []).map((p) => [p.id, p]))
const answers = (page: Page) => page.getByRole('group', { name: 'Answers' })

/** The price this round is playing (the screen marks it for tests; he only hears it). */
async function current(page: Page, round: number): Promise<DrillPrice> {
  await expect(page.getByText(`Price drill · ${round} / 10`)).toBeVisible()
  return prices.get((await page.locator('[data-price]').getAttribute('data-price'))!)!
}

test.beforeAll(() => {
  expect(prices.size, 'deck.json has drill.prices').toBeGreaterThanOrEqual(150)
})

test('Today → price drill: hear it, pick it, right and wrong feedback, ten rounds, the score', async ({ page }) => {
  await start(page)
  // Not before he has met the words of ten amounts.
  await seedAnswers(page, firstNumbers.slice(0, 5))
  await expect(page.getByRole('link', { name: 'Heading out', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Prices', exact: true })).toHaveCount(0)
  await seedAnswers(page, firstNumbers.slice(5))
  const played = (file: string) => page.waitForRequest((r) => r.resourceType() === 'media' && r.url().endsWith(`/content/audio/${file}`))

  // Round 1 plays by itself as soon as the drill opens.
  const first = page.waitForRequest((r) => r.resourceType() === 'media' && /\/content\/audio\//.test(r.url()))
  await page.getByRole('link', { name: 'Prices', exact: true }).click()
  await expect(page).toHaveURL(/\/drill\/prices$/)
  let price = await current(page, 1)
  expect((await first).url()).toContain(price.audio)
  await expect(page.getByText(price.ctx)).toBeVisible()
  await expect(answers(page).getByRole('button')).toHaveCount(4)
  await expect(answers(page).getByRole('button', { name: price.display, exact: true })).toBeVisible()
  // Nothing gives it away before he answers.
  await expect(page.getByText(price.r, { exact: true })).toBeHidden()
  await expect(page.getByRole('button', { name: /^(Next|See your score)$/ })).toBeHidden()

  // Again, slowly.
  const slow = played(price.audioSlow)
  await page.getByRole('button', { name: 'slow' }).click()
  await slow

  // Right.
  await answers(page).getByRole('button', { name: price.display, exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Right!')
  await expect(page.getByText(price.r, { exact: true })).toBeVisible()
  await expect(page.getByText(price.km, { exact: true })).toBeVisible()
  await expect(answers(page).getByRole('button', { name: `${price.display} (right answer)` })).toBeVisible()
  for (const b of await answers(page).getByRole('button').all()) await expect(b).toBeDisabled()
  const second = page.waitForRequest((r) => r.resourceType() === 'media' && /\/content\/audio\//.test(r.url()))
  await page.getByRole('button', { name: 'Next', exact: true }).click()

  // Wrong.
  price = await current(page, 2)
  expect((await second).url()).toContain(price.audio)
  const missed = price
  const wrong = answers(page).getByRole('button').filter({ hasNotText: price.display }).first()
  const wrongText = (await wrong.textContent())!
  await wrong.click()
  await expect(page.getByRole('status')).toContainText(`It was ${price.display}`)
  await expect(page.getByText(price.r, { exact: true })).toBeVisible()
  await expect(answers(page).getByRole('button', { name: `${wrongText} (your answer)` })).toBeVisible()
  await expect(answers(page).getByRole('button', { name: `${price.display} (right answer)` })).toBeVisible()
  await page.keyboard.press('Space') // Space works as Next too

  // The rest, right (8 of them; the last one asks for the score).
  for (let round = 3; round <= 10; round++) {
    price = await current(page, round)
    await answers(page).getByRole('button', { name: price.display, exact: true }).click()
    await expect(page.getByRole('status')).toContainText('Right!')
    await page.getByRole('button', { name: round === 10 ? 'See your score' : 'Next', exact: true }).click()
  }

  await expect(page.getByLabel('9 out of 10')).toHaveText('9/10')
  // The one he missed, to hear once more.
  const more = page.getByRole('region', { name: 'Missed today' }).getByRole('listitem')
  await expect(more).toHaveText([`${missed.r}${missed.display}`])
  await page.getByRole('button', { name: 'Again' }).click()
  await current(page, 1)
  await page.getByRole('button', { name: 'End drill' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('link', { name: 'Prices', exact: true })).toBeVisible()
})

test('the drill by keyboard: 1–4 to answer, Enter for next; Done goes home', async ({ page }) => {
  await start(page)
  await page.goto('/drill/prices')
  for (let round = 1; round <= 10; round++) {
    const price = await current(page, round)
    const buttons = await answers(page).getByRole('button').allTextContents()
    await page.keyboard.press(String(buttons.indexOf(price.display) + 1))
    await expect(page.getByRole('status')).toContainText('Right!')
    await page.keyboard.press('Enter')
  }
  await expect(page.getByLabel('10 out of 10')).toBeVisible()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('a price that sounds off can be flagged once answered (before, the flag would give it away)', async ({ page }) => {
  await start(page)
  await page.goto('/drill/prices')
  const price = await current(page, 1)
  await expect(page.getByRole('button', { name: 'Flag this price' })).toHaveCount(0)
  await answers(page).getByRole('button', { name: price.display, exact: true }).click()

  await page.getByRole('button', { name: 'Flag this price' }).click()
  const sheet = page.getByRole('dialog', { name: 'Flag this price' })
  await expect(sheet.getByText(price.r, { exact: true })).toBeVisible()
  await expect(sheet.getByText(price.display, { exact: true })).toBeVisible()
  await sheet.getByLabel('How would you say it? (optional)').fill('pi poan pram roy')
  await sheet.getByLabel('How would you say it? (optional)').press('Space') // typing doesn't move the drill on
  const sent = page.waitForResponse((r) => r.url().endsWith('/api/flags') && r.request().method() === 'POST')
  await sheet.getByRole('button', { name: 'Send flag' }).click()
  const res = await sent
  expect(res.status()).toBe(204)
  expect(res.request().postDataJSON()).toMatchObject({ noteId: price.id, kind: 'wrong', suggestion: 'pi poan pram roy', deckVersion: deck.version })
  await expect(sheet).toBeHidden()
  await expect(page.getByText('Price drill · 1 / 10')).toBeVisible()
})

test('saying a price: the amount alone, then how it’s said; ten of them, the missed one again, nothing logged', async ({ page }) => {
  await start(page)
  await seedAnswers(page, firstNumbers)
  const before = await storedEvents(page)
  await page.getByRole('link', { name: 'Prices', exact: true }).click()
  await page.getByRole('radio', { name: 'Say it' }).click()
  await expect(page).toHaveURL(/\/drill\/prices\/say$/)
  const round = page.getByRole('region', { name: 'Say the price' })
  const asked = async (n: number) => {
    await expect(round.getByText(`Say the price · ${n} / 10`)).toBeVisible()
    return prices.get((await round.locator('[data-price]').getAttribute('data-price'))!)!
  }

  // The amount as on a tag, and nothing that says how. Only what he has the words for: up to five.
  let price = await asked(1)
  await expect(round.getByText('Say this', { exact: true })).toBeVisible()
  await expect(round.getByText(price.display, { exact: true })).toBeVisible()
  await expect(round.getByText(price.r, { exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Flag this price' })).toHaveCount(0)
  expect(price.display).toMatch(/^(\$[1-5]|[1-5],000 riel)$/)

  // The answer, with its sound; a double tap on the button doesn't answer too.
  const sound = page.waitForRequest((r) => r.resourceType() === 'media' && r.url().endsWith(price.audio))
  await round.getByRole('button', { name: 'Show the Khmer' }).dblclick()
  await sound
  await expect(round.locator('[data-price] .text-accent').first()).toHaveText(price.r)
  await expect(round.getByRole('button', { name: 'I had it' })).toBeVisible()
  await expect(round.getByText(price.km, { exact: true })).toBeVisible()
  await expect(round.getByRole('button', { name: 'slow' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Flag this price' })).toBeVisible()
  const missed = price
  await round.getByRole('button', { name: 'Not yet' }).click()

  // The rest by keyboard: Space shows, 2 is "I had it".
  for (let n = 2; n <= 10; n++) {
    price = await asked(n)
    await page.keyboard.press('Space')
    await expect(round.getByRole('button', { name: 'I had it' })).toBeVisible()
    await page.waitForTimeout(400) // taps and keys meant for the button before don't count
    await page.keyboard.press('2')
  }
  await expect(page.getByRole('heading', { name: '9 of 10' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Missed today' }).getByRole('listitem')).toHaveText([`${missed.r}${missed.display}`])
  await expect(page.getByText('Just for fun: your reviews don’t change.')).toBeVisible()
  expect(await storedEvents(page)).toEqual(before)

  await page.getByRole('button', { name: 'Another round' }).click()
  await asked(1)
  // Back to hearing them, and the phone's Back leads home from either.
  await page.getByRole('radio', { name: 'Hear it' }).click()
  await current(page, 1)
  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
})
