import type { Band, Deck, Note, PairWord, SoundGuide, SoundPair } from '@shared/content'

const note = (n: Partial<Note> & Pick<Note, 'id' | 'pos' | 'dir' | 'km' | 'r' | 'en'>): Note => ({
  theme: 'basics',
  band: 1,
  ctx: '👋 anyone',
  spk: 'f',
  words: [],
  audio: `${n.id}.mp3`,
  audioSlow: `${n.id}-slow.mp3`,
  ...(n.dir.includes('S') && { sayAudio: `${n.id}-m.mp3`, sayAudioSlow: `${n.id}-m-slow.mp3` }),
  ...n,
})

const word = ([km, r, g]: [string, string, string]): PairWord => ({ km, r, g, audio: `w-${r}.mp3`, audioM: `w-${r}-m.mp3` })
const pair = (sound: string, n: number, a: [string, string, string], b: [string, string, string]): SoundPair => ({
  id: `snd-${sound}-${n}`,
  a: word(a),
  b: word(b),
})
const sound = (id: string, title: string, short: string, examples: string[], pairs: SoundPair[]): SoundGuide => ({
  id,
  title,
  short,
  hard: [{ t: 'English hears it differently, as in ' }, { km: 'តា', r: 'taa', audio: 'w-taa.mp3' }, { t: '.' }],
  steps: [[{ t: 'Do this.' }], [{ t: 'Then this.' }]],
  trick: [{ t: 'A trick.' }],
  check: [{ t: 'A check.' }],
  examples,
  pairs,
})

/** A tiny deck with every shape the app handles: LS/L/S notes, words, notes, replies, hyphens, accents. */
export const deck: Deck = {
  version: 'test-1',
  generatedAt: '2026-10-01T00:00:00Z',
  sayDelay: 2,
  themes: [
    { id: 'basics', label: 'Basics', emoji: '👋' },
    { id: 'massage', label: 'Massage', emoji: '💆' },
    { id: 'food', label: 'Food', emoji: '🍜' },
  ],
  notes: [
    note({
      id: 'hello',
      pos: 0,
      dir: 'LS',
      km: 'សុខ សប្បាយ',
      r: 'sok sabay',
      en: 'Hi / How are you?',
      words: [
        { km: 'សុខ', r: 'sok', g: 'well' },
        { km: 'សប្បាយ', r: 'sabay', g: 'happy' },
      ],
    }),
    note({ id: 'thanks', pos: 1, dir: 'LS', km: 'អរគុណ', r: 'arkun', en: 'Thank you' }),
    note({
      id: 'massage-good',
      pos: 2,
      dir: 'L',
      theme: 'massage',
      km: 'ម៉ាស្សា ស្រួល ទេ បង?',
      r: 'massa sruol te bong?',
      en: 'Was the massage good?',
      ctx: '💆 massage lady, at the end',
      words: [
        { km: 'ម៉ាស្សា', r: 'massa', g: 'massage' },
        { km: 'ស្រួល', r: 'sruol', g: 'comfy' },
        { km: 'ទេ', r: 'te', g: '?' },
        { km: 'បង', r: 'bong', g: 'you' },
      ],
      note: [{ t: 'They ask "comfy?" to mean "was it good?". Answer ' }, { km: 'ស្រួល ណាស់', r: 'sruol nah' }, { t: '.' }],
      reply: { km: 'ស្រួល ណាស់', r: 'sruol nah', en: 'So good' },
    }),
    note({
      id: 'so-comfy',
      pos: 3,
      dir: 'LS',
      theme: 'massage',
      km: 'ស្រួល ណាស់',
      r: 'sruol nah',
      en: 'Feels so good',
      words: [
        { km: 'ស្រួល', r: 'sruol', g: 'comfy' },
        { km: 'ណាស់', r: 'nah', g: 'very' },
      ],
    }),
    note({ id: 'water', pos: 4, dir: 'S', theme: 'food', km: 'ទឹក', r: 'tuk', en: 'Water' }),
    note({ id: 'want-water', pos: 5, dir: 'LS', theme: 'food', km: 'ខ្ញុំ ចង់ បាន ទឹក', r: 'knyom jong baan tuk', en: 'I want water' }),
    note({ id: 'softer', pos: 6, dir: 'LS', theme: 'massage', km: 'ស្រាល បន្តិច', r: 'sral bon-tech', en: 'A bit softer' }),
    note({ id: 'younger', pos: 7, dir: 'L', km: 'ប្អូន', r: "p'oun", en: 'Younger one' }),
    note({ id: 'coffee', pos: 8, dir: 'LS', theme: 'food', km: 'កាហ្វេ', r: 'kafé', en: 'Coffee' }),
    note({ id: 'thanks-much', pos: 9, dir: 'LS', km: 'អរគុណ ច្រើន', r: 'arkun jraen', en: 'Thank you very much' }),
  ],
  lexicon: {
    សុខ: { km: 'សុខ', r: 'sok', g: 'well', audio: 'w-sok.mp3', audioM: 'w-sok-m.mp3', sounds: ['final-stops'] },
    ស្រួល: { km: 'ស្រួល', r: 'sruol', g: 'comfy', audio: 'w-sruol.mp3', audioM: 'w-sruol-m.mp3', sounds: ['gliding-vowels', 'clusters-no-uh'] },
    ទឹក: { km: 'ទឹក', r: 'tuk', g: 'water', audio: 'w-tuk.mp3', audioM: 'w-tuk-m.mp3', sounds: ['eu-vowel', 'final-stops', 'puff-or-no-puff'] },
    ណាស់: { km: 'ណាស់', r: 'nah', g: 'very', audio: 'w-nah.mp3', audioM: 'w-nah-m.mp3', sounds: ['final-h'] },
    តា: { km: 'តា', r: 'taa', g: 'grandpa', audio: 'w-taa.mp3', audioM: 'w-taa-m.mp3', sounds: ['puff-or-no-puff'] },
    ថា: { km: 'ថា', r: 'taa', g: 'that', audio: 'w-thaa.mp3', audioM: 'w-thaa-m.mp3', sounds: ['puff-or-no-puff'] },
  },
  sounds: [
    sound('puff-or-no-puff', 'k, j, t, p with no puff of air', 'No puff of air on k, j, t, p', ['តា', 'ថា'], [
      pair('puff-or-no-puff', 1, ['តា', 'taa', 'grandpa'], ['ថា', 'thaa', 'that']),
      pair('puff-or-no-puff', 2, ['ការ', 'kaa', 'work'], ['ខា', 'khaa', 'side']),
      pair('puff-or-no-puff', 3, ['ចាប', 'jaap', 'sparrow'], ['ឆាប', 'chaap', 'quick']),
    ]),
    sound('clusters-no-uh', "Two consonants, no 'uh' between", "No 'uh' between two consonants", ['ស្រួល'], []),
    sound('gliding-vowels', 'Two-part vowels in one beat', 'uo, ie, ea, oa: one beat, not two', ['ស្រួល'], [
      pair('gliding-vowels', 1, ['សួរ', 'suo', 'ask'], ['សូ', 'soo', 'so']),
    ]),
    sound('final-stops', 'k, t, p, ch at the end', 'Close at the end and stay closed', ['សុខ'], [
      pair('final-stops', 1, ['បាត', 'baat', 'bottom'], ['បាក', 'baak', 'broken']),
      pair('final-stops', 2, ['ទឹក', 'tuk', 'water'], ['ទឹប', 'tup', 'nonsense']),
    ]),
    sound('eu-vowel', "eu: the 'oo' with flat lips", "'oo' with flat lips", ['ទឹក'], []),
    sound('final-h', 'The breath at the end (h)', 'A soft breath at the end', ['ណាស់'], []),
    sound('rhythm', 'Rhythm: weight on the last part', 'Light first syllables, strong last', ['ស្រួល'], []),
  ],
}

