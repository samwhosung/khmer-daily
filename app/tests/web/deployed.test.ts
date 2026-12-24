import { readFileSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'
import type { PageText } from '@web/lib/i18n/about'

afterEach(() => vi.unstubAllEnvs())

/** lib/app.ts as deploy.sh builds it for that address. */
async function appAt(address: string, env: Record<string, string>) {
  vi.resetModules()
  vi.stubGlobal('location', new URL(address))
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v)
  const app = await import('@web/lib/app')
  const { default: about } = await import('@web/lib/i18n/about')
  vi.unstubAllGlobals()
  return { ...app, about }
}

it('what deploy.sh turns off is off; everything is on without it', async () => {
  const off = { VITE_SOUNDS: 'off', VITE_OTHER_APP: 'off' }
  expect(await appAt('https://example.com', {})).toMatchObject({ SOUNDS_ON: true, OTHER_APP_ON: true })
  expect(await appAt('https://example.com', { VITE_SOUNDS: 'on', VITE_OTHER_APP: 'on' })).toMatchObject({ SOUNDS_ON: true, OTHER_APP_ON: true })
  expect(await appAt('https://example.com', off)).toMatchObject({ SOUNDS_ON: false, OTHER_APP_ON: false })
  // Links to the repository: only when the package.json above app/ names one.
  expect((await appAt('https://example.com', {})).REPO).toBe(JSON.parse(readFileSync('../package.json', 'utf8')).repository ?? '')
  expect((await appAt('https://example.com', { VITE_REPO: 'https://git.example.com/me/mine' })).REPO).toBe('https://git.example.com/me/mine')
  // English Daily's voice is a good model for its sounds.
  expect(await appAt('https://en.example.com', off)).toMatchObject({ SOUNDS_ON: true, OTHER_APP_ON: false })
})

it('Khmer Daily’s privacy page speaks of recording yourself exactly where Sounds, which lets you, is shown', async () => {
  const says = (page: PageText) => JSON.stringify(page).includes('If you record yourself')
  expect(says((await appAt('https://example.com', { VITE_SOUNDS: 'on' })).about.en.privacy)).toBe(true)
  expect(says((await appAt('https://example.com', { VITE_SOUNDS: 'off' })).about.en.privacy)).toBe(false)
})

it('the addresses in the package.json above app/ are plain ones: the build puts paths behind them, and every book prints them', () => {
  const { homepage, repository } = JSON.parse(readFileSync('../package.json', 'utf8'))
  expect(homepage).toMatch(/^https:\/\/[^/\s]+$/)
  if (repository !== undefined) expect(repository).toMatch(/^https:\/\/\S+[^/\s]$/) // npm also knows an object here; nothing of ours does
})

it('About links to the repository only where there is one; the rest of the page is the same', async () => {
  const repo = 'https://example.com/khmer'
  const [open, closed] = [(await appAt('https://example.com', { VITE_REPO: repo })).about, (await appAt('https://example.com', { VITE_REPO: '' })).about]
  for (const lang of ['en', 'km'] as const) {
    const [more, less] = [open[lang].about.sections, closed[lang].about.sections]
    expect(more.at(-1)!.link!.href).toBe(repo)
    expect(more.slice(0, -1)).toEqual(less)
    expect(JSON.stringify(closed[lang])).not.toMatch(/github/i)
    // The book to print is the site's own (/files), so it's there either way.
    expect(less.at(-1)!.link!.href).toMatch(/^\/files\/[a-z]+-daily-phrasebook\.pdf$/)
  }
})
