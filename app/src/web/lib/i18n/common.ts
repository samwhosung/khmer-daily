// Interface text shared across screens: navigation, common buttons, deck errors, time words.
// English is the Khmer course's interface; km is the English course's (Khmer UI).
const en = {
  nav: { today: 'Today', phrases: 'Phrases', stats: 'Stats', settings: 'Settings' },
  close: 'Close',
  done: 'Done',
  back: 'Back',
  cancel: 'Cancel',
  save: 'Save',
  tryAgain: 'Try again',
  loading: 'Loading…',
  deckOffline: 'You’re offline. Connect to the internet, then try again.',
  deckFailed: 'Couldn’t load the phrases. Check your internet, or try again in a minute.',
  /** The round play button's default name, and the "🐢 slow" pill (components/ui/PlayButton). */
  playAudio: 'Play audio',
  slow: 'slow',
  /** Time words for lib format helpers (components/ui/format.ts). */
  time: {
    now: 'now',
    justNow: 'just now',
    yesterday: 'yesterday',
    inMinutes: (n: number) => `in ${n} min`,
    inHours: (n: number) => `in ${n} ${n === 1 ? 'hour' : 'hours'}`,
    inDays: (n: number) => `in ${n} ${n === 1 ? 'day' : 'days'}`,
    inWeeks: (n: number) => `in ${n} ${n === 1 ? 'week' : 'weeks'}`,
    inMonths: (n: number) => `in ${n} ${n === 1 ? 'month' : 'months'}`,
    inYears: (n: number) => `in ${n} ${n === 1 ? 'year' : 'years'}`,
    minutesAgo: (n: number) => `${n} min ago`,
    hoursAgo: (n: number) => `${n} ${n === 1 ? 'hour' : 'hours'} ago`,
    daysAgo: (n: number) => `${n} days ago`,
    minutes: (m: number) => `${m} min`,
    hours: (h: number) => `${h} h`,
    /** Each number keeps its unit where the line is too short for both. */
    hoursMinutes: (h: number, m: number) => `${h}\u00a0h ${m}\u00a0min`,
  },
}

const km: typeof en = {
  nav: { today: 'ថ្ងៃនេះ', phrases: 'ឃ្លា', stats: 'ស្ថិតិ', settings: 'ការកំណត់' },
  close: 'បិទ',
  done: 'រួចរាល់',
  back: 'ត្រឡប់ក្រោយ',
  cancel: 'បោះបង់',
  save: 'រក្សាទុក',
  tryAgain: 'សាកម្តងទៀត',
  loading: 'កំពុងផ្ទុក…',
  deckOffline: 'គ្មានអ៊ីនធឺណិតទេ។ សូមបើក Wi-Fi ឬអ៊ីនធឺណិតទូរស័ព្ទ រួចចុច “សាកម្តងទៀត”។',
  deckFailed: 'បើកឃ្លាមិនបានទេ។ សូមពិនិត្យអ៊ីនធឺណិត ឬរង់ចាំបន្តិច រួចសាកម្តងទៀត។',
  playAudio: 'ចាក់សំឡេង',
  slow: 'យឺតៗ',
  time: {
    now: 'ឥឡូវ',
    justNow: 'មុននេះបន្តិច',
    yesterday: 'ម្សិលមិញ',
    inMinutes: (n) => `${n} នាទីទៀត`,
    inHours: (n) => `${n} ម៉ោងទៀត`,
    inDays: (n) => `${n} ថ្ងៃទៀត`,
    inWeeks: (n) => `${n} សប្តាហ៍ទៀត`,
    inMonths: (n) => `${n} ខែទៀត`,
    inYears: (n) => `${n} ឆ្នាំទៀត`,
    minutesAgo: (n) => `${n} នាទីមុន`,
    hoursAgo: (n) => `${n} ម៉ោងមុន`,
    daysAgo: (n) => `${n} ថ្ងៃមុន`,
    minutes: (m) => `${m} នាទី`,
    hours: (h) => `${h} ម៉ោង`,
    hoursMinutes: (h, m) => `${h}\u00a0ម៉ោង ${m}\u00a0នាទី`,
  },
}

export default { en, km }
