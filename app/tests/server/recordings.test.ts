// @vitest-environment node
import { spawnSync } from 'node:child_process'
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { type AdminRecorder, normKey } from '../../src/shared/api'
import { openDb } from '../../src/server/db'
import { RecordingStore } from '../../src/server/routes/record'
import { Browser, setup, signUp } from './helpers'

// deploy/recordings.sh as it is, with the real rsync, against a folder that a real app wrote. Only ssh is a
// stand-in: it runs the command here, with the server's path turned into that folder. Then what deploy.sh
// makes of it, up to its first upload.

vi.setConfig({ testTimeout: 60_000 }) // many small programs one after the other

let root: string
let server: string
let srey: Awaited<ReturnType<typeof link>>
let dara: Awaited<ReturnType<typeof link>>
let ctx: ReturnType<typeof setup>
let admin: Browser

const WEBM = [0x1a, 0x45, 0xdf, 0xa3]
async function link(name: string, voice: 'f' | 'm') {
  const { body } = await admin.json<AdminRecorder>('POST', '/api/admin/recorders', { name, voice })
  const url = `/api/rec/${body.link.split('/record/')[1]}`
  const phone = new Browser(ctx.app)
  return {
    id: body.id,
    say: async (km: string, fill = 7) => {
      const data = Buffer.concat([Buffer.from(WEBM), Buffer.alloc(3000, fill)]).toString('base64')
      expect((await phone.fetch('POST', `${url}/clip`, { key: normKey(km), km, mime: 'audio/webm', ms: 900, data })).status).toBe(200)
    },
    skip: (km: string) => phone.fetch('POST', `${url}/skip`, { key: normKey(km), km, reason: 'unnatural' }),
    takeOut: () => admin.fetch('POST', `/api/admin/recorders/${body.id}/take-out`, {}),
  }
}

/** One computer: its deck folder, with the scripts beside it as in the repo. */
function computer(name: string) {
  const home = path.join(root, name)
  const deck = path.join(home, 'deck')
  const content = path.join(home, 'app', 'content')
  mkdirSync(path.join(content, 'audio'), { recursive: true })
  mkdirSync(path.join(deck, 'audio'), { recursive: true })
  cpSync(path.resolve('deploy'), path.join(home, 'app', 'deploy'), { recursive: true, filter: (f) => !f.endsWith('server.env') })
  writeFileSync(path.join(home, 'app', 'deploy', 'server.env'), 'DEPLOY_HOST=server.test\nDOMAIN=khmer.example.com\nSTAGING_DOMAIN=try.example.com\n')
  for (const f of ['art', 'art-woman', 'art-en']) writeFileSync(path.join(content, `${f}.json`), '{"svg":{}}')
  writeFileSync(path.join(content, 'questions.json'), '{"questions":[],"ways":{}}')
  const recorded = path.join(deck, 'recorded')
  return {
    deck,
    recorded,
    /** What a build leaves behind: decks that play these files, and the files. */
    build: (...files: string[]) => {
      for (const f of ['deck', 'deck-woman', 'deck-en']) writeFileSync(path.join(content, `${f}.json`), JSON.stringify({ notes: files.map((audio) => ({ id: 'a', audio })) }))
      for (const f of files) for (const dir of [deck, content]) writeFileSync(path.join(dir, 'audio', f), 'mp3')
    },
    /** deploy.sh --content-only: why it stops, or 'uploads'. `live`: the deck people have now. */
    release: (live = '', args: string[] = []) => {
      const bin = path.join(home, 'bin')
      mkdirSync(bin, { recursive: true })
      const standIns = { ssh: `case "$*" in *"test -d"*) exit 0 ;; *"cat deck.json"*) printf %s "$LIVE"; exit ;; *"cat deck"*) exit ;; esac\nexec "${path.join(root, 'bin', 'ssh')}" "$@"`, rsync: 'echo uploads >&2; exit 1', node: '', python3: '' /* the lists of live cards, the drawings, the web pages: deploy.test.ts */ }
      for (const [f, body] of Object.entries(standIns)) writeFileSync(path.join(bin, f), `#!/bin/bash\n${body}\n`, { mode: 0o755 })
      const r = spawnSync('bash', [path.join(home, 'app', 'deploy', 'deploy.sh'), '--content-only', ...args], {
        encoding: 'utf8',
        env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, DEPLOY_HOST: 'server.test', FAKE_SERVER: server, LIVE: live },
      })
      return r.stderr.trim().split('\n').at(-1)
    },
    pull: (env: Record<string, string> = {}) => {
      const r = spawnSync('bash', [path.join(home, 'app', 'deploy', 'recordings.sh')], {
        encoding: 'utf8',
        env: { ...process.env, PATH: `${path.join(root, 'bin')}:${process.env.PATH}`, DEPLOY_HOST: 'server.test', FAKE_SERVER: server, ...env },
      })
      expect(r.stderr + r.stdout + r.status).toMatch(/0$/)
      return r.stdout
    },
    list: () => JSON.parse(readFileSync(path.join(recorded, 'manifest.json'), 'utf8')) as { takenOut: object; clips: { recorderId: string; km: string; file: string | null; status: string }[] },
    /** Every recording the build could use, by its Khmer. */
    has: () => {
      const { clips } = JSON.parse(readFileSync(path.join(recorded, 'manifest.json'), 'utf8')) as { clips: { km: string; file: string; status: string }[] }
      return clips.filter((c) => c.status === 'ok' && existsSync(path.join(recorded, c.file))).map((c) => c.km).sort()
    },
  }
}

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), 'kd-pull-'))
  mkdirSync(path.join(root, 'bin'))
  writeFileSync(path.join(root, 'bin', 'ssh'), '#!/bin/bash\nwhile [ "$1" = -o ]; do shift 2; done\nshift\ncmd="$*"\neval "${cmd//\\/opt\\/khmer-daily\\/data/$FAKE_SERVER}"\n')
  chmodSync(path.join(root, 'bin', 'ssh'), 0o755)
  const adminUserIds = new Set<string>()
  ctx = setup({ adminUserIds })
  server = ctx.config.dataDir
  const sam = await signUp(ctx.app)
  adminUserIds.add(sam.me.id)
  admin = sam.browser
  srey = await link('Srey', 'f')
  dara = await link('Dara', 'm')
}, 30_000)

