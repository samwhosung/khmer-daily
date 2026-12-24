// The texts of /help: Khmer first, English under it, like the recorders' pages (components/record/strings.ts).
import type { CheckCounts } from '@shared/checks'
import type { Course } from '@shared/content'
import type { CheckItem } from '@shared/checkQueue'
import type { Given } from '../record/Check'
import { C, REASON_TEXT } from '../record/checkStrings'
import type { Bi } from '../record/strings'

const bi = (km: string, en: string): Bi => ({ km, en })
const n = (x: number) => x.toLocaleString('en-US')

export const H = {
  title: bi('អ្នកចេះខ្មែរមែនទេ? ជួយយើងមួយនាទី', 'Do you speak Khmer? Help us for a minute'),
  /** From "Ask a Khmer friend". */
  titleAsked: bi('មិត្តរបស់អ្នកកំពុងរៀនខ្មែរ ហើយសួរអំពីឃ្លាមួយ', 'Your friend is learning Khmer and asks about a phrase'),
  how: bi('មានឃ្លាខ្លីៗ 10។ ចុចប៉ុណ្ណោះ៖ មិនបាច់សរសេរ មិនបាច់មានគណនីទេ។', '10 short phrases. Just tap: no writing, no account.'),
  /** The same for the one phrase a friend asks about. */
  howAsked: bi('ចុចប៉ុណ្ណោះ៖ មិនបាច់សរសេរ មិនបាច់មានគណនីទេ។', 'Just tap: no writing, no account.'),
  start: bi('ចាប់ផ្តើម', 'Start'),
  /** Instead of `how` and `start`, for who has helped on this phone before. */
  helped: (x: number) => bi(`អ្នកជួយបាន ${n(x)} ឃ្លាហើយ អរគុណ!`, x === 1 ? 'You’ve helped with 1 phrase. Thank you!' : `You’ve helped with ${n(x)} phrases. Thank you!`),
  goOn: bi('បន្ត', 'Go on'),
  see: bi('មើលឃ្លានោះ', 'See the phrase'),
  /** What answering means. */
  consent: C.reuse,
  /** Who sees the answers: we, helpers we know (on their own links), and an AI assistant, which the privacy text says. */
  whoSees: bi('មិនបាច់ប្រាប់ឈ្មោះទេ។ អ្នកធ្វើកម្មវិធីនេះ និងអ្នកដែលជួយ ជាអ្នកអានចម្លើយរបស់អ្នក។', 'No name needed. Your answers are read by the maker of this app and those who help.'),
  privacy: bi('ឯកជនភាព', 'Privacy (in Khmer)'),
  full: bi('ថ្ងៃនេះមានអ្នកជួយច្រើនណាស់! សូមមកម្តងទៀតថ្ងៃស្អែក។', 'So many people helped today! Please come back tomorrow.'),
  failed: bi('បើកមិនបាន។ ពិនិត្យអ៊ីនធឺណិត រួចសាកម្តងទៀត។', 'Couldn’t load. Check your internet and try again.'),
  refused: bi('ចម្លើយខ្លះរក្សាទុកមិនបានទេ។', 'Some answers couldn’t be saved.'),

  // How much is checked
  counts: bi('អ្នកចេះខ្មែរបានពិនិត្យហើយ', 'Checked by a Khmer speaker so far'),
  none: bi('មិនទាន់មានឃ្លាណាពិនិត្យរួចទេ។ អ្នកនឹងក្លាយជាម្នាក់ក្នុងចំណោមអ្នកដំបូង។', 'No phrase is confirmed yet. You’d be one of the first.'),
  emergency: ([done, all]: [number, number]) => bi(`ពេលមានអាសន្ន៖ ${n(done)} ក្នុង ${n(all)}`, `Emergency: ${n(done)} of ${n(all)}`),
  first: ([done, all]: [number, number]) => bi(`${n(all)} ឃ្លាដំបូង៖ ${n(done)}`, `The first ${n(all)} phrases: ${n(done)}`),
  all: ([done, all]: [number, number]) => bi(`ទាំងអស់៖ ${n(done)} ក្នុង ${n(all)}`, `All: ${n(done)} of ${n(all)}`),
  thanksTo: bi('អរគុណដល់', 'Thank you'),

  // The other way round
  learn: bi('ចង់រៀនអង់គ្លេសទេ? English Daily ឥតគិតថ្លៃ', 'Want to learn English? English Daily is free'),
  what: bi('Khmer Daily ជាអ្វី?', 'What is Khmer Daily?'),
  whatIs: bi(
    'Khmer Daily ជួយជនបរទេសរៀននិយាយខ្មែរ ដូចដែលគេនិយាយរាល់ថ្ងៃ។ អ្នកធ្វើវាជាជនបរទេសម្នាក់រស់នៅកម្ពុជា ហើយកំពុងរៀនខ្មែរដែរ។ ប្រើដោយឥតគិតថ្លៃ គ្មានអ្វីលក់ទេ។ AI ជាអ្នកសរសេរឃ្លា ដូច្នេះយើងត្រូវការអ្នកចេះខ្មែរជួយមើល។',
    'Khmer Daily helps foreigners learn everyday spoken Khmer. The person who makes it is a foreigner who lives in Cambodia and is learning Khmer too. It’s free, with nothing to buy. AI wrote the phrases, so we need people who speak Khmer to look at them.',
  ),

  // After ten
  more: bi('10 ទៀត', 'Ten more'),
  moreAfterOne: bi('ជួយពិនិត្យ 10 ទៀត', 'Check ten more'),
  /** What the answers are good for: one they chose or wrote themselves, or all of them. */
  told: (theirs: string) => bi(`អ្នកប្រាប់យើងថា គេនិយាយ “${theirs}”។ យើងនឹងយកចម្លើយអ្នកទៅកែឃ្លា។`, 'That’s what you told us people say. We use your answer to fix the phrase.'),
  goodFor: {
    km: bi('ចម្លើយអ្នកជួយឲ្យជនបរទេសរៀននិយាយខ្មែរបានត្រឹមត្រូវ។', 'Your answers help foreigners learn to speak Khmer the right way.'),
    en: bi('ចម្លើយអ្នកជួយឲ្យអ្នករៀនអង់គ្លេសយល់ន័យបានត្រឹមត្រូវ។', 'Your answers help people who learn English get the meaning right.'),
  } satisfies Record<Course, Bi>,
  /** After the phrase a friend asked about: nobody else tells them. */
  tellFriend: bi('ប្រាប់មិត្តអ្នក', 'Tell your friend'),
  isRight: (km: string) => bi(`ត្រូវហើយ គេនិយាយបែបនេះ៖ “${km}”`, 'Right, people say it like this.'),
  theySay: (km: string) => bi(`គេនិយាយថា៖ “${km}”`, 'People say it like this.'),
  notLikeThis: (km: string, why: Bi) => bi(`“${km}”៖ ${why.km}`, `${why.en}.`),
  share: bi('ផ្ញើឲ្យមិត្តភក្តិ', 'Send to a friend'),
  notCopied: bi('ចម្លងមិនបានទេ', 'Couldn’t copy'),
  copied: bi('បានចម្លង។ ដាក់ក្នុងសារបាន', 'Copied. Paste it into a chat'),
  /** What the friend reads above the link. */
  invite: 'សួស្តី! ខ្ញុំទើបជួយពិនិត្យឃ្លាខ្មែរ ដែលជនបរទេសរៀន។ ជួយដែរទេ? មួយនាទីប៉ុណ្ណោះ គ្រាន់តែចុច មិនបាច់សរសេរទេ។',
  /** To the other app's phrases, and back. */
  toEnglish: bi('ចេះអង់គ្លេសដែរទេ? ពិនិត្យឃ្លាអង់គ្លេស', 'Do you know English too? Check English phrases'),
  toKhmer: bi('ពិនិត្យឃ្លាខ្មែរ', 'Check Khmer phrases'),
  name: bi('ចង់ឲ្យឈ្មោះអ្នកនៅក្នុងបញ្ជីអរគុណទេ? ឈ្មោះហៅក្រៅក៏បាន។', 'Would you like your name on the thank-you list? A nickname is fine.'),
  nameHint: bi('អ្នកណាក៏អាចឃើញបញ្ជីនេះ។ មិនសរសេរក៏បាន។', 'Anyone can see that list. You can leave it empty.'),
  send: bi('ផ្ញើ', 'Send'),
  named: bi('អរគុណ! ឈ្មោះអ្នកនឹងចេញនៅលើទំព័រនេះ ក្រោយពេលយើងមើលចម្លើយរួច។', 'Thank you! Your name will be on this page once we’ve looked through the answers.'),
}

