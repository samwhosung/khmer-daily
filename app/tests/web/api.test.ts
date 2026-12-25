// Requests that never come back (lib/api.ts, lib/recordApi.ts).
import { afterEach, expect, it, vi } from 'vitest'
import { api, isNetworkError, timeLimit, TOO_SLOW_MS } from '@web/lib/api'
import { newHelper } from '@web/lib/recordApi'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** A server that takes the request and never answers. */
const hangs = () => vi.stubGlobal('fetch', (_: string, { signal }: RequestInit) => new Promise((_ok, no) => signal!.addEventListener('abort', () => no(signal!.reason))))
/** The browser's own limit runs on real time: this one is the way of Safari before 16. */
const oldSafari = () => {
  vi.useFakeTimers()
  vi.stubGlobal('AbortSignal', Object.assign(Object.create(AbortSignal), { timeout: undefined }))
}

it.each([['the account', () => api('/api/auth/register/options', { body: {} })], ['/help', () => newHelper()]])('%s gives up after a while, as if the connection had gone', async (_, ask) => {
  hangs()
  oldSafari()
  const answer = ask().then(() => 'an answer', (e: unknown) => isNetworkError(e))
  await vi.advanceTimersByTimeAsync(TOO_SLOW_MS - 1)
  expect(await Promise.race([answer, 'still waiting'])).toBe('still waiting')
  await vi.advanceTimersByTimeAsync(1)
  expect(await answer).toBe(true)
})

it('the browser’s own limit ends with the same word', async () => {
  const limit = timeLimit(5)
  await new Promise((done) => limit.addEventListener('abort', done))
  expect(isNetworkError(limit.reason)).toBe(true)
})
