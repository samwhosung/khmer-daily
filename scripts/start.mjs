// npm start: builds the phrases if they changed, then runs both apps on this computer. What you edit shows up by itself:
// a screen at once, a phrase or a drawing after a short build. WEB_PORT and PORT move it to other ports.
import { spawn } from 'node:child_process'
import { existsSync, readdirSync, watch } from 'node:fs'
import { connect } from 'node:net'
import { fileURLToPath } from 'node:url'
import { buildDecks, NOT_SOURCES, Stop } from './deck.mjs'

const at = (p) => fileURLToPath(new URL(p, import.meta.url))
const { WEB_PORT = '5173', PORT = '8787' } = process.env
// Passkeys and accounts work only at exactly this address, not at 127.0.0.1.
const site = `http://localhost:${WEB_PORT}`

let vite
try {
  vite = fileURLToPath(import.meta.resolve('vite/package.json').replace('package.json', 'bin/vite.js'))
} catch {
  // said below
}
if (!vite || !existsSync(vite)) {
  console.error('First, once: npm install')
  process.exit(1)
}

for (const [name, port] of Object.entries({ WEB_PORT, PORT })) {
  const taken = await new Promise((done) => {
    const socket = connect({ port: Number(port), host: 'localhost' }, () => (socket.destroy(), done(true)))
    socket.on('error', () => done(false))
  })
  if (!taken) continue
  console.error(`Something is already running on port ${port}, maybe another npm start. Stop it, or choose another port: ${name}=${Number(port) + 10} npm start`)
  process.exit(1)
}

try {
  if (!buildDecks()) process.exit(1)
} catch (e) {
  if (!(e instanceof Stop)) throw e
  console.error(e.message)
  process.exit(1)
}

const env = { ...process.env, RP_ID: 'localhost', ORIGIN: site, HOST: '127.0.0.1', WEB_PORT, PORT }
const kids = []
let stopping = false
function stop(code) {
  if (stopping) return
  stopping = true
  for (const kid of kids) kid.kill()
  process.exitCode = code
}
function start(...args) {
  const kid = spawn(process.execPath, args, { cwd: at('../app'), env, stdio: 'inherit' })
  kid.on('exit', (code) => stop(code ?? 0))
  kids.push(kid)
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop(0))

// The flag is for Node 23; newer ones don't mind it.
start('--watch', '--watch-preserve-output', '--experimental-sqlite', '--disable-warning=ExperimentalWarning', '--import', 'tsx', 'src/server/index.ts')
const answers = () => fetch(`http://127.0.0.1:${PORT}/healthz`).then((r) => r.ok, () => false)
while (!stopping && !(await answers())) await new Promise((r) => setTimeout(r, 200))
if (!stopping) {
  start(vite, '--strictPort')
  console.log(`\n  Khmer Daily     ${site}\n  English Daily   ${site.replace('//', '//en.')}   (not in Safari)\n`)

  // A phrase or a drawing changed: build, and the page reloads by itself (app/dev/content.ts). Folder by folder: all of
  // deck/ at once would be tens of thousands of sounds to keep an eye on.
  let timer, building, again
  function build() {
    if (building) return (again = true)
    building = spawn(process.execPath, [at('deck.mjs')], { stdio: 'inherit' })
    building.on('exit', (code) => {
      building = null
      if (stopping) return
      if (again) {
        again = false
        build()
      } else if (code) console.log('The app still has the phrases from before. Once you save the file again, they are built again.')
    })
  }
  const changed = (_, file) => {
    if (file && !/\.(yaml|tsv|txt|mjs|py|css|js)$/.test(file)) return
    clearTimeout(timer)
    timer = setTimeout(build, 300)
  }
  const watching = [watch(at('../deck'), changed)]
  for (const f of readdirSync(at('../deck'), { withFileTypes: true }))
    if (f.isDirectory() && !NOT_SOURCES.has(f.name)) watching.push(watch(at(`../deck/${f.name}`), { recursive: true }, changed))
  for (const kid of kids)
    kid.on('exit', () => {
      clearTimeout(timer)
      watching.forEach((w) => w.close())
      building?.kill()
    })
}
