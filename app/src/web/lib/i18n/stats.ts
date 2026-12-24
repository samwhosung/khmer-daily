// Interface text: stats. English is the Khmer course's interface; km is the English course's (Khmer UI).
// Theme labels come from the deck (already Khmer in the English course). See GLOSSARY.md.
import { num } from '../num'

const practiceDaysEn = (n: number, weeks: number) => `${n} ${n === 1 ? 'day' : 'days'} of practice in the last ${weeks} weeks`
const practiceDaysKm = (n: number, weeks: number) => `ហាត់ ${n} ថ្ងៃ ក្នុង ${weeks} សប្តាហ៍ចុងក្រោយ`

const en = {
  subEmpty: 'Your progress will show up here.',
  calendar: 'Practice calendar',
  last30: 'Last 30 days',
  measure: 'Measure',
  phrases: 'Phrases',
  minutes: 'Minutes',
  /** Practice cards he has started (reply, scene, your turn). */
  situations: (n: number) => `${num(n)} ${n === 1 ? 'situation' : 'situations'} practiced (replying, scenes, your turn)`,
  byTheme: 'By topic',
  empty: {
    title: 'Nothing to count yet',
    body: 'Your streak, calendar and progress grow from your first session.',
    start: 'Start your first session',
  },
  /** StatTiles. */
  tiles: {
    days: (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`,
    streak: 'Current streak',
    dayOff: '1\u00a0day\u00a0off',
    best: 'Best streak',
    time: 'Time practiced',
    remembered: 'Remembered',
  },
  /** DailyBars. */
  bars: {
    phrases: (n: number) => `${n} ${n === 1 ? 'phrase' : 'phrases'}`,
    minutes: (n: number) => `${n} min`,
    on: 'on',
    perDay: 'a day, on days you practiced',
    label: (measure: 'phrases' | 'minutes', days: number, avg: string) =>
      `${measure === 'phrases' ? 'Phrases' : 'Minutes'} per day for the last ${days} days, ${avg} a day on average`,
    today: 'Today',
  },
  /** Heatmap. */
  heatmap: {
    weekdays: ['Mon', '', 'Wed', '', 'Fri', '', ''],
    day: (date: string, phrases: number, minutes: number) =>
      `${date}: ` + (phrases ? `${phrases} ${phrases === 1 ? 'phrase' : 'phrases'}, ${minutes} min` : 'no practice'),
    summary: practiceDaysEn,
    label: (n: number, weeks: number) => `Practice calendar: ${practiceDaysEn(n, weeks)}`,
    less: 'Less',
    more: 'More',
  },
  /** One meter of a theme, for screen readers. */
  theme: (theme: string, started: number, total: number, known: number) => `${theme}: ${started} of ${total} phrases started, ${known} known well`,
}

const km: typeof en = {
  subEmpty: 'ការរីកចម្រើនរបស់អ្នកនឹងបង្ហាញនៅទីនេះ។',
  calendar: 'ប្រតិទិនហាត់រៀន',
  last30: '30 ថ្ងៃចុងក្រោយ',
  measure: 'បង្ហាញតាម',
  phrases: 'ឃ្លា',
  minutes: 'នាទី',
  situations: (n) => `បានហាត់ឆ្លើយ ${n} ស្ថានការណ៍`,
  byTheme: 'តាមប្រធានបទ',
  empty: {
    title: 'មិនទាន់មានអ្វីបង្ហាញទេ',
    body: 'រៀនមេរៀនដំបូងរួច អ្នកនឹងឃើញនៅទីនេះថា បានរៀនប៉ុន្មានថ្ងៃ និងចាំបានប៉ុណ្ណា។',
    start: 'ចាប់ផ្តើមមេរៀនដំបូង',
  },
  tiles: {
    days: (n) => `${n} ថ្ងៃ`,
    streak: 'រៀនជាប់គ្នា',
    dayOff: 'សម្រាក\u00a01\u00a0ថ្ងៃ',
    best: 'រៀនជាប់គ្នាយូរបំផុត',
    time: 'ពេលហាត់សរុប',
    remembered: 'ចាំបាន',
  },
  bars: {
    phrases: (n) => `${n} ឃ្លា`,
    minutes: (n) => `${n} នាទី`,
    on: 'នៅថ្ងៃ',
    perDay: 'ក្នុងមួយថ្ងៃ នៅថ្ងៃដែលអ្នកបានហាត់',
    label: (measure, days, avg) =>
      `${measure === 'phrases' ? 'ឃ្លា' : 'នាទី'}ក្នុងមួយថ្ងៃ ក្នុង ${days} ថ្ងៃចុងក្រោយ ជាមធ្យម ${avg} ក្នុងមួយថ្ងៃ`,
    today: 'ថ្ងៃនេះ',
  },
  heatmap: {
    weekdays: ['ច័ន្ទ', '', 'ពុធ', '', 'សុក្រ', '', ''],
    day: (date, phrases, minutes) => `${date}៖ ` + (phrases ? `${phrases} ឃ្លា រយៈពេល ${minutes} នាទី` : 'មិនបានហាត់'),
    summary: practiceDaysKm,
    label: (n, weeks) => `ប្រតិទិនហាត់រៀន៖ ${practiceDaysKm(n, weeks)}`,
    less: 'តិច',
    more: 'ច្រើន',
  },
  theme: (theme, started, total, known) => `${theme}៖ បានចាប់ផ្តើម ${started} ក្នុងចំណោម ${total} ឃ្លា, ចាំច្បាស់ ${known}`,
}

export default { en, km }
