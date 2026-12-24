import { serve } from '@hono/node-server'
import { accessSync, constants, existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { createApp } from './app'
import { type Config, ConfigError, loadConfig } from './config'
import { DB_FILE, openDb } from './db'
import { housekeeping } from './housekeeping'
import { recordingStore } from './routes/record'

function fail(message: string): never {
  console.error(`khmer-daily: ${message}`)
  process.exit(1)
}

function checkDirs(config: Config) {
  try {
    mkdirSync(config.dataDir, { recursive: true })
    accessSync(config.dataDir, constants.W_OK)
  } catch {
    fail(`DATA_DIR ${config.dataDir} is not writable by uid ${process.getuid?.()}. Fix its owner or permissions.`)
  }
  if (config.webDir && !existsSync(path.join(config.webDir, 'index.html')))
    fail(`${config.webDir}/index.html not found. Build the client (npm run build) or set WEB_DIR.`)
  if (!existsSync(path.join(config.contentDir, 'deck.json')))
    console.warn(`khmer-daily: no deck at ${config.contentDir}/deck.json yet; /content/deck.json will 404 until it exists.`)
}

let config: Config
try {
  config = loadConfig(process.env)
} catch (err) {
  if (err instanceof ConfigError) fail(err.message)
  throw err
}
checkDirs(config)

/** Tidying can wait a day; a full disk or a busy database mustn't keep the app from starting. */
function keepHouse() {
  try {
    housekeeping(db)
  } catch (err) {
    console.error('housekeeping failed', err)
  }
  try {
    recordingStore(db, config.dataDir).finishTakingOut()
  } catch (err) {
    console.error('taking a voice out failed', err)
  }
}

const db = openDb(path.join(config.dataDir, DB_FILE))
keepHouse()
setInterval(keepHouse, 86_400_000).unref()
const app = createApp({ db, config })
const server = serve(
  {
    fetch: app.fetch,
    port: config.port,
    hostname: config.host,
    // Caddy keeps unused connections for 2 minutes. If Node hung up first (after 5 s by default), an answer
    // sent at that very moment would come back as an error.
    serverOptions: { keepAliveTimeout: 150_000 },
  },
  (info) => console.log(`khmer-daily: listening on ${info.address}:${info.port}, serving ${config.origin}`),
)

function shutdown() {
  server.close(() => {
    db.close()
    process.exit(0)
  })
  // A connection that was busy just now stays open for seconds after its answer (keep-alive): close it as
  // soon as it's idle, so a release is over in a moment.
  if ('closeIdleConnections' in server) setInterval(() => server.closeIdleConnections(), 50)
  setTimeout(() => process.exit(0), 5000).unref()
}
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
