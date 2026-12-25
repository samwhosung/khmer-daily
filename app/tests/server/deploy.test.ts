// @vitest-environment node
// The scripts in deploy/, with stand-ins for everything that would leave this computer: they only write down
// what they're asked.
import { execFileSync, spawnSync } from 'node:child_process'
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it, vi } from 'vitest'

vi.setConfig({ testTimeout: 60_000 }) // a release starts some forty small programs

const STAND_IN = `#!/bin/bash
name=$(basename "$0")
printf '%s %s\\n' "$name" "$(printf '%s ' "$@" | tr '\\n' ' ')\${VITE_SOUNDS:+sounds=$VITE_SOUNDS other=$VITE_OTHER_APP}" >>"$ASKED"
last="\${@: -1}"
case "$name $last" in
  "ssh "*"bash -s") head -1 | sed 's/^/  gets /' >>"$ASKED" ;;
  "ssh "*"&& if [ -f deck"*) [ -z "$NO_ANSWER" ] || exit 255; [ -z "$LIVE" ] || eval "cd $LIVE && \${last#*content &&}" ;;
  "node --check") for f in "$LIVE_DECKS"/*; do [ ! -f "$f" ] || echo "  compares \${f##*/} $(cat "$f")" >>"$ASKED"; done; exit "\${LACKS:-0}" ;;
  "rsync "*/content/) for a in "$@"; do case "$a" in --exclude-from=*) sed 's/^/  leaves /' "\${a#*=}" >>"$ASKED" ;; esac; done ;;
  "ssh "*".backup backups/"*) exit "\${NO_SNAPSHOT:-0}" ;;
  "ssh test "*) exit "\${NOT_THERE:-0}" ;;
  "curl "*/healthz) [ -z "$DOWN" ] || exit 6; [[ " $* " = *" -o "* ]] || printf ok ;;
  "curl "*/content/*) echo "etag: \\"$(shasum -a 1 "content/\${last##*/}" | cut -c1-20)\\"" ;;
  "curl "*/files/*) if [ -n "$NO_BOOK" ]; then echo 'content-type: text/html'; else echo 'Content-Type: application/pdf'; fi ;;
  "curl "*/manifest.webmanifest) echo '{"name":"Say English"}' ;;
esac
exit 0
`

/** A copy of deploy/ with everything a release needs beside it, and `run` to start one of its scripts. */
function setup(env: string | null, files: string[] = [], sounds: string[] = []) {
  const root = mkdtempSync(path.join(tmpdir(), 'kd-deploy-'))
  const app = path.join(root, 'app')
  const bin = path.join(root, 'bin')
  const asked = path.join(root, 'asked')
  cpSync(new URL('../../deploy', import.meta.url), path.join(app, 'deploy'), { recursive: true, filter: (f) => !f.endsWith('server.env') })
  if (env !== null) writeFileSync(path.join(app, 'deploy/server.env'), env)
  for (const dir of ['content/audio', 'content/files', 'dist/web', 'dist/server']) mkdirSync(path.join(app, dir), { recursive: true })
  for (const f of ['deck', 'deck-woman', 'deck-en']) writeFileSync(path.join(app, `content/${f}.json`), '{"version":"v","notes":[]}')
  writeFileSync(path.join(app, 'content/questions.json'), '{"questions":[],"ways":{}}')
  for (const f of files) writeFileSync(path.join(app, 'content/files', f), 'x')
  for (const f of sounds) writeFileSync(path.join(app, 'content/audio', f), 'x')
  for (const f of ['art', 'art-woman', 'art-en']) writeFileSync(path.join(app, `content/${f}.json`), '{"version":"v","svg":{}}')
  for (const dir of [bin, path.join(root, 'deck/publish'), path.join(root, 'deck/khmer/ids')]) mkdirSync(dir, { recursive: true })
  for (const file of ['bin/ssh', 'bin/scp', 'bin/rsync', 'bin/curl', 'bin/npm', 'bin/node', 'bin/python3']) {
    writeFileSync(path.join(root, file), STAND_IN)
    chmodSync(path.join(root, file), 0o755)
  }
  const run = (script: string, args: string[] = [], more: Record<string, string> = {}) => {
    writeFileSync(asked, '')
    // From somewhere else on purpose, and with a host in the environment that must not count.
    const r = spawnSync('bash', [path.join(app, 'deploy', script), ...args], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, ASKED: asked, DEPLOY_HOST: 'root@elsewhere', DOWN: '', LIVE: '', NO_ANSWER: '', ...more },
    })
    return { code: r.status, said: r.stdout + r.stderr, asked: readFileSync(asked, 'utf8') }
  }
  return Object.assign(run, { root })
}

