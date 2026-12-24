import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { Me } from '../../src/shared/api'
import { originFor } from '../../src/shared/content'
import { type AppDeps, createApp } from '../../src/server/app'
import type { Config } from '../../src/server/config'
import { type Db, openDb } from '../../src/server/db'
import type { WebAuthnVerifier } from '../../src/server/webauthn'

export const ORIGIN = 'http://localhost:5173'

export function testConfig(overrides: Partial<Config> = {}): Config {
  const origin = overrides.origin ?? ORIGIN
  return {
    rpId: 'localhost',
    rpName: 'Khmer Daily',
    origin,
    origins: [origin, originFor('en', origin)],
    maxUsers: 25,
    dataDir: mkdtempSync(path.join(tmpdir(), 'kd-data-')),
    backupDir: mkdtempSync(path.join(tmpdir(), 'kd-backups-')),
    nightlyBackup: true,
    adminUserIds: new Set(),
    adminToken: null,
    contentDir: mkdtempSync(path.join(tmpdir(), 'kd-content-')),
    webDir: null,
    host: undefined,
    port: 8787,
    production: false,
    ...overrides,
  }
}

const decodeClientData = (b64: string) => JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'))
const clientData = (type: string, challenge: string) =>
  Buffer.from(JSON.stringify({ type, challenge, origin: ORIGIN })).toString('base64url')

/**
 * Stands in for the signature checks but keeps their essential contract: the signed
 * clientDataJSON must carry the expected challenge and origin.
 */
export const stubWebAuthn: WebAuthnVerifier = {
  async verifyRegistration({ response, expectedChallenge, expectedOrigin }) {
    const data = decodeClientData(response.response.clientDataJSON)
    if (data.challenge !== expectedChallenge || ![expectedOrigin].flat().includes(data.origin)) throw new Error('bad clientData')
    return {
      verified: true,
      registrationInfo: {
        fmt: 'none',
        aaguid: '00000000-0000-0000-0000-000000000000',
        credential: { id: response.id, publicKey: new Uint8Array([1, 2, 3]), counter: 0, transports: ['internal'] },
        credentialType: 'public-key',
        attestationObject: new Uint8Array(),
        userVerified: true,
        credentialDeviceType: 'multiDevice',
        credentialBackedUp: true,
        origin: ORIGIN,
      },
    }
  },
  async verifyAuthentication({ response, expectedChallenge, expectedOrigin, credential }) {
    const data = decodeClientData(response.response.clientDataJSON)
    if (data.challenge !== expectedChallenge || ![expectedOrigin].flat().includes(data.origin)) throw new Error('bad clientData')
    return {
      verified: true,
      authenticationInfo: {
        credentialID: credential.id,
        newCounter: credential.counter + 1,
        userVerified: true,
        credentialDeviceType: 'multiDevice',
        credentialBackedUp: true,
        origin: ORIGIN,
        rpID: 'localhost',
      },
    }
  },
}

export function fakeRegistration(challenge: string, credentialId: string) {
  return {
    id: credentialId,
    rawId: credentialId,
    type: 'public-key',
    clientExtensionResults: {},
    response: { clientDataJSON: clientData('webauthn.create', challenge), attestationObject: 'o2NmbXQ', transports: ['internal'] },
  }
}

export function fakeAssertion(challenge: string, credentialId: string, userHandle?: string) {
  return {
    id: credentialId,
    rawId: credentialId,
    type: 'public-key',
    clientExtensionResults: {},
    response: {
      clientDataJSON: clientData('webauthn.get', challenge),
      authenticatorData: 'AAAA',
      signature: 'AAAA',
      ...(userHandle && { userHandle }),
    },
  }
}

export type App = ReturnType<typeof createApp>

export function setup(overrides: Partial<Config> = {}, deps: Partial<AppDeps> = {}): { app: App; db: Db; config: Config } {
  const config = testConfig(overrides)
  const db = openDb(':memory:')
  return { app: createApp({ db, config, webauthn: stubWebAuthn, freeDisk: () => Infinity, ...deps }), db, config }
}

/** A browser stand-in: same-origin headers, JSON bodies and a cookie jar for the session. */
export class Browser {
  cookie = ''
  constructor(
    public app: App,
    public ip = '203.0.113.1',
  ) {}

  async fetch(method: string, url: string, body?: unknown, headers: Record<string, string> = {}) {
    const res = await this.app.request(url, {
      method,
      headers: {
        'x-forwarded-for': this.ip,
        ...(method !== 'GET' && { origin: ORIGIN, 'content-type': 'application/json' }),
        ...(this.cookie && { cookie: this.cookie }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const set = res.headers.get('set-cookie')?.match(/kd_session=([^;]*);.*?Max-Age=(\d+)/)
    if (set) this.cookie = set[2] === '0' ? '' : `kd_session=${set[1]}`
    return res
  }

  async json<T = any>(method: string, url: string, body?: unknown): Promise<{ status: number; body: T }> {
    const res = await this.fetch(method, url, body)
    return { status: res.status, body: await res.json() }
  }
}

let credentialCounter = 0

/** Runs the whole passkey sign-up ceremony; returns the signed-in browser. */
export async function signUp(app: App, name = 'Sam', browser = new Browser(app)) {
  const options = await browser.json('POST', '/api/auth/register/options', { name })
  if (options.status !== 200) throw new Error(`register/options ${options.status}: ${options.body.error}`)
  const credentialId = `cred-${++credentialCounter}`
  const verify = await browser.json<Me>('POST', '/api/auth/register/verify', {
    response: fakeRegistration(options.body.challenge, credentialId),
  })
  if (verify.status !== 200) throw new Error(`register/verify ${verify.status}: ${(verify.body as any).error}`)
  return { browser, me: verify.body, credentialId }
}
