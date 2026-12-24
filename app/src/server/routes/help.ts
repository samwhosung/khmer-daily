import { randomBytes } from 'node:crypto'
import { Hono } from 'hono'
import { z } from 'zod'
import { buildCheckItems, type CheckItem, type HelpPile, leftToCheck, mixed } from '../../shared/checkQueue'
import type { AdminHelpers, Asked, HelpInfo } from '../../shared/checks'
import type { Course } from '../../shared/content'
import type { AppDeps } from '../app'
import { askedFile, checkedFile, saidDifferently, settled } from '../checked'
import { deckTexts } from '../decks'
import { MIN_FREE_FOR_ACCOUNTS } from '../disk'
import { type AppEnv, HttpError, readJson, requireAdmin } from '../http'
import { addressLimit } from '../security'
import { answersOf, checkCounts } from './checks'
import { recorderOf, TOKEN_RE } from './record'

// /help (decisions/0022): anybody who speaks Khmer checks phrases, without an account or a name. Under the hood
// each of them gets a recorder's link that the server makes by itself (`open` in the table), so the phone's
// queue, the answers and /admin are those of the other helpers. Such a link can only check.

const DAY_MS = 86_400_000
/**
 * New links a day: from one address, and from everybody. Wide, because whole mobile networks share an address, a tap
 * on Start already takes one, and those nobody answered with are gone after a week (housekeeping.ts).
 */
export const LINKS_PER_ADDRESS = 300
export const LINKS_PER_DAY = 3000
/** Everybody gets the first so many texts that aren't settled: else a hundred people give a hundred lone answers. */
export const PILE = 60
const MAX_NAME = 40
export const COUNTED_EVERY_MS = 10_000
/** Yes, as men say it and as women do: whoever says the other one would call it wrong. Only for a friend who asks about it, and then it says whose it is. */
const WHO_SAYS_IT = new Map<string, CheckItem['learner']>([['yes-male', 'man'], ['yes-female', 'woman']])
/** How many helpers /admin lists. */
const LISTED = 30

