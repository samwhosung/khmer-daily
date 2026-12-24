// The texts of a recorder's first screen and of "Check phrases": Khmer first, English under it, like strings.ts.
import open from '../../lib/i18n/open'
import type { Reason } from '@shared/checks'
import type { Bi } from './strings'

const bi = (km: string, en: string): Bi => ({ km, en })

export const C = {
  // The link's first screen
  thanks: bi(
    'អរគុណដែលជួយ! AI ជាអ្នកសរសេរឃ្លាក្នុងកម្មវិធីនេះ។ មិនទាន់មានអ្នកនិយាយខ្មែរណាអានអស់ទេ ដូច្នេះមានឃ្លាខ្លះខុស ឬស្តាប់ទៅចម្លែក។ មានតែអ្នកចេះខ្មែរទេ ទើបដឹង។',
    `Thank you for helping! ${open.en.aiWrote} Only someone who speaks Khmer can tell.`,
  ),
  check: bi('ពិនិត្យឃ្លា', 'Check phrases'),
  checkBody: bi('អានឃ្លាខ្លីៗ ហើយចុចប៉ុណ្ណោះ មិនបាច់សរសេរទេ។ ឈប់ពេលណាក៏បាន។', 'Read short phrases and just tap. No writing. Stop any time.'),
  record: bi('ថតសំឡេងរបស់អ្នក', 'Record your voice'),
  recordBody: bi('អានពាក្យ និងឃ្លាខ្លីៗឲ្យឮៗ នៅកន្លែងស្ងាត់។', 'Read words and short phrases out loud, somewhere quiet.'),

  // Checking
  app: bi('ភាសា', 'Language'),
  khmer: bi('ខ្មែរ', 'Khmer'),
  english: bi('អង់គ្លេស', 'English'),
  promptKhmer: bi('គេនិយាយបែបនេះមែនទេ?', 'Do people say it like this?'),
  promptEnglish: bi('ន័យជាភាសាខ្មែរនេះ ត្រូវទេ?', 'Is the Khmer meaning right?'),
  promptLines: bi('គេនិយាយគ្នាបែបនេះមែនទេ?', 'Do people talk like this?'),
  question: bi('យើងចង់សួរ', 'Our question'),
  others: bi('អ្នកផ្សេងនិយាយថា', 'Someone else would say'),
  /** Where the Khmer depends on it: who says it, to whom, or who “you” is in a conversation. */
  bySomeone: { man: bi('ប្រុសនិយាយ', 'A man says it'), woman: bi('ស្រីនិយាយ', 'A woman says it') },
  toSomeone: { man: bi('និយាយជាមួយប្រុស', 'Said to a man'), woman: bi('និយាយជាមួយស្រី', 'Said to a woman') },
  youAre: { man: bi('“you” ជាប្រុស', '“you” is a man'), woman: bi('“you” ជាស្រី', '“you” is a woman') },
  answer: bi('គេឆ្លើយថា', 'They answer'),
  theyAnswer: (km: string, en: string) => bi(`គេឆ្លើយថា៖ ${km}`, `They answer: “${en}”`),
  play: bi('ស្តាប់', 'Listen'),
  voice: bi('សំឡេងកុំព្យូទ័រ៖ មើលតែពាក្យបានហើយ', 'A computer voice: only the words matter'),
  noSound: bi('ចាក់សំឡេងមិនបាន', 'Couldn’t play the sound'),
  right: bi('ត្រូវហើយ', 'Right'),
  change: bi('មិនសូវត្រូវទេ', 'Not quite'),
  unsure: bi('មិនច្បាស់', 'Not sure'),
  enough: bi('ល្មមហើយថ្ងៃនេះ អរគុណ', 'Enough for today'),
  counts: (today: number, all: number) => bi(`ថ្ងៃនេះ ${today} · សរុប ${all}`, `${today} today · ${all} in all`),

  /** /help, on top: how far this round is. */
  place: (n: number, of: number) => bi(`ឃ្លាទី ${n} ក្នុង ${of}`, `phrase ${n} of ${of}`),

  // "Which one do people say?" (The situation can be about somebody else.)
  which: bi('គេនិយាយមួយណា?', 'Which one do people say?'),
  bothFine: bi('បានទាំងពីរ', 'Both are fine'),
  allFine: bi('បានទាំងអស់', 'All are fine'),
  none: bi('អត់មានមួយណាទេ', 'None of these'),

  // "Not quite" and "None of these"
  how: bi('អ្នកនិយាយយ៉ាងម៉េច? ចុចតែមួយបានហើយ', 'How would you say it? One tap is enough'),
  another: bi('ខ្ញុំនិយាយផ្សេង', 'I’d say it another way'),
  wrong: bi('ឬខុសត្រង់ណា?', 'Or what’s wrong with it?'),
  wrongAll: bi('ឬខុសត្រង់ណា?', 'Or what’s wrong with them?'),
  write: bi('សរសេរខ្លួនឯង (បើចង់)', 'Write it yourself (if you like)'),
  theirs: bi('អ្នកនិយាយយ៉ាងម៉េច? កែនៅទីនេះ', 'How would you say it? Change it here'),
  comment: bi('ចង់ប្រាប់អីទៀតទេ? (មិនចាំបាច់)', 'Anything else? (optional)'),
  /** Under a correction; /help says it on its first screen too. */
  reuse: bi(open.km.reuse, open.en.reuse),
  send: bi('ផ្ញើ', 'Send'),
  cancel: bi('បោះបង់', 'Cancel'),

  // Stopping
  thankYou: bi('អរគុណច្រើន!', 'Thank you so much!'),
  allDone: bi('ពិនិត្យអស់ហើយ!', 'That’s all of them!'),
  /** Nothing about a number when all of it was "not sure". */
  doneBody: (today: number) =>
    bi(
      `${today ? `ថ្ងៃនេះអ្នកពិនិត្យបាន ${today} ឃ្លា។ ` : ''}បិទទំព័រនេះបានហើយ។ ចង់បន្តពេលណា បើកតំណនេះម្តងទៀត។`,
      `${today ? `Phrases you checked today: ${today}. ` : ''}You can close this page. Open the link again whenever you like.`,
    ),
  wait: bi('ចាំបន្តិច កំពុងផ្ញើចម្លើយ។ កុំទាន់បិទ។', 'One moment, your answers are still being sent. Don’t close yet.'),
  goOn: bi('ពិនិត្យបន្ត', 'Keep checking'),
  refused: bi('ចម្លើយខ្លះរក្សាទុកមិនបាន។ សូមប្រាប់អ្នកដែលផ្ញើតំណនេះមក។', 'Some answers couldn’t be saved. Please tell the person who sent you this link.'),
  revoked: bi('តំណនេះត្រូវបានបិទហើយ។ ចម្លើយថ្មីផ្ញើមិនបានទេ។', 'This link was turned off. New answers can’t be sent.'),
}

/** What can be wrong with a phrase: a tap each. */
export const REASON_TEXT: Record<Reason, Bi> = {
  said: bi('គេមិននិយាយបែបនេះទេ', 'People don’t say it like this'),
  meaning: bi('ខុសន័យ', 'The meaning is wrong'),
  formal: bi('ដូចក្នុងសៀវភៅពេក', 'Too formal, like in a book'),
  rude: bi('មិនសូវគួរសម', 'Not polite enough'),
  spelling: bi('សរសេរខុស', 'Spelled wrong'),
}
