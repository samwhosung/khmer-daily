// The deck as exported by deck/build.py (app/content/deck.json) and, for English Daily, deck/build_en.py (deck-en.json).

export type Dir = 'L' | 'S' | 'LS'
export type Band = 1 | 2 | 3 | 4 | 5
/**
 * listen and say: a note's own two cards (from `dir`). The practice kinds (decisions/0009) are
 * extra cards on existing notes whose cue is the real situation: `reply` (hear it said to you,
 * answer), `scene` (a situation in words, say what fits), `turn` (a dialogue that stops at each
 * of your lines). A note lists them in `practice`.
 */
export type CardKind = 'listen' | 'say' | PracticeKind
export type PracticeKind = 'reply' | 'scene' | 'turn'
export const PRACTICE_KINDS: readonly PracticeKind[] = ['reply', 'scene', 'turn']
export const isPracticeKind = (k: string): k is PracticeKind => (PRACTICE_KINDS as readonly string[]).includes(k)

/**
 * Note text: plain text, or a bit of the language being learned that plays on tap. Khmer
 * bits show as romanization; English bits (the English course) as themselves.
 */
export type Segment = { t: string } | { km: string; r: string; audio?: string } | { en: string; audio?: string }

/**
 * One chip in a phrase's word breakdown: its key in the lexicon (`km`), as shown (`r`), and what it means in this
 * phrase (`g`). In English Daily the key is English in small letters ("can i get"), `r` "can I get", `g` Khmer.
 */
export interface WordChip {
  km: string
  r: string
  g: string
}

/** One line of a mini-dialogue, in its speaker's voice. */
export interface DialogueLine {
  /** Role label in English: "vendor", "you", "her mom"… */
  who: string
  spk: 'f' | 'm'
  km: string
  r: string
  en: string
  audio: string
  audioSlow: string
  /** His own line (who "you"; "អ្នក" in English Daily): the your-turn card stops here. */
  you?: boolean
  /** Every word with its meaning here, one-word lines too (missing on older decks). */
  words?: WordChip[]
  /** A hint for his line when the line before doesn't prompt it (English). */
  cue?: string
  /** His line is word for word this phrase: the your-turn card waits for it and hides its meaning. */
  noteId?: string
}

/** A note's natural answer: his, when somebody says the note to him, or theirs, when he says it. */
export interface Reply {
  km: string
  r: string
  en: string
  audio?: string
  audioSlow?: string
  /** Word chips, like a note's (empty for one word; missing on older decks). */
  words?: WordChip[]
  /** The phrase note this reply is, word for word (its say card teaches it). */
  noteId?: string
  /** Whose it can only be. 'them': the other person's (he asks, they answer), so no reply card. 'you': his ("My name is John"), so a scene's answer side leaves it out. */
  by?: 'them' | 'you'
}

export interface Note {
  id: string
  /** Study order (0-based); also the listen card's new-card position. */
  pos: number
  theme: string
  /** The topic it belongs to (Deck.topics). None: it is for everyone. */
  topic?: string
  /** Never taught before this phrase (its question, mostly), whatever topics are chosen. */
  after?: string
  band: Band
  dir: Dir
  km: string
  r: string
  en: string
  ctx: string
  spk: 'f' | 'm'
  /** Empty for single-word notes (in English Daily those have their one word). */
  words: WordChip[]
  note?: Segment[]
  /** The learner's natural answer; `audio` is in their own voice, like the say side. */
  reply?: Reply
  /**
   * File names under /content/audio/. `audio` is the listen-side voice (whoever
   * would say it to the learner; the other sex for most LS notes). `sayAudio` is
   * the learner's own voice, a man's or in a woman's deck a woman's, played on say
   * cards (present when dir has S).
   */
  audio: string
  audioSlow: string
  sayAudio?: string
  sayAudioSlow?: string
  /**
   * A mini-dialogue (theme "talk", dir "L"): its lines, played one after another.
   * The note's own fields still make sense for code that only knows phrases: `en` is
   * the title, `km`/`r` are the lines joined with " · ", `audio` is the first line's.
   */
  lines?: DialogueLine[]
  /**
   * Practice cards this note has (decisions/0009) and each one's new-card order, on the
   * note-position scale. Missing on older decks and on notes without any.
   */
  practice?: Partial<Record<PracticeKind, number>>
  /** The scene card's front: a situation in plain words that calls for this phrase. */
  scene?: string
  /** Other phrases (note ids) that also work in the scene. */
  also?: string[]
  /**
   * The line each front of the card shows above its prompt (decisions/0010), computed by the
   * build: `hear` on listen-type fronts (who says it to him), `say` on the Say front, and
   * `answers`, the note whose question this phrase answers (its meaning shows in a bubble).
   * Always present on new decks (`{}`: no line on any front); missing on older ones, which show
   * `ctx` everywhere. `bare`: `ctx` says nothing beside the meaning ("💬 anyone", "🔢 number"), so `situationOf` has none.
   */
  lead?: { hear?: string; say?: string; answers?: string; bare?: true }
  /** The heading it stands under inside its theme's list: "Ordering". Missing until the deck has groups. */
  group?: string
  /** Bedroom talk or strong swearing: hidden when he turns that off, and not in a recorder's normal batches. */
  adult?: true
  /** Words people type when they look for this phrase but that its English doesn't have, comma-separated: "toilet, restroom, wc". Never shown. */
  find?: string
  /** Other phrases (note ids) that are an equally right answer to this one's English. */
  same?: string[]
  /**
   * "Build it up": a long phrase in growing pieces from its end ("te?", "baan te?", "m'dong tiet
   * baan te?"), each in the learner's own voice. The whole phrase (sayAudio) is the last step and isn't listed.
   */
  chunks?: { km: string; r: string; audio: string }[]
}

