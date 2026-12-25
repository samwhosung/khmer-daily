// Interface text: phrases (the phrasebook, a phrase's page, the word sheet, a note's answer side).
// English is the Khmer course's interface; km is the English course's (Khmer UI). See GLOSSARY.md.
import { num } from '../num'

const en = {
  list: {
    sub: (n: number) => `${num(n)} phrases, ready when you need them`,
    matches: (n: number, theme?: string): string => `${num(n)} ${n === 1 ? 'match' : 'matches'}${theme ? ` in ${theme}` : ''}`,
    nothing: (q: string, theme?: string): string => `${q ? `Nothing for “${q}”` : 'Nothing here yet'}${theme ? ` in ${theme}` : ''}`,
    /** "Try English, or spell it the way it sounds: “aw-kun”, “tlai pon-maan”." */
    hint: { lead: 'Try English, or spell it the way it sounds:', a: '“aw-kun”', b: '“tlai pon-maan”', end: '.' },
    clearSearch: 'Clear search',
    search: 'Search phrases',
    themes: 'Filter by topic',
    all: 'All',
    /** The first chip in the row of themes. On screen a theme is a "topic" too: one word for both. */
    allThemes: 'All topics',
    themesTitle: 'Topics',
    /** Under a theme: how many of its phrases he has started; before the first, only how many there are. */
    met: (met: number, total: number, talks?: boolean) => (met ? `${num(met)} of ${num(total)} started` : `${num(total)} ${talks ? 'conversation' : 'phrase'}${total === 1 ? '' : 's'}`),
    saved: 'Saved',
    recent: 'Recent',
    seeAll: 'See all',
    /** On a row: whose line it is, when it isn't both's. */
    youSay: 'you say',
    youHear: 'you hear',
    play: (r: string) => `Play “${r}”`,
    playConversation: (meaning: string) => `Play the conversation “${meaning}”`,
  },
  /** How well he knows a phrase: the filter chips and, for screen readers, the dot on each row. The same words on Today and in Stats (counts.ts). */
  show: {
    label: 'Filter by how well you know them',
    /** Everything he has met, the known and the tricky ones too. */
    started: 'Started',
    known: 'Known well',
    tricky: 'Tricky',
    new: 'New',
    saved: 'Saved',
    none: 'No phrases here right now',
    noTricky: 'Nothing tricky right now',
    noKnown: 'Nothing here yet. A phrase moves here once you’ve remembered it for a few weeks.',
  },
  /** Headings inside a long theme, until the deck brings its own groups. */
  groups: { phrases: 'Phrases', questions: 'Questions', words: 'Words', more: 'More' },
  learn: {
    button: (n: number, _talks?: boolean): string => (n === 1 ? 'Learn this one next' : `Learn ${n} of these next`),
    linedUp: (n: number, talks?: boolean): string => `Up next: ${n} ${talks ? 'conversation' : 'phrase'}${n === 1 ? '' : 's'}`,
    undo: 'Undo',
    /** Under it: phrases of this list that his starting level leaves out, and the button that takes the first of them. */
    leftOut: (n: number): string => `Your level skips ${num(n)} easier ${n === 1 ? 'one' : 'ones'}.`,
    leftOutButton: (n: number): string => (n === 1 ? 'Learn that one' : `Learn ${n} of those`),
  },
  /** The search box in use, and its results (components/phrases/SearchResults). */
  search: {
    // Short: beside Cancel a small phone has room for about 165 px.
    placeholder: 'English or Khmer',
    /** On the row that opens a theme, a heading or a set called what he typed. */
    size: (n: number, talks?: boolean): string => `${num(n)} ${talks ? 'conversation' : 'phrase'}${n === 1 ? '' : 's'}`,
    /** An everyday word that no phrase has. Under it: "I need this phrase". */
    missing: (word: string) => `“${word}” isn’t in the app yet`,
    /** A Khmer word the deck doesn't have, above the one that's a letter away from it. */
    didYouMean: (typed: string, word: string) => `There’s no ${typed} in the app yet. Did you mean ${word}?`,
    /** Section headings. The chosen theme's matches come first, the other themes' under "Elsewhere". */
    noneIn: (theme: string) => `Nothing in ${theme}`,
    elsewhere: 'Elsewhere',
    soundsLike: 'Sounds like',
    close: 'Close matches',
    words: 'Words',
    /** A pasted message: its words with their meanings, then what he could answer. */
    message: 'Word by word',
    replies: 'You could answer',
    /** On a price or number: opens the big Khmer to hand over the phone. */
    showThem: 'Show someone',
    /** A price nobody can pay exactly: $19.99 is said as twenty dollars. */
    about: (price: string) => `About ${price}`,
    /** Sends what he typed to whoever writes the phrases. */
    need: 'I need this phrase',
    needSub: 'Sends what you typed, so it can be added',
    needSent: 'Thanks! Sent.',
    needFailed: 'Couldn’t send that. Please try again.',
  },
  page: {
    gone: 'Can’t find this phrase',
    /** Its page while "Bedroom, nightlife & swearing" is off (never in Say English). */
    switchedOff: 'This phrase is hidden. Turn on Bedroom, nightlife & swearing in Settings to see it.',
    openSettings: 'Open Settings',
    backToPhrases: 'Back to Phrases',
    flag: (dialogue: boolean): string => `Flag a problem with this ${dialogue ? 'conversation' : 'phrase'}`,
    yourProgress: 'Your progress',
    /** Above an answer phrase: the question it answers, linked. */
    answers: 'Answers',
    browse: 'Browse phrases',
    prev: 'Previous phrase',
    next: 'Next phrase',
    showThem: 'Show someone',
    copy: 'Copy',
    copied: 'Copied',
    /** On the button for a moment, where the browser doesn't let a page copy. */
    noCopy: 'Can’t copy',
    save: 'Save',
    unsave: 'Remove from Saved',
    savedSub: 'Saved phrases are at the top of Phrases',
    /** Whose voice plays, for a phrase recorded in both. */
    voice: 'Voice',
    him: 'Him',
    her: 'Her',
  },
  /** NoteProgress: how a note's listen and say cards are doing. */
  progress: {
    understanding: 'Understanding it',
    saying: 'Saying it',
    // Practice cards (decisions/0009).
    replying: 'Answering it',
    inScene: 'In a situation',
    yourTurn: 'Your turn in it',
    hidden: 'Hidden',
    hiddenDetail: 'You chose not to study it',
    skippedToday: 'Skipped today',
    backTomorrow: 'Back tomorrow',
    upNext: 'Up next',
    upNextDetail: 'One of your next new phrases',
    leftOut: 'Left out',
    leftOutDetail: 'Below your starting level',
    notStarted: 'Not started',
    started: 'Started',
    knownWell: 'Known well',
    stillTricky: 'Still tricky',
    nextReview: (when: string) => `Next review: ${when}`,
    learnItNext: 'Learn it next',
    learnTalkNext: 'Learn it next',
    /** Takes "Don't show this again" back. */
    showAgain: 'Show it again',
  },
  /** NoteBack, RomanText. */
  note: {
    reply: 'Reply',
    /** Over a phrase's `ctx`: who says it and where. It fits a line of his own ("you, ordering") as well as somebody else's. */
    situation: 'Situation',
    /** When the answer in the note is the other person's (reply_by: them). */
    theirReply: 'They answer',
    /** Where he answers: over the note, which is about the phrase that was said to him. */
    aboutTheirs: 'About what they said',
    hear: (r: string) => `Hear “${r}”`,
  },
  word: {
    title: 'Word',
    /** Say Khmer: another word our spelling writes the same, with its sound beside it. */
    alike: (r: string, meaning: string) => `Also written ${r}: “${meaning}”, a different sound`,
    playAlike: (r: string, meaning: string) => `Play ${r}, “${meaning}”`,
    label: (r: string) => `Word: ${r}`,
    inPhrases: (n: number): string => `In ${n} ${n === 1 ? 'phrase' : 'phrases'}`,
    showAll: (n: number) => `Show all ${n}`,
  },
}

