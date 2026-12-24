import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { isDialogue, type Deck, type Dialogue, type Note, type Pack } from '@shared/content'
import type { Met } from '@web/lib/play/met'
import { drillSets } from '@web/lib/drill'
import { canWarmUp, nextSet, offeredOn, PACK_DRILL, packSounds, saidToHim, showsReply, WARM_UP, warmedUp, warmUpNotes } from '@web/lib/play/packs'
import { freshest, nextConversation } from '@web/lib/play/part'
import { deck as fixture, dialogue } from '../fixtures/deck'

const met = (ids: string[]): Met => ({ seen: new Set(ids), known: new Set(ids), notes: new Set(ids), words: new Set(), hidden: new Set() })
const phrase = (id: string, more: Partial<Note> = {}): Note => ({ ...fixture.notes[1], id, ...more })
const conversation = (id: string, role = true): Dialogue =>
  ({ ...dialogue, id, lines: dialogue.lines!.map((l) => ({ ...l, you: l.who === 'you' })), ...(role && { practice: { turn: 11 } }) }) as Dialogue
const reply = { km: 'a', r: 'a', en: 'a', audio: 'a.mp3' }
const set = (notes: Note[], more: Partial<Pack> = {}): Pack => ({ id: 'p', emoji: '', title: '', blurb: '', cover: 'a', notes: notes.map((n) => n.id), ...more })

describe('Warm up', () => {
  it('a line he only hears, or has an answer to, is said to him; the rest he says', () => {
    const pack = set([])
    expect(saidToHim(pack, phrase('l', { dir: 'L' }))).toBe(true)
    expect(saidToHim(pack, phrase('asked', { dir: 'LS', reply, practice: { reply: 3 } }))).toBe(true)
    expect(saidToHim(pack, phrase('ls', { dir: 'LS' }))).toBe(false)
    expect(saidToHim(pack, phrase('s', { dir: 'S' }))).toBe(false)
    // He asks, they answer.
    expect(saidToHim(pack, phrase('asks', { dir: 'LS', reply: { ...reply, by: 'them' } }))).toBe(false)
  })

  it('a line the set says he hears there is said to him, in that set only', () => {
    const sit = phrase('come-sit-here', { dir: 'LS' })
    expect(saidToHim(set([sit], { hear: [sit.id] }), sit)).toBe(true)
    expect(saidToHim(set([sit]), sit)).toBe(false)
  })

  it('a line the set says is his there is his, answer or not', () => {
    const ready = phrase('ready-yet-q', { dir: 'LS', reply, practice: { reply: 3 } })
    expect(saidToHim(set([ready], { say: [ready.id] }), ready)).toBe(false)
    expect(saidToHim(set([ready]), ready)).toBe(true)
  })

  it('shows what he could say, unless he’s about to be asked for it', () => {
    const asked = phrase('how-old', { reply: { ...reply, noteId: 'im-forty' }, practice: { reply: 3 } })
    const pack = set([])
    expect(showsReply(pack, asked, [phrase('x')])).toBe(true)
    expect(showsReply(pack, asked, [phrase('x'), phrase('im-forty')])).toBe(false)
    // An answer that is no phrase of its own never comes up as one.
    expect(showsReply(pack, phrase('q', { reply, practice: { reply: 3 } }), [phrase('x')])).toBe(true)
    // Not under his own lines, and never what they answer him.
    expect(showsReply(pack, phrase('his', { dir: 'S', reply: { ...reply, by: 'them' } }), [])).toBe(false)
    expect(showsReply(set([], { hear: ['h'] }), phrase('h', { dir: 'LS', reply: { ...reply, by: 'them' } }), [])).toBe(false)
  })

  it('takes a conversation only if it has a role for him', () => {
    const notes = [phrase('a'), conversation('dlg-listen', false), conversation('dlg-role')]
    const pack = set(notes)
    const deck: Deck = { ...fixture, notes, packs: [pack] }
    expect(warmUpNotes(deck, pack, met(pack.notes)).map((n) => n.id)).toEqual(['a', 'dlg-role'])
  })

  it('a newcomer gets the set’s first ten, and whoever has met some gets those with the next ones beside them', () => {
    const notes = [...Array.from({ length: 14 }, (_, i) => phrase(`n${i}`)), conversation('dlg-role')]
    const pack = set(notes)
    const deck: Deck = { ...fixture, notes, packs: [pack] }
    const warm = (m: Met) => warmUpNotes(deck, pack, m).map((n) => n.id)
    expect(warm(met([]))).toEqual(notes.slice(0, WARM_UP).map((n) => n.id))
    // In the set's order; the conversation only once he has met it, a phrase he hid never.
    expect(warm(met(['n12', 'dlg-role']))).toEqual([...notes.slice(0, 8).map((n) => n.id), 'n12', 'dlg-role'])
    expect(warm({ ...met([]), hidden: new Set(['n0']) })[0]).toBe('n1')
    // Enough of his own: only those.
    const own = notes.slice(3, 14).map((n) => n.id)
    expect(warm(met(own))).toEqual(own)
  })

  it('is there from the first day, but never for lines to send', () => {
    expect(canWarmUp(set([]), [phrase('a')])).toBe(true)
    expect(canWarmUp(set([], { send: true }), [phrase('a')])).toBe(false)
  })
})

