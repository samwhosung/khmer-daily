// Interface text: small things all over the app. The end of a session, the link to the number drill, the flag on a
// made-up sentence, the line under "Share anonymous stats", the way to the other app on the first screen.
// English is the Khmer course's interface; km is the English course's (Khmer UI). See GLOSSARY.md.
const en = {
  /** Under "Say this to someone today": opens the phrase's page at "Say it", where he can record himself. */
  nobody: 'Nobody around? Say it to your phone',
  /** On top of the numbers theme: prices alone, or times and phone numbers too. */
  drill: { prices: 'Practice prices', numbers: 'Practice numbers', sub: 'Hear them, or say them yourself' },
  /** Mix it up, once the answer shows. */
  flagSentence: 'Flag this sentence',
  /** Under the switch in Settings, in one sentence. The whole list is on the Privacy page. */
  statsNote: 'What you practice and any problems are added to totals, without your name, so Sam can see what needs fixing.',
  /** On the first screen, for whoever opened the wrong app: in the OTHER app's language, so Khmer here. */
  otherApp: { ask: 'រៀនភាសាអង់គ្លេសវិញ?', name: 'English Daily' },
}

const km: typeof en = {
  nobody: 'គ្មានអ្នកនិយាយជាមួយ? សាកនិយាយដាក់ទូរស័ព្ទសិន',
  drill: { prices: 'ហាត់តម្លៃ', numbers: 'ហាត់លេខ', sub: 'ហាត់ស្តាប់ ឬហាត់និយាយដោយខ្លួនឯង' },
  flagSentence: 'រាយការណ៍បញ្ហាឃ្លានេះ',
  statsNote: 'អ្វីដែលអ្នកហាត់ និងបញ្ហាក្នុងកម្មវិធី គ្រាន់តែបូកចូលក្នុងចំនួនសរុប ដោយគ្មានឈ្មោះអ្នក ដើម្បីឲ្យយើងដឹងថាត្រូវកែអ្វី។',
  otherApp: { ask: 'Learning Khmer instead?', name: 'Khmer Daily' },
}

export default { en, km }
