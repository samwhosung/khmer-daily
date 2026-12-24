// Interface text: minutes a day (decisions/0019): the question on Today in the first days, its row in
// Settings, and a day with more waiting than fits. English is the Khmer course's interface; km is the
// English course's (Khmer UI). See GLOSSARY.md.
const en = {
  /** MinutesCard on Today, over the choices 5, 10, 20, 30. */
  question: 'How many minutes a day do you have?',
  /** Under them, for the one that's on. `month`: lib/minutes.ts CHOICES. */
  brings: (minutes: number, month: number) => `${minutes} minutes every day is about ${month} new phrases in a month.`,
  settings: {
    label: 'Minutes a day',
    off: 'Off',
    hint: 'Phrases you’ve met come back first. New ones fill the time that’s left.',
    /** With Off: "New cards a day" stands below it. */
    hintOff: 'The same number of new cards every day, except when you’re catching up after days off.',
  },
  /** StartCard: more reviews are waiting than fit (after days off, mostly). The number above is what fits. */
  fullDay: (minutes: number) => `There’s more to review than fits in ${minutes} minutes. The rest can wait until tomorrow.`,
}

const km: typeof en = {
  question: 'ក្នុងមួយថ្ងៃ អ្នកមានពេលរៀនប៉ុន្មាននាទី?',
  brings: (minutes, month) => `រៀន ${minutes} នាទីរាល់ថ្ងៃ មួយខែបានប្រហែល ${month} ឃ្លាថ្មី។`,
  settings: {
    label: 'រយៈពេលរៀនក្នុងមួយថ្ងៃ (នាទី)',
    off: 'មិនកំណត់',
    hint: 'រំលឹកឃ្លាដែលរៀនហើយមុនសិន។ បើនៅសល់ពេល រៀនឃ្លាថ្មី។',
    hintOff: 'សំណួរថ្មីចំនួនដដែលរាល់ថ្ងៃ លើកលែងតែពេលត្រូវរំលឹកឃ្លាចាស់ឲ្យទាន់ ក្រោយឈប់រៀនប៉ុន្មានថ្ងៃ។',
  },
  fullDay: (minutes) => `មានឃ្លាត្រូវរំលឹកច្រើន រៀន ${minutes} នាទីមិនអស់ទេ។ ឃ្លាដែលនៅសល់ ទុកដល់ថ្ងៃស្អែកក៏បាន។`,
}

export default { en, km }
