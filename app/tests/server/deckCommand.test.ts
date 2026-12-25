// @vitest-environment node
// npm run deck (scripts/deck.mjs): what it builds and when, with a stand-in for Python that only writes down what it's asked.
import { spawn, spawnSync } from 'node:child_process'
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, it, vi } from 'vitest'

vi.setConfig({ testTimeout: 60_000 }) // many small programs

const PYTHON = `#!/bin/bash
case "$1 $2" in
  "-c "*) printf '%s\\n' "\${@:3}" | grep -q edge-tts && echo "wants edge-tts" >>"$ASKED"; echo 3.13; exit 0 ;;
esac
echo "$*" >>"$ASKED"
case "$*" in
  *--check* | *--release* | *unittest*) ;;
  build.py*) if grep -q wrong khmer/phrases/a.yaml; then echo "a.yaml: word not in lexicon"; exit 1; fi; for f in deck deck-woman; do echo '{"version":"v1"}' >"../app/content/$f.json"; done ;;
  build_en.py*) for f in deck-en art-en; do echo '{"version":"v1"}' >"../app/content/$f.json"; done; cat left-out 2>/dev/null || true ;;
  publish/export.py*) [ -z "$NO_CHROMIUM" ] || { rm -rf ../app/content/files; exit 3; }; mkdir -p ../app/content/files; echo '{"deck.json":"v1","art.json":"v1"}' >../app/content/files/made.json ;;
  publish/pages.py*) for f in khmer english; do mkdir -p "../app/content/pages/$f"; echo x >"../app/content/pages/$f/index.html"; done ;;
esac
`
const DRAWINGS = `import { appendFileSync, writeFileSync } from 'node:fs'
appendFileSync(process.env.ASKED, 'drawings\\n')
for (const f of ['art', 'art-woman']) writeFileSync('../app/content/' + f + '.json', '{"version":"v1"}')
`
const [KHMER, ENGLISH, FILES, PAGES] = ['build.py --no-sound', 'build_en.py --no-sound', 'publish/export.py', 'publish/pages.py']

function setup() {
  const root = mkdtempSync(path.join(tmpdir(), 'kd-deck-'))
  const file = (name: string) => path.join(root, name)
  const write = (name: string, text: string) => {
    mkdirSync(path.dirname(file(name)), { recursive: true })
    writeFileSync(file(name), text)
  }
  cpSync(new URL('../../../scripts', import.meta.url), file('scripts'), { recursive: true })
  mkdirSync(file('app/content'), { recursive: true })
  write('deck/.venv/bin/python', PYTHON)
  chmodSync(file('deck/.venv/bin/python'), 0o755)
  write('deck/art/build.mjs', DRAWINGS)
  write('deck/requirements.txt', '# why\nPyYAML==6.0.3\n')
  write('deck/requirements-sound.txt', '-r requirements.txt\nedge-tts==7.3.1\n')
  write('deck/khmer/phrases/a.yaml', 'a')
  write('deck/english/phrases/a.yaml', 'a')
  const run = (args: string[] = [], env: Record<string, string> = {}) => {
    write('asked', '')
    // From another folder on purpose.
    const r = spawnSync(process.execPath, [file('scripts/deck.mjs'), ...args], { cwd: tmpdir(), encoding: 'utf8', env: { ...process.env, ASKED: file('asked'), ...env } })
    return { code: r.status, said: r.stdout + r.stderr, asked: readFileSync(file('asked'), 'utf8').split('\n').filter(Boolean) }
  }
  return { run, write, file }
}

