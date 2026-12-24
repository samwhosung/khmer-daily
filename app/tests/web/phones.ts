// Real phones against the real server: the client's modules, each with its own storage and memory, talking
// to createApp on a database that can be put back to an older copy. For what goes wrong between two of them.
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { IDBFactory } from 'fake-indexeddb'
import { vi } from 'vitest'
import type { Rating } from '@shared/api'
import { createApp } from '../../src/server/app'
import { openDb } from '../../src/server/db'
import { Browser, stubWebAuthn, testConfig } from '../server/helpers'

export class Server {
  db = openDb(':memory:')
  app = this.start()
  private start() {
    return createApp({ db: this.db, config: testConfig(), webauthn: stubWebAuthn, freeDisk: () => Infinity })
  }
  backup(): string {
    const file = path.join(mkdtempSync(path.join(tmpdir(), 'kd-backup-')), 'b.sqlite')
    this.db.exec(`VACUUM INTO '${file}'`)
    return file
  }
  restore(file: string): void {
    this.db = openDb(file)
    this.app = this.start()
  }
  answers(): string[] {
    return (this.db.prepare('SELECT card_id FROM events').all() as { card_id: string }[]).map((r) => r.card_id).sort()
  }
  settings(): Record<string, unknown> {
    return JSON.parse((this.db.prepare('SELECT json FROM settings').get() as { json: string }).json)
  }
}

/** What happens to a request: it gets through, never leaves the phone, or arrives and its reply is lost. */
export type Line = 'ok' | 'dead' | 'reply lost'

/** A phone; `idb`: one opened before, started again. Only one at a time is in use: `use()` hands it the globals. */
export async function phone(server: Server, idb = new IDBFactory(), cookie = '') {
  const line: { at: (url: string) => Line; cookie: string; sent: { url: string; body: { events?: unknown[] } }[] } = { at: () => 'ok', cookie, sent: [] }
  const use = () => {
    vi.stubGlobal('indexedDB', idb)
    vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
      const body = init.body ? JSON.parse(String(init.body)) : undefined
      line.sent.push({ url, body })
      if (line.at(url) === 'dead') throw new TypeError('Failed to fetch')
      const browser = new Browser(server.app)
      browser.cookie = line.cookie
      const res = await browser.fetch(init.method ?? 'GET', url, body)
      line.cookie = browser.cookie
      if (line.at(url) === 'reply lost') throw new TypeError('Failed to fetch')
      return res
    })
  }
  use()
  vi.resetModules()
  const [auth, code, events, session, settings, sync] = await Promise.all([
    import('@web/lib/auth'),
    import('@web/lib/backupCode'),
    import('@web/lib/events'),
    import('@web/lib/session'),
    import('@web/lib/settings'),
    import('@web/lib/sync'),
  ])
  await Promise.all([session.loadSession(), settings.loadSettings(), events.loadEvents()])
  return {
    auth,
    code,
    events,
    session: session.session,
    settings,
    sync,
    line,
    use,
    idb,
    answer: (cardId: string, rating: Rating = 3) => events.recordEvent({ cardId, kind: 'review', rating }),
    answers: () => events.eventLog.get().events.map((e) => e.cardId).sort(),
    unsynced: () => events.eventLog.get().unsynced.size,
    /** The code as the app would show it (useBackupCode). */
    shownCode: async () => {
      const kept = await code.storedCode()
      return kept && !kept.unsure && kept.createdAt === session.session.get().me?.code?.createdAt ? kept.code : null
    },
  }
}

const put = IDBObjectStore.prototype.put
/** A full phone: nothing can be written (or not to `store` alone; or only up to `room` characters at a time) until `mockRestore()`. */
export const fill = (store?: string, room = 0) =>
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args) {
    const size = args[0] instanceof Uint8Array ? args[0].length : JSON.stringify(args[0]).length
    if ((!store || this.name === store) && size > room) throw new DOMException('full', 'QuotaExceededError')
    return put.apply(this, args)
  })
