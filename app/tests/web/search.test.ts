import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import type { Deck, Note } from '@shared/content'
import { getNote, notesInOrder, notesWithWord } from '@web/lib/content'
import { withoutAdult } from '@web/lib/adult'
import { prepareSearch, resultNotes, search as find, type Section } from '@web/lib/search'
import { deck, deckWithDialogue } from './fixtures/deck'
import { HEARD, UNSEEN } from './fixtures/misheard'

const ids = (sections: Section[], ...kinds: Section['kind'][]) => sections.filter((s) => kinds.includes(s.kind)).flatMap((s) => s.notes.map((n) => n.id))
/** The phrases that match (not the ones that only sound or look close). */
const search = (q: string, theme?: string) => ids(find(deck, q, theme).sections, 'hits')

describe('search', () => {
  it('has nothing for an empty query', () => {
    expect(find(deck, '  ')).toEqual({ sections: [], found: false, words: [] })
    expect(find(deck, '?!').sections).toEqual([])
  })

  it('ranks an exact English match above phrases containing the word', () => {
    expect(search('water')).toEqual(['water', 'want-water'])
    expect(search('thank you')).toEqual(['thanks', 'thanks-much'])
  })

  it('matches English word prefixes in any position', () => {
    expect(search('thank')).toEqual(['thanks', 'thanks-much'])
    expect(search('soft')).toEqual(['softer'])
    expect(search('massage go')).toEqual(['massage-good'])
    expect(search('feels')).toEqual(['so-comfy'])
  })

  it('matches romanization ignoring accents, hyphens, apostrophes and spacing', () => {
    expect(search('bontech')).toEqual(['softer'])
    expect(search('bon tech')).toEqual(['softer'])
    expect(search('tech')).toEqual(['softer'])
    expect(search('kafe')).toEqual(['coffee'])
    expect(search('poun')).toEqual(['younger'])
    expect(search('sokSabay')).toEqual(['hello'])
  })

  it('ranks whole romanized matches first, then prefixes, then words inside', () => {
    expect(search('arkun')).toEqual(['thanks', 'thanks-much'])
    expect(search('tuk')).toEqual(['water', 'want-water'])
    expect(search('sruol')).toEqual(['so-comfy', 'massage-good'])
  })

  it('finds Khmer substrings, ignoring spaces', () => {
    expect(search('ស្រួល')).toEqual(['so-comfy', 'massage-good'])
    expect(search('ស្រួលណាស់')).toEqual(['so-comfy'])
    expect(search('ទឹក')).toEqual(['water', 'want-water'])
  })

  it('searches every theme, the chosen one first', () => {
    const inFood = find(deck, 'sruol', 'food').sections
    expect(ids(inFood, 'hits')).toEqual([])
    expect(ids(inFood, 'elsewhere')).toEqual(['so-comfy', 'massage-good'])
    const thanks = find({ ...deck, notes: deck.notes.map((n) => (n.id === 'thanks-much' ? { ...n, theme: 'food' } : n)) }, 'thank', 'food').sections
    expect(thanks.map((s) => [s.kind, s.notes.map((n) => n.id)])).toEqual([
      ['hits', ['thanks-much']],
      ['elsewhere', ['thanks']],
    ])
  })

  it('puts what says it before what only has it in its search words, the short before the long, a conversation last', () => {
    const say = (id: string, en: string, more = {}) => ({ ...deck.notes[0], id, en, pos: 100, words: [], ...more })
    const notes = [
      say('dlg-bus', 'The last bus', { lines: [{ r: 'laan', km: 'ឡាន', en: 'A bus', audio: '' }] }),
      say('station', 'I will meet you at the bus station tonight'),
      say('van', 'Has the van left yet?', { find: 'bus' }),
      say('bus-q', 'Is this the bus?'),
      say('busy', 'I am busy'),
    ]
    expect(ids(find({ ...deck, notes }, 'bus').sections, 'hits').at(-1)).toBe('dlg-bus')
    expect(ids(find({ ...deck, notes }, 'bus').sections, 'hits')[0]).toBe('bus-q')
    // One is about cows, whatever "coward" begins with.
    const farm = [say('coward', "You're such a coward!", { pos: 1 }), say('cows', 'Let the cows go first', { pos: 90 })]
    expect(ids(find({ ...deck, notes: farm }, 'cow').sections, 'hits')).toEqual(['cows', 'coward'])
  })

  it('doesn’t guess at an everyday word that no phrase has, and says which', () => {
    const withWe = { ...deck, notes: deck.notes.map((n) => (n.id === 'coffee' ? { ...n, en: 'We need coffee', find: 'we' } : n)) }
    expect(find(withWe, 'Weed')).toMatchObject({ sections: [], found: false, missing: 'Weed' })
    for (const q of ['heartburn', 'arthritis', 'cryptocurrency']) expect(find(withWe, q)).toMatchObject({ sections: [], missing: q })
    // A slip, or Khmer the way he heard it, is still guessed at.
    expect(find(deck, 'arkoun').missing).toBeUndefined()
    expect(resultNotes(find(deck, 'arkoun'))[0].id).toBe('thanks')
  })

  it('knows Khmer by ear from an English word, and what a note says from what is nowhere', () => {
    // "gun" could be English; beside a romanized word it's how he wrote what he heard.
    const child = { ...deck.notes[0], id: 'child', en: 'I have a child', r: 'mian koun', km: 'មានកូន', words: [], pos: 90 }
    const withChild = { ...deck, notes: [...deck.notes, child], lexicon: { ...deck.lexicon, មាន: { km: 'មាន', r: 'mian', g: 'have' }, កូន: { km: 'កូន', r: 'koun', g: 'child' } } }
    expect(find(withChild, 'gun').missing).toBe('gun')
    expect(find(withChild, 'mian gun').missing).toBeUndefined()
    expect(resultNotes(find(withChild, 'mian gun'))[0]?.id).toBe('child')
    const noted = { ...deck, notes: deck.notes.map((n) => (n.id === 'coffee' ? { ...n, note: [{ t: 'The pharmacist sells it too.' }] } : n)) }
    expect(find(noted, 'pharmacist')).toMatchObject({ sections: [{ kind: 'close', notes: [{ id: 'coffee' }] }], found: false })
    expect(find(noted, 'pharmacist').missing).toBeUndefined()
  })

  it('a theme, a heading or a set called that, or a set for that, is a row on top', () => {
    const notes = deck.notes.map((n) => (n.id === 'softer' ? { ...n, group: 'At the pharmacy' } : n))
    const themes = deck.themes.map((t) => (t.id === 'massage' ? { ...t, groups: ['At the pharmacy', 'Empty heading'] } : t))
    const pack = { id: 'temple', title: 'Temple day', emoji: '', blurb: '', cover: 'water', notes: ['water', 'thanks'], find: 'monks, old stones' }
    const named = { ...deck, notes, themes, packs: [pack] } as Deck
    expect(find(named, 'pharmacy').places?.[0]).toMatchObject({ label: 'At the pharmacy', group: 'At the pharmacy', theme: { id: 'massage' } })
    expect(find(named, 'temple day').places?.[0].pack?.id).toBe('temple')
    expect(find(named, 'old stones').places?.map((p) => p.pack?.id)).toEqual(['temple'])
    const theme = deck.themes.find((t) => t.id === 'massage')!
    expect(find(named, theme.label.toLowerCase()).places?.[0]).toMatchObject({ theme: { id: 'massage' } })
    // Not the theme he's searching in, not a heading with nothing under it, and not half a word.
    expect(find(named, theme.label, 'massage').places).toBeUndefined()
    for (const q of ['empty heading', 'pharma', 'water']) expect(find(named, q).places, q).toBeUndefined()
  })

  it('has what helps this minute first', () => {
    const add = (id: string, en: string, more: Partial<Note> = {}) => ({ ...deck.notes[1], id, en, r: id, km: id, words: [], pos: 50, ...more })
    const notes = [
      ...deck.notes,
      add('ice', 'One bag of ice and a coffee cup, please'),
      add('drink-more', 'Come on, drink more!', { dir: 'L', pos: 10 }),
      add('eat-more', "I can't eat any more"),
      add('breath', 'Take a deep breath', { find: 'breathe, breathing', pos: 10 }),
      add('not-breathing', "He's not breathing!", { find: "he can't breathe" }),
      add('eggs', "I can't eat eggs", { find: 'allergy' }),
    ]
    const busy = { ...deck, notes, emergency: [{ label: 'Hurt', notes: ['not-breathing'] }] } as Deck
    const first = (q: string) => resultNotes(find(busy, q))[0]?.id
    expect(first('one coffee')).toBe('coffee')
    expect(first('two coffees please')).toBe('coffee')
    expect(first("i can't drink any more")).toBe('eat-more') // not the opposite, and something he says himself
    expect(first('drink more')).toBe('drink-more')
    expect(first('breathing')).toBe('not-breathing')
    expect(first("she can't breathe")).toBe('not-breathing')
    // A word nobody knows doesn't empty the list, and it says which one it is.
    expect(find(busy, 'pistachio allergy')).toMatchObject({ sections: [{ kind: 'close', notes: [{ id: 'eggs' }] }], missing: 'pistachio' })
  })

  it('finds letters where a word begins, never across the end of one', () => {
    const say = (id: string, r: string, more: Partial<Note> = {}) => ({ ...deck.notes[0], id, en: r, r, km: '', words: [], pos: 50, ...more })
    const notes = [say('yes', "Yes, but it's expensive"), say('pass', 'Can I see your boarding pass?'), say('soon', 'As soon as you can'), say('no', 'No problem, we do that'), say('morning', 'Good morning')]
    const en = { ...deck, course: 'en', lexicon: {}, notes } as Deck
    for (const q of ['sex', 'gpa', 'ass']) expect(resultNotes(find(en, q)), q).toEqual([])
    expect(resultNotes(find(en, 'goodmor')).map((n) => n.id)).toEqual(['morning'])
    expect(resultNotes(find(en, 'canis')).map((n) => n.id)).toEqual(['pass'])
    // Khmer by ear, without its spaces.
    const km = { ...deck, notes: [say('q', 'nih tlai pon-maan?', { en: 'How much?' })] }
    expect(ids(find(km, 'tlaipon').sections, 'hits')).toEqual(['q'])
    expect(ids(find(km, 'ihtl').sections, 'hits')).toEqual([])
  })

  it('answers what a rude guest asks for with the refusals, or with nothing', () => {
    const say = (id: string, r: string, find?: string) => ({ ...deck.notes[0], id, en: r, r, km: '', words: [], pos: 50, find })
    const guesses = [say('love', "I'd love to!"), say('happy', "I'm so happy!"), say('end', 'So how did it end?'), say('no', 'No problem')]
    const en = { ...deck, course: 'en', lexicon: {}, notes: guesses } as Deck
    const refusing = { ...en, notes: [...guesses, say('only', 'Sorry, we only do massage', 'sex, sexy, happy ending, boom boom')] }
    for (const q of ['sex', 'sexy', 'no sex', 'happy ending', 'you do happy ending?', 'boom boom', 'សេវាផ្លូវភេទ']) {
      expect(resultNotes(find(en, q)), q).toEqual([])
      expect(resultNotes(find(refusing, q)).map((n) => n.id), q).toEqual(['only'])
    }
  })

  it('finds a word that only its longer form is in, and says nothing is missing then', () => {
    const withMany = { ...deck, notes: deck.notes.map((n) => (n.id === 'coffee' ? { ...n, en: 'Strengths, weaknesses and carrots' } : n)) }
    for (const q of ['weakness', 'strength', 'carrot']) {
      expect(ids(find(withMany, q).sections, 'hits'), q).toEqual(['coffee'])
      expect(find(withMany, q).missing, q).toBeUndefined()
    }
  })

  it('finds a corrected phrase by what it used to say', () => {
    const note = [{ t: 'Corrected in December: it used to say ' }, { km: 'និយាយម៉េចវិញ?', r: 'ni-yeay mech vinh?' }]
    const corrected = { ...deck, notes: deck.notes.map((n) => (n.id === 'coffee' ? { ...n, note } : n)) } as Deck
    for (const q of ['ni-yeay mech vinh', 'និយាយម៉េចវិញ']) expect(ids(find(corrected, q).sections, 'hits'), q).toEqual(['coffee'])
    // Any other Khmer in a note isn't the phrase.
    const other = { ...corrected, notes: corrected.notes.map((n) => (n.id === 'coffee' ? { ...n, note: [{ t: 'Not ' }, note[1]] } : n)) } as Deck
    expect(ids(find(other, 'ni-yeay mech vinh').sections, 'hits')).toEqual([])
  })

  it('says when a Khmer word is only a letter away from the one it has', () => {
    const urgent = { ...deck, lexicon: { ...deck.lexicon, បន្ទាន់: { km: 'បន្ទាន់', r: 'bon-toan', g: 'urgent' } } }
    expect(find(urgent, 'បន្ទាត់')).toMatchObject({ meant: 'បន្ទាត់', words: [{ r: 'bon-toan' }], found: false })
    expect(find(urgent, 'បន្ទាន់').meant).toBeUndefined()
  })

  it('english: finds what a customer’s message is about, whatever town or figure is in it', () => {
    const say = (id: string, r: string, km = '', find?: string) => ({ ...deck.notes[0], id, en: r, r, km, words: [], pos: 50, find })
    const notes = [say('ship', 'Can you ship it?', 'ផ្ញើទៅបានទេ?'), say('kampot', "I'm from Kampot", 'ខ្ញុំមកពីកំពត'), say('size', 'What size?', 'ពាក់សាយប៉ុន្មាន?'), say('two', 'How much for two?'), say('time', "It's five pm")]
    const en = { ...deck, course: 'en', lexicon: {}, notes } as Deck
    const first = (q: string) => resultNotes(find(en, q))[0]?.id
    for (const q of ['Do you ship to Kampot?', 'can you ship to phnom penh', 'ផ្ញើទៅតាកែវបានទេ']) expect(first(q), q).toBe('ship')
    for (const q of ['size 38', 'សាយ 38', 'សាយ៣៨']) expect(first(q), q).toBe('size')
    expect(first('how much for 2')).toBe('two')
    // A greeting in front, the town in one word, or with the zero-width space phones put between Khmer words.
    for (const q of ['Hi sis, do you ship to Kampot?', 'can you ship to phnompenh', 'ផ្ញើទៅភ្នំ\u200bពេញបានទេ']) expect(first(q), q).toBe('ship')
    // The town alone is what he's looking for, and a figure alone isn't about anything else.
    expect(first('kampot')).toBe('kampot')
    for (const q of ['phnom penh', '38']) expect(resultNotes(find(en, q)), q).toEqual([])
    // "PM me" is a message, "5 pm" isn't.
    const chat = { ...en, notes: [...notes, say('chat', 'Message me on Telegram')] }
    expect(resultNotes(find(chat, 'pm me')).map((n) => n.id)).toEqual(['chat'])
    expect(resultNotes(find(chat, '5 pm')).map((n) => n.id)).not.toContain('chat')
  })

  it('english: finds a conversation by its Khmer title', () => {
    const [talk] = deckWithDialogue.notes.filter((n) => 'lines' in n && n.lines)
    const en = { ...deckWithDialogue, course: 'en', lexicon: {}, notes: [...deck.notes, { ...talk, km: 'ច្រឡំពាក្យមួយ' }] } as Deck
    expect(resultNotes(find(en, 'ច្រឡំពាក្យមួយ')).map((n) => n.id)).toEqual([talk.id])
  })

  it('returns nothing for nonsense', () => {
    expect(find(deck, 'zzzz')).toEqual({ sections: [], found: false, words: [] })
  })

  it('with the 18+ switch off, the search words of those phrases lead nowhere', () => {
    const full = { ...deck, notes: deck.notes.map((n) => (n.id === 'massage-good' ? { ...n, adult: true as const, find: 'bar fine, barfine' } : n)) }
    expect(ids(find(full, 'bar fine').sections, 'hits')).toEqual(['massage-good'])
    for (const q of ['bar fine', 'barfine']) expect(find(withoutAdult(full), q).found).toBe(false)
  })

  it('finds a phrase by its hidden search words', () => {
    const withFind = { ...deck, notes: deck.notes.map((n) => (n.id === 'coffee' ? { ...n, find: 'latte, flat white' } : n)) }
    const ask = (q: string) => ids(find(withFind, q).sections, 'hits')
    expect(ask('latte')).toEqual(['coffee'])
    expect(ask('a flat white please')).toEqual(['coffee'])
    expect(ask('latt')).toEqual(['coffee'])
  })

  it('finds the plain word, also when a search word somewhere has the longer form', () => {
    const withFind = { ...deck, notes: deck.notes.map((n) => (n.id === 'coffee' ? { ...n, find: 'waters, hugging, staring' } : n)) }
    const ask = (q: string) => ids(find(withFind, q).sections, 'hits')
    expect(ask('waters')).toEqual(['water', 'want-water', 'coffee'])
    expect(ask('hugged')).toEqual([]) // nobody has "hug"
    expect(find(withFind, 'thanking').sections[0]?.notes.map((n) => n.id)).toEqual(['thanks', 'thanks-much'])
  })

  it('shows what comes close below a phrase found by its search words', () => {
    const withFind = { ...deck, notes: deck.notes.map((n) => (n.id === 'coffee' ? { ...n, find: 'thank you for the water' } : n)) }
    const { sections } = find(withFind, 'thank you for the water')
    expect(ids(sections, 'hits')).toEqual(['coffee'])
    expect(ids(sections, 'close')).toEqual(['thanks', 'thanks-much'])
  })

  it('takes a short word as finished once another follows it', () => {
    const withIce = { ...deck, notes: deck.notes.map((n) => (n.id === 'coffee' ? { ...n, en: 'Ice water' } : n)) }
    expect(ids(find(withIce, 'i').sections, 'hits')).toContain('coffee')
    expect(ids(find(withIce, 'i water').sections, 'hits')).not.toContain('coffee')
  })

  it('finds words by meaning and spelling, for a one-word search', () => {
    const found = (q: string) => find(deck, q).words.map((w) => w.r)
    expect(found('water')).toEqual(['tuk'])
    expect(found('tuk')).toEqual(['tuk'])
    expect(found('comf')).toEqual(['sruol'])
    expect(found('srual')).toEqual(['sruol'])
    expect(found('ទឹក')).toEqual(['tuk'])
    expect(found('very good')).toEqual([])
  })

  it.skipIf(process.env.CI)('handles a whole deck quickly', () => {
    const big = { ...deck, notes: Array.from({ length: 2400 }, (_, i) => ({ ...deck.notes[i % deck.notes.length], id: `n${i}`, pos: i })) }
    expect(typicalMs(big, ['tha', 'sruol nah', 'water', 'ស្រួល', 'bon-tech', 'srual nas', 'ស្រួលណាស់បង'])).toBeLessThan(15)
  })
})