function shuffle<T>(list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

export function helpRoutes({ db, config, freeDisk }: AppDeps) {
  const r = new Hono<AppEnv>()
  const perAddress = addressLimit(LINKS_PER_ADDRESS, DAY_MS)

  /**
   * A link of their own, kept in that browser. `token`: one it had that is gone from here (nobody had answered with
   * it for a week). It gets the same again, and with it come the answers the phone hadn't been able to send.
   */
  r.post('/help', async (c) => {
    const { token: had } = await readJson(c, z.object({ token: z.string().regex(TOKEN_RE).optional() }))
    perAddress.check(c)
    const now = Date.now()
    const { n } = db.prepare('SELECT COUNT(*) AS n FROM recorders WHERE open = 1 AND created_at > ?').get(now - DAY_MS) as { n: number }
    if (n >= LINKS_PER_DAY || freeDisk() < MIN_FREE_FOR_ACCOUNTS) throw new HttpError(429, 'Too many new helpers today. Please come back tomorrow.')
    const gone = had && !db.prepare('SELECT 1 FROM recorders WHERE token = ?').get(had)
    const token = gone ? had : randomBytes(24).toString('base64url')
    // The table wants a voice. Nobody hears this one: an open link can't record.
    db.prepare(`INSERT INTO recorders (id, token, name, voice, open, created_at) VALUES (?, ?, '', 'f', 1, ?)`).run(randomBytes(6).toString('hex'), token, now)
    perAddress.count(c)
    c.header('Cache-Control', 'no-store')
    return c.json({ token })
  })

  // Everything there is to check, kept until a deck or the questions change: they are the same objects until then.
  // Of our questions those with other ways to choose from: they need no knowledge of us, and no English.
  const built = new Map<Course, { decks: unknown[]; asked: Asked; items: CheckItem[] }>()
  async function itemsOf(course: Course): Promise<CheckItem[]> {
    const decks = await deckTexts(config.contentDir, course)
    if (!decks.length) return []
    const asked = await askedFile(config.contentDir)
    const hit = built.get(course)
    if (hit && hit.asked === asked && hit.decks.length === decks.length && hit.decks.every((d, i) => d === decks[i])) return hit.items
    const items = buildCheckItems(course, decks, asked.questions.filter((q) => q.or?.length), false, asked.ways, asked.when).map((i) => (WHO_SAYS_IT.has(i.noteId) ? { ...i, learner: WHO_SAYS_IT.get(i.noteId), heard: false } : i))
    built.set(course, { decks, asked, items })
    return items
  }

  /** What the page shows. Whoever opens it is about to tap Start: the texts get ready meanwhile. */
  r.get('/help', async (c) => {
    itemsOf('km').catch((err: unknown) => console.error('help', err))
    const { counts, thanks } = await checkedFile(config.contentDir)
    return c.json({ counts, thanks } satisfies HelpInfo)
  })

  /** Every answer there is gets counted for this: once in a while is enough for a crowd (their own are read apart). */
  let lately: { at: number; settled: ReturnType<typeof settled> } | undefined
  const settledLately = () => {
    if (!lately || Math.abs(Date.now() - lately.at) >= COUNTED_EVERY_MS) lately = { at: Date.now(), settled: settled(db, config.contentDir, false) }
    return lately.settled
  }

  /** The next texts: `course`, and with `p` that phrase first (a friend asks about it), whatever others have said. */
  r.get('/rec/:token/pile', async (c) => {
    const rec = recorderOf(db, c, { open: true })
    const course: Course = c.req.query('course') === 'en' ? 'en' : 'km'
    const p = c.req.query('p')
    const items = await itemsOf(course)
    const { checked } = await (rec.open ? settledLately() : settled(db, config.contentDir, true))
    const mine = answersOf(db, rec.id)
    const said = rec.open ? {} : saidDifferently(db, checked) // only somebody we know is told what others say
    // Theirs even if it is settled, or answered already; what others say about it stands with it, as with any other.
    const asked = p ? leftToCheck(items.filter((i) => i.noteId === p), { mine: {}, checked: [], said }) : []
    const next = mixed(leftToCheck(items.filter((i) => !WHO_SAYS_IT.has(i.noteId)), { mine, checked: [...checked], said }), PILE, shuffle)
    const body: HelpPile = { items: [...asked, ...next.filter((i) => i.noteId !== p)], mine }
    return c.json(body)
  })

  /** The name for the thank-you list, if they want to be on it. Empty takes it back. */
  r.post('/rec/:token/thanks', async (c) => {
    const rec = recorderOf(db, c, { open: true })
    const { name } = await readJson(c, z.object({ name: z.string().max(MAX_NAME).transform((s) => s.replace(/\s+/g, ' ').trim()) }))
    db.prepare('UPDATE recorders SET thanks = ? WHERE id = ?').run(name || null, rec.id)
    return c.json({ ok: true as const })
  })

  return r
}

/** Who checks on /help, for /admin. Switching one off is /admin/recorders/:id/revoke. */
export function helpAdminRoutes({ db, config }: AppDeps) {
  const r = new Hono<AppEnv>()

  r.get('/admin/helpers', (c) => {
    requireAdmin(c, config)
    const { people, answers } = db
      .prepare('SELECT COUNT(DISTINCT r.id) AS people, COUNT(*) AS answers FROM checks k JOIN recorders r ON r.id = k.recorder_id WHERE r.open = 1 AND r.revoked_at IS NULL')
      .get() as { people: number; answers: number }
    const rows = db
      .prepare(
        `SELECT r.id, r.thanks FROM recorders r JOIN checks k ON k.recorder_id = r.id
         WHERE r.open = 1 AND r.revoked_at IS NULL GROUP BY r.id ORDER BY COUNT(*) DESC, MAX(k.updated_at) DESC LIMIT ${LISTED}`,
      )
      .all() as { id: string; thanks: string | null }[]
    c.header('Cache-Control', 'no-store')
    return c.json({ people, answers, list: rows.map((x) => ({ ...x, checks: checkCounts(db, x.id) })) } satisfies AdminHelpers)
  })

  /** Somebody we have talked to by now: their answers count like those of the helpers we know, and the link can record too. */
  r.post('/admin/helpers/:id/trust', async (c) => {
    requireAdmin(c, config)
    const { name, voice } = await readJson(c, z.object({ name: z.string().trim().min(1).max(60), voice: z.enum(['f', 'm']) }))
    const res = db.prepare('UPDATE recorders SET open = 0, name = ?, voice = ? WHERE id = ? AND open = 1').run(name, voice, c.req.param('id'))
    if (!res.changes) throw new HttpError(404, 'Not found')
    return c.json({ ok: true as const })
  })

  return r
}