/** A small hand-picked set for one occasion (deck/khmer/packs.yaml): "Heading out tonight". */
export interface Pack {
  id: string
  emoji: string
  title: string
  /** One line: when to use it. */
  blurb: string
  /** The note whose drawing stands for the pack. */
  cover: string
  /** Note ids, in the order the evening goes: what people say to him first. */
  notes: string[]
  adult?: true
  /** Of these, the ones he says elsewhere but hears on this occasion. */
  hear?: string[]
  /** And the ones people say to him elsewhere, with an answer to them, but he says here ("Are you ready yet?" on a date). */
  say?: string[]
  /** Words people type when this set is what they need, comma-separated: "angry guest, complain". Never shown. */
  find?: string
  /** Lines to text: shown one at a time with a Copy button. */
  send?: true
  /** The part of life it belongs to (Deck.topics). None: it is for everyone. */
  topic?: string
}

/** One sentence of "Mix it up": a frame he knows with words he knows. */
export interface PatternSentence {
  /** `mx-<pattern>-<hash>`; not a note, never scheduled. */
  id: string
  km: string
  r: string
  en: string
  /** Which of `words` fill the frame's slot: [first, how many]. */
  slot: [number, number]
  words: { km: string; r: string; g: string }[]
  /** The learner's own voice, normal speed. */
  audio: string
}

/** A sentence frame (deck/khmer/patterns.yaml): "I want to _". */
export interface Pattern {
  id: string
  en: string
  /** English Daily only: the frame in Khmer, "មាន_ទេ?". `en` and `r` are both the English there. */
  km?: string
  /** The frame's romanization with `_` for the slot: "knyom jong _". */
  r: string
  /** The phrase that taught him the frame: the pattern counts once he has met it. */
  like: string
  tip?: Segment[]
  items: PatternSentence[]
}

/**
 * The drawings (content/art.json, built by deck/art/build.mjs; English Daily's art-en.json by deck/build_en.py): what goes inside
 * <svg viewBox="0 0 120 120">, by note id. `clear` lists the ones that say their phrase without
 * words: the Pictures game uses only those.
 */
export interface ArtFile {
  version: string
  svg: Record<string, string>
  clear: string[]
}
export const ART_FILE = 'art.json'
export const ART_FILE_EN = 'art-en.json'
/** Khmer Daily's drawings that are different for a woman, and only those: they go over the others. */
export const ART_FILE_WOMAN = 'art-woman.json'
export const artFile = (course: Course) => (course === 'en' ? ART_FILE_EN : ART_FILE)

export type Dialogue = Note & { lines: DialogueLine[] }

/** What a card shows above its prompt: a line, and on an answer the question it answers. */
export interface Cue {
  line?: string
  said?: Note
}

/**
 * The cue above a card's prompt (decisions/0010). A scene card has none (the scene is the
 * situation); a Say card only where it decides the Khmer; the listen-type sides (listen, reply,
 * a dialogue, your turn) who is talking. A deck without `lead` shows its `ctx` on every side.
 */
