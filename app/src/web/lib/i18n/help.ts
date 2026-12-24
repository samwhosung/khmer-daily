// Interface text about /help, the page where anybody who speaks Khmer checks phrases (its own texts, for them, are
// in components/help/strings.ts). English is the Khmer course's interface; km is the English course's, whose
// learners speak Khmer themselves. See GLOSSARY.md.
import type { CheckCounts } from '@shared/checks'

const n = (x: number) => x.toLocaleString('en-US')

const en = {
  /** Settings. English Daily's row opens the page; Khmer Daily's sends it to a friend. */
  row: 'Ask a Khmer speaker to help',
  rowSub: 'Send a friend 10 phrases to check',
  /** On a phrase's page and in its flag sheet (Khmer Daily). */
  ask: 'Ask a Khmer friend',
  askSub: 'Sends this phrase with a message in Khmer',
  /** Where the phone has no share sheet. */
  copied: 'Copied. Paste it into a chat',
  /** About. */
  about: 'Do you speak Khmer? Check 10 phrases',
  counts: ({ emergency, first, all }: CheckCounts) =>
    `Checked by a Khmer speaker so far: ${emergency ? `Emergency ${n(emergency[0])} of ${n(emergency[1])} · ` : ''}first ${n(first[1])} phrases ${n(first[0])} · all ${n(all[0])} of ${n(all[1])}`,
}

const km: typeof en = {
  row: 'អ្នកចេះខ្មែរ! ជួយពិនិត្យ 10 ឃ្លា',
  rowSub: 'ប្រាប់យើងថាន័យខ្មែរណាមិនត្រូវ',
  ask: 'សួរមិត្តម្នាក់',
  askSub: 'ផ្ញើឃ្លានេះទៅគេ',
  copied: 'បានចម្លង',
  about: 'អ្នកចេះខ្មែរ! ជួយពិនិត្យ 10 ឃ្លា',
  counts: ({ first, all }) => `អ្នកចេះខ្មែរបានពិនិត្យហើយ៖ ${n(first[1])} ឃ្លាដំបូង ${n(first[0])} · ទាំងអស់ ${n(all[0])} ក្នុង ${n(all[1])}`,
}

/** What goes along with the link, for the friend: in Khmer, though the learner may not read it (askSub says so). */
export const TO_A_FRIEND = {
  /** With the phrase itself, so that they can answer right in the chat; a conversation is too long for that. */
  phrase: (km?: string) => `សួស្តី! ខ្ញុំកំពុងរៀនភាសាខ្មែរ។ ជួយមើលឃ្លានេះឲ្យខ្ញុំបន្តិចបានទេ? ${km ? `«${km}» ` : ''}គេនិយាយបែបនេះមែនទេ?`,
  help: 'សួស្តី! ខ្ញុំកំពុងរៀនភាសាខ្មែរជាមួយ Khmer Daily។ ជួយពិនិត្យឃ្លាខ្លីៗ 10 បានទេ? មួយនាទីប៉ុណ្ណោះ មិនបាច់មានគណនីទេ។',
}

export default { en, km }
