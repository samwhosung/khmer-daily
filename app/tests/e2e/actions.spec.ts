import { expect, firstSession, keepNumber, secondTap, seedAnswers, serverEvents, signUp, start, storedEvents, test, toQuestion } from './helpers'

test('skip for today and don’t show again from Study, undo', async ({ page, context }) => {
  const session = firstSession()
  await signUp(page)
  await keepNumber(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await toQuestion(page)

  // ⋯ → Skip for today: gone until tomorrow (another new card takes its place in today's 15).
  const buried = session[0].note
  await page.keyboard.press('Space')
  await expect(page.getByRole('main').getByText(buried.en, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('dialog', { name: 'This card' }).getByRole('button', { name: /Skip for today/ }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Previous card skipped for today' })).toBeVisible()
  await expect(page.getByRole('main').getByText(buried.en, { exact: true })).toBeHidden()

  // ⋯ → Don't show this again, then take it back where it says so.
  await toQuestion(page)
  await page.keyboard.press('Space')
  const suspended = page.getByRole('main').getByText(session[1].note.en, { exact: true })
  await expect(suspended).toBeVisible()
  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('dialog', { name: 'This card' }).getByRole('button', { name: /Don’t show this again/ }).click()
  await expect(suspended).toBeHidden()
  // Tapped twice: the second tap lands on the card that comes back, and doesn't open it.
  await page.getByRole('status').filter({ hasText: 'Previous card hidden' }).getByRole('button', { name: 'Undo' }).dblclick()
  await toQuestion(page)
  await page.keyboard.press('Space')
  await expect(suspended).toBeVisible()

  // Hide it for real and check the phrasebook says so.
  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('dialog', { name: 'This card' }).getByRole('button', { name: /Don’t show this again/ }).click()
  await expect(suspended).toBeHidden()
  await page.getByRole('button', { name: 'End session' }).click()
  await page.goto(`/phrases/${session[1].note.id}`)
  // Never answered, so the saying side goes with it.
  await expect(page.getByText('Hidden', { exact: true })).toHaveCount(2)
  // Brought back with a double tap: its second tap doesn't press the "Learn it next" that's there now.
  await secondTap(page, 'Learn it next')
  await page.getByRole('button', { name: 'Show it again' }).click()
  await expect(page.getByRole('button', { name: 'Learn it next' })).toBeVisible()
  await expect(page.getByText('Hidden', { exact: true })).toHaveCount(0)
  await page.waitForTimeout(500)
  await expect(page.getByText('Up next', { exact: true })).toHaveCount(0)
  await page.goto(`/phrases/${buried.id}`)
  await expect(page.getByText('Skipped today')).toBeVisible()

  await expect.poll(async () => (await serverEvents(context)).map((e) => e.kind).sort(), { timeout: 15_000 }).toEqual([
    'bury',
    'suspend',
    'unsuspend',
  ])
})

test('save a phrase from its study card: it’s in Saved, and the card stays', async ({ page }) => {
  const [first] = firstSession()
  await start(page)
  await keepNumber(page)
  await page.getByRole('button', { name: 'Let’s go' }).click()
  await toQuestion(page)
  await page.keyboard.press('Space')
  await page.getByRole('button', { name: 'More actions' }).click()
  const sheet = page.getByRole('dialog', { name: 'This card' })
  await sheet.getByRole('button', { name: /^Save/ }).click()
  await expect(sheet.getByRole('button', { name: /^Remove from Saved/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('main').getByText(first.note.en, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'End session' }).click()
  await page.getByRole('link', { name: 'Phrases', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Saved' }).getByRole('link', { name: first.note.en })).toBeVisible()
})

test('“Don’t show this again” can be taken back later, on the phrase’s page', async ({ page }) => {
  const { note } = firstSession()[0]
  await start(page)
  await seedAnswers(page, [`${note.id}:listen`], 3)
  await page.evaluate(
    (cardId) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('khmer-daily')
        open.onsuccess = () => {
          const tx = open.result.transaction('events', 'readwrite')
          tx.objectStore('events').put({ id: crypto.randomUUID(), cardId, kind: 'suspend', at: Date.now() - 3_600_000, deviceId: 'e2e' })
          tx.oncomplete = () => (open.result.close(), resolve())
        }
      }),
    `${note.id}:listen`,
  )
  await page.goto(`/phrases/${note.id}`)
  await expect(page.getByText('You chose not to study it')).toBeVisible()
  await page.getByRole('button', { name: 'Show it again' }).click()
  await expect(page.getByText('Hidden', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Show it again' })).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('Started', { exact: true })).toBeVisible()
  // Due, so it's asked today.
  await page.goto('/study')
  await expect(page.getByRole('main').getByRole('button', { name: 'Play again' })).toBeVisible()
  expect((await storedEvents(page)).at(-1)).toMatchObject({ kind: 'unsuspend', cardId: `${note.id}:listen` })
})