export function cueFor(note: Note, kind: CardKind, getNote: (id: string) => Note | undefined): Cue | null {
  if (kind === 'scene') return null
  const lead = note.lead
  if (!lead) return note.ctx ? { line: note.ctx } : null
  if (kind === 'say') {
    const said = lead.answers ? getNote(lead.answers) : undefined
    return lead.say || said ? { line: lead.say, said } : null
  }
  return lead.hear ? { line: lead.hear } : null
}

/**
 * When a phrase is said: by whom and where ("🛺 a driver", "🍽️ you, ordering"). For places that show it whole; nothing where it's
 * anybody, or only a word.
 */
export const situationOf = (note: Note): string | undefined => (note.lead?.bare ? undefined : note.ctx)

export const isDialogue = (note: Note): note is Dialogue => !!note.lines?.length

/** Every clip of a dialogue, in order: normal speed, or slow. */
export const dialogueAudio = (note: Dialogue, slow = false) => note.lines.map((l) => (slow ? l.audioSlow : l.audio))

export interface Theme {
  id: string
  label: string
  emoji: string
  /** Its groups (Note.group), in the order the phrasebook shows them. */
  groups?: string[]
}

export interface Lexeme {
  km: string
  r: string
  g: string
  /** Word audio file under /content/audio/, if generated. */
  audio?: string
  /** The same word in the male voice (Piseth), normal speed. Missing on older decks. Which one the learner copies: ownWord(). */
  audioM?: string
  /** Ids of the tricky sounds (Deck.sounds) this word has, most important first, at most 3. Omitted when none. */
  sounds?: string[]
  /** Other words our spelling writes the same though they sound different (deck/khmer/homographs.txt), as lexicon keys. Omitted when none. */
  alike?: string[]
}

/** One side of a minimal pair: a word and its audio in both voices. */
export interface PairWord {
  km: string
  /** What its button shows: the lexicon romanization, or a distinguishing spelling where both words share one ("thaa"). */
  r: string
  g: string
  /** Female voice, normal speed. */
  audio: string
  /** Male voice, normal speed. */
  audioM: string
}

/** Two words that differ only in one tricky sound ("Hear the difference", the ear drill). */
export interface SoundPair {
  /** "snd-<soundId>-<n>", stable. */
  id: string
  a: PairWord
  b: PairWord
  note?: string
}

/**
 * A pronunciation guide for one sound the learner gets wrong: why it's hard, how to make it, a trick, how to check,
 * example words and minimal pairs.
 * The language being learned is a Segment inside the text, so it plays on tap. English Daily's guides are in Khmer.
 */
export interface SoundGuide {
  id: string
  title: string
  /** One line, at most about 60 characters: "No puff of air on k, j, t, p". */
  short: string
  hard: Segment[]
  steps: Segment[][]
  trick: Segment[]
  check: Segment[]
  /** Lexicon keys. */
  examples: string[]
  /** Empty for the rhythm guide. */
  pairs: SoundPair[]
}

/**
 * "What do you want Khmer for?" (decisions/0017): a part of life that isn't everyone's. The phrases of
 * the topics a learner picks come sooner, those of the others last (lib/plan.ts).
 */
export interface Topic {
  id: string
  emoji: string
  title: string
  /** What's in it, in a few words. */
  blurb: string
  /** The phrases it starts with, in order. */
  first?: string[]
  adult?: true
}

export type PriceKind = 'riel' | 'usd' | 'mixed'
/** English Daily's number drill also has clock times and phone numbers. */
export type DrillKind = PriceKind | 'time' | 'phone'

/** One spoken price for the price listening drill (generated by deck/build.py; build_en.py's number drill). */
export interface DrillPrice {
  id: string
  /** The amount in riel. Dollars count DRILL_RATE riel each, so amounts compare across currencies. A time: minutes after 12; a phone number: its digits. */
  value: number
  kind: DrillKind
  /** What the answer button shows: "2,500 riel", "$3", "$2.50", "$3 + 2,000 riel". */
  display: string
  /** The three wrong answers, from the build (English Daily: "$50" for "$15"). Without them lib/drill.ts makes them. */
  wrong?: string[]
  /** English Daily: how else it's said ("two thirty" where the clip says "half past two"). Missing from older decks. */
  also?: string[]
  /** Khmer as spoken, and its romanization. In English Daily `r` is the English as spoken and `km` its Khmer. */
  km: string
  r: string
  /** f = a vendor, m = a driver. `ctx` says which ("🛒 vendor"). */
  spk: 'f' | 'm'
  ctx: string
  audio: string
  audioSlow: string
}

/** Riel to the dollar, for comparing prices (DRILL_RATE in deck/builder/prices.py). */
export const DRILL_RATE = 4000

