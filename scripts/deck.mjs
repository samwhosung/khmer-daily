// Everything the apps get from deck/, in the order it has to be made: Say Khmer (a man's and a woman's deck), the
// drawings, Say English (it borrows some of them), files to download, a web page for every theme. They land in
// app/content/. Python is set up by itself, in deck/.venv.
//
//   npm run deck                 builds what changed, without making sounds (npm start fetches those as you play them)
//   npm run deck -- --check      only checks the phrases and runs the build's tests; the app's files stay as they are
//   npm run deck -- --sounds     builds everything, makes the missing sounds, over the internet, and the files to download
//                                (books, tables, drawings; they need Chromium): before a release
//   npm run deck -- --release    builds nothing: lists the new cards of the decks just built as live, before a release
//                                (with --check it only says what is missing; app/deploy/deploy.sh asks that). It stops if
//                                deck/ has changed since that build
//
// A phrase without a drawing is no error: the app shows it without one (draw it: deck/art/KIT.md).
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const DECK = fileURLToPath(new URL('../deck/', import.meta.url))
const CONTENT = fileURLToPath(new URL('../app/content/', import.meta.url))
const FILES = path.join(CONTENT, 'files')
const NO_CHROMIUM = 3 // how publish/export.py says that it couldn't print the books; everything else is fine then
const BUILT = path.join(DECK, 'out/built.json') // what the last build of each step was made from
const PY = path.join(DECK, process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python')

/** Something is missing or wrong, in words for whoever ran the command. */
export class Stop extends Error {}

if (Number(process.versions.node.split('.')[0]) < 23) {
  console.error(`Node 24 or newer is needed, this is ${process.version}: https://nodejs.org`)
  process.exit(1)
}

function run(cmd, args, quiet = false) {
  // PYTHONUTF8: on Windows, Python would read the files in the computer's old local encoding.
  const r = spawnSync(cmd, args, { cwd: DECK, encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1' }, stdio: quiet ? 'pipe' : 'inherit', maxBuffer: 1 << 28 })
  return { ok: r.status === 0, code: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() }
}

// Says "3.13" for a Python that has these packages in these versions, "3.9 old" for one the build can't use.
const PROBE = `import sys
from importlib.metadata import version
print("%d.%d" % sys.version_info[:2], "old" if sys.version_info < (3, 10) else "")
sys.exit(sys.version_info < (3, 10) or any(version(n) != v for n, v in (a.split("==") for a in sys.argv[1:])))`

/** deck/.venv with the packages the build needs, made or brought up to date if necessary. Returns its Python. */
export function python({ sounds = false } = {}) {
  const wanted = (file) => readFileSync(path.join(DECK, file), 'utf8').match(/^[\w-]+==\S+$/gm)
  const packages = [...wanted('requirements.txt'), ...(sounds ? wanted('requirements-sound.txt') : [])]
  if (existsSync(PY) && run(PY, ['-c', PROBE, ...packages], true).ok) return PY
  // Without pip it was never finished: the setup was stopped, or Debian's python3-venv was missing.
  if (!existsSync(PY) || !run(PY, ['-c', PROBE], true).ok || !run(PY, ['-m', 'pip', '--version'], true).ok) {
    const tried = ['python3', 'python', 'py', 'python3.14', 'python3.13', 'python3.12', 'python3.11', 'python3.10'].map((name) => ({ name, ...run(name, ['-c', PROBE], true) }))
    const found = tried.find((t) => t.ok)
    const old = tried.find((t) => t.out.endsWith('old'))
    if (!found) throw new Stop(`The phrases are built with Python 3.10 or newer, and ${old ? `this computer has ${old.out.split(' ')[0]}` : "there's none here"}: https://www.python.org/downloads/`)
    console.log('Setting up Python for the phrases (once)…')
    const made = run(found.name, ['-m', 'venv', '--clear', '.venv'], true)
    if (!made.ok) throw new Stop(`${made.out}\n\nCouldn't set up Python in deck/.venv.${/ensurepip/.test(made.out) ? ' On Debian or Ubuntu: sudo apt install python3-venv' : ''}`)
  }
  const got = run(PY, ['-m', 'pip', 'install', '-q', '--disable-pip-version-check', '-r', sounds ? 'requirements-sound.txt' : 'requirements.txt'], true)
  if (!got.ok) throw new Stop(`${got.out}\n\nCouldn't install the Python packages for the phrases (above). They come over the internet.`)
  return PY
}

// `from`: which files of deck/ a step is made of. A step also runs when one before it did.
// The files to download come from exactly these decks or not at all: a build without sounds doesn't make them (nobody waits
// two minutes for the books while writing), but takes those of older decks away.
const STEPS = [
  { what: 'Say Khmer', makes: ['deck.json', 'deck-woman.json'], from: (f) => !/^(english|art|publish)\//.test(f), cmd: (sound) => [PY, ['build.py', ...sound]] },
  { what: 'the drawings', makes: ['art.json', 'art-woman.json'], from: (f) => f.startsWith('art/'), cmd: () => [process.execPath, ['art/build.mjs', '--partial']] },
  { what: 'Say English', makes: ['deck-en.json', 'art-en.json'], from: (f) => !f.startsWith('publish/'), cmd: (sound) => [PY, ['build_en.py', ...sound]] },
  { what: 'the files to download', makes: ['files/made.json'], only: 'sounds', from: () => true, cmd: () => [PY, ['publish/export.py']] },
  { what: 'the web pages', makes: ['pages/khmer/index.html', 'pages/english/index.html'], from: () => true, cmd: () => [PY, ['publish/pages.py']] },
]

/** Folders of deck/ that say nothing about the phrases: made by a build, or not part of one. */
export const NOT_SOURCES = new Set(['.venv', 'audio', 'out', 'recorded', 'recorded-staging', 'tests', 'tools', '__pycache__'])

/** The lists of live cards: --release adds to them after a build, and that doesn't make the build out of date. */
const LEDGER = /^shipped(-woman)?\.txt$/

function sources(dir = '') {
  return readdirSync(DECK + dir, { withFileTypes: true }).flatMap((f) =>
    NOT_SOURCES.has(f.name) || f.name.startsWith('.') || f.name.endsWith('.md') || LEDGER.test(f.name) ? [] : f.isDirectory() ? sources(`${dir}${f.name}/`) : [dir + f.name])
}

/** What the last build of each step was made from, and how to see what one would be made from now. By what is in the files,
 *  not by their dates: git changes those as it likes. */
function builds() {
  const files = sources().sort().map((f) => [f, createHash('sha1').update(readFileSync(DECK + f)).digest('hex')])
  const state = (s) => ({
    from: createHash('sha1').update(JSON.stringify(files.filter(([f]) => s.from(f)))).digest('hex'),
    made: s.makes.map((f) => (existsSync(CONTENT + f) ? statSync(CONTENT + f).mtimeMs : 0)),
  })
  let built = {}
  try {
    built = JSON.parse(readFileSync(BUILT, 'utf8'))
  } catch {
    // the first time
  }
  return { built, state, old: (s) => JSON.stringify(built[s.what]) !== JSON.stringify(state(s)) }
}

const named = new Set()

/** What a quiet build left out of the questions for Khmer speakers: it goes on without them, so it says which. Each once. */
function leftOut(out) {
  for (const line of out.split('\n').map((l) => l.trim())) {
    if (!/^(questions\.yaml|ways\.yaml|situations\.tsv)\b/.test(line) || named.has(line)) continue
    named.add(line)
    console.log(`  ${line}`)
  }
}

const LOCK = path.join(DECK, 'out/building') // the number of the program that is building
const alive = (pid) => {
  try {
    return process.kill(pid, 0)
  } catch (e) {
    return e.code === 'EPERM'
  }
}

/** One build at a time: npm start makes one whenever a file is saved, and two at once take each other's files away. */
function alone(what) {
  mkdirSync(path.dirname(LOCK), { recursive: true })
  for (let waiting = false; ; ) {
    try {
      writeFileSync(LOCK, String(process.pid), { flag: 'wx' })
      break
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
    }
    let pid
    try {
      pid = Number(readFileSync(LOCK, 'utf8'))
    } catch {
      continue // it has just finished
    }
    // Empty for a moment, while the other one writes its number.
    if (pid && !alive(pid)) rmSync(LOCK, { force: true }) // it was stopped halfway
    else {
      if (!waiting) console.log('Another build is running (npm start makes one when you save). Waiting for it…')
      waiting = true
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200)
    }
  }
  try {
    return what()
  } finally {
    rmSync(LOCK, { force: true })
  }
}

/**
 * Builds what is out of date, or with `sounds` everything. True when all of it is right in the end; a mistake in a
 * phrase is printed, and false.
 */
export const buildDecks = ({ sounds = false } = {}) => alone(() => buildAll(sounds))

function buildAll(sounds) {
  const { built, state, old } = builds()
  let stale = sounds, ready = false
  for (const s of STEPS) {
    if (s.only && !sounds) continue
    stale ||= old(s)
    if (!stale) continue
    if (!ready) python({ sounds })
    ready = true
    // Gone before the first new deck is there: not even a build that stops halfway leaves old books beside new phrases.
    if (s !== STEPS.at(-1)) rmSync(FILES, { recursive: true, force: true })
    const since = Date.now()
    if (sounds) console.log(`\n==> ${s.what}`)
    else process.stdout.write(`Building ${s.what}… `)
    const r = run(...s.cmd(sounds ? [] : ['--no-sound']), !sounds)
    if (!sounds) console.log(r.ok ? `${((Date.now() - since) / 1000).toFixed(1)} s` : `stopped:\n\n${r.out}\n`)
    if (!r.ok && !(s.only && r.code === NO_CHROMIUM)) return false
    if (!sounds) leftOut(r.out)
    built[s.what] = state(s)
    mkdirSync(path.dirname(BUILT), { recursive: true })
    writeFileSync(BUILT, JSON.stringify(built))
  }
  return true
}

/** Whether the files to download belong to the decks and drawings in app/content/. If not, says what to do. */
function filesFit() {
  const read = (f) => JSON.parse(readFileSync(CONTENT + f, 'utf8'))
  try {
    if (Object.entries(read('files/made.json')).every(([f, version]) => read(f).version === version)) return true
    console.log('app/content/files (books, tables, drawings) was made from other phrases or drawings than these: run npm run deck -- --sounds')
  } catch {
    console.log('The files to download (books, tables, drawings) are missing in app/content/files, and people have their addresses: '
      + 'run npx playwright install chromium (on Linux with --with-deps), once, then npm run deck -- --sounds')
  }
  return false
}

/** The build's own tests. */
export const testBuild = () => run(python(), ['-m', 'unittest', '-q']).ok

/** Runs `what` and ends the program: with 1 if it returns false, or with a sentence if something is missing. */
export function main(what) {
  try {
    process.exit(what() ? 0 : 1)
  } catch (e) {
    if (!(e instanceof Stop)) throw e
    console.error(e.message)
    process.exit(1)
  }
}

const help = () => {
  const lines = readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n')
  console.log(lines.slice(0, lines.findIndex((l) => !l.startsWith('//'))).map((l) => l.slice(3)).join('\n'))
  return true
}

function command(args) {
  const known = ['--check', '--sounds', '--release', '--help']
  const wrong = args.find((a) => !known.includes(a))
  if (wrong) throw new Stop(`deck: unknown option ${wrong} (there are ${known.join(', ')})`)
  // Without the -- in between, npm keeps an option to itself and only leaves it in the environment.
  const [check, sounds, release, asked] = known.map((k) => args.includes(k) || process.env[`npm_config_${k.slice(2)}`] === 'true')
  if (asked) return help()
  if (release) {
    // Not the web pages: deploy.sh makes them again itself, from these decks.
    if (STEPS.slice(0, -1).some(builds().old)) throw new Stop("deck/ has changed since the last build, or that build didn't finish: run npm run deck -- --sounds")
    const listed = run(python(), ['build.py', '--release', ...(check ? ['--check'] : [])]).ok
    return (!check || filesFit()) && listed
  }
  if (check) return ['build.py', 'build_en.py'].every((f) => run(python(), [f, '--check']).ok) && testBuild()
  if (!buildDecks({ sounds })) return false
  if (!sounds) console.log('The phrases and drawings are up to date.')
  return true
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main(() => command(process.argv.slice(2)))