const km: typeof en = {
  list: {
    sub: (n) => `${num(n)} ឃ្លា ត្រៀមរួចសម្រាប់ពេលត្រូវការ`,
    matches: (n, theme) => `រកឃើញ ${num(n)} ឃ្លា${theme ? ` ក្នុង ${theme}` : ''}`,
    nothing: (q, theme) =>
      q ? `រកមិនឃើញ “${q}”${theme ? ` ក្នុង ${theme}` : ''}` : theme ? `មិនទាន់មានឃ្លាក្នុង ${theme} ទេ` : 'មិនទាន់មានអ្វីនៅទីនេះទេ',
    // Both languages work in the English course's search (lib/search).
    hint: { lead: 'សាកវាយជាភាសាអង់គ្លេស ឬភាសាខ្មែរ៖', a: '“how much”', b: '“អរគុណ”', end: '។' },
    clearSearch: 'លុបការស្វែងរក',
    search: 'ស្វែងរកឃ្លា',
    themes: 'រើសតាមប្រធានបទ',
    all: 'ទាំងអស់',
    allThemes: 'ប្រធានបទទាំងអស់',
    themesTitle: 'ប្រធានបទ',
    met: (met, total, talks) => (met ? `បានចាប់ផ្តើម ${num(met)}/${num(total)}` : `${num(total)} ${talks ? 'ការសន្ទនា' : 'ឃ្លា'}`),
    saved: 'បានរក្សាទុក',
    recent: 'ទើបបើកមើល',
    seeAll: 'មើលទាំងអស់',
    youSay: 'សម្រាប់និយាយ',
    youHear: 'សម្រាប់ស្តាប់',
    play: (r) => `ចាក់ “${r}”`,
    playConversation: (meaning) => `ចាក់ការសន្ទនា “${meaning}”`,
  },
  show: {
    label: 'រើសតាមចាំបានប៉ុណ្ណា',
    started: 'បានចាប់ផ្តើម',
    known: 'ចាំច្បាស់',
    tricky: 'ពិបាកចាំ',
    new: 'ថ្មី',
    saved: 'បានរក្សាទុក',
    none: 'ឥឡូវគ្មានឃ្លានៅទីនេះទេ',
    noTricky: 'ឥឡូវគ្មានឃ្លាពិបាកចាំទេ',
    noKnown: 'មិនទាន់មានទេ។ ឃ្លាដែលអ្នកនៅចាំបានច្រើនសប្តាហ៍ នឹងមកនៅទីនេះ។',
  },
  groups: { phrases: 'ឃ្លា', questions: 'សំណួរ', words: 'ពាក្យ', more: 'ផ្សេងៗ' },
  learn: {
    button: (n, talks) => `រៀន ${n} ${talks ? 'ការសន្ទនា' : 'ឃ្លា'}ពីទីនេះបន្ទាប់`,
    linedUp: (n, talks) => `រៀនបន្ទាប់៖ ${n} ${talks ? 'ការសន្ទនា' : 'ឃ្លា'}`,
    undo: 'ត្រឡប់វិញ',
    leftOut: (n) => `កម្រិតរបស់អ្នករំលង ${num(n)} ឃ្លាងាយៗ។`,
    leftOutButton: (n) => `រៀន ${n} ឃ្លាងាយៗនោះ`,
  },
  search: {
    placeholder: 'រកជាអង់គ្លេស ឬខ្មែរ',
    size: (n, talks) => `${num(n)} ${talks ? 'ការសន្ទនា' : 'ឃ្លា'}`,
    missing: (word) => `មិនទាន់មានពាក្យ “${word}” នៅទីនេះទេ`,
    didYouMean: (typed, word) => `មិនទាន់មានពាក្យ “${typed}” នៅទីនេះទេ។ ចង់រក “${word}” មែនទេ?`,
    noneIn: (theme) => `រកមិនឃើញក្នុង ${theme}`,
    elsewhere: 'ក្នុងប្រធានបទផ្សេង',
    soundsLike: 'សំឡេងស្រដៀងគ្នា',
    close: 'ឃ្លាស្រដៀងគ្នា',
    words: 'ពាក្យ',
    message: 'ម្តងមួយពាក្យ',
    replies: 'អ្នកអាចឆ្លើយថា',
    showThem: 'បង្ហាញគេ',
    about: (price) => `ប្រហែល ${price}`,
    need: 'ខ្ញុំត្រូវការឃ្លានេះ',
    needSub: 'ផ្ញើអ្វីដែលអ្នកបានវាយ ដើម្បីឲ្យយើងបន្ថែម',
    needSent: 'អរគុណ! បានផ្ញើហើយ។',
    needFailed: 'ផ្ញើមិនបានទេ។ សូមសាកម្តងទៀត។',
  },
  page: {
    gone: 'រកមិនឃើញឃ្លានេះទេ',
    // Never shown: the English course has no such phrases.
    switchedOff: 'ឃ្លានេះលាក់ទុក។ បើចង់មើល សូមបើក “រឿងលើគ្រែ និងពាក្យអាក្រក់” ក្នុងការកំណត់។',
    openSettings: 'បើកការកំណត់',
    backToPhrases: 'ត្រឡប់ទៅឃ្លា',
    flag: (dialogue) => `រាយការណ៍បញ្ហាពី${dialogue ? 'ការសន្ទនា' : 'ឃ្លា'}នេះ`,
    yourProgress: 'ការរីកចម្រើនរបស់អ្នក',
    answers: 'ឆ្លើយនឹង',
    browse: 'មើលឃ្លាម្តងមួយៗ',
    prev: 'ឃ្លាមុន',
    next: 'ឃ្លាបន្ទាប់',
    showThem: 'បង្ហាញគេ',
    copy: 'ចម្លង',
    copied: 'បានចម្លង',
    noCopy: 'ចម្លងមិនបាន',
    save: 'រក្សាទុក',
    unsave: 'ដកចេញពីការរក្សាទុក',
    savedSub: 'ឃ្លាដែលរក្សាទុក នៅខាងលើគេក្នុងទំព័រឃ្លា',
    voice: 'សំឡេង',
    him: 'ប្រុស',
    her: 'ស្រី',
  },
  progress: {
    understanding: 'ស្តាប់យល់',
    saying: 'និយាយបាន',
    replying: 'ឆ្លើយតបបាន',
    inScene: 'និយាយបានពេលត្រូវការ',
    yourTurn: 'និយាយក្នុងសន្ទនាបាន',
    hidden: 'បានលាក់',
    hiddenDetail: 'អ្នកបានលាក់វាពីមេរៀន',
    skippedToday: 'រំលងថ្ងៃនេះ',
    backTomorrow: 'ថ្ងៃស្អែកវាមកវិញ',
    upNext: 'រៀនបន្ទាប់',
    upNextDetail: 'ឃ្លាថ្មីមួយដែលនឹងចេញឆាប់ៗ',
    leftOut: 'បានរំលង',
    leftOutDetail: 'ងាយជាងកម្រិតចាប់ផ្តើមរបស់អ្នក',
    notStarted: 'មិនទាន់ចាប់ផ្តើម',
    started: 'បានចាប់ផ្តើម',
    knownWell: 'ចាំច្បាស់',
    stillTricky: 'នៅពិបាកចាំ',
    nextReview: (when) => `រំលឹកបន្ទាប់៖ ${when}`,
    learnItNext: 'រៀនឃ្លានេះបន្ទាប់',
    learnTalkNext: 'រៀនការសន្ទនានេះបន្ទាប់',
    showAgain: 'បង្ហាញវិញ',
  },
  note: {
    reply: 'ឆ្លើយថា',
    situation: 'ស្ថានការណ៍',
    theirReply: 'គេឆ្លើយថា',
    aboutTheirs: 'អំពីឃ្លារបស់គេ',
    hear: (r) => `ស្តាប់ “${r}”`,
  },
  word: {
    title: 'ពាក្យ',
    alike: (r, meaning) => `មានពាក្យមួយទៀតសរសេរ ${r} ដែរ៖ “${meaning}” តែអានខុសគ្នា`,
    playAlike: (r, meaning) => `ចាក់ ${r} “${meaning}”`,
    label: (r) => `ពាក្យ៖ ${r}`,
    inPhrases: (n) => `មានក្នុង ${n} ឃ្លា`,
    showAll: (n) => `បង្ហាញទាំង ${n}`,
  },
}

export default { en, km }
