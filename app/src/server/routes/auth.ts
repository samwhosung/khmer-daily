import { randomBytes, randomInt } from 'node:crypto'
import type { Context } from 'hono'
import { generateAuthenticationOptions, generateRegistrationOptions } from '@simplewebauthn/server'
import { Hono } from 'hono'
import { z } from 'zod'
import { originFor } from '../../shared/content'
import { CODE_LENGTH, readCode } from '../../shared/code'
import type { NewCode } from '../../shared/api'
import type { AppDeps } from '../app'
import { countDay, type Db, tx, utcDay } from '../db'
import { MIN_FREE_FOR_ACCOUNTS } from '../disk'
import { type AppEnv, HttpError, readJson, requireUser } from '../http'
import { addressLimit } from '../security'
import { endSession, keepSession, startSession } from '../sessions'
import { codeId, getMe, IS_CODE, userCount } from '../users'
import { authenticationResponse, registrationResponse, saveChallenge, takeChallenge } from '../webauthn'

const HOUR = 60 * 60 * 1000
/**
 * New accounts per address. Mobile carriers put a whole neighborhood behind one address, so 200 people
 * after a post fit; a script gets this far and no further (22 accounts in a minute used to fill the server).
 */
export const NEW_ACCOUNTS_PER_HOUR = 250
export const NEW_ACCOUNTS_PER_DAY = 500
/**
 * Wrong backup codes per address in ten minutes. Only wrong ones count, so neighbors rarely notice each
 * other. A code is one of 5 × 10^15: with 10,000 accounts, a script needs about 160,000 years to hit any
 * of them from one address, and still over 1,000 from a hundred.
 */
export const WRONG_CODES = 60

/** 16 random digits. The first is never 2 to 6, so nobody takes it for a bank card (Mastercard, Visa, Amex…). */
const newCode = (): string => '01789'[randomInt(5)] + Array.from({ length: CODE_LENGTH - 1 }, () => randomInt(10)).join('')

/**
 * Gives someone a (new) backup code. The old one stops at once, and so do the phones that came in with it,
 * except the one asking. Only the hash is kept; plain SHA-256 is enough because the code is random, and
 * it lets us look one up.
 */
function giveCode(c: Context<AppEnv>, db: Db, userId: string): { id: string; code: string } {
  const code = newCode()
  const id = codeId(code)
  const old = db.prepare(`SELECT id FROM credentials WHERE user_id = ? AND ${IS_CODE}`).all(userId) as { id: string }[]
  db.prepare(
    `INSERT INTO credentials (id, user_id, public_key, counter, transports, label, created_at)
     VALUES (?, ?, x'', 0, '[]', 'Backup code', ?)`,
  ).run(id, userId, Date.now())
  for (const o of old) {
    keepSession(c, db, o.id, id)
    db.prepare('DELETE FROM credentials WHERE id = ?').run(o.id)
  }
  return { id, code }
}

function deviceLabel(userAgent = ''): string {
  for (const [re, label] of [
    [/iPhone/, 'iPhone'],
    [/iPad/, 'iPad'],
    [/Android/, 'Android'],
    [/CrOS/, 'Chromebook'],
    [/Macintosh/, 'Mac'],
    [/Windows/, 'Windows'],
    [/Linux/, 'Linux'],
  ] as const)
    if (re.test(userAgent)) return label
  return 'Passkey'
}

type CredentialRow = { id: string; user_id: string; public_key: Uint8Array; counter: number; transports: string }

const verifyFailed = (err: unknown) =>
  new HttpError(400, `Passkey could not be verified${err instanceof Error ? `: ${err.message}` : '.'}`)

const nameSchema = z.string().trim().min(1).max(40)

