// Record mode's interface text: Khmer first (the recorders are Khmer speakers), English beside
// it, smaller. Hardcoded here, not in lib/i18n: these screens only exist in Khmer Daily, for
// the people recording it, and always show both languages.
import type { RecordVoice, SkipReason } from '@shared/api'
import type { RecordBatch } from '../../lib/recordQueue'
import type { TakeWarning } from './vad'

/** A bilingual string. */
export interface Bi {
  km: string
  en: string
}
const bi = (km: string, en: string): Bi => ({ km, en })

/**
 * The date of S.consent, kept with everybody who agreed to it. A new date shows the page again to people who
 * agreed to an older text, before they record more. The old texts are in git.
 */
export const CONSENT_VERSION = '2026-12-23'

export const S = {
  loading: bi('កំពុងបើក…', 'Loading…'),
  badLink: bi('តំណនេះប្រើលែងបានហើយ', 'This link doesn’t work anymore'),
  badLinkHelp: bi('សូមសុំតំណថ្មីពីអ្នកដែលផ្ញើវាមក។', 'Ask the person who sent it for a new link.'),
  loadFailed: bi('បើកមិនបាន។ ពិនិត្យអ៊ីនធឺណិត រួចសាកម្តងទៀត។', 'Couldn’t load. Check your internet and try again.'),
  retry: bi('សាកម្តងទៀត', 'Try again'),

  // Landing
  hello: (name: string) => bi(`សួស្តី ${name}!`, `Hi ${name}!`),
  intro: bi(
    'អរគុណដែលជួយ! ជនបរទេសកំពុងរៀននិយាយខ្មែរ ប៉ុន្តែសំឡេងកុំព្យូទ័រច្រើនតែបញ្ចេញសំឡេងខុស។ សំឡេងរបស់អ្នកនឹងជួយឱ្យពួកគេឮខ្មែរពិតៗ។ អានពាក្យ ឬឃ្លានីមួយៗ ម្តងមួយ ដូចអ្នកនិយាយធម្មតា។',
    'Thank you for helping! Foreigners are learning to speak Khmer, but the computer voice often says it wrong. Your voice lets them hear real Khmer. Read each word or phrase, one at a time, the way you normally talk.',
  ),
  /** What saying yes means; starting to record is the yes. Changed a word? Then CONSENT_VERSION too. */
  consentTitle: bi('សំឡេងរបស់អ្នក', 'Your voice'),
  consent: [
    bi(
      'សំឡេងរបស់អ្នកនឹងនៅក្នុងកម្មវិធីឥតគិតថ្លៃ ដែលអ្នកណាក៏បើកបាន។ គេឮសំឡេងអ្នក តែមិនដែលឃើញឈ្មោះអ្នកទេ។',
      'Your voice will be in a free app that anyone can open. People hear you but never see your name.',
    ),
    bi(
      'យើងរក្សាទុកសំឡេងដែលអ្នកថត នៅលើម៉ាស៊ីនមេរបស់កម្មវិធី និងក្នុងកុំព្យូទ័ររបស់អ្នកបង្កើតវា។ យើងមិនឲ្យវាទៅអ្នកផ្សេងទេ ហើយមិនយកវាទៅបង្កើតសំឡេងកុំព្យូទ័រទេ។',
      'We keep your recordings on the app’s server and on its maker’s computer. We don’t give them to anyone else, and we never use them to make a computer voice.',
    ),
    bi(
      'អ្នកឈប់ពេលណាក៏បាន។ បើអ្នកប្តូរចិត្ត ប្រាប់អ្នកដែលផ្ញើតំណនេះមក។ យើងនឹងលុបសំឡេងដែលអ្នកបានថត ហើយដកវាចេញពីកម្មវិធី។ តែបើមានគេរក្សាទុកក្នុងទូរស័ព្ទរបស់គេហើយ យើងយកវាមកវិញមិនបានទេ។',
      'You can stop at any time. If you change your mind, tell the person who sent you this link. We delete your recordings and take your voice out of the app. What someone has already saved on their phone, we can’t take back.',
    ),
  ],
  tipsTitle: bi('មុនចាប់ផ្តើម', 'Before you start'),
  tips: [
    {
      icon: 'quiet',
      title: bi('នៅកន្លែងស្ងាត់', 'Somewhere quiet'),
      body: bi('បិទកង្ហារ ម៉ាស៊ីនត្រជាក់ ហើយនៅឆ្ងាយពីផ្លូវ។ បន្ទប់ដែលមានពូក ឬវាំងនន សំឡេងល្អជាង។', 'Turn off the fan and AC, away from traffic. A room with a bed or curtains sounds best.'),
    },
    {
      icon: 'distance',
      title: bi('ទូរស័ព្ទឆ្ងាយពីមាត់ប្រហែល 20 សង់ទីម៉ែត្រ', 'Phone about 20 cm from your mouth'),
      body: bi('ប្រហែលមួយចំអាម។ កុំកាន់ជិតពេក។', 'About one hand-span. Not too close.'),
    },
    {
      icon: 'natural',
      title: bi('និយាយធម្មតា ដូចនិយាយជាមួយមិត្តភក្តិ', 'Say it naturally, like to a friend'),
      body: bi('កុំយឺតពេក កុំផ្លូវការពេក។', 'Not slow, not formal.'),
    },
    {
      icon: 'tap',
      title: bi('ចុចម្តង រួចនិយាយ', 'Tap once, then speak'),
      body: bi('ពេលនិយាយចប់ វាឈប់ថតដោយខ្លួនឯង។', 'It stops by itself when you finish.'),
    },
  ] as const,
  micTest: bi('សាកមីក្រូហ្វូនសិន', 'First, test the microphone'),
  micTestHow: bi('ចុចប៊ូតុង ហើយនិយាយអ្វីក៏បាន ឧ. «សួស្តី ខ្ញុំឈ្មោះ…»', 'Tap the button and say anything, e.g. “Hello, my name is…”'),
  micListen: bi('ស្តាប់សំឡេងខ្លួនឯង។ ឮច្បាស់ទេ?', 'Listen back. Does it sound clear?'),
  micGood: bi('ល្អហើយ ចាប់ផ្តើម', 'Sounds good, start'),
  micAgain: bi('សាកម្តងទៀត', 'Try again'),
  skipTest: bi('រំលងការសាក', 'Skip the test'),
  playBack: bi('ស្តាប់', 'Play'),

  // Mic errors
  micBlocked: bi('មីក្រូហ្វូនត្រូវបានបិទ', 'The microphone is blocked'),
  micBlockedAndroid: bi(
    'Android (Chrome)៖ ចុចរូប ⓘ ឬ 🔒 នៅខាងឆ្វេងអាសយដ្ឋានគេហទំព័រ → ការអនុញ្ញាត → មីក្រូហ្វូន → អនុញ្ញាត។ រួចផ្ទុកទំព័រឡើងវិញ។',
    'Android (Chrome): tap the ⓘ or 🔒 left of the address → Permissions → Microphone → Allow. Then reload the page.',
  ),
  micBlockedIphone: bi(
    'iPhone (Safari)៖ ចុច «ᴀA» នៅក្បែរអាសយដ្ឋាន → ការកំណត់គេហទំព័រ (Website Settings) → មីក្រូហ្វូន → អនុញ្ញាត។ រួចផ្ទុកទំព័រឡើងវិញ។',
    'iPhone (Safari): tap “ᴀA” by the address → Website Settings → Microphone → Allow. Then reload the page.',
  ),
  micInApp: bi(
    'បើអ្នកបើកតំណនេះក្នុង Telegram ឬ Facebook សូមបើកវាក្នុង Chrome ឬ Safari វិញ។',
    'If you opened this link inside Telegram or Facebook, open it in Chrome or Safari instead.',
  ),
  copyLink: bi('ចម្លងតំណ', 'Copy link'),
  copied: bi('បានចម្លង', 'Copied'),
  reload: bi('ផ្ទុកឡើងវិញ', 'Reload'),
  micNone: bi('រកមីក្រូហ្វូនមិនឃើញ។', 'No microphone found.'),
  micBusy: bi('កម្មវិធីផ្សេងកំពុងប្រើមីក្រូហ្វូន (ឧ. ការហៅទូរស័ព្ទ)។ បិទវា រួចសាកម្តងទៀត។', 'Another app is using the microphone (a call?). Close it and try again.'),
  micUnsupported: bi('កម្មវិធីរុករកនេះថតសំឡេងមិនបាន។ សូមប្រើ Chrome ឬ Safari។', 'This browser can’t record. Please use Chrome or Safari.'),
  micFailed: bi('ថតមិនបាន។ សាកម្តងទៀត។', 'Recording didn’t work. Try again.'),

  // Batches
  batch: {
    sounds: bi('សំឡេងពិបាក', 'Tricky sounds'),
    phrases: bi('ឃ្លា', 'Phrases'),
    talk: bi('ការសន្ទនា', 'Conversations'),
    words: bi('ពាក្យ', 'Words'),
    adult: bi('រឿងលើគ្រែ និងពាក្យអាក្រក់', 'Bedroom and swearing'),
  } satisfies Record<RecordBatch, Bi>,
  batchHint: {
    sounds: bi('ពាក្យខ្លីៗ ដែលជនបរទេសច្រើនតែបញ្ចេញខុស។ និយាយធម្មតា កុំបញ្ចេញខ្លាំងពេក។', 'Short words foreigners often get wrong. Say them normally, don’t exaggerate.'),
    phrases: bi('ឃ្លាប្រចាំថ្ងៃ និងចម្លើយ', 'Everyday phrases and their answers'),
    talk: bi('ឃ្លាពីការសន្ទនាខ្លីៗ', 'Lines from short conversations'),
    words: bi('ពាក្យនីមួយៗ', 'Single words'),
    adult: bi('មិនចង់និយាយឃ្លាណា រំលងបាន', 'Skip anything you’d rather not say'),
  } satisfies Record<RecordBatch, Bi>,
  parts: bi('ផ្នែក', 'Parts'),
  total: (done: number, all: number) => bi(`សរុប ${done} / ${all}`, `${done} of ${all} in all`),

  // Upload status
  saved: bi('រក្សាទុករួច', 'All saved'),
  uploading: (n: number) => bi(`កំពុងផ្ញើ ${n}`, `${n} uploading`),
  offline: bi('នឹងផ្ញើពេលមានអ៊ីនធឺណិត', 'Offline, will retry'),
  revoked: bi('តំណនេះត្រូវបានបិទ។ ការថតថ្មីមិនអាចផ្ញើបានទេ។', 'This link was turned off. New recordings can’t be sent.'),
  dropped: bi('មួយមិនអាចរក្សាទុកបាន។ សូមថតវាម្តងទៀត។', 'One recording couldn’t be saved. Please record it again.'),

  // Item
  question: bi('សំណួរ', 'Question'),
  questionHint: bi('អានជាសំណួរ', 'Read it as a question'),
  answers: bi('ឆ្លើយនឹង', 'Answer to'),
  pairWith: bi('ពាក្យស្រដៀង', 'Similar word'),
  sayNormally: bi('និយាយធម្មតា កុំបញ្ចេញខ្លាំងពេក', 'Say it normally, don’t exaggerate'),
  meaning: bi('អត្ថន័យ', 'Meaning'),

  // Record button
  tapToRecord: bi('ចុចដើម្បីថត', 'Tap to record'),
  asking: bi('សុំប្រើមីក្រូហ្វូន…', 'Asking for the microphone…'),
  speakNow: bi('និយាយឥឡូវ', 'Speak now'),
  listening: bi('កំពុងថត… ចុចដើម្បីឈប់', 'Recording… tap to stop'),
  stopLabel: bi('ឈប់ថត', 'Stop recording'),
  recordLabel: bi('ថត', 'Record'),

  // Review
  keep: bi('រក្សាទុក', 'Keep'),
  again: bi('ថតទៀត', 'Again'),
  warning: {
    none: bi('មិនឮសំឡេងសោះ។ ពិនិត្យមីក្រូហ្វូន ហើយថតម្តងទៀត។', 'Didn’t hear anything. Check the microphone and record again.'),
    quiet: bi('សំឡេងតិចពេក។ និយាយខ្លាំងបន្តិច ឬកាន់ទូរស័ព្ទជិតជាងនេះ។', 'Too quiet. Speak up a little or hold the phone closer.'),
    clipped: bi('សំឡេងខ្លាំងពេក ហើយបែក។ កាន់ទូរស័ព្ទឆ្ងាយបន្តិច។', 'Too loud, it distorts. Hold the phone a little further away.'),
    short: bi('ខ្លីពេក ប្រហែលជាបាត់ពាក្យខ្លះ។', 'Very short; part of it may be cut off.'),
    cut: bi('វាឈប់មុនពេលអ្នកនិយាយចប់។ ថតម្តងទៀត។', 'It stopped before you finished. Record it again.'),
  } satisfies Record<TakeWarning, Bi>,
  tooShort: bi('ខ្លីពេក មិនអាចរក្សាទុកបាន។ ថតម្តងទៀត។', 'Too short to keep. Record it again.'),

  // Done item
  recorded: bi('បានថតហើយ', 'Recorded'),
  skippedState: bi('បានរំលង', 'Skipped'),
  pendingState: bi('កំពុងផ្ញើ…', 'Sending…'),
  errorState: bi('មិនបានរក្សាទុក ថតម្តងទៀត', 'Not saved, record again'),
  rerecord: bi('ថតថ្មី', 'Record again'),
  continue: bi('បន្ត', 'Continue'),

  // Skip
  skip: bi('រំលង', 'Skip'),
  skipTitle: bi('ហេតុអ្វីរំលង?', 'Why skip it?'),
  reasons: {
    unnatural: bi('យើងមិននិយាយបែបនេះទេ', 'We don’t say it like this'),
    wrong: bi('ភាសាខ្មែរនេះខុស', 'The Khmer is wrong'),
    'other-gender': bi('', ''), // depends on the recorder's voice: otherGender()
    'rather-not': bi('ខ្ញុំមិនចង់និយាយឃ្លានេះទេ', 'I’d rather not say this'),
    other: bi('ផ្សេងទៀត', 'Other'),
  } satisfies Record<SkipReason, Bi>,
  otherGender: (voice: RecordVoice) => (voice === 'f' ? bi('មានតែប្រុសទេ ដែលនិយាយបែបនេះ', 'Only a man would say this') : bi('មានតែស្រីទេ ដែលនិយាយបែបនេះ', 'Only a woman would say this')),
  notePlaceholder: bi('គួរនិយាយយ៉ាងម៉េចវិញ? (មិនចាំបាច់)', 'How would you say it? (optional)'),
  noteLabel: bi('កំណត់ចំណាំ', 'Note'),
  skipConfirm: bi('រំលង', 'Skip'),

  // Navigation
  back: bi('ត្រឡប់ក្រោយ', 'Back'),
  list: bi('បញ្ជី', 'List'),
  help: bi('ជំនួយ', 'Tips'),
  close: bi('បិទ', 'Close'),
  stTodo: bi('នៅសល់', 'To do'),
  stDone: bi('រួច', 'Done'),
  stSkipped: bi('រំលង', 'Skipped'),
  stRejected: bi('ត្រូវថតម្តងទៀត', 'Record again'),

  // End of batch
  greatWork: bi('អស្ចារ្យណាស់!', 'Great work!'),
  batchDone: (b: Bi) => bi(`ផ្នែក «${b.km}» រួចរាល់ហើយ`, `“${b.en}” is done`),
  counts: (ok: number, skipped: number) => bi(`ថតបាន ${ok} · រំលង ${skipped}`, `${ok} recorded · ${skipped} skipped`),
  nextBatch: (b: Bi) => bi(`បន្តទៅ «${b.km}»`, `Go on to “${b.en}”`),
  takeBreak: bi('សម្រាកសិន', 'Take a break'),
  breakTitle: bi('សម្រាកបន្តិចសិន', 'Have a rest'),
  breakBody: bi('អាចបិទទំព័រនេះបាន។ ពេលបើកតំណនេះវិញ វានឹងបន្តពីកន្លែងដែលអ្នកឈប់។', 'You can close this page. When you open the link again, it picks up where you left off.'),
  breakWait: bi('រង់ចាំបន្តិច សំឡេងខ្លះនៅកំពុងផ្ញើ។ កុំទាន់បិទ។', 'Wait a moment, some recordings are still sending. Don’t close yet.'),
  allDone: bi('ថតរួចទាំងអស់ហើយ! អរគុណច្រើន!', 'Everything is recorded! Thank you so much!'),
  allDoneBody: bi('សំឡេងរបស់អ្នកនឹងជួយមនុស្សជាច្រើនឱ្យរៀនខ្មែរ។', 'Your voice will help a lot of people learn Khmer.'),
  keepGoing: bi('បន្តថត', 'Keep recording'),
  milestone: (n: number) => bi(`ថ្ងៃនេះ អ្នកថតបាន ${n} ហើយ!`, `You’ve recorded ${n} today!`),
  milestoneBody: bi('ល្អណាស់! បន្តទៀត ឬសម្រាកសិនក៏បាន។', 'Great work! Keep going, or have a rest.'),
  milestoneBig: bi('ច្រើនណាស់! អរគុណច្រើន។ សម្រាកបានហើយ ឬបន្តទៀតក៏បាន។', 'That’s a lot! Thank you so much. You’ve earned a rest, or keep going.'),
}

export const warningText = (w: TakeWarning) => S.warning[w]