/**
 * The courses: 'km' teaches Khmer to English speakers (deck.json), 'en' teaches English to
 * Khmer speakers (deck-en.json). A note's fields keep their language in both: `en` is English
 * and `km` Khmer; `r` is the phrase as the learner reads it (romanized Khmer, or the English).
 * English-course ids start with `en-`, so the courses never share a card id in the event log.
 */
export type Course = 'km' | 'en'
export const COURSES: Course[] = ['km', 'en']
export const isCourse = (c: unknown): c is Course => c === 'km' || c === 'en'
/** Khmer changes with who speaks it (baat / jaa, bong / oun), so the build makes a deck for a man and one for a woman (decisions/0016). */
export type Learner = 'man' | 'woman'
export const deckFile = (course: Course, learner: Learner = 'man') => (course === 'en' ? 'deck-en.json' : learner === 'woman' ? 'deck-woman.json' : 'deck.json')
/** Every deck file the server hands out. */
export const DECK_FILES = [deckFile('km'), deckFile('km', 'woman'), deckFile('en')]
export const courseOf = (deck: Pick<Deck, 'course'>): Course => (deck.course === 'en' ? 'en' : 'km')

/**
 * Each course is its own app at its own address (decisions/0007): en.<domain> is English Daily,
 * anything else Khmer Daily. The client and the server both decide by host.
 */
export const courseForHost = (hostname: string): Course => (/^en\./i.test(hostname) ? 'en' : 'km')

/** The other app's address for an origin: https://example.com <-> https://en.example.com. */
export function originFor(course: Course, origin: string): string {
  const url = new URL(origin)
  const bare = url.hostname.replace(/^en\./i, '')
  url.hostname = course === 'en' ? `en.${bare}` : bare
  return url.origin
}

/** Whether a card id belongs to a course (English-course ids start with en-). */
export const isCourseCard = (cardId: string, course: Course) => cardId.startsWith('en-') === (course === 'en')

/** What a note (or a reply, or a dialogue line) shows in its course. */
export function face(course: Course, x: { km: string; r: string; en: string }): { target: string; meaning: string; script?: string } {
  return course === 'en' ? { target: x.r, meaning: x.km } : { target: x.r, meaning: x.en, script: x.km }
}

export interface Deck {
  /** Content hash; changes whenever anything in the deck changes. */
  version: string
  /** The course this deck teaches (missing on older decks = 'km'). */
  course?: Course
  /** Whose deck this is, when it isn't the man's. */
  learner?: Learner
  generatedAt: string
  /** A say card enters the new queue this many positions after its listen card. */
  sayDelay: number
  themes: Theme[]
  /** Parts of life to choose from. Missing from older decks. */
  topics?: Topic[]
  notes: Note[]
  /** Keyed by Khmer word; in English Daily by the English in small letters. */
  lexicon: Record<string, Lexeme>
  /** Listening drills. Missing from decks built before the price drill (an old offline copy). */
  drill?: { prices: DrillPrice[] }
  /**
   * Pronunciation guides, most important first; in Khmer Daily the last is "rhythm"
   * (stress), which has no pairs. Missing from older decks.
   */
  sounds?: SoundGuide[]
  /**
   * "Where are you starting?": the levels this deck has. A level leaves out what its bands hold (levelSkips);
   * `pos` is where that ends in the deck as built, for apps from before that rule. Missing from older decks
   * (then nothing is skipped).
   * `topicPos: 0` (English Daily): a level never leaves out the phrases of a topic.
   */
  levels?: { level: number; pos: number; topicPos?: number }[]
  /** Sets of phrases for one occasion, to learn in one go. Missing from older decks. */
  packs?: Pack[]
  /** Sentence frames for the "Mix it up" drill. */
  patterns?: Pattern[]
  /** What to say or show when it matters, most urgent first (the Emergency page). Missing from the English course and older decks. */
  emergency?: { label: string; notes: string[] }[]
}

/**
 * Whether a starting level leaves a phrase (or a conversation) out as known: by its own band, wherever it
 * stands. The first weeks hold lines of band 2 ("Can you speak slowly?") that whoever knows the basics still
 * wants. A topic counts one level later, or never (`topicPos: 0`): whoever gets by at the market can still be
 * new to talking in a classroom.
 */
export function levelSkips(deck: Deck, note: Note, level: number): boolean {
  const upTo = level === SAY_LEVEL ? 1 : level // whoever understands a lot knows the basics
  const has = deck.levels?.find((l) => l.level === upTo)
  if (!has) return false
  return note.topic ? has.topicPos !== 0 && note.band < upTo : note.band <= upTo
}