/** The deck with levels: level 1 knows what stands before the first of these positions, level 2 before the second (and their bands say so). */
export const withLevels = (d: Deck, ...cuts: number[]): Deck => ({
  ...d,
  levels: cuts.map((pos, i) => ({ level: i + 1, pos })),
  notes: d.notes.map((n) => ({ ...n, band: (cuts.filter((c) => n.pos >= c).length + 1) as Band })),
})

/** A mini-dialogue, shaped the way deck/build.py exports one: a listen-only note with lines. */
export const dialogue: Note = note({
  id: 'dlg-water',
  pos: 10,
  dir: 'L',
  theme: 'talk',
  band: 2,
  km: 'ញ៉ាំ អី បង? · ទឹក មួយ',
  r: 'nyam ey bong? · tuk muoy',
  en: 'Ordering a drink',
  ctx: '🍜 at a noodle stall',
  audio: 'l1.mp3',
  audioSlow: 'l1-slow.mp3',
  lines: [
    { who: 'vendor', spk: 'f', km: 'ញ៉ាំអីបង?', r: 'nyam ey bong?', en: 'What will you have?', audio: 'l1.mp3', audioSlow: 'l1-slow.mp3' },
    { who: 'you', spk: 'm', km: 'ទឹកមួយ', r: 'tuk muoy', en: 'One mineral water, please', audio: 'l2.mp3', audioSlow: 'l2-slow.mp3' },
  ],
})

/** The fixture deck plus the dialogue (last in study order). */
export const deckWithDialogue: Deck = {
  ...deck,
  themes: [...deck.themes, { id: 'talk', label: 'Conversations', emoji: '💬' }],
  notes: [...deck.notes, dialogue],
}
