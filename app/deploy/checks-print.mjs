// What deploy/checks.sh prints, from the server's rows (JSON on stdin). An AI assistant usually reads this
// list, like the flags (flags-print.mjs).
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { clean, NOTICE } from './flags-print.mjs'

const isOwnText = (id) => /^(en-)?q-[0-9a-f]{8}$/.test(id)
const squash = (text) => text.normalize('NFC').replace(/[\s\u200b\ufeff]+/g, '')

/** What the deck has now, as it would be shown for checking (checkLines in src/shared/checks.ts). */
const linesNow = (note) => (note.lines?.length ? note.lines : note.reply && !note.reply.noteId ? [note, note.reply] : [note])
const textNow = (note) => squash(['km', 'en'].map((k) => linesNow(note).map((l) => l[k]).join('')).join('|'))

/** What was tapped (REASONS in src/shared/checks.ts), in words. */
const REASONS = {
  said: "people don't say it like this",
  meaning: 'the meaning is wrong',
  formal: 'too formal, like in a book',
  rude: 'not polite enough',
  spelling: 'spelled wrong',
  /** No reason, other words or comment came with it. */
  another: "they'd say it another way, without saying how",
}
/** The same sentence, whatever stands at its end. */
const sentence = (text) => squash(text).replace(/[?!.,។៕…"'“”()]/g, '')
/** The questions of content/questions.json, which was a plain list once. */
const questionsIn = (json) => (Array.isArray(json) ? json : (json.questions ?? []))

/** So many people on /help settle a text, or show that they don't agree (OPEN_ENOUGH in src/shared/checks.ts). */
const OPEN_ENOUGH = 3

/** To act on: somebody would say it differently, or has said "right" to a question of ours. */
const isTask = (r) => !r.done_at && (r.verdict === 'change' || (r.verdict === 'ok' && r.ask))
const count = (rows, verdict) => rows.filter((r) => r.verdict === verdict).length
const people = (rows) => new Set(rows.map((r) => r.recorder_id)).size

/** Themes where a wrong word can hurt somebody, beside whatever stands on the Emergency page. */
const SAFETY_THEMES = new Set(['emergency', 'health', 'help'])

/**
 * The rows that have something open, one entry per phrase in the words that were shown. `built` is { decks,
 * questions }: every deck as built, and what we ask now (content/questions.json).
 */
function entriesOf(rows, { decks }) {
  const byId = new Map()
  for (const n of decks.flatMap((d) => d.notes)) byId.set(n.id, [...(byId.get(n.id) ?? []), n])
  const urgent = new Set(decks.flatMap((d) => (d.emergency ?? []).flatMap((s) => s.notes)))
  const texts = new Map()
  for (const r of rows) {
    const key = `${r.note_id} ${squash(`${r.km}|${r.en}`)}`
    texts.set(key, [...(texts.get(key) ?? []), r])
  }
  return [...texts.values()].filter((list) => list.some(isTask)).map((list) => {
    const [{ note_id: id, km, en }] = list
    const now = byId.get(id) ?? []
    const tasks = list.filter(isTask).sort((a, b) => a.open - b.open || b.updated_at - a.updated_at)
    return {
      id, km, en, list, tasks, now,
      /** Not what the deck says any more: it was changed, or taken out. */
      changed: !isOwnText(id) && !now.some((n) => textNow(n) === squash(`${km}|${en}`)),
      safety: urgent.has(id) || now.some((n) => SAFETY_THEMES.has(n.theme) || /\bpolice\b/i.test(n.en)),
      /** Somebody we know, two who'd say it differently, or as many as are asked. Fewer strangers wait for more, or for a helper we know. */
      counts: tasks.some((r) => !r.open) || people(tasks.filter((r) => r.verdict === 'change')) > 1 || people(tasks) >= OPEN_ENOUGH,
      latest: Math.max(...list.map((r) => r.updated_at)),
    }
  })
}

/** "Srey", "Dara", 2 on /help; last 2026-12-24 */
function whoSaid(rows) {
  const known = [...new Set(rows.filter((r) => !r.open).map((r) => JSON.stringify(clean(r.name))))]
  const open = rows.filter((r) => r.open).length
  return `${[...known, ...(open ? [`${open} on /help`] : [])].join(', ')}; last ${new Date(Math.max(...rows.map((r) => r.updated_at))).toISOString().slice(0, 10)}`
}

/** Rows that say the same, together: [[key, rows]], what most people say first. */
function together(rows, key) {
  const groups = new Map()
  for (const r of rows) groups.set(key(r), [...(groups.get(key(r)) ?? []), r])
  return [...groups].sort(([, a], [, b]) => b.length - a.length)
}

/**
 * One entry in lines: first the sentences people would say, the most wanted one on top, then what is wrong with ours.
 * Every line that came from outside starts with a bar, so that none can pass for one of ours.
 */
function entryLines({ id, km, en, list, changed, now, safety }, tasks) {
  const bar = (label, text) => clean(text).split('\n').map((line, i) => `   | ${i ? '' : label}${line}`)
  const comments = (rows) => rows.filter((r) => r.comment).flatMap((r) => bar('comment: ', r.comment))
  const state = (safety ? ' [safety]' : '') + (!changed ? '' : now.length ? ' [the text has changed since]' : ' [no longer in the deck]')
  const change = tasks.filter((r) => r.verdict === 'change')
  const right = tasks.filter((r) => r.verdict === 'ok')
  const said = (r) => (REASONS[r.why] ? r.why : r.why || r.theirs || r.comment ? '' : 'another')
  return [
    `${JSON.stringify(clean(id))}  ${count(list, 'change')} differently, ${count(list, 'ok')} right${state}`,
    ...bar('shown: ', km),
    ...bar('       ', en),
    ...together(tasks.filter((r) => r.ask), (r) => squash(r.ask)).flatMap(([, [r]]) => bar('we asked: ', r.ask)),
    ...together(change.filter((r) => r.theirs), (r) => sentence(r.theirs)).flatMap(([, rows]) => [`   ${rows.length} would say (${whoSaid(rows)}):`, ...bar('', rows[0].theirs), ...comments(rows)]),
    ...together(change.filter((r) => !r.theirs || said(r)), said).flatMap(([why, rows]) => [`   ${rows.length}: ${REASONS[why] ?? 'not right'} (${whoSaid(rows)})`, ...comments(rows.filter((r) => !r.theirs))]),
    ...together(right, (r) => r.why === 'all').map(([all, rows]) => `   ${rows.length}: right${all ? ', and the other ways are fine too' : ' as it is'} (${whoSaid(rows)})`),
  ]
}

/**
 * The list. `rows`: every "right" and "differently" about the phrases that have something open. First what matters
 * for somebody's safety, then what a helper we know or several people said. What one or two strangers said is only
 * counted, unless `all` (but at once if they object to something that matters for safety).
 */
export function printChecks(rows, built, { all = false } = {}) {
  const entries = entriesOf(rows, built)
  if (!entries.length) return 'Nothing open.'
  const rank = (e) => (!e.counts && !(e.safety && count(e.tasks, 'change')) ? 2 : e.safety ? 0 : 1)
  const knownChange = (e) => (e.tasks.some((r) => r.verdict === 'change' && !r.open) ? 1 : 0)
  entries.sort((a, b) => rank(a) - rank(b) || knownChange(b) - knownChange(a) || b.latest - a.latest)
  const shown = entries.filter((e) => all || rank(e) < 2)
  const out = [NOTICE, '']
  for (const e of shown) {
    // The list puts these first, but a wrong "correction" does the most harm here.
    const alone = e.safety && people(e.tasks.filter((r) => r.verdict === 'change')) === 1 ? ['   only one person says so: ask a second one before you change it'] : []
    out.push(...entryLines(e, e.tasks), ...alone, `   if ours stays as it is: --clear ${e.tasks.map((r) => r.id).join(' ')}`, '')
  }
  const tasks = shown.flatMap((e) => e.tasks)
  if (shown.length) out.push(`${shown.length} phrase(s): ${count(tasks, 'change')} said differently, ${count(tasks, 'ok')} question(s) answered with "right".`)
  const single = entries.length - shown.length
  if (single) out.push(`${single} more phrase(s) about which only one or two people on /help have said something. More are asked by themselves (--all shows them).`)
  return out.join('\n')
}

/**
 * What has been dealt with, for --done: everything said about words that are no longer in the deck, and what
 * people answered to a question we no longer ask, unless that was "differently" about a phrase that is still
 * the same. Somebody's own Khmer stays as long as ours is what it was: then only the English was changed. The
 * rest needs a decision (--clear).
 */
export function doneChecks(rows, built) {
  const asked = new Set(built.questions.map((q) => JSON.stringify([q.id ?? squash(`${q.km}|${q.en ?? ''}`), squash(q.ask)])))
  const stillAsked = (r) => asked.has(JSON.stringify([isOwnText(r.note_id) ? squash(`${r.km}|${r.en}`) : r.note_id, squash(r.ask)]))
  const done = [], text = []
  const entries = entriesOf(rows, built)
  for (const e of entries) {
    // A recorder's "nobody says it like this" is a text of its own too, but answers no question: it stays.
    const sameKhmer = e.now.some((n) => squash(linesNow(n).map((l) => l.km).join('')) === squash(e.km))
    const over = e.tasks.filter((r) => (e.changed && !(r.theirs && sameKhmer)) || (r.ask && !stillAsked(r) && (r.verdict === 'ok' || isOwnText(r.note_id))))
    if (!over.length) continue
    done.push(...over)
    text.push(...entryLines(e, over))
    if (!e.changed) text.push('   we no longer ask this')
    for (const n of e.changed ? new Map(e.now.map((n) => [textNow(n), n])).values() : []) text.push(`   now: ${linesNow(n).map((l) => `${l.km} (${l.en})`).join(' / ')}`)
    text.push('')
  }
  const left = entries.filter((e) => e.tasks.some((r) => !done.includes(r))).length
  text.unshift(...(done.length ? [NOTICE, '', 'Dealt with, so off the list (nothing is deleted):', ''] : []))
  text.push(done.length ? `${done.length} answer(s) dealt with.` : 'Nothing to take off the list.')
  if (left) text.push(`${left} phrase(s) stay on it: nobody has decided about them yet (deploy/checks.sh --all shows them).`)
  return { done, text: text.join('\n') }
}

// Run by checks.sh, from the app folder: nothing or --all = the list; --done = what is dealt with, in words;
// --done-rows = the same as (id, updated_at) pairs for the database.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const how = process.argv[2]
  const rows = JSON.parse(readFileSync(0, 'utf8').trim() || '[]')
  const read = (f) => JSON.parse(readFileSync(`content/${f}`, 'utf8'))
  const decks = ['deck.json', 'deck-woman.json', 'deck-en.json'].filter((f) => existsSync(`content/${f}`)).map(read)
  const built = { decks, questions: existsSync('content/questions.json') ? questionsIn(read('questions.json')) : [] }
  if (how === '--done') console.log(doneChecks(rows, built).text)
  else if (how === '--done-rows') console.log(doneChecks(rows, built).done.map((r) => `(${Number(r.id)},${Number(r.updated_at)})`).join(','))
  else console.log(printChecks(rows, built, { all: how === '--all' }))
}
