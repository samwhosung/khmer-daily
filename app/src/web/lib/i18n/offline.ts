// Interface text: the sounds for when there's no signal (components/settings/OfflineAudio, components/today/SoundsTip; how a download goes and
// what can go wrong with it is in settings.ts and load.ts), and signing out without a connection. See GLOSSARY.md.
const en = {
  title: 'Sounds without signal',
  /** The three sets, smallest first (lib/soundSets.ts). */
  soon: 'Your phrases and the next two weeks',
  topics: 'Your topics',
  all: 'Everything',
  /** What's left to get; `more` when some of it is on the phone. The number and MB stay on one line. */
  size: (mb: number, more: boolean): string => `About ${mb}\u00a0MB${more ? ' more' : ''}`,
  saved: 'Saved on this device',
  download: 'Download',
  /** A big one: asked once before it starts. */
  sure: (mb: number) => `About ${mb}\u00a0MB. Better on Wi-Fi.`,
  /** Offered once on Today (components/today/SoundsTip). */
  tip: {
    title: 'No signal sometimes?',
    body: (mb: number) => `Save the sounds of your next two weeks (${mb}\u00a0MB).`,
    /** After it, for a big one. */
    big: 'Better on Wi-Fi.',
    save: 'Save them',
  },
  /** Signing out: the last backup didn't get through. */
  signOut: 'No connection right now. You’ll need one to sign in again.',
}

const km: typeof en = {
  title: 'សំឡេងពេលគ្មានអ៊ីនធឺណិត',
  soon: 'ឃ្លារបស់អ្នក និងឃ្លាសម្រាប់ 2 សប្តាហ៍ខាងមុខ',
  topics: 'ប្រធានបទរបស់អ្នក',
  all: 'ទាំងអស់',
  size: (mb, more) => `ប្រហែល ${mb}\u00a0MB${more ? ' ទៀត' : ''}`,
  saved: 'មាននៅលើទូរស័ព្ទនេះហើយ',
  download: 'ទាញយក',
  sure: (mb) => `ប្រហែល ${mb}\u00a0MB។ ប្រើ Wi-Fi ល្អជាង។`,
  tip: {
    title: 'ពេលខ្លះគ្មានអ៊ីនធឺណិតមែនទេ?',
    body: (mb) => `ទាញយកសំឡេងសម្រាប់ 2 សប្តាហ៍ខាងមុខទុកសិន (${mb}\u00a0MB)។`,
    big: 'ប្រើ Wi-Fi ល្អជាង។',
    save: 'ទាញយក',
  },
  signOut: 'ឥឡូវនេះគ្មានអ៊ីនធឺណិតទេ។ ពេលចូលវិញ ត្រូវមានអ៊ីនធឺណិត។',
}

export default { en, km }
