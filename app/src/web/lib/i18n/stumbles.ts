// Interface text: small things every newcomer stumbled over in his first days. English is the Khmer course's
// interface; km is the English course's (Khmer UI). See GLOSSARY.md.
const en = {
  /** In the box under the first few phrases: opens the guide at "Reading the spelling" (components/intro/HowToRead). */
  howToRead: 'How to read the spelling',
  /** In that guide, where Sounds are on. */
  toSounds: 'Practice the hard ones',
  /** Pictures, on the first question of a round. */
  pictures: 'Listen, then tap the right picture',
  /** Baat or jaa, before one is taken: hear it first. */
  hearWord: (word: string) => `Hear ${word}`,
  /** Under a phrase about health or an emergency, on its page. */
  aiWrote: 'AI wrote this, and maybe nobody has checked it yet. If it matters, ask someone who speaks both languages.',
  /** Phrasebook, a theme's headings in a row: each leads to its place in the list. */
  jump: 'Jump to',
  /** The Home Screen tip from the third study day on, one line: `how` opens the iPhone's steps (Android has Install there). */
  install: { line: 'Put it on your Home Screen', how: 'See how' },
  /** Settings, under the devices, when this one is among them: nothing to add then. */
  lostPhone: 'Lost a phone or tablet? Remove it here if it’s listed, and make a new backup code.',
}

const km: typeof en = {
  // Never shown: English is written the way it is.
  howToRead: 'របៀបអានអក្សរ',
  toSounds: 'ហាត់សំឡេងពិបាក',
  pictures: 'ស្តាប់ រួចចុចលើរូបដែលត្រូវ',
  // Never shown: English has one yes.
  hearWord: (word) => `ស្តាប់ ${word}`,
  aiWrote: 'AI ជាអ្នកសរសេរឃ្លានេះ ហើយប្រហែលជាមិនទាន់មានអ្នកពិនិត្យទេ។ បើជារឿងសំខាន់ សូមសួរអ្នកដែលចេះទាំងពីរភាសា។',
  jump: 'ទៅកាន់',
  install: { line: 'ដាក់កម្មវិធីនេះនៅលើអេក្រង់ដើម', how: 'មើលរបៀប' },
  lostPhone: 'បាត់ទូរស័ព្ទ? លុបវានៅទីនេះ ហើយបង្កើតលេខកូដបម្រុងថ្មី។',
}

export default { en, km }