describe('deploy/recordings.sh', () => {
  it('says so when there is nothing yet, and leaves what is here alone', async () => {
    rmSync(path.join(server, 'recordings'), { recursive: true, force: true })
    const mac = computer('mac')
    expect(mac.pull()).toContain('No recordings on the server')
    expect(existsSync(mac.recorded)).toBe(false)
  })

  it('a second computer gets everything, wherever RECORDED_DIR says', async () => {
    await srey.say('បាទ')
    await srey.say('ឆ្ងាញ់', 1)
    await srey.say('ឆ្ងាញ់', 2) // the first one is in old/
    await dara.say('បាទ', 3)
    computer('mac').pull()
    const other = computer('other')
    const elsewhere = path.join(root, 'private', 'voices')
    expect(other.pull({ RECORDED_DIR: elsewhere })).toContain('total ok: 2 female, 1 male')
    expect(existsSync(other.recorded)).toBe(false)
    expect(readdirSync(path.join(elsewhere, srey.id)).filter((f) => f.endsWith('.webm'))).toHaveLength(2)
    expect(readdirSync(path.join(elsewhere, srey.id, 'old')).filter((f) => f.endsWith('.webm'))).toHaveLength(1)
  })

  it('loses nothing when the server does: its recordings gone, or its database made anew', async () => {
    const mac = computer('mac')
    await srey.say('បាទ')
    await srey.say('ឆ្ងាញ់')
    mac.pull()
    rmSync(path.join(server, 'recordings'), { recursive: true })
    expect(mac.pull()).toContain('No recordings on the server')
    expect(mac.has()).toEqual(['ឆ្ងាញ់', 'បាទ'])
    // A new database that knows nobody, on the old disk: its list is empty.
    new RecordingStore(openDb(':memory:'), server).writeManifest()
    expect(mac.pull()).toContain('lacks 2 clips we already had')
    expect(mac.pull()).toContain('total ok: 2 female, 0 male')
    expect(mac.has()).toEqual(['ឆ្ងាញ់', 'បាទ'])
  })

  it('says which recordings are in no list', async () => {
    await srey.say('បាទ')
    new RecordingStore(openDb(':memory:'), server).writeManifest()
    const mac = computer('mac')
    expect(mac.pull()).toContain('1 recordings are in no list')
    expect(readdirSync(path.join(mac.recorded, srey.id))).toHaveLength(2)
  })

  it('a voice that was taken out goes here too, with the MP3s made of it; the others stay', async () => {
    const mac = computer('mac')
    const other = computer('other')
    await srey.say('បាទ', 1)
    await srey.say('ឆ្ងាញ់', 2)
    await srey.skip('ទៅ')
    await dara.say('បាទ', 3)
    mac.pull()
    other.pull()
    const built = (fill: number) => {
      const script = 'import sys, importlib.util as u; s = u.spec_from_file_location("m", sys.argv[1]); m = u.module_from_spec(s); s.loader.exec_module(m); print(*m.built_names(sys.stdin.buffer.read()))'
      const r = spawnSync('python3', ['-B', '-c', script, path.resolve('deploy/recordings-merge.py')], { input: Buffer.concat([Buffer.from(WEBM), Buffer.alloc(3000, fill)]), encoding: 'utf8' })
      return r.stdout.trim().split(' ')
    }
    const [hers, his] = [built(1), built(3)]
    for (const f of [...hers, ...his, 'kd-000000000000.mp3']) writeFileSync(path.join(mac.deck, 'audio', f), 'mp3')

    expect((await srey.takeOut()).status).toBe(200)
    expect(mac.pull()).toContain('Srey took their voice back')
    expect(existsSync(path.join(mac.recorded, srey.id))).toBe(false)
    expect(readdirSync(path.join(mac.deck, 'audio')).sort()).toEqual([...his, 'kd-000000000000.mp3'].sort())
    expect(mac.list().clips.map((c) => [c.recorderId, c.km, c.status, !!c.file]).sort()).toEqual([[dara.id, 'បាទ', 'ok', true], [srey.id, 'ទៅ', 'skipped', false]].sort())
    expect(mac.pull()).not.toContain('took their voice back') // once
    expect(mac.has()).toEqual(['បាទ'])

    // The other computer, later, from a server that has a new database meanwhile.
    new RecordingStore(openDb(':memory:'), server).writeManifest()
    expect(other.pull()).toContain('Srey took their voice back')
    expect(other.has()).toEqual(['បាទ'])
  })

  it('stays out when an old copy of the whole server is put back, and says what to do', async () => {
    const mac = computer('mac')
    await srey.say('បាទ', 1)
    mac.pull()
    const copy = path.join(root, 'copy')
    spawnSync('cp', ['-R', path.join(server, 'recordings'), copy])
    await srey.takeOut()
    mac.pull()
    rmSync(path.join(server, 'recordings'), { recursive: true })
    spawnSync('cp', ['-R', copy, path.join(server, 'recordings')])
    const said = mac.pull()
    expect(said).toContain('the server has recordings of Srey again')
    expect(mac.has()).toEqual([])
    expect(existsSync(path.join(mac.recorded, srey.id))).toBe(false)
  })
})