const BOTH = 'DEPLOY_HOST=root@box\nDOMAIN=khmer.example.com\nSTAGING_DOMAIN=try.example.com\nKEEP_ACTIVE="one two@x"\n'
/** Whether these stand in the text in this order. */
const inOrder = (text: string, parts: string[]) => parts.reduce((at, p) => (at < 0 ? -1 : text.indexOf(p, at)), 0) >= 0
const SCRIPTS = ['deploy.sh', 'admin-link.sh', 'backup.sh', 'flags.sh', 'checks.sh', 'recordings.sh']

describe('deploy/server.env', () => {
  it('without it, no script asks anything of any server, and each says what to do', () => {
    const run = setup(null)
    for (const script of SCRIPTS) {
      const r = run(script)
      expect(r.code, script).toBe(1)
      expect(r.asked, script).toBe('')
      expect(r.said, script).toMatch(/server\.env is missing\. Copy server\.env\.example/)
    }
    expect(run('deploy.sh', ['--help'])).toMatchObject({ code: 0, said: expect.stringContaining('--provision') })
  })

  it.each([
    ['DOMAIN=a.example.com', 'DEPLOY_HOST is empty'],
    ['DEPLOY_HOST=root@box', 'DOMAIN is empty'],
    ['DEPLOY_HOST=root@box\nDOMAIN=https://a.example.com', 'write only the name'],
    ['DEPLOY_HOST=root@box\nDOMAIN=en.example.com', 'write only the name'],
    ['DEPLOY_HOST=root@box\nDOMAIN=a.example.com\nCOURSES=french', 'COURSES'],
    ['DEPLOY_HOST=root@box\nDOMAIN=a.example.com\nKHMER_SOUNDS=yes', 'KHMER_SOUNDS'],
  ])('%j stops with one sentence', (env, says) => {
    const r = setup(env)('deploy.sh')
    expect(r).toMatchObject({ code: 1, asked: '' })
    expect(r.said.trim().split('\n')).toHaveLength(1)
    expect(r.said).toContain(says)
  })

  it('--staging needs a staging address', () => {
    const run = setup('DEPLOY_HOST=root@box\nDOMAIN=a.example.com')
    for (const script of ['deploy.sh', 'admin-link.sh']) expect(run(script, ['--staging'])).toMatchObject({ code: 1, asked: '', said: expect.stringContaining('STAGING_DOMAIN') })
  })

  it('the example has every value the scripts read, and only the two that must be filled in are missing', () => {
    const example = readFileSync(new URL('../../deploy/server.env.example', import.meta.url), 'utf8')
    const lib = readFileSync(new URL('../../deploy/lib.sh', import.meta.url), 'utf8')
    for (const name of lib.match(/^DEPLOY_HOST=''.*$/m)![0].match(/[A-Z_]+(?==)/g)!) expect(example).toMatch(new RegExp(`^${name}=`, 'm'))
    const filled = example.replace(/^DEPLOY_HOST=$/m, 'DEPLOY_HOST=root@box').replace(/^DOMAIN=$/m, 'DOMAIN=a.example.com')
    expect(setup(filled)('deploy.sh').code).toBe(0)
  })
})

