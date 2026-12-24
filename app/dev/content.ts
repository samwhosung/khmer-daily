// Development only (npm start). Nothing in here is part of the built app or of the server.
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, linkSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url))
const DECK = at('../../deck')
/** Every sound this computer has, by what it says; the build looks here before it makes one. */
const CACHE = path.join(DECK, 'audio')
/** Where the server finds the sounds of the decks. */
const SERVED = at('../content/audio')
/** The public site: `homepage` in the package.json of the repository. */
const SITE = (JSON.parse(readFileSync(at('../../package.json'), 'utf8')) as { homepage: string }).homepage
const NAME = /^(kd|rec)-[0-9a-f]{12}\.mp3$/

/** Says why there's no sound, each thing once: the app asks for many sounds ahead of time. */
const told = new Set<string>()
function tell(why: string) {
  if (!told.has(why)) console.warn(why)
  told.add(why)
}

/** A sound the site doesn't have, because its phrase is new here: made if edge-tts is installed (deck/builder/audio.py). */
function make(name: string): Promise<void> {
  const python = path.join(DECK, process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python')
  return new Promise((done) => {
    let said = ''
    const p = spawn(python, ['-m', 'builder.audio', name], { cwd: DECK, env: { ...process.env, PYTHONUTF8: '1' }, stdio: ['ignore', 'pipe', 'inherit'] })
    p.stdout.on('data', (d) => (said += d))
    p.on('error', (e) => (tell(String(e)), done()))
    p.on('exit', (code) => {
      if (code) tell(said.trim())
      done()
    })
  })
}

/**
 * The sounds aren't in the repository: they're computer voices of an online service, not ours to license
 * (docs/using-the-phrases.md). The public site plays them, and this fetches each one from there the first time it's
 * needed, so that whoever works on the app hears it. A name is made from what is said, so a file never goes stale.
 */
async function get(name: string): Promise<void> {
  const file = path.join(CACHE, name)
  mkdirSync(CACHE, { recursive: true })
  mkdirSync(SERVED, { recursive: true })
  if (!existsSync(file)) {
    try {
      const res = await fetch(`${SITE}/content/audio/${name}`, { signal: AbortSignal.timeout(10_000) })
      if (res.ok) {
        writeFileSync(`${file}.part`, Buffer.from(await res.arrayBuffer()))
        renameSync(`${file}.part`, file)
      } else if (res.status === 404) await make(name)
      else tell(`No sound for now: ${SITE} answered ${res.status}`)
    } catch {
      tell(`No sound: ${SITE} can't be reached. The rest works without it.`)
    }
  }
  if (!existsSync(file)) return
  try {
    linkSync(file, path.join(SERVED, name))
  } catch {
    copyFileSync(file, path.join(SERVED, name)) // another disk
  }
}

/** Fetches a sound the first time it's played, and reloads the page when the phrases were built again. */
export function devContent(): Plugin {
  const busy = new Map<string, Promise<void>>()
  return {
    name: 'dev-content',
    apply: 'serve',
    // Tens of thousands of sounds, and the test data: nothing there needs an eye on it.
    config: () => ({ server: { watch: { ignored: ['**/app/content/audio/**', '**/app/data/**'] } } }),
    configureServer(server) {
      const built = at('../content')
      server.watcher.add(built + '/deck.json')
      let timer: ReturnType<typeof setTimeout>
      server.watcher.on('all', (_, file) => {
        if (path.dirname(file) !== built || !file.endsWith('.json')) return
        clearTimeout(timer)
        timer = setTimeout(() => server.ws.send({ type: 'full-reload' }), 300)
      })
      server.middlewares.use('/content/audio', async (req, _res, next) => {
        const name = (req.url ?? '').slice(1).replace(/\?.*/, '')
        if (NAME.test(name) && !existsSync(path.join(SERVED, name))) {
          if (!busy.has(name)) busy.set(name, get(name).finally(() => busy.delete(name)))
          await busy.get(name)
        }
        next()
      })
    },
  }
}