it('builds what changed, and whatever is made from that', () => {
  const { run, write, file } = setup()
  expect(run()).toMatchObject({ code: 0, asked: [KHMER, 'drawings', ENGLISH, PAGES] })
  expect(run()).toMatchObject({ code: 0, asked: [], said: expect.stringContaining('up to date') })
  utimesSync(file('deck/khmer/phrases/a.yaml'), new Date(), new Date()) // git does that
  expect(run().asked).toEqual([])
  write('deck/english/phrases/a.yaml', 'b')
  expect(run().asked).toEqual([ENGLISH, PAGES])
  write('deck/publish/pages.css', 'x')
  expect(run().asked).toEqual([PAGES])
  write('deck/art/cards.mjs', '')
  expect(run().asked).toEqual(['drawings', ENGLISH, PAGES])
  write('deck/khmer/phrases/b.yaml', 'b')
  expect(run().asked).toEqual([KHMER, 'drawings', ENGLISH, PAGES])
  rmSync(file('deck/khmer/phrases/b.yaml'))
  expect(run().asked).toHaveLength(4)
  write('app/content/deck.json', '{"from":"elsewhere"}')
  expect(run().asked).toHaveLength(4)
  // Nothing a build writes, and no text about the phrases, makes them out of date.
  for (const f of ['deck/out/x.txt', 'deck/audio/x.mp3', 'deck/khmer/STYLE.md', 'deck/tests/x.py', 'deck/khmer/ids/shipped.txt', 'deck/english/ids/shipped.txt']) write(f, 'x')
  expect(run().asked).toEqual([])
})

it('a mistake in a phrase is shown and stops it, also the next time', () => {
  const { run, write } = setup()
  write('deck/khmer/phrases/a.yaml', 'wrong')
  for (let i = 0; i < 2; i++) expect(run()).toMatchObject({ code: 1, asked: [KHMER], said: expect.stringContaining('a.yaml: word not in lexicon') })
})

it('waits for a build that is running, and not for one that was stopped halfway', async () => {
  const { run, write, file } = setup()
  write('deck/out/building', '999999999')
  expect(run()).toMatchObject({ code: 0, asked: [KHMER, 'drawings', ENGLISH, PAGES], said: expect.not.stringContaining('Waiting') })
  expect(existsSync(file('deck/out/building'))).toBe(false)
  const other = spawn('sleep', ['30'])
  write('deck/out/building', String(other.pid))
  const wait = spawn(process.execPath, [file('scripts/deck.mjs')], { env: { ...process.env, ASKED: file('asked') } })
  let said = ''
  wait.stdout.on('data', (d) => (said += d))
  await vi.waitFor(() => expect(said).toContain('Waiting'), 30_000)
  rmSync(file('deck/out/building'))
  other.kill()
  expect(await new Promise((done) => wait.on('exit', done))).toBe(0)
  expect(said).toContain('up to date')
})

it('names what it left out of the questions for Khmer speakers, whichever file that is in', () => {
  const { run, write } = setup()
  const problems = ['questions.yaml #1 (tea): no such phrase in any deck', 'ways.yaml tea: no such phrase in any deck', "situations.tsv line 3: no phrase has the context 'x'"]
  write('deck/left-out', `wrote app/content/questions.json: 3 left out:\n${problems.map((p) => `   ${p}\n`).join('')}`)
  const { said } = run()
  for (const p of problems) expect(said).toContain(p)
  expect(said).not.toContain('wrote app/content')
})

it('--sounds always builds everything, also the files to download; then nothing is out of date, so the sounds stay', () => {
  const { run, write, file } = setup()
  run()
  expect(run(['--sounds'])).toMatchObject({ code: 0, asked: ['wants edge-tts', 'build.py', 'drawings', 'build_en.py', FILES, PAGES] })
  expect(run().asked).toEqual([])
  // The page's style has nothing to do with them.
  write('deck/publish/pages.css', 'x')
  expect(run().asked).toEqual([PAGES])
  expect(existsSync(file('app/content/files/made.json'))).toBe(true)
  // New phrases without sounds: no files are better than old ones.
  write('deck/khmer/phrases/a.yaml', 'b')
  expect(run().asked).toEqual([KHMER, 'drawings', ENGLISH, PAGES])
  expect(existsSync(file('app/content/files'))).toBe(false)
})

it('a build that stops halfway leaves no books of older phrases behind', () => {
  const { run, write, file } = setup()
  run(['--sounds'])
  write('deck/khmer/phrases/a.yaml', 'wrong')
  expect(run(['--sounds']).code).toBe(1)
  expect(existsSync(file('app/content/files'))).toBe(false)
})

