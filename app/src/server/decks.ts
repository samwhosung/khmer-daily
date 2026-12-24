import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import type { CheckDeck, CheckNote } from '../shared/checkQueue'
import type { CheckLine } from '../shared/checks'
import { type Course, DECK_FILES, type Deck, deckCards, deckFile } from '../shared/content'

// Each course's deck as the server has it (content/deck*.json, ~1.5 MB), parsed again only when
// its file changes, and once however many ask meanwhile (parsing holds everybody else up).

export interface DeckInfo {
  version: string | null
  generatedAt: string | null
  noteIds: Set<string>
  /** Every card the deck has (listen, say and practice cards), as the app builds them. */
  cardIds: Set<string>
  /** What is asked about its phrases on /help. */
  texts: CheckDeck
}

const cache = new Map<string, { mtimeMs: number; info: Promise<DeckInfo> }>()

/** Every deck there is, for /admin. */
export async function allDecks(contentDir: string) {
  return (await infos(contentDir)).map(({ file, info }) => ({ file, version: info.version, notes: info.noteIds.size, generatedAt: info.generatedAt }))
}

/** The decks that are there. One after another: each takes tens of MB while it's parsed. */
async function infos(contentDir: string) {
  const all: { file: string; info: DeckInfo }[] = []
  for (const file of DECK_FILES) {
    const info = await fileInfo(path.join(contentDir, file))
    if (info) all.push({ file, info })
  }
  return all
}

async function fileInfo(file: string): Promise<DeckInfo | null> {
  const s = await stat(file).catch(() => null)
  if (!s) return null
  const hit = cache.get(file)
  if (hit?.mtimeMs === s.mtimeMs) return hit.info
  const info = parse(file)
  const mine = { mtimeMs: s.mtimeMs, info }
  cache.set(file, mine)
  info.catch(() => {
    if (cache.get(file) === mine) cache.delete(file)
  })
  return info
}

async function parse(file: string): Promise<DeckInfo> {
  const d = JSON.parse(await readFile(file, 'utf8')) as Partial<Deck>
  const notes = d.notes ?? []
  const line = ({ km, en, audio, who }: CheckLine): CheckLine => ({ km, en, audio, ...(who && { who }) })
  const text = (n: CheckNote): CheckNote => ({
    ...line(n),
    id: n.id,
    pos: n.pos,
    theme: n.theme,
    dir: n.dir,
    ctx: n.ctx,
    audio: n.audio,
    ...(n.topic && { topic: n.topic }),
    ...(n.adult && { adult: n.adult }),
    ...(n.reply && { reply: { ...line(n.reply), noteId: n.reply.noteId } }),
    ...(n.lines && { lines: n.lines.map(line) }),
  })
  return {
    version: d.version ?? null,
    generatedAt: d.generatedAt ?? null,
    noteIds: new Set(notes.map((n) => n.id)),
    // A note without a dir (a malformed deck) simply has no cards here.
    cardIds: new Set(deckCards({ ...d, sayDelay: d.sayDelay ?? 0, notes: notes.map((n) => ({ ...n, dir: typeof n.dir === "string" ? n.dir : "" })) } as Deck).map((c) => c.id)),
    texts: { emergency: d.emergency, notes: notes.map(text) },
  }
}

/** The texts of one app's phrases: English Daily's, or Khmer Daily's for a man and for a woman. */
export async function deckTexts(contentDir: string, course: Course): Promise<CheckDeck[]> {
  const files = course === 'en' ? [deckFile('en')] : [deckFile('km'), deckFile('km', 'woman')]
  const decks: CheckDeck[] = []
  for (const f of files) {
    const info = await fileInfo(path.join(contentDir, f))
    if (info) decks.push(info.texts)
  }
  return decks
}

/** Whether a card is in any deck, the women's too (the note has that card: listen, say, or a practice card). */
export async function cardChecker(contentDir: string): Promise<(cardId: string) => boolean> {
  const decks = await infos(contentDir)
  return (cardId) => decks.some(({ info }) => info.cardIds.has(cardId))
}