describe('the set on Today', () => {
  const notes = ['a', 'b', 'c'].map((id) => phrase(id))
  const p = (id: string, topic?: string, more: Partial<Pack> = {}) => set(notes, { id, ...(topic && { topic }), ...more })
  const deck: Deck = { ...fixture, notes, packs: [p('first-days'), p('eating-out'), p('texts', 'love', { send: true }), p('date', 'love'), p('lights-off', 'love', { adult: true }), p('parents', 'love'), p('class', 'school')] }
  /** What a phone shows from day to day; `done`: the sets he goes through on a day, after seeing the card. */
  const days = (n: number, topics?: string[], done: Record<number, string[]> = {}) => {
    const offered: string[] = []
    const used: string[] = []
    return Array.from({ length: n }, (_, day) => {
      const pack = nextSet(deck, topics, met([]), used, day, offered)
      if (pack) offered.push(offeredOn(day, pack))
      used.push(...(done[day] ?? []).map((id) => warmedUp(p(id))))
      return pack?.id
    })
  }

  it('another one each day, by turns one of his topics’ and one of everyone’s; without a topic, everyone’s', () => {
    expect(days(7, ['love', 'school'])).toEqual(['date', 'first-days', 'class', 'eating-out', 'parents', 'first-days', 'date'])
    expect(days(3, [])).toEqual(['first-days', 'eating-out', 'first-days'])
    expect(days(1)).toEqual(['first-days'])
  })

  it('his topics in the order of the deck’s list, whichever has its set first', () => {
    const topic = (id: string) => ({ id }) as NonNullable<Deck['topics']>[number]
    const first = (topics: string[]) => nextSet({ ...deck, topics: topics.map(topic) }, ['love', 'school'], met([]), [], 0, [])?.id
    expect(first(['love', 'school'])).toBe('date')
    expect(first(['school', 'love'])).toBe('class')
  })

  it('the same one all day, whatever else he goes through meanwhile; once he has been through it, another', () => {
    const at = (used: string[]) => nextSet(deck, ['love', 'school'], met([]), used, 2, [offeredOn(1, p('first-days')), offeredOn(2, p('class'))])?.id
    expect(at([])).toBe('class')
    expect(at([warmedUp(p('date'))])).toBe('class')
    expect(at([warmedUp(p('class'))])).toBe('parents')
  })

  it('never one he has been through, nor the same two days running while there’s another', () => {
    expect(days(5, ['school'], { 0: ['class'] })).toEqual(['class', 'eating-out', 'first-days', 'eating-out', 'first-days'])
    // By the count alone it would be this one's turn again.
    expect(nextSet(deck, [], met([]), [], 1, [offeredOn(0, p('eating-out'))])?.id).toBe('first-days')
    expect(days(3, [], { 0: ['first-days'] })).toEqual(['first-days', 'eating-out', 'eating-out'])
  })

  it('none once he has met all of it', () => {
    expect(nextSet(deck, ['love'], met(['a', 'b', 'c']), [], 3, [])).toBeUndefined()
  })
})