describe('deploy/deploy.sh and people’s voices', () => {
  const HERS = 'rec-aaaaaaaaaaaa.mp3'
  const COMPUTER = 'kd-000000000000.mp3'

  it('doesn’t put a voice out again that was taken back, before it is gone here and the deck is built without it', async () => {
    await srey.say('បាទ')
    const mac = computer('mac')
    mac.pull()
    mac.build(HERS, COMPUTER)
    expect(mac.release()).toBe('uploads')
    await srey.takeOut()
    expect(mac.release()).toContain('took their voice back')
    mac.pull()
    rmSync(path.join(mac.deck, 'audio', HERS)) // the pull deletes what the build made of the real clip
    expect(mac.release()).toContain('still plays recordings that are no longer here')
    expect(mac.release('', ['--staging'])).toContain('still plays recordings that are no longer here')
    mac.build(COMPUTER)
    expect(mac.release(`{"audio":"${HERS}"}`)).toBe('uploads') // live until now, and out with this one
  })

  it('doesn’t put the computer voice over people’s when this computer lacks their recordings', async () => {
    const other = computer('other')
    other.build(COMPUTER)
    expect(other.release()).toBe('uploads')
    expect(other.release(`{"audio":"${HERS}"}`)).toContain('people\'s voices are live')
    await srey.say('បាទ')
    other.pull() // here now, but not built
    expect(other.release(`{"audio":"${HERS}"}`)).toContain('people\'s voices are live')
    other.build(HERS)
    expect(other.release(`{"audio":"${HERS}"}`)).toBe('uploads')
  })
})