describe('deploy.sh', () => {
  it('saves the database, puts the new app beside the old one, swaps while the server is stopped, then checks', () => {
    const r = setup(BOTH)('deploy.sh')
    expect(r.said).toContain('Deployed to https://khmer.example.com')
    expect(r.code).toBe(0)
    expect(r.asked).not.toContain('elsewhere')
    expect(r.asked).toContain('sounds=off other=on') // Say Khmer's Sounds wait for recordings
    const order = ['https://khmer.example.com/healthz', 'https://en.khmer.example.com/healthz', 'npm ci', 'npm run build', '.backup backups/predeploy-', 'cp -al app app.next', 'content/ root@box:/opt/khmer-daily/content/',
      'root@box:/opt/khmer-daily/app.next/web/', 'root@box:/opt/khmer-daily/app.next/server/', 'systemctl stop khmer-daily; (mv app app.prev && mv app.next app)', 'systemctl start khmer-daily', 'https://khmer.example.com/content/deck.json', 'https://en.khmer.example.com/manifest.webmanifest']
    expect(inOrder(r.asked, order), r.asked).toBe(true)
  })

  it('takes copies of the database older than three weeks off this computer, and nothing else', () => {
    const run = setup(BOTH)
    const dir = path.join(run.root, 'app/backups')
    mkdirSync(dir)
    const put = (name: string, daysOld: number) => {
      const at = Date.now() / 1000 - daysOld * 86_400
      writeFileSync(path.join(dir, name), 'x')
      utimesSync(path.join(dir, name), at, at)
    }
    put('khmer-daily-20261120-101112.sqlite.gz', 22)
    put('khmer-daily-20261215-101112.sqlite.gz', 9)
    put('khmer-daily-20261015-101112.sqlite', 60) // from before: his to delete
    put('notes.gz', 60)
    expect(run('deploy.sh', ['--content-only']).code).toBe(0)
    expect(readdirSync(dir).sort()).toEqual(['khmer-daily-20261015-101112.sqlite', 'khmer-daily-20261215-101112.sqlite.gz', 'notes.gz'])
  })

  it('without the questions for Khmer speakers it stops before anything changes', () => {
    const run = setup(BOTH)
    rmSync(path.join(run.root, 'app/content/questions.json'))
    const r = run('deploy.sh')
    expect(r).toMatchObject({ code: 1, said: expect.stringContaining('content/questions.json is missing') })
    expect(r.asked).not.toMatch(/rsync|npm|systemctl/)
  })

  it('says whether the books can be had; without them in the content it goes on', () => {
    expect(setup(BOTH)('deploy.sh')).toMatchObject({ code: 0, said: expect.stringContaining('no files to download') })
    const run = setup(BOTH, ['say-khmer-phrasebook.pdf'])
    const good = run('deploy.sh')
    expect(good.code).toBe(0)
    expect(good.said).toContain('https://khmer.example.com/files/say-khmer-phrasebook.pdf is there')
    // An app from before there were any answers with its own page.
    expect(run('deploy.sh', [], { NO_BOOK: '1' })).toMatchObject({ code: 1, said: expect.stringContaining("doesn't answer with the book") })
    expect(run('deploy.sh', ['--content-only'], { NO_BOOK: '1' })).toMatchObject({ code: 0, said: expect.stringContaining('deploy the app too') })
    expect(setup(`${BOTH}COURSES=english\n`, ['say-english-phrasebook.pdf'])('deploy.sh').said).toContain('https://en.khmer.example.com/files/say-english-phrasebook.pdf is there')
  })

  it('stops before it builds or uploads anything while an address leads nowhere', () => {
    const r = setup(BOTH)('deploy.sh', [], { DOWN: '1' })
    expect(r.code).toBe(1)
    expect(r.said).toContain('DNS')
    expect(r.asked).not.toMatch(/npm|rsync/)
  })

  it('--staging only touches the staging copy, --content-only only the content', () => {
    const run = setup(BOTH)
    const staging = run('deploy.sh', ['--staging'])
    expect(staging.code).toBe(0)
    expect(staging.asked).toContain('root@box:/opt/khmer-daily-staging/app.next/web/')
    expect(staging.asked).toContain('sounds=on')
    expect(staging.asked).not.toMatch(/khmer\.example|khmer-daily(?!-staging|\.sqlite)/)
    const content = run('deploy.sh', ['--content-only'])
    expect(content.code).toBe(0)
    expect(content.asked).not.toMatch(/npm|app\.next|systemctl/)
  })

  it('production is compared with the decks that are live, before anything is changed there; staging is not', () => {
    const run = setup(BOTH)
    const live = mkdtempSync(path.join(tmpdir(), 'kd-live-'))
    writeFileSync(path.join(live, 'deck.json'), '{"notes":["his"]}')
    writeFileSync(path.join(live, 'deck-en.json'), '{"notes":["en"]}')
    for (const args of [[], ['--content-only']]) {
      const ok = run('deploy.sh', args, { LIVE: live })
      expect(ok.code, ok.said).toBe(0)
      expect(ok.asked).toContain('-C root@box cd /opt/khmer-daily/content && if [ -f deck.json ]')
      expect(ok.asked).toContain('  compares deck-en.json {"notes":["en"]}\n  compares deck.json {"notes":["his"]}\n')
      expect(ok.asked).not.toContain('compares deck-woman.json') // not live yet: nothing to lose
      expect(inOrder(ok.asked, ['compares deck.json', 'rsync'])).toBe(true)
      for (const [bad, says] of [[{ LACKS: '1' }, 'nothing was changed'], [{ NO_ANSWER: '1' }, "couldn't fetch the deck.json that is live"]] as const) {
        const r = run('deploy.sh', args, { LIVE: live, ...bad })
        expect(r).toMatchObject({ code: 1, said: expect.stringContaining(says) })
        expect(r.asked).not.toMatch(/rsync|npm|systemctl/)
      }
    }
    expect(run('deploy.sh', ['--staging'], { LIVE: live, LACKS: '1' })).toMatchObject({ code: 0, asked: expect.not.stringContaining('compares') })
  })

  it('sounds only the live deck plays stay on the server for the phones that still have it, but no recordings', () => {
    const run = setup(BOTH, [], ['kd-00aa.mp3'])
    const live = mkdtempSync(path.join(tmpdir(), 'kd-live-'))
    writeFileSync(path.join(live, 'deck.json'), '{"notes":[{"audio":"kd-00aa.mp3","slow":"kd-00bb.mp3"},{"audio":"rec-0123456789ab.mp3"}]}')
    writeFileSync(path.join(live, 'deck-en.json'), '{"notes":[{"audio":"kd-00cc.mp3","slow":"kd-00bb.mp3"}]}')
    const recorded = mkdtempSync(path.join(tmpdir(), 'kd-recorded-')) // the voice was taken back
    writeFileSync(path.join(recorded, 'manifest.json'), '{}')
    const r = run('deploy.sh', ['--content-only'], { LIVE: live, RECORDED_DIR: recorded })
    expect(r.asked.match(/^ {2}leaves .*$/gm) ?? [r.said]).toEqual(['  leaves kd-00bb.mp3', '  leaves kd-00cc.mp3'])
    expect(run('deploy.sh', ['--staging'])).toMatchObject({ code: 0, asked: expect.not.stringContaining('leaves') })
  })

  it('a deck without recordings never goes over one where people speak', () => {
    const run = setup(BOTH)
    const live = mkdtempSync(path.join(tmpdir(), 'kd-live-'))
    writeFileSync(path.join(live, 'deck.json'), '{"notes":[{"audio":"rec-0123456789ab.mp3"}]}')
    expect(run('deploy.sh', [], { LIVE: live })).toMatchObject({ code: 1, said: expect.stringContaining("people's voices are live"), asked: expect.not.stringMatching(/rsync|npm/) })
  })

  it('when the database can\'t be saved, nothing was changed: the phrases go up after it', () => {
    const r = setup(BOTH)('deploy.sh', [], { NO_SNAPSHOT: '1' })
    expect(r).toMatchObject({ code: 1, said: expect.stringContaining('nothing was changed'), asked: expect.stringContaining('.backup') })
    expect(r.asked).not.toMatch(/rsync|systemctl/)
  })

  it('stops when a sound of these decks is missing here: the upload would take it from everybody', () => {
    const run = setup(BOTH, [], ['kd-00aa.mp3'])
    const deck = (text: string) => writeFileSync(path.join(run.root, 'app/content/deck-en.json'), text)
    deck('{"notes":[{"audio":"kd-00aa.mp3"}]}')
    expect(run('deploy.sh').code).toBe(0)
    deck('{"notes":[{"audio":"kd-00aa.mp3","slow":"kd-00bb.mp3"},{"audio":"kd-00bb.mp3"}]}')
    for (const args of [[], ['--content-only'], ['--staging']]) {
      const r = run('deploy.sh', args)
      expect(r).toMatchObject({ code: 1, said: expect.stringContaining('1 sounds of these decks are missing in content/audio') })
      expect(r.asked).not.toMatch(/rsync|npm/)
    }
  })

  it("the staging copy's recordings go to staging and never to production", () => {
    const run = setup(BOTH)
    writeFileSync(path.join(run.root, 'app/content/deck-woman.json'), '{"version":"v","stagingVoices":true,"notes":[]}')
    const r = run('deploy.sh')
    expect(r).toMatchObject({ code: 1, said: expect.stringContaining('without RECORDED_DIR') })
    expect(r.asked).not.toMatch(/rsync|npm/)
    expect(run('deploy.sh', ['--staging']).code).toBe(0)
  })

  it('production waits until the lists of live cards are committed', () => {
    const run = setup(BOTH)
    const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=x', '-c', 'user.email=x@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: run.root })
    const list = path.join(run.root, 'deck/khmer/ids/shipped-woman.txt')
    git('init', '-q')
    writeFileSync(list, 'a:say\n')
    git('add', 'deck')
    git('commit', '-qm', 'x')
    writeFileSync(path.join(run.root, 'deck/other.txt'), 'x') // other work in the folder is nobody's business
    expect(run('deploy.sh').code).toBe(0)
    writeFileSync(list, 'a:say\nb:say\n')
    const r = run('deploy.sh')
    expect(r).toMatchObject({ code: 1, said: expect.stringContaining('commit the lists of live cards first') })
    expect(r.asked).not.toMatch(/rsync|npm/)
    expect(run('deploy.sh', ['--staging']).code).toBe(0)
  })

  it('--rollback swaps the two apps, and only if there is one to go back to', () => {
    const run = setup(BOTH)
    const r = run('deploy.sh', ['--rollback'])
    expect(r.code).toBe(0)
    expect(r.asked).toContain('(mv app app.rolledback && mv app.prev app && mv app.rolledback app.prev)')
    expect(r.asked).not.toMatch(/rsync|npm/)
    expect(run('deploy.sh', ['--rollback'], { NOT_THERE: '1' })).toMatchObject({ code: 1, asked: expect.not.stringContaining('mv app') })
  })

  it('--provision hands the server its values', () => {
    const run = setup(BOTH)
    const r = run('deploy.sh', ['--provision'])
    expect(r.asked).toMatch(/DOMAIN=khmer\.example\.com ADDRESSES='khmer\.example\.com en\.khmer\.example\.com' MOVED_FROM='' KEEP_ACTIVE='one two@x' bash -s/)
    expect(r.asked).toContain('  gets #!/usr/bin/env bash')
    expect(run('deploy.sh', ['--provision', '--staging']).asked).toContain("DOMAIN=try.example.com ADDRESSES='try.example.com en.try.example.com'")
    for (const script of ['provision.sh', 'provision-staging.sh']) expect(run(script)).toMatchObject({ asked: '', said: expect.stringContaining('use deploy/deploy.sh --provision') })
  })

  it('one course alone: only its address is asked for and checked, and the app has no link to the other', () => {
    const khmer = setup(`${BOTH}COURSES=khmer\nKHMER_SOUNDS=on\n`)('deploy.sh')
    expect(khmer.code).toBe(0)
    expect(khmer.asked).not.toContain('https://en.')
    expect(khmer.asked).toContain('sounds=on other=off')
    const english = setup(`${BOTH}COURSES=english\n`)
    const r = english('deploy.sh')
    expect(r.code).toBe(0)
    expect(r.asked).not.toContain('https://khmer.')
    expect(r.asked).toContain('https://en.khmer.example.com/content/deck-en.json')
    expect(english('admin-link.sh').said).toContain('https://en.khmer.example.com/api/admin-link/')
  })
})