describe('a set’s sounds', () => {
  it('his own voice for every row, theirs too for what the warm-up says to him, and a conversation’s lines', () => {
    const asked = phrase('asked', { dir: 'LS', audio: 'asked-f.mp3', sayAudio: 'asked-m.mp3', reply, practice: { reply: 3 } })
    const his = phrase('his', { dir: 'LS', audio: 'his-f.mp3', sayAudio: 'his-m.mp3' })
    const talk = conversation('dlg-role')
    const pack = set([asked, his, talk])
    expect(packSounds({ ...fixture, notes: [asked, his, talk], packs: [pack] }, pack)).toEqual(['asked-m.mp3', 'asked-f.mp3', 'his-m.mp3', ...talk.lines.map((l) => l.audio)])
  })
})

describe('Next conversation', () => {
  const notes = ['dlg-a', 'dlg-b', 'dlg-c', 'dlg-d'].map((id) => conversation(id))
  const deck: Deck = { ...fixture, notes }
  const all = met(notes.map((n) => n.id))
  const next = (id: string, used: string[], who = all) => nextConversation(deck, who, id, used)?.id

  it('is the next in the list he hasn’t played lately, around the end', () => {
    expect(next('dlg-b', ['dlg-b'])).toBe('dlg-c')
    expect(next('dlg-b', ['dlg-c', 'dlg-b'])).toBe('dlg-d')
    expect(next('dlg-d', ['dlg-d'])).toBe('dlg-a')
  })

  it('once he has played them all, the one longest ago', () => {
    expect(next('dlg-a', ['dlg-c', 'dlg-b', 'dlg-d', 'dlg-a'])).toBe('dlg-c')
  })

  it('the list: what he hasn’t played first, in its order, then the one longest ago', () => {
    expect(freshest(notes.filter(isDialogue), ['dlg-c', 'dlg-a']).map((n) => n.id)).toEqual(['dlg-b', 'dlg-d', 'dlg-c', 'dlg-a'])
  })

  it('from one he hasn’t met, the first he has; none when there’s no other', () => {
    expect(next('dlg-a', [], met(['dlg-c', 'dlg-d']))).toBe('dlg-c')
    expect(next('dlg-a', [], met(['dlg-a']))).toBeUndefined()
  })
})

describe('the built sets', () => {
  const built = (file: string) => {
    try {
      return JSON.parse(readFileSync(new URL(`../../../content/${file}`, import.meta.url), 'utf8')) as Deck
    } catch {
      return null // not built here
    }
  }
  const deck = built('deck.json')
  const deckEn = built('deck-en.json')

  it.runIf(deck?.packs && deckEn?.packs)('a link to the number drill is in sets that exist, to a part of it their deck has', () => {
    for (const [id, part] of Object.entries(PACK_DRILL)) {
      const its = [deck!, deckEn!].find((d) => d.packs!.some((p) => p.id === id))
      expect(its && drillSets(its), id).toContain(part)
    }
  })

  it.runIf(deck?.packs)('Khmer to send has no spaces between words, so Copy takes it as it is', () => {
    const texts = deck!.packs!.filter((p) => p.send).flatMap((p) => p.notes.map((id) => deck!.notes.find((n) => n.id === id)!))
    expect(texts.length).toBeGreaterThan(0)
    // Between sentences there is one; a space after every word would be the deck's own spelling.
    expect(texts.filter((n) => n.words.length > 1 && n.km.split(' ').length >= n.words.length).map((n) => n.id)).toEqual([])
    expect(texts.filter(isDialogue)).toEqual([])
  })

  it.runIf(deck?.packs)('every set can be warmed up once he has met it, and each has both sides', () => {
    const all = met(deck!.notes.map((n) => n.id))
    for (const pack of deck!.packs!.filter((p) => !p.send)) {
      const notes = warmUpNotes(deck!, pack, all)
      expect(notes, pack.id).toHaveLength(pack.notes.length)
      expect(new Set(notes.map((n) => saidToHim(pack, n))).size, pack.id).toBe(2)
    }
  })

  it.runIf(deck?.packs)('no answer shown is one he’s still going to be asked for', () => {
    const all = met(deck!.notes.map((n) => n.id))
    let shown = 0
    for (const pack of deck!.packs!.filter((p) => !p.send)) {
      const notes = warmUpNotes(deck!, pack, all)
      notes.forEach((n, i) => {
        if (!showsReply(pack, n, notes.slice(i + 1))) return
        shown++
        expect(notes.slice(i + 1).map((l) => l.km), `${pack.id}: ${n.id}`).not.toContain(n.reply!.km)
      })
    }
    expect(shown).toBeGreaterThan(0)
  })
})