/** Speed counts on a computer somebody is at, not on GitHub's (CI). The median time of a few searches, after a warm-up that builds the index. Each counts with its best of five tries: a busy machine only ever adds time. */
function typicalMs(d: Deck, queries: string[]) {
  for (const q of queries) find(d, q)
  const once = (q: string) => {
    const t = performance.now()
    find(d, q)
    return performance.now() - t
  }
  const times = queries.map((q) => Math.min(...Array.from({ length: 5 }, () => once(q))))
  return times.sort((a, b) => a - b)[Math.floor(times.length / 2)]
}

describe('made ready ahead of the first key', () => {
  const copy = () => structuredClone(deck)
  const ids = (d: Deck, q: string) => resultNotes(find(d, q)).map((n) => n.id)

  it('finds the same, whether it had the time to finish or not', async () => {
    const ready = copy()
    prepareSearch(ready)
    const hurried = copy()
    prepareSearch(hurried)
    prepareSearch(hurried)
    expect(ids(hurried, 'how much')).toEqual(ids(deck, 'how much'))
    await new Promise((r) => setTimeout(r, 150))
    expect(ids(ready, 'how much')).toEqual(ids(deck, 'how much'))
    expect(ids(deck, 'how much').length).toBeGreaterThan(0)
  })
})