it('flags.sh refuses what it doesn\'t know instead of showing the list, before it asks any server', () => {
  const run = setup(BOTH)
  for (const wrong of ['--staging', '--claer abc', '--json --staging', '--clear abc --staging', '--clear --staging abc']) expect(run('flags.sh', wrong.split(' '))).toMatchObject({ code: 1, asked: '', said: expect.stringContaining('usage: deploy/flags.sh') })
  expect(run('flags.sh', ['--help'])).toMatchObject({ code: 0, asked: '', said: expect.stringContaining('--restore') })
  expect(run('flags.sh', ['--json'])).toMatchObject({ code: 0, asked: expect.stringContaining('ssh') })
  expect(run('flags.sh', ['--clear', 'abc', 'd-e'])).toMatchObject({ code: 0, asked: expect.stringContaining("IN ('abc','d-e')") })
})

describe.skipIf(spawnSync('sqlite3', ['--version']).status !== 0)('the nightly backup', () => {
  /** The job as provision.sh installs it, for folders of its own. */
  function job() {
    const root = mkdtempSync(path.join(tmpdir(), 'kd-nightly-'))
    const [, script] = readFileSync(new URL('../../deploy/provision.sh', import.meta.url), 'utf8').match(/<<'EOS'\n([\s\S]*?)\nEOS\n/)!
    const file = path.join(root, 'job.sh')
    writeFileSync(file, script.replaceAll('/opt/', `${root}/`))
    const dir = path.join(root, 'khmer-daily/backups')
    for (const d of ['khmer-daily/data', 'khmer-daily/backups/by-hand', 'khmer-daily-staging/backups']) mkdirSync(path.join(root, d), { recursive: true })
    const put = (name: string, days: number) => {
      const at = new Date(Date.now() - days * 86_400_000)
      writeFileSync(path.join(root, name), 'x')
      utimesSync(path.join(root, name), at, at)
    }
    /** A disk with so many MB free, and `each` more for every nightly copy that goes. */
    const disk = (free: number, each: number) => {
      const df = path.join(root, 'bin/df')
      mkdirSync(path.dirname(df), { recursive: true })
      writeFileSync(df, `#!/bin/sh\necho Head\necho "x x x $((${free} - ${each} * $(ls ${dir}/khmer-daily-*.sqlite* | wc -l)))"\n`)
      chmodSync(df, 0o755)
    }
    return { root, dir, put, disk, run: () => spawnSync('sh', [file], { encoding: 'utf8', env: { ...process.env, PATH: `${root}/bin:${process.env.PATH}` } }) }
  }
  const files = (dir: string) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => f.name).sort()
  const OLD = ['khmer-daily-20261025.sqlite', 'khmer-daily-20261025.sqlite.gz', 'predeploy-20261025-101112.sqlite', 'predeploy-20261127-101112.sqlite.gz',
    'predeploy-20261127-101112.sqlite-shm', 'predeploy-20261127-101112.sqlite-wal', 'before-move.sqlite', 'before-december.tar.gz', 'daily.part', 'by-hand/copy.db']

  it('deletes every copy older than two weeks, whatever it is called, and keeps the newer ones', () => {
    const { root, dir, put, run } = job()
    execFileSync('sqlite3', [path.join(root, 'khmer-daily/data/khmer-daily.sqlite'), 'CREATE TABLE t (x); INSERT INTO t VALUES (7)'])
    for (const name of OLD) put(`khmer-daily/backups/${name}`, 20)
    put('khmer-daily/backups/predeploy-new.sqlite.gz', 10)
    put('khmer-daily/backups/before-new.sqlite', 1)
    put('khmer-daily/data/backup-20261101-101112.sqlite', 20)
    put('khmer-daily/data/taken-out.json', 20)
    put('khmer-daily-staging/backups/predeploy-old.sqlite.gz', 20)
    put('khmer-daily-staging/backups/predeploy-new.sqlite.gz', 2)
    const r = run()
    expect(r.status, r.stderr).toBe(0)
    const tonight = files(dir).find((f) => /^khmer-daily-\d{8}\.sqlite\.gz$/.test(f))!
    expect(files(dir)).toEqual(['before-new.sqlite', tonight, 'predeploy-new.sqlite.gz'])
    expect(files(path.join(root, 'khmer-daily-staging'))).toEqual(['predeploy-new.sqlite.gz'])
    expect(files(path.join(root, 'khmer-daily/data'))).toEqual(['khmer-daily.sqlite', 'taken-out.json'])
    writeFileSync(path.join(root, 'back.sqlite'), gunzipSync(readFileSync(path.join(dir, tonight))))
    expect(execFileSync('sqlite3', [path.join(root, 'back.sqlite'), 'SELECT x FROM t'], { encoding: 'utf8' })).toBe('7\n')
  })

  it('on a disk that is getting full the oldest go, down to three, and it never fills it up itself', () => {
    const { root, dir, put, disk, run } = job()
    execFileSync('sqlite3', [path.join(root, 'khmer-daily/data/khmer-daily.sqlite'), 'CREATE TABLE t (x)'])
    const nights = [9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => [`khmer-daily-2026010${10 - n}.sqlite.gz`, n] as const)
    for (const [name, days] of nights) put(`khmer-daily/backups/${name}`, days)
    // Ten copies tonight, 1100 MB are free without the oldest four.
    disk(1700, 100)
    expect(run().status).toBe(0)
    expect(files(dir)).toHaveLength(6)
    expect(files(dir).slice(0, -1)).toEqual(nights.slice(4).map(([name]) => name))
    // Hardly any room: three stay, and one more would be too much.
    disk(300, 60)
    const r = run()
    expect(r.status).not.toBe(0)
    expect(r.stderr).toContain('no room for a copy')
    expect(files(dir)).toHaveLength(3)
  })

  it('deletes nothing while there is no new one', () => {
    const { root, dir, put, run } = job()
    for (const name of OLD) put(`khmer-daily/backups/${name}`, 20)
    expect(run().status).toBe(0) // no database yet
    writeFileSync(path.join(root, 'khmer-daily/data/khmer-daily.sqlite'), 'this is no database, only text that is long enough to be read as one'.repeat(20))
    expect(run().status).not.toBe(0)
    expect(files(dir)).toEqual(expect.arrayContaining(OLD.filter((f) => f !== 'daily.part').map((f) => path.basename(f))))
  })
})