export function authRoutes({ db, config, webauthn, freeDisk }: AppDeps) {
  const r = new Hono<AppEnv>()
  const newAccounts = [addressLimit(NEW_ACCOUNTS_PER_HOUR, HOUR), addressLimit(NEW_ACCOUNTS_PER_DAY, 24 * HOUR)]
  const wrongCodes = addressLimit(WRONG_CODES, 10 * 60_000)

  /** Sign-ups are open to anyone while there is room: on the disk, under MAX_USERS, and for this address. */
  function admitNewUser(c: Context<AppEnv>): void {
    if (userCount(db) >= config.maxUsers || freeDisk() < MIN_FREE_FOR_ACCOUNTS) {
      // /admin shows how many. The app asks /open first and goes no further, so this is one per try.
      try {
        countDay(db, utcDay(Date.now()), 'signups_refused')
      } catch {
        // A completely full disk: he hears that there's no room, not that the server broke.
      }
      throw new HttpError(403, 'There’s no room for new accounts right now. Your progress stays on this device.')
    }
    for (const limit of newAccounts) limit.check(c)
  }

  function createUser(c: Context<AppEnv>, id: string, name: string): void {
    db.prepare('INSERT INTO users (id, name, created_at) VALUES (?, ?, ?)').run(id, name, Date.now())
    for (const limit of newAccounts) limit.count(c)
  }

  // Asked before the form asks for a name.
  r.get('/open', (c) => {
    admitNewUser(c)
    return c.json({ ok: true })
  })

  // With a name: a new user, always, also where somebody's old login is still alive (verify ends it).
  // Without: add a passkey to the person signed in.
  r.post('/register/options', async (c) => {
    const body = await readJson(
      c,
      z.object({ name: nameSchema.optional() }),
    )
    const user = c.get('user')
    let userId: string, userName: string
    let exclude: { id: string; transports: string[] }[] = []
    if (user && !body.name) {
      ;({ id: userId, name: userName } = user)
      exclude = (
        db.prepare(`SELECT id, transports FROM credentials WHERE user_id = ? AND NOT ${IS_CODE}`).all(user.id) as CredentialRow[]
      ).map((cr) => ({ id: cr.id, transports: JSON.parse(cr.transports) }))
    } else {
      if (!body.name) throw new HttpError(400, 'Please enter your name.')
      admitNewUser(c)
      userId = randomBytes(16).toString('base64url')
      userName = body.name
    }
    const options = await generateRegistrationOptions({
      // The two apps share passkeys (one RP_ID), but each signs its own name under the ones it makes.
      rpName: c.req.header('origin') === originFor('en', config.origin) ? config.rpName.replace('Khmer Daily', 'English Daily') : config.rpName,
      rpID: config.rpId,
      userName,
      userDisplayName: userName,
      userID: new Uint8Array(Buffer.from(userId, 'base64url')),
      attestationType: 'none',
      excludeCredentials: exclude,
      authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'preferred' },
    })
    saveChallenge(db, options.challenge, 'register', { userId, newUserName: body.name ?? null })
    return c.json(options)
  })

  r.post('/register/verify', async (c) => {
    const body = await readJson(
      c,
      z.object({ response: registrationResponse, label: z.string().trim().min(1).max(60).optional() }),
    )
    const { challenge, reg } = takeChallenge(db, body.response, 'register')
    if (!reg.newUserName && c.get('user')?.id !== reg.userId)
      throw new HttpError(401, 'Please sign in again to add a passkey.')
    // Re-check: the last free account may have gone since the options were issued.
    if (reg.newUserName) admitNewUser(c)

    const result = await webauthn
      .verifyRegistration({
        response: body.response,
        expectedChallenge: challenge,
        expectedOrigin: config.origins,
        expectedRPID: config.rpId,
        requireUserVerification: false,
      })
      .catch((err: unknown) => {
        throw verifyFailed(err)
      })
    if (!result.verified) throw verifyFailed(null)

    const { credential } = result.registrationInfo
    if (db.prepare('SELECT 1 FROM credentials WHERE id = ?').get(credential.id))
      throw new HttpError(409, 'This passkey is already registered.')
    const now = Date.now()
    tx(db, () => {
      if (reg.newUserName) createUser(c, reg.userId, reg.newUserName)
      db.prepare(
        `INSERT INTO credentials (id, user_id, public_key, counter, transports, label, created_at, last_used_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        credential.id,
        reg.userId,
        credential.publicKey,
        credential.counter,
        JSON.stringify(credential.transports ?? []),
        body.label ?? deviceLabel(c.req.header('user-agent')),
        now,
        now,
      )
    })
    if (reg.newUserName) startSession(c, db, config, reg.userId, credential.id)
    return c.json(getMe(db, reg.userId, config.adminUserIds))
  })

  // Discoverable credentials: no username, the browser offers the passkeys it has for RP_ID.
  r.post('/login/options', async (c) => {
    const options = await generateAuthenticationOptions({ rpID: config.rpId, userVerification: 'preferred' })
    saveChallenge(db, options.challenge, 'login')
    return c.json(options)
  })

  r.post('/login/verify', async (c) => {
    const { response } = await readJson(c, z.object({ response: authenticationResponse }))
    const { challenge } = takeChallenge(db, response, 'login')
    const cred = db.prepare(`SELECT * FROM credentials WHERE id = ? AND NOT ${IS_CODE}`).get(response.id) as CredentialRow | undefined
    const userHandle = response.response.userHandle
    if (!cred || (userHandle && userHandle !== cred.user_id))
      throw new HttpError(401, "This passkey isn't registered here (it may have been removed).")

    const result = await webauthn
      .verifyAuthentication({
        response,
        expectedChallenge: challenge,
        expectedOrigin: config.origins,
        expectedRPID: config.rpId,
        credential: {
          id: cred.id,
          publicKey: new Uint8Array(cred.public_key),
          counter: cred.counter,
          transports: JSON.parse(cred.transports),
        },
        requireUserVerification: false,
      })
      .catch((err: unknown) => {
        throw verifyFailed(err)
      })
    if (!result.verified) throw verifyFailed(null)

    db.prepare('UPDATE credentials SET counter = ?, last_used_at = ? WHERE id = ?').run(
      result.authenticationInfo.newCounter,
      Date.now(),
      cred.id,
    )
    startSession(c, db, config, cred.user_id, cred.id)
    return c.json(getMe(db, cred.user_id, config.adminUserIds))
  })

  // A new account without a passkey, for phones that can't make one: the code is its only way back in.
  r.post('/register/code', async (c) => {
    const { name } = await readJson(c, z.object({ name: nameSchema }))
    admitNewUser(c)
    const userId = randomBytes(16).toString('base64url')
    const { id, code } = tx(db, () => {
      createUser(c, userId, name)
      return giveCode(c, db, userId)
    })
    startSession(c, db, config, userId, id)
    return c.json({ me: getMe(db, userId, config.adminUserIds), code } satisfies NewCode)
  })

  // A (new) code for the person signed in.
  r.post('/code', (c) => {
    const user = requireUser(c)
    const { code } = tx(db, () => giveCode(c, db, user.id))
    return c.json({ me: getMe(db, user.id, config.adminUserIds), code } satisfies NewCode)
  })

  // The answer to a wrong code is the same whatever was wrong with it.
  r.post('/login/code', async (c) => {
    const body = await readJson(c, z.object({ code: z.string().max(100) }))
    wrongCodes.check(c)
    const code = readCode(body.code)
    const row = code && (db.prepare(`SELECT id, user_id FROM credentials WHERE id = ? AND ${IS_CODE}`).get(codeId(code)) as CredentialRow | undefined)
    if (!row) {
      wrongCodes.count(c)
      throw new HttpError(401, 'That code doesn’t match an account. Check the digits.')
    }
    db.prepare('UPDATE credentials SET last_used_at = ? WHERE id = ?').run(Date.now(), row.id)
    startSession(c, db, config, row.user_id, row.id)
    return c.json(getMe(db, row.user_id, config.adminUserIds))
  })

  // Idempotent, so a client that is already signed out can always call it.
  r.post('/logout', (c) => {
    endSession(c, db, config)
    return c.json({ ok: true })
  })

  return r
}
