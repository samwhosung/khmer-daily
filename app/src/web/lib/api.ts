// Typed fetch wrapper for /api/*.
import { markSignedOut } from './session'

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

/** True when a request failed because the network is down (fetch rejects with TypeError), or too slow (timeLimit; old browsers call that an AbortError). */
export const isNetworkError = (e: unknown) => e instanceof TypeError || /^(Timeout|Abort)Error$/.test((e as Error | null)?.name ?? '')

/** On a weak connection a request can hang for minutes without failing, and whoever tapped sees nothing happen. */
export const TOO_SLOW_MS = 20_000
export function timeLimit(ms: number): AbortSignal {
  if (AbortSignal.timeout) return AbortSignal.timeout(ms)
  const limit = new AbortController() // Safari before 16
  setTimeout(() => limit.abort(new DOMException('Too slow', 'TimeoutError')), ms)
  return limit.signal
}

/** JSON request to the server; throws ApiError on non-2xx, an isNetworkError when offline. */
export async function api<T>(
  path: string,
  init?: {
    method?: string
    body?: unknown
    keepalive?: boolean
    credentials?: RequestCredentials
    /** Give up after this long, instead of TOO_SLOW_MS. */
    timeoutMs?: number
  },
): Promise<T> {
  const method = init?.method ?? (init?.body === undefined ? 'GET' : 'POST')
  const res = await fetch(path, {
    method,
    credentials: init?.credentials ?? 'same-origin',
    keepalive: init?.keepalive,
    signal: timeLimit(init?.timeoutMs ?? TOO_SLOW_MS),
    // The server's CSRF check wants JSON on every mutating request, even bodiless ones.
    headers: method === 'GET' ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
  })
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null
    // A 401 on a personal endpoint means the session is gone. Auth and token routes 401 for other reasons.
    if (res.status === 401 && !/^\/api\/(auth|check)\//.test(path)) markSignedOut({ ended: true })
    throw new ApiError(res.status, body?.error ?? res.statusText)
  }
  if (res.status === 204) return undefined as T
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}