it('every copy of the database holds on to one moment: answers coming in would make it start again', () => {
  for (const script of ['deploy.sh', 'backup.sh', 'provision.sh']) {
    const copies = readFileSync(new URL(`../../deploy/${script}`, import.meta.url), 'utf8').match(/^.*sqlite3 .*\.backup .*$/gm)
    expect(copies, script).toHaveLength(1)
    expect(copies![0], script).toMatch(/'BEGIN; SELECT 1 FROM sqlite_master LIMIT 1;' \\?"\.backup [^"]+" >\/dev\/null/)
  }
})

describe("provision.sh's addresses for Caddy", () => {
  /** Only that step, in a folder of its own, with a Caddy that takes everything but the word "broken". */
  function caddyStep({ stock = false } = {}) {
    const root = mkdtempSync(path.join(tmpdir(), 'kd-caddy-'))
    const [step] = readFileSync(new URL('../../deploy/provision.sh', import.meta.url), 'utf8').match(/^step "Caddy site[\s\S]*?(?=^step "Firewall")/m)!
    const sites = path.join(root, 'sites.d')
    const asked = path.join(root, 'asked')
    writeFileSync(path.join(root, 'Caddyfile'), '# mine\n')
    const stubs = `set -euo pipefail
      step() { :; }; dpkg-query() { ${stock ? `echo ' ${root}/Caddyfile same'` : ':'}; }; md5sum() { echo 'same -'; }
      systemctl() { echo "$*" >>${asked}; }
      caddy() { ! grep -q broken ${sites}/*.caddy; }`
    const run = (DOMAIN: string, MOVED_FROM = '', ADDRESSES = `${DOMAIN} en.${DOMAIN}`) => {
      writeFileSync(asked, '')
      const r = spawnSync('bash', ['-c', `${stubs}\n${step.replaceAll('/etc/caddy/', `${root}/`)}`], {
        encoding: 'utf8',
        env: { ...process.env, DOMAIN, ADDRESSES, MOVED_FROM, SITES: sites, ROOT: root, IMPORT_LINE: `import ${sites}/*.caddy` },
      })
      return { code: r.status, said: r.stderr, told: r.stdout, asked: readFileSync(asked, 'utf8') }
    }
    return { run, root, sites, site: path.join(sites, 'khmer-daily.caddy') }
  }

  it('one it refuses never stays on the disk: the old ones come back, or none if there were none', () => {
    const { run, sites, site } = caddyStep()
    expect(run('broken.example')).toMatchObject({ code: 1, said: expect.stringContaining('server.env'), asked: '' })
    expect(readdirSync(sites)).toEqual([])
    expect(run('a.example.com')).toMatchObject({ code: 0, asked: expect.stringContaining('reload caddy') })
    const good = readFileSync(site, 'utf8')
    expect(good).toContain('a.example.com, en.a.example.com {')
    expect(run('broken.example').code).toBe(1)
    expect(readFileSync(site, 'utf8')).toBe(good)
    expect(run('b.example.com').code).toBe(0)
    expect(readFileSync(site, 'utf8')).toContain('b.example.com, en.b.example.com {')
  })

  it('a new server never writes down who visited; a file with other sites in it is left alone, and it says what to add', () => {
    const fresh = caddyStep({ stock: true })
    const { told } = fresh.run('a.example.com')
    const file = readFileSync(path.join(fresh.root, 'Caddyfile'), 'utf8')
    // Caddy takes such a block only before everything else.
    expect(file.replace(/^#.*\n/gm, '')).toMatch(/^\{\n\tlog \{[\s\S]*request>remote_ip delete[\s\S]*\n\}\n\nimport /)
    expect(told).not.toContain('begin the file with')
    const shared = caddyStep()
    expect(shared.run('a.example.com').told).toMatch(/begin the file with:\n\{\n\tlog/)
    expect(readFileSync(path.join(shared.root, 'Caddyfile'), 'utf8')).toBe(`# mine\n\nimport ${shared.sites}/*.caddy\n`)
  })

  it('after a move the old address leads to the same page at the new one, and phones let go of the app they kept', () => {
    const { run, root, site } = caddyStep()
    const leads = () => [...readFileSync(site, 'utf8').matchAll(/^(\S+) \{\n\thandle \/sw\.js \{[^}]*\}\n\thandle \{\n\t\tredir (\S+)\n/gm)].map((m) => `${m[1]} > ${m[2]}`)
    expect(run('new.example.com', 'old.example.com').code).toBe(0)
    expect(leads()).toEqual(['old.example.com > https://new.example.com{uri}', 'www.old.example.com > https://new.example.com{uri}', 'en.old.example.com > https://en.new.example.com{uri}'])
    expect(readFileSync(path.join(root, 'moved/sw.js'), 'utf8')).toContain('.unregister()')
    // One app alone: every old address leads to that one.
    expect(run('new.example.com', 'old.example.com', 'new.example.com').code).toBe(0)
    expect(leads()[2]).toBe('en.old.example.com > https://new.example.com{uri}')
    expect(run('new.example.com').code).toBe(0)
    expect(leads()).toEqual([])
  })
})

it('the example is tracked by git, the real server.env never', () => {
  const cwd = new URL('../..', import.meta.url)
  if (!existsSync(new URL('../.git', cwd))) return // not a checkout
  const ignored = (f: string) => spawnSync('git', ['check-ignore', '-q', f], { cwd }).status === 0
  expect(ignored('deploy/server.env')).toBe(true)
  expect(ignored('deploy/server.env.example')).toBe(false)
  expect(execFileSync('git', ['ls-files', 'deploy/server.env'], { cwd, encoding: 'utf8' })).toBe('')
})