describe('lookups', () => {
  it('lists notes in study order, all or one theme', () => {
    expect(notesInOrder(deck).map((n) => n.id)).toEqual(deck.notes.map((n) => n.id))
    expect(notesInOrder(deck, 'massage').map((n) => n.id)).toEqual(['massage-good', 'so-comfy', 'softer'])
  })

  it('finds notes by id and by word', () => {
    expect(getNote(deck, 'water')?.r).toBe('tuk')
    expect(notesWithWord(deck, 'ស្រួល').map((n) => n.id)).toEqual(['massage-good', 'so-comfy'])
    expect(notesWithWord(deck, 'ទឹក').map((n) => n.id)).toEqual(['water'])
  })
})

describe('dialogues in the phrasebook', () => {
  const search = (q: string) => ids(find(deckWithDialogue, q).sections, 'hits')

  it('are found by title, by a line’s English and by a line’s romanization', () => {
    expect(search('ordering')).toEqual(['dlg-water'])
    expect(search('mineral')).toEqual(['dlg-water'])
    expect(search('nyam ey')).toEqual(['dlg-water'])
    expect(search('ញ៉ាំអី')).toEqual(['dlg-water'])
  })

  it('rank below phrases for a word that a phrase is about', () => {
    expect(search('tuk')).toEqual(['water', 'want-water', 'dlg-water'])
    expect(search('water')).toEqual(['water', 'want-water', 'dlg-water'])
  })

  it('have their own theme, and stay out of word lookups', () => {
    expect(notesInOrder(deckWithDialogue, 'talk').map((n) => n.id)).toEqual(['dlg-water'])
    expect(notesWithWord(deckWithDialogue, 'ទឹក').map((n) => n.id)).toEqual(['water'])
  })
})

