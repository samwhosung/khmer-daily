import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let trouble: typeof import('@web/lib/trouble')
const store = new Map<string, string>()

beforeEach(async () => {
  store.clear()
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) })
  vi.resetModules() // a fresh page
  trouble = await import('@web/lib/trouble')
})
afterEach(() => vi.unstubAllGlobals())

describe('a screen’s code that didn’t arrive', () => {
  it('reloads once by itself; if that didn’t help, says so instead of going round', async () => {
    const reload = vi.fn()
    expect(trouble.reloadForMissingCode(1_000_000, reload)).toBe(true)
    expect(trouble.reloadForMissingCode(1_000_001, reload)).toBe(true) // already on its way
    expect(trouble.isReloading()).toBe(true)
    await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce())

    vi.resetModules()
    trouble = await import('@web/lib/trouble')
    expect(trouble.reloadForMissingCode(1_010_000, reload)).toBe(false)
    expect(trouble.isReloading()).toBe(false)
    // Another day, another release.
    expect(trouble.reloadForMissingCode(90_000_000, reload)).toBe(true)
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(2))
  })

  it('never without a connection, nor when it can’t remember having tried', () => {
    const reload = vi.fn()
    vi.stubGlobal('navigator', { onLine: false })
    expect(trouble.reloadForMissingCode(1_000_000, reload)).toBe(false)
    vi.stubGlobal('navigator', { onLine: true })
    vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: () => { throw new DOMException('no', 'SecurityError') } })
    expect(trouble.reloadForMissingCode(1_000_000, reload)).toBe(false)
    expect(reload).not.toHaveBeenCalled()
  })

  it('knows it in each browser’s words, and nothing else', () => {
    for (const m of ['Failed to fetch dynamically imported module: https://x/a.js', 'error loading dynamically imported module: https://x/a.js', 'Importing a module script failed.', 'Unable to preload CSS for /assets/a.css'])
      expect(trouble.isMissingCode(new TypeError(m)), m).toBe(true)
    expect(trouble.isMissingCode(new TypeError('Failed to fetch'))).toBe(false)
    expect(trouble.isMissingCode(undefined)).toBe(false)
  })
})

it('an error in one line has no address in it and stays short', () => {
  expect(trouble.errorLine(new TypeError('Can’t load https://example.com/record/secret-token\nnow'))).toBe('TypeError: Can’t load … now')
  expect(trouble.errorLine('x'.repeat(500)).length).toBe(160)
  expect(trouble.errorLine({ status: 404 })).toBe('')
})
