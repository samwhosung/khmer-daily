// Record mode: the recorder API (src/server/routes/record.ts). The token in the path is the
// whole credential: no session cookie, no account. Types are shared with the server (@shared/api).
import type { HelpPile } from '@shared/checkQueue'
import type { CheckInput, CheckState, HelpInfo } from '@shared/checks'
import type { Course } from '@shared/content'
import { timeLimit, TOO_SLOW_MS } from './api'
import { RECORD_MIMES, type ClipSkip, type ClipUpload, type RecorderState } from '@shared/api'

export type { ClipSkip, ClipUpload, RecorderState }

export class RecApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

const base = (token: string) => `/api/rec/${encodeURIComponent(token)}`

async function call<T>(path: string, body?: unknown, timeoutMs = TOO_SLOW_MS): Promise<T> {
  const res = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'omit',
    cache: 'no-store',
    signal: timeLimit(timeoutMs),
    // JSON on every POST (and the browser's Origin) satisfy the server's CSRF guard.
    headers: body === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { error?: string } | null
    throw new RecApiError(res.status, err?.error ?? res.statusText)
  }
  return (await res.json()) as T
}

/** The recorder's name, voice and what they've done so far. 404: the link is wrong or revoked. */
export const getRecorder = (token: string) => call<RecorderState>(base(token))

export const uploadClip = (token: string, clip: ClipUpload) => call<{ ok: true; updatedAt: number }>(`${base(token)}/clip`, clip, 120_000)

export const skipClip = (token: string, skip: ClipSkip) => call<{ ok: true }>(`${base(token)}/skip`, skip)

/** Checking phrases: the questions, this person's answers and what others have checked. */
export const getChecks = (token: string) => call<CheckState>(`${base(token)}/checks`)

export const sendCheck = (token: string, check: CheckInput) => call<{ ok: true; updatedAt: number }>(`${base(token)}/check`, check)

/** /help: how much is checked and who helped; then a link of one's own, the next texts for it, and a name for the thank-you list. */
export const getHelp = () => call<HelpInfo>('/api/help')
/** `gone`: the link this browser had, if the server no longer knows it. */
export const newHelper = (gone?: string) => call<{ token: string }>('/api/help', { token: gone })
export const getPile = (token: string, course: Course, asked?: string) =>
  call<HelpPile>(`${base(token)}/pile?course=${course}${asked ? `&p=${encodeURIComponent(asked)}` : ''}`)
export const sendThanks = (token: string, name: string) => call<{ ok: true }>(`${base(token)}/thanks`, { name })

/** The recorder's own stored take, for an <audio> src. */
export const clipUrl = (token: string, key: string) => `${base(token)}/clip/${encodeURIComponent(key)}`

/** What the server stores: the base type, from the whitelist (Safari can report video/mp4 for audio). */
export function uploadMime(recorded: string): string | null {
  const t = recorded.split(';')[0].trim().toLowerCase().replace(/^video\//, 'audio/')
  const fixed = t === 'audio/x-m4a' || t === 'audio/aac' ? 'audio/mp4' : t === 'audio/x-wav' || t === 'audio/wave' ? 'audio/wav' : t
  return (RECORD_MIMES as readonly string[]).includes(fixed) ? fixed : null
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let bin = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  return btoa(bin)
}