it('without Chromium everything but the files is built, and only a release asks for them', () => {
  const { run, write } = setup()
  expect(run(['--sounds'], { NO_CHROMIUM: '1' })).toMatchObject({ code: 0, asked: ['wants edge-tts', 'build.py', 'drawings', 'build_en.py', FILES, PAGES] })
  expect(run().asked).toEqual([])
  const look = ['--release', '--check']
  expect(run(look)).toMatchObject({ code: 1, said: expect.stringMatching(/missing in app\/content\/files.*npx playwright install chromium.*npm run deck -- --sounds/) })
  expect(run(['--release']).code).toBe(0)
  run(['--sounds'])
  expect(run(look)).toMatchObject({ code: 0, said: '' })
  write('app/content/art.json', '{"version":"v2"}')
  expect(run(look)).toMatchObject({ code: 1, said: expect.stringContaining('changed since the last build') })
})

it('--check and --release build nothing', () => {
  const { run } = setup()
  run(['--sounds'])
  expect(run(['--check'])).toMatchObject({ code: 0, asked: ['build.py --check', 'build_en.py --check', '-m unittest -q'] })
  expect(run(['--release'])).toMatchObject({ code: 0, asked: ['build.py --release'] })
  expect(run(['--release', '--check'])).toMatchObject({ code: 0, asked: ['build.py --release --check'] })
  expect(run([], { npm_config_release: 'true' }).asked).toEqual(['build.py --release']) // npm run deck --release
  expect(run(['--help'])).toMatchObject({ code: 0, asked: [], said: expect.stringContaining('--sounds') })
  expect(run(['--no-sound'])).toMatchObject({ code: 1, asked: [], said: expect.stringContaining('unknown option --no-sound') })
})

it('--release takes only decks that a finished build made from what is in deck/ now', () => {
  const { run, write, file } = setup()
  const refused = { code: 1, asked: [], said: expect.stringContaining("deck/ has changed since the last build, or that build didn't finish: run npm run deck -- --sounds") }
  const both = (is: object) => { for (const args of [['--release'], ['--release', '--check']]) expect(run(args)).toMatchObject(is) }
  both(refused) // never built
  run(['--sounds'])
  both({ code: 0 })
  // Neither the lists of live cards nor the web pages, which deploy.sh makes again.
  write('deck/khmer/ids/shipped.txt', 'a:say')
  write('app/content/pages/khmer/index.html', 'again')
  both({ code: 0 })
  write('deck/english/phrases/a.yaml', 'another text')
  both(refused)
  run(['--sounds'])
  both({ code: 0 })
  write('deck/english/phrases/a.yaml', 'and another')
  write('deck/art/build.mjs', 'process.exit(1)') // Say Khmer is new, Say English still the old one
  expect(run(['--sounds']).code).toBe(1)
  expect(existsSync(file('app/content/deck-en.json'))).toBe(true)
  both(refused)
})

it('a Python setup that was never finished starts over', () => {
  const { run, write, file } = setup()
  write('deck/.venv/bin/python', PYTHON.replace('case', 'case "$*" in "-m pip --version" | *PyYAML*) exit 1 ;; esac\ncase')) // stopped before pip came
  write('bin/python3', PYTHON) // makes nothing, so the old one is still there afterwards
  chmodSync(file('bin/python3'), 0o755)
  expect(run([], { PATH: `${file('bin')}:/usr/bin:/bin` }).asked.slice(0, 2)).toEqual(['-m venv --clear .venv', '-m pip install -q --disable-pip-version-check -r requirements.txt'])
})

it('without a Python it can use, one sentence says what to get', () => {
  const { run, write, file } = setup()
  rmSync(file('deck/.venv'), { recursive: true })
  expect(run([], { PATH: file('bin') })).toMatchObject({ code: 1, said: expect.stringMatching(/^The phrases are built with Python 3\.10 or newer, and there's none here: https\S+\n$/) })
  write('bin/python3', '#!/bin/sh\necho 3.9 old\nexit 1\n')
  chmodSync(file('bin/python3'), 0o755)
  expect(run([], { PATH: file('bin') }).said).toContain('this computer has 3.9: https')
})
