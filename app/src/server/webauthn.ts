import {
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
  type VerifiedAuthenticationResponse,
  type VerifiedRegistrationResponse,
  type VerifyAuthenticationResponseOpts,
  type VerifyRegistrationResponseOpts,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server'
import { z } from 'zod'
import type { Db } from './db'
import { HttpError } from './http'

/** The signature checks, injectable so tests can stub them. Option generation is always real. */
export interface WebAuthnVerifier {
  verifyRegistration(opts: VerifyRegistrationResponseOpts): Promise<VerifiedRegistrationResponse>
  verifyAuthentication(opts: VerifyAuthenticationResponseOpts): Promise<VerifiedAuthenticationResponse>
}

export const simpleWebAuthn: WebAuthnVerifier = {
  verifyRegistration: verifyRegistrationResponse,
  verifyAuthentication: verifyAuthenticationResponse,
}

const b64url = z.string().max(16_384).regex(/^[A-Za-z0-9_-]*$/)
const credentialShape = z.looseObject({
  id: b64url.min(1),
  rawId: b64url.min(1),
  type: z.literal('public-key'),
  response: z.looseObject({ clientDataJSON: b64url }),
  clientExtensionResults: z.looseObject({}),
})
const isCredential = (v: unknown) => credentialShape.safeParse(v).success
// The library validates the cryptographic content; this only rejects malformed shapes early.
export const registrationResponse = z.custom<RegistrationResponseJSON>(isCredential, 'Invalid passkey response')
export const authenticationResponse = z.custom<AuthenticationResponseJSON>(isCredential, 'Invalid passkey response')

const CHALLENGE_TTL_MS = 5 * 60 * 1000

export interface PendingRegistration {
  userId: string
  /** Set when the ceremony creates a new user; null when adding a passkey to a signed-in user. */
  newUserName: string | null
}

type ChallengeRow = { user_id: string | null; name: string | null }

export function saveChallenge(db: Db, challenge: string, kind: 'register' | 'login', reg?: PendingRegistration) {
  const now = Date.now()
  db.prepare('DELETE FROM challenges WHERE expires_at <= ?').run(now)
  db.prepare(
    'INSERT INTO challenges (challenge, kind, user_id, name, expires_at) VALUES (?, ?, ?, ?, ?)',
  ).run(challenge, kind, reg?.userId ?? null, reg?.newUserName ?? null, now + CHALLENGE_TTL_MS)
}

function signedChallenge(clientDataJSON: string): string | null {
  try {
    const { challenge } = JSON.parse(Buffer.from(clientDataJSON, 'base64url').toString('utf8'))
    return typeof challenge === 'string' ? challenge : null
  } catch {
    return null
  }
}

/**
 * Finds the challenge the browser signed (inside clientDataJSON) and consumes it, so each
 * challenge works once. The library still checks that the signature covers this challenge.
 */
export function takeChallenge(
  db: Db,
  credential: { response: { clientDataJSON: string } },
  kind: 'register' | 'login',
): { challenge: string; reg: PendingRegistration } {
  const challenge = signedChallenge(credential.response.clientDataJSON)
  const row = challenge
    ? (db
        .prepare('DELETE FROM challenges WHERE challenge = ? AND kind = ? AND expires_at > ? RETURNING *')
        .get(challenge, kind, Date.now()) as ChallengeRow | undefined)
    : undefined
  if (!challenge || !row) throw new HttpError(400, 'This passkey request expired. Please try again.')
  return { challenge, reg: { userId: row.user_id ?? '', newUserName: row.name } }
}
