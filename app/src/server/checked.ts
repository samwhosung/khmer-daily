import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { askAgain, type Asked, checkKey, type HelpInfo, readAsked, showable, type Tally, textHash, type Verdict } from '../shared/checks'
import type { Db } from './db'

// What is settled about the decks' texts, and by whom (decisions/0022): the answers here in the database, and
// deck/checked.tsv, which comes along with the content as checked.json (deck/tools/checked.py).

type Checked = HelpInfo & { texts: string[] }
const NOTHING: Checked = { counts: {}, thanks: [], texts: [] }

const cache = new Map<string, { mtimeMs: number; data: Promise<unknown> }>()

/** A small file of the content folder, read again when it has changed. `nothing` before the first build that writes it. */
async function built<T>(contentDir: string, name: string, nothing: T, read: (json: unknown) => T): Promise<T> {
  const file = path.join(contentDir, name)
  const s = await stat(file).catch(() => null)
  if (!s) return nothing
  const hit = cache.get(file)
  if (hit?.mtimeMs === s.mtimeMs) return hit.data as Promise<T>
  const data = readFile(file, 'utf8')
    .then((json) => read(JSON.parse(json)))
    .catch((err) => {
      console.error(name, err)
      return nothing
    })
  cache.set(file, { mtimeMs: s.mtimeMs, data })
  return data
}

export const checkedFile = (contentDir: string) => built(contentDir, 'checked.json', NOTHING, (json) => ({ ...NOTHING, ...(json as Partial<Checked>) }))

const NOTHING_ASKED: Asked = { questions: [], ways: {}, when: {} }
/** Our questions and the other ways to say things. The same object until the file changes. */
export const askedFile = (contentDir: string) => built(contentDir, 'questions.json', NOTHING_ASKED, readAsked)

/** Whose answers count: everybody's we know, also after their link was stopped, but not those of an open link that was switched off. */
const COUNTS = `k.verdict <> 'unsure' AND NOT (r.open = 1 AND r.revoked_at IS NOT NULL)`

/** The answers about every text, by checkKey. */
export function tallies(db: Db): Map<string, Tally> {
  const out = new Map<string, Tally>()
  const of = (key: string) => {
    let t = out.get(key)
    if (!t) out.set(key, (t = { known: { ok: 0, change: 0 }, open: { ok: 0, change: 0 } }))
    return t
  }
  // An answer to a question counts for its phrase too. Helpers we know may have answered both: one voice, the later one.
  const known = db
    .prepare(
      `SELECT k.recorder_id, k.note_id, k.hash, k.verdict, CASE WHEN k.ask IS NOT NULL THEN k.km END AS km, k.en
       FROM checks k JOIN recorders r ON r.id = k.recorder_id WHERE r.open = 0 AND ${COUNTS} ORDER BY k.updated_at`,
    )
    .all() as { recorder_id: string; note_id: string; hash: string; verdict: Exclude<Verdict, 'unsure'>; km: string | null; en: string }[]
  const votes = new Map<string, Map<string, 'ok' | 'change'>>()
  const vote = (key: string, who: string, verdict: 'ok' | 'change') => votes.set(key, (votes.get(key) ?? new Map<string, 'ok' | 'change'>()).set(who, verdict))
  for (const k of known) {
    vote(checkKey(k.note_id, k.hash), k.recorder_id, k.verdict)
    if (k.km !== null) vote(checkKey(k.note_id, textHash(k.km, k.en)), k.recorder_id, k.verdict)
  }
  for (const [key, who] of votes) for (const verdict of who.values()) of(key).known[verdict]++
  // A stranger's "differently" that has been dealt with stands in nobody's way. A helper's we know still counts.
  // Counted by the database: there can be many. (Who answered the question and, on another day, the phrase is two here;
  // what may be claimed is counted by person, in deck/tools/checked.py.)
  const open = db
    .prepare(
      `SELECT k.note_id, k.hash, k.verdict, COUNT(*) AS n, CASE WHEN k.ask IS NOT NULL THEN k.km END AS km, k.en FROM checks k JOIN recorders r ON r.id = k.recorder_id
       WHERE r.open = 1 AND ${COUNTS} AND NOT (k.verdict = 'change' AND k.done_at IS NOT NULL) GROUP BY k.note_id, k.hash, k.verdict`,
    )
    .all() as { note_id: string; hash: string; verdict: 'ok' | 'change'; n: number; km: string | null; en: string }[]
  for (const o of open) {
    of(checkKey(o.note_id, o.hash)).open[o.verdict] += o.n
    if (o.km !== null) of(checkKey(o.note_id, textHash(o.km, o.en))).open[o.verdict] += o.n
  }
  return out
}

/** The texts nobody of this kind has to be asked about any more. */
export async function settled(db: Db, contentDir: string, askKnown: boolean): Promise<{ checked: Set<string>; tallies: Map<string, Tally> }> {
  const all = tallies(db)
  const checked = new Set((await checkedFile(contentDir)).texts)
  for (const [key, t] of all) if (!askAgain(t, askKnown)) checked.add(key)
  return { checked, tallies: all }
}

/** By checkKey: how others would say the texts that aren't settled. */
export function saidDifferently(db: Db, checked: ReadonlySet<string>): Record<string, string[]> {
  const rows = db
    .prepare(
      `SELECT k.note_id, k.hash, k.km, k.en, k.ask IS NOT NULL AS asked, k.theirs, r.open FROM checks k JOIN recorders r ON r.id = k.recorder_id
       WHERE k.verdict = 'change' AND ${COUNTS} AND NOT (r.open = 1 AND k.done_at IS NOT NULL) ORDER BY r.open, k.updated_at DESC`,
    )
    .all() as { note_id: string; hash: string; km: string; en: string; asked: number; theirs: string | null; open: number }[]
  const said: Record<string, string[]> = {}
  for (const r of rows) {
    const hashes = r.asked ? [r.hash, textHash(r.km, r.en)] : [r.hash]
    for (const key of hashes.map((h) => checkKey(r.note_id, h))) {
      if (checked.has(key)) continue
      const list = (said[key] ??= [])
      if (r.theirs && list.length < 3 && !list.includes(r.theirs) && (!r.open || showable(r.theirs))) list.push(r.theirs)
    }
  }
  return said
}