const file = 'content/deck.json'
const load = (f: string) => JSON.parse(readFileSync(f, 'utf8')) as Deck
vi.setConfig({ testTimeout: 60_000 }) // the real decks are large, and the computer may be busy
describe.skipIf(!existsSync(file))('with the real deck', () => {
  const real = existsSync(file) ? load(file) : deck
  const r = (id: string) => getNote(real, id)?.r
  /** About 200 phrases from the whole deck: enough to notice, few enough to stay quick. */
  const some = real.notes.filter((_, i) => i % Math.ceil(real.notes.length / 200) === 0)
  const top = (q: string, n = 5) => resultNotes(find(real, q)).slice(0, n)

  it.each([
    ['tuned on', HEARD],
    ['never tuned on', UNSEEN],
  ])('finds what he heard, spelled his way, in the top 5 (%s)', (_, set) => {
    // Several phrases can be the same Khmer (her "where are you?" and his): any of them is right.
    const missed = set.filter(([typed, id]) => !top(typed).some((n) => n.r === r(id)))
    expect(set.filter(([, id]) => !r(id))).toEqual([])
    expect(1 - missed.length / set.length, `missed: ${missed.map(([t]) => t).join(', ')}`).toBeGreaterThanOrEqual(0.85)
  }, 240_000)

  it('never mixes sound-alikes into an English search', () => {
    const noisy = some.filter((n) => find(real, n.en).sections.some((s) => s.kind === 'sounds'))
    expect(noisy.map((n) => n.en)).toEqual([])
  }, 240_000)

  it('finds every phrase by its own English, and by its own romanization', () => {
    const lost = (text: (n: Deck['notes'][number]) => string) =>
      some
        .filter((n) => {
          const { sections, amount } = find(real, text(n))
          return !n.lines && !ids(sections, 'hits').includes(n.id) && amount?.note !== n
        })
        .map((n) => n.id)
    expect(lost((n) => n.en)).toEqual([])
    expect(lost((n) => n.r)).toEqual([])
  }, 240_000)

  it('puts the phrase that is just that before longer ones that start with it', () => {
    expect(top('som to', 1)[0].id).toBe('sorry')
  })

  it('puts the phrase that is just that Khmer first, in both apps', () => {
    expect(top('ប៉ុន្មាន', 1)[0].id).toBe('how-much')
    expect(top('ប៉ុន្មាន?', 1)[0].id).toBe('how-much')
    const en = load('content/deck-en.json')
    expect(resultNotes(find(en, 'ថ្លៃប៉ុន្មាន'))[0].en).toBe('How much is it?')
    // Only a mark isn't a search.
    expect(resultNotes(find(en, '។'))).toEqual([])
  })

  it('takes everyday English', () => {
    const first = (q: string) => top(q, 1)[0]?.en
    expect(first('where is the bathroom')).toBe(getNote(real, 'where-toilet-q')!.en)
    expect(first('whats your name')).toBe(first('What is your name?'))
    expect(first('how are u')).toBe('How are you?')
    expect(first('dont understand')).toBe(first('I do not understand'))
    expect(first('im hungry')).toBe("I'm hungry")
    expect(first('can i have the check please')).toBe(getNote(real, 'bill-please')!.en)
    expect(first('how much is it')).toBe('How much?')
    expect(top('bus tickets', 2).map((n) => n.id).sort()).toEqual(['one-ticket-to-siem-reap', 'where-buy-bus-ticket-q'])
    // Said another way in its title: either side of a slash, or without what's in brackets.
    expect(first('hi')).toBe('Hi / hello')
    expect(first('hello')).toBe('Hi / hello')
    expect(top('yes', 1)[0].id).toBe('yes-male')
    expect(top('i have a cold').some((n) => /ice|beer/i.test(n.en) && !/cold/i.test(n.en))).toBe(false)
  })

  it('shows close matches when nothing has every word', () => {
    const close = (q: string) => find(real, q).sections.find((s) => s.kind === 'close')?.notes.map((n) => n.id)
    expect(close('i want to go to the airport')).toContain('airport')
    expect(close('im from brazil')).toContain('im-from-america')
    expect(close('bathrom')).toContain('where-toilet-q')
    expect(close('where can i buy medicine')).toContain('help-buy-medicine')
    expect(close('water')).toBeUndefined()
  })

  it('never calls a phrase a match for a word in its note', () => {
    const { sections } = find(real, 'stronger')
    expect(ids(sections, 'hits', 'elsewhere')).not.toContain('motherf-word')
    expect(top('are you single', 3).map((n) => n.id)).toContain('have-gf') // by its `find:`, not by the note of "I'm still single"
    // Once a phrase does match, it isn't there at all.
    const withFind = { ...real, notes: real.notes.map((n) => (n.en === 'Harder' ? { ...n, find: 'stronger' } : n)) }
    expect(resultNotes(find(withFind, 'stronger')).map((n) => n.id)).not.toContain('motherf-word')
    expect(resultNotes(find(withFind, 'stronger'))[0].en).toMatch(/harder/i)
  })

  it('knows a phrase by the romanized words he got right', () => {
    expect(top('tlai na').every((n) => n.r.includes('tlai'))).toBe(true)
    expect(top('tlai nas')[0].r).toContain('tlai nah')
    expect(top('knyom srolanh oun').map((n) => n.id)).toContain('love-you')
  })

  it('knows a phrase by words that are all spelled some other way', () => {
    for (const q of ['knhom sralanh', 'knhom sralanh oun']) expect(top(q).map((n) => n.r).join(), q).toContain('sro-lanh')
    // Not just anything that sounds a bit like English it doesn't have.
    for (const q of ['credit score', 'life insurance']) expect(top(q).map((n) => n.r).join(), q).not.toMatch(/skoal|liap/)
  })

  it('reads English typed without its spaces', () => {
    const first = (q: string) => top(q, 1)[0]?.id
    expect(first('goodnight')).toBe('good-night')
    expect(first('thankyou')).toBe('thanks')
    expect(first('howmuch')).toBe('how-much')
    expect(first('iloveyou')).toBe('love-you')
    expect(first('goodmor')).toBe('good-morning')
    // Not "The neighbor brings soup".
    expect(top('then').filter((n) => /^the n/i.test(n.en))).toEqual([])
  })

  it('says when it found the phrase he means', () => {
    for (const q of ['orkun', 'how much', 'goodnight']) expect(find(real, q).found, q).toBe(true)
    for (const q of ['knyom srolanh oun', 'i want to go to the airport', 'pad thai']) expect(find(real, q).found, q).toBe(false)
  })

  it('puts the closest word first for a misheard one', () => {
    for (const q of ['orkun', 'akun', 'arkoun']) {
      const { words } = find(real, q)
      expect(words[0].r, q).toBe('aw-kun')
      expect(words.length).toBeLessThanOrEqual(2)
    }
  })

  it('says a price, and lists only what is that number', () => {
    const five = find(real, '5')
    expect(five.amount?.said.r).toBe('pram')
    expect(five.amount?.note?.id).toBe('n5')
    expect(resultNotes(five)).toEqual([])
    expect(resultNotes(find(real, '$5')).map((n) => n.id)).toEqual(['n5'])
    expect(resultNotes(find(real, '15000'))).toEqual([])
    expect(resultNotes(find(real, '៥'))).toEqual([])
    expect(find(real, 'how much').amount).toBeUndefined()
  })

  it('reads his age as the phrase for one’s age, in figures or in words', () => {
    for (const q of ['I am 63', 'im 27', "I'm sixty-four", 'i am sixty three', '27 years old']) expect(top(q, 1)[0]?.id, q).toBe('im-forty')
    expect(find(real, 'sixty-five').amount?.said.display).toBe('65')
    // A child's isn't his, and "I'm 40 minutes late" isn't an age.
    for (const q of ['3 years old', "I'm 40 minutes late"]) expect(top(q, 1)[0]?.id, q).not.toBe('im-forty')
  })

  it('knows the two most common words however they are written, and doesn’t take a polite one for “I hate you!”', () => {
    for (const q of ['or kun', 'orkun', 'aukun']) expect(top(q, 1)[0]?.id, q).toBe('thanks')
    expect(top('barang', 1)[0]?.id).toBe('barang')
    for (const q of ['sopheap', 'supheap']) expect(resultNotes(find(real, q)).map((n) => n.id), q).not.toContain('hate-you-playful')
  })

  it.skipIf(process.env.CI)('is quick enough to run on every key', () => {
    expect(typicalMs(real, ['t', 'how much', 'where is the', 'srolan', 'orkun', 'tlai na', 'knyom srolan own bong', 'i want to go to the airport', 'បងនៅណាហើយ'])).toBeLessThan(40) // about 10 on a quiet computer with 4,500 phrases
  }, 30_000)

  it('leaves the Khmer-only parts out of English Daily', () => {
    const en = load('content/deck-en.json')
    expect(ids(find(en, 'how much').sections, 'hits').length).toBeGreaterThan(0)
    expect(ids(find(en, 'អរគុណ').sections, 'hits').length).toBeGreaterThan(0)
    // Not his exact words, but close: "how much is the fare".
    const close = find(en, 'ថ្លៃប៉ុន្មាន')
    expect(resultNotes(close).length).toBeGreaterThan(0)
    expect(close.message).toBeUndefined()
    // Figures are written out in the meanings, wherever they stand.
    for (const [q, id] of [['ម៉ោង 5', 'en-how-about-five-oclock'], ['ម៉ោង៥', 'en-how-about-five-oclock'], ['១៥ដុល្លារ', 'en-hotel-price-night'], ['15ដុល្លារ', 'en-hotel-price-night']])
      expect(resultNotes(find(en, q))[0]?.id, q).toBe(id)
    expect(find(en, '15000').amount).toBeUndefined()
    expect(find(en, 'haw mach').sections.map((s) => s.kind)).not.toContain('sounds')
  })
})
