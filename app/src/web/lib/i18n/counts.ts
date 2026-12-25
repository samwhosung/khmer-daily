// Interface text: the one way of counting (lib/work.ts), on Today, at the end of a session, in Stats and in
// the phrasebook. Whatever Today promises (`left`) the end of the session reports in the same words (`done`).
// English is the Khmer course's interface; km is the English course's (Khmer UI). See GLOSSARY.md.
import { num } from '../num'

const phrases = (n: number) => `${num(n)} ${n === 1 ? 'phrase' : 'phrases'}`
const situations = (n: number) => `${n} ${n === 1 ? 'situation' : 'situations'}`
const newPhrases = (n: number) => `${n} new ${n === 1 ? 'phrase' : 'phrases'}`

const en = {
  /** The big line on Today. */
  aboutMinutes: (n: number) => `About ${n} ${n === 1 ? 'minute' : 'minutes'}`,
  /** The same with a session open: "About 3 minutes left". */
  minutesLeft: (n: number) => `About ${n} ${n === 1 ? 'minute' : 'minutes'} left`,
  /** "3 new phrases · 4 to say for the first time · 11 to review". `first`: nothing before it has said "phrases". */
  left: {
    new: newPhrases,
    say: (n: number, first: boolean) => `${first ? phrases(n) : n} to say for the first time`,
    review: (n: number, first: boolean) => `${first ? phrases(n) : n} to review`,
    practice: (n: number) => `${situations(n)} to practice`,
  },
  done: {
    new: newPhrases,
    say: (n: number, first: boolean) => `${first ? phrases(n) : n} said for the first time`,
    review: (n: number, first: boolean) => `${first ? phrases(n) : n} reviewed`,
    practice: (n: number) => `${situations(n)} practiced`,
  },
  /** On Today, when at most three answers are left. */
  almost: 'Almost done',
  onceMore: (n: number) => `${phrases(n)} left to review today.`,
  comeBack: (n: number) => `${phrases(n)} ${n === 1 ? 'comes' : 'come'} back in a few minutes.`,
  checkNow: (n: number): string => (n === 1 ? 'Check it now' : 'Check them now'),
  moreTomorrow: 'There’s more waiting for you tomorrow.',
  /** A catch-up day, done, with reviews left over. No number: a phrase he has just heard may still wait to be said, so it wouldn't be this morning's less today's. */
  restTomorrow: 'The rest can wait until tomorrow.',
  restNow: 'Do the rest now',
  /** How well he knows them, everywhere the same: "24 phrases started · 9 known well". */
  started: (n: number) => `${phrases(n)} started`,
  knownWell: (n: number) => `${num(n)} known well`,
  /** Under the week's bars. */
  minutes: (n: number) => `${n} min`,
  thisWeek: 'this week',
  week: (n: number) => `Last 7 days: ${n} min`,
  /** Stats in the first days, in place of the calendar and the bars. */
  soon: 'Your calendar and your days show up here after three days of practice.',
  yourPhrases: 'Your phrases',
  /** The line about an account, from 50 answers on. */
  onlyHere: (n: number) => (n === 1 ? 'Your 1 phrase is only on this device.' : `Your ${num(n)} phrases are only on this device.`),
  /** In its place in an iPhone's Safari. */
  inSafari: (n: number) => `If you don’t open this for a week, Safari may delete your ${n === 1 ? 'phrase' : `${num(n)} phrases`}.`,
}

const km: typeof en = {
  aboutMinutes: (n) => `ប្រហែល ${n} នាទី`,
  minutesLeft: (n) => `នៅប្រហែល ${n} នាទីទៀត`,
  // Khmer has no tense here: what's promised and what's done read the same.
  left: {
    new: (n) => `${n} ឃ្លាថ្មី`,
    say: (n) => `និយាយលើកដំបូង ${n} ឃ្លា`,
    review: (n) => `រំលឹក ${n} ឃ្លា`,
    practice: (n) => `ហាត់ឆ្លើយ ${n} ស្ថានការណ៍`,
  },
  done: {
    new: (n) => `${n} ឃ្លាថ្មី`,
    say: (n) => `និយាយលើកដំបូង ${n} ឃ្លា`,
    review: (n) => `រំលឹក ${n} ឃ្លា`,
    practice: (n) => `ហាត់ឆ្លើយ ${n} ស្ថានការណ៍`,
  },
  almost: 'ជិតចប់ហើយ',
  onceMore: (n) => `ថ្ងៃនេះនៅសល់ ${n} ឃ្លាទៀតត្រូវរំលឹក។`,
  comeBack: (n) => `បន្តិចទៀត ${n} ឃ្លានឹងចេញម្តងទៀត។`,
  checkNow: () => 'ឆ្លើយឥឡូវ',
  moreTomorrow: 'ថ្ងៃស្អែកមានមេរៀនទៀត។',
  restTomorrow: 'ឃ្លានៅសល់ ទុកដល់ថ្ងៃស្អែកក៏បាន។',
  restNow: 'រៀនឃ្លានៅសល់ឥឡូវ',
  started: (n) => `បានចាប់\u2060ផ្តើម ${num(n)} ឃ្លា`,
  knownWell: (n) => `ចាំច្បាស់ ${num(n)} ឃ្លា`,
  minutes: (n) => `${n} នាទី`,
  thisWeek: 'ក្នុងសប្តាហ៍នេះ',
  week: (n) => `7 ថ្ងៃចុងក្រោយ៖ ${n} នាទី`,
  soon: 'រៀនបាន 3 ថ្ងៃ អ្នកនឹងឃើញប្រតិទិននៅទីនេះ។',
  yourPhrases: 'ឃ្លារបស់អ្នក',
  // What can happen, instead of the number: the number alone gave no reason to tap.
  onlyHere: () => 'បើបាត់ទូរស័ព្ទ អ្វីដែលអ្នកបានរៀននឹងបាត់ដែរ។',
  inSafari: () => 'ក្នុង Safari អ្វីដែលបានរៀនអាចនឹងបាត់ បើអ្នកមិនបានបើកមួយសប្តាហ៍។',
}

export default { en, km }