/**
 * "I understand a lot, I just can't say it": a choice beside the levels, kept in the same place (Settings.levels).
 * It leaves out what "I know the basics" does (hello, thank you), and of every other phrase he also says the listen
 * side (scheduler.ts dropListening). The highest number every version of the app and the server takes; an app that doesn't know it finds no such level in the
 * deck and leaves nothing out.
 */
export const SAY_LEVEL = 9

/** Where in the study order a level starts: after as many notes as it leaves out (lib/plan.ts puts those in front). */
export const levelStart = (deck: Deck, level: number): number => deck.notes.filter((n) => levelSkips(deck, n, level)).length

export interface CardRef {
  id: string
  noteId: string
  kind: CardKind
  /** New-card order across the whole deck. */
  order: number
}

export const cardId = (noteId: string, kind: CardKind) => `${noteId}:${kind}`

export function parseCardId(id: string): { noteId: string; kind: CardKind } {
  const i = id.lastIndexOf(':')
  return { noteId: id.slice(0, i), kind: id.slice(i + 1) as CardKind }
}

/** All cards of the deck in new-card order: each note's listen and say cards, then its practice cards. */
export function deckCards(deck: Deck): CardRef[] {
  const cards: CardRef[] = []
  for (const n of deck.notes) {
    const hasListen = n.dir.includes('L')
    if (hasListen) cards.push({ id: cardId(n.id, 'listen'), noteId: n.id, kind: 'listen', order: n.pos })
    if (n.dir.includes('S'))
      cards.push({
        id: cardId(n.id, 'say'),
        noteId: n.id,
        kind: 'say',
        order: hasListen ? n.pos + deck.sayDelay + 0.5 : n.pos,
      })
    for (const kind of PRACTICE_KINDS) {
      const order = n.practice?.[kind]
      if (typeof order === 'number') cards.push({ id: cardId(n.id, kind), noteId: n.id, kind, order })
    }
  }
  return cards.sort((a, b) => a.order - b.order)
}

/** The cards a practice card builds on: it waits until they have settled (scheduler). */
export function practicePrereqs(note: Note, kind: PracticeKind, notes: (id: string) => Note | undefined): string[] {
  if (kind === 'scene') return [cardId(note.id, 'say')]
  // The phrase a card is built on: its say card if he says it, else its listen card.
  const learned = (id: string | undefined) => {
    const other = id ? notes(id) : undefined
    return other ? [cardId(other.id, other.dir.includes('S') ? 'say' : 'listen')] : []
  }
  const own = cardId(note.id, 'listen')
  if (kind === 'turn') return [own, ...(note.lines ?? []).flatMap((l) => (l.you ? learned(l.noteId) : []))]
  return [own, ...learned(note.reply?.noteId)]
}

export const audioUrl = (file: string) => `/content/audio/${file}`

/**
 * Audio for one side of a note: say and scene cards use the learner's own voice when available;
 * every other kind the listen voice (a reply card's front is the note said to him).
 */
export function noteAudio(note: Note, kind: CardKind): { audio: string; slow: string } {
  return (kind === 'say' || kind === 'scene') && note.sayAudio
    ? { audio: note.sayAudio, slow: note.sayAudioSlow ?? note.audioSlow }
    : { audio: note.audio, slow: note.audioSlow }
}

/** The words a phrase is made of, as lexicon keys. In Khmer Daily one word alone has no chips: it is the word. */
export const wordKeys = (note: Pick<Note, 'km' | 'words'>): string[] =>
  note.words.length ? note.words.map((w) => w.km) : [note.km.replace(/[?!.,…។]/g, '').trim()]

/** How the phrasebook plays a note: the learner's own voice for anything they say, the other's for what they only hear. */
export const phrasebookSide = (note: Note): CardKind => (note.dir.includes('S') ? 'say' : 'listen')

/** The voice a learner copies: a man's, or in a woman's deck a woman's (decisions/0016). */
export const ownVoice = (deck: Pick<Deck, 'learner'>): 'f' | 'm' => (deck.learner === 'woman' ? 'f' : 'm')

/** One word in the learner's own voice (the other one where that's all there is). */
export const ownWord = (deck: Pick<Deck, 'learner'>, word: Pick<Lexeme, 'audio' | 'audioM'> | undefined): string | undefined =>
  ownVoice(deck) === 'm' ? (word?.audioM ?? word?.audio) : (word?.audio ?? word?.audioM)
