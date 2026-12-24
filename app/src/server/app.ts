import { Hono, type MiddlewareHandler } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import type { Config } from './config'
import type { Db } from './db'
import { freeDiskIn } from './disk'
import { type AppEnv, HttpError } from './http'
import { accountRoutes } from './routes/account'
import { adminRoutes } from './routes/admin'
import { authRoutes } from './routes/auth'
import { flagRoutes } from './routes/flags'
import { markRoutes } from './routes/marks'
import { countProblem, problemRoutes } from './routes/problems'
import { checkAdminRoutes, checkRoutes } from './routes/checks'
import { helpAdminRoutes, helpRoutes } from './routes/help'
import { CLIP_BODY_LIMIT, recordAdminRoutes, recordRoutes } from './routes/record'
import { statsRoutes } from './routes/stats'
import { syncRoutes } from './routes/sync'
import { buildCsp, csrfGuard, rateLimit, securityHeaders } from './security'
import { sessionMiddleware } from './sessions'
import { fileRoutes } from './files'
import { pageRoutes } from './pages'
import { contentRoutes, webApp } from './static'
import { type WebAuthnVerifier, simpleWebAuthn } from './webauthn'
import { adminLinkRoutes } from './adminLink'
import { healthRoutes } from './health'
import { cleanMessage } from '../shared/api'
import { courseForHost } from '../shared/content'

export interface AppDeps {
  db: Db
  config: Config
  webauthn: WebAuthnVerifier
  /** Bytes free where the database lives (disk.ts); tests stand in for a full disk. */
  freeDisk: () => number
}

const limitBody = (maxSize: number) =>
  bodyLimit({ maxSize, onError: (c) => c.json({ error: 'Request body too large' }, 413) })

/** Reading a request that stopped halfway. The server makes no connections of its own that could end like this. */
const hungUp = (err: Error) => (err as NodeJS.ErrnoException).code === 'ECONNRESET' || err.name === 'AbortError'

export function createApp({
  db,
  config,
  webauthn = simpleWebAuthn,
  freeDisk = freeDiskIn(config.dataDir),
}: Pick<AppDeps, 'db' | 'config'> & Partial<AppDeps>) {
  const deps: AppDeps = { db, config, webauthn, freeDisk }
  const web = config.webDir ? webApp(config.webDir, config.origin) : null
  const app = new Hono<AppEnv>()

  app.use(securityHeaders(buildCsp(web?.scriptHashes ?? []), config.origin.startsWith('https:')))

  app.get('/healthz', (c) => {
    db.prepare('SELECT 1').get()
    return c.text('ok')
  })

  app.route('/api', healthRoutes(deps))

  // Rate limits run first so rejected requests stay cheap. They count per address, and one address can be
  // a whole neighborhood (mobile carriers), using both apps: room for the evening of a popular post. What
  // a script must not do (guess codes, make accounts) has its own, tighter limits in routes/auth.ts.
  app.use('/api/auth/*', rateLimit(120))
  app.use('/api/flags', rateLimit(30), rateLimit(100, 86_400_000))
  app.use('/api/stats/daily', rateLimit(60))
  // Higher: a new person sends two or three, and a first that's refused is a person not counted.
  app.use('/api/stats/marks', rateLimit(120))
  app.use('/api/stats/problem', rateLimit(60))
  app.use('/api/admin-link/*', rateLimit(10))
  // Record mode: a quick recorder does ~10 clips a minute, plus re-records, playback and the page's GETs.
  // Checking phrases is a tap each, and many helpers share a mobile network's address. Each link has a cap of its own.
  const [recording, checking] = [rateLimit(120), rateLimit(1200)]
  app.use('/api/rec/*', (c, next) => (/^\/api\/rec\/[^/]+\/(checks?|pile|thanks)$/.test(c.req.path) ? checking : recording)(c, next))
  app.use('/api/help', rateLimit(120))
  const apiBody = limitBody(1024 * 1024)
  const syncBody = limitBody(5 * 1024 * 1024)
  const clipBody = limitBody(CLIP_BODY_LIMIT)
  const bodyLimits: MiddlewareHandler<AppEnv> = (c, next) =>
    (c.req.path === '/api/sync' ? syncBody : /^\/api\/rec\/[^/]+\/clip$/.test(c.req.path) ? clipBody : apiBody)(c, next)
  app.use('/api/*', csrfGuard(config.origins), bodyLimits, sessionMiddleware(db, config))

  app.route('/api/auth', authRoutes(deps))
  app.route('/api', accountRoutes(deps))
  app.route('/api', syncRoutes(deps))
  app.route('/api', flagRoutes(deps))
  app.route('/api', statsRoutes(deps))
  app.route('/api', markRoutes(deps))
  app.route('/api', problemRoutes(deps))
  app.route('/api', adminRoutes(deps))
  app.route('/api', recordRoutes(deps))
  app.route('/api', recordAdminRoutes(deps))
  app.route('/api', checkRoutes(deps))
  app.route('/api', checkAdminRoutes(deps))
  app.route('/api', helpRoutes(deps))
  app.route('/api', helpAdminRoutes(deps))
  app.route('/api', adminLinkRoutes(config))
  app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404))

  app.route('/content', contentRoutes(config.contentDir))
  app.route('/files', fileRoutes(config.contentDir, config.origin))
  app.route('/', pageRoutes(config.contentDir, config.webDir, config.origin))
  if (web) app.get('*', web.handler)

  app.notFound((c) => c.json({ error: 'Not found' }, 404))
  app.onError((err, c) => {
    if (err instanceof HttpError) return c.json({ error: err.message }, err.status)
    // The phone hung up while still sending (bad signal). It sends again; there's nothing wrong here.
    if (hungUp(err)) return c.json({ error: 'The connection dropped' }, 400)
    console.error(err)
    try {
      // Only the start of the path: a recorder's link has its secret in the rest.
      const route = c.req.path.split('/').slice(0, c.req.path.startsWith('/api/') ? 3 : 2).join('/')
      const course = courseForHost(new URL(c.req.url).hostname)
      countProblem(db, { course, kind: 'server', message: cleanMessage(`${c.req.method} ${route}: ${err.message}`), app: '', phone: '' })
    } catch {
      // The database may be what broke.
    }
    return c.json({ error: 'Something went wrong on the server' }, 500)
  })
  return app
}