/** Whether there's anything to be proud of yet. */
export const anyChecked = (c: CheckCounts | undefined) => !!c && c.all[0] > 0

/** Under the thank-you: the last sentence of this round that they chose or wrote, if it fits there. Nothing when they weren't sure of any. */
export function thanksFor(course: Course, answers: Given[]): Bi | null {
  const theirs = answers.flatMap((a) => a.theirs?.split('\n')[0] ?? []).findLast((t) => t.length <= 60)
  if (theirs) return H.told(theirs)
  return answers.some((a) => a.verdict !== 'unsure') ? H.goodFor[course] : null
}

/** The answer about a friend's phrase as a message to them: the Khmer, and what it means for who can't read that. Null when they weren't sure. */
export function forFriend(items: readonly CheckItem[], answers: readonly Given[]): string | null {
  const lines = answers.flatMap(({ verdict, theirs, why, comment }, i) => {
    if (!items[i] || verdict === 'unsure') return []
    const km = items[i].lines.map((l) => l.km).join('\n')
    const v = verdict === 'ok' ? H.isRight(km) : theirs ? H.theySay(theirs) : H.notLikeThis(km, why && why !== 'all' ? REASON_TEXT[why] : comment ? C.change : C.another)
    return [v.km, v.en, ...(comment ? [comment] : [])]
  })
  return lines.length ? lines.join('\n') : null
}
