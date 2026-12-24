// Interface text: a backup code that may be dead, a phone too full for an account. See GLOSSARY.md.
const en = {
  /** Nothing new fits: said before an account or a code is made (lib/auth.ts). */
  phoneFull: 'Your device couldn’t save anything just now. Its storage may be full. Free up some space, then try again.',
  /** The new code is right above, or in its place. */
  codeNotKept: 'This is your new code, but your device couldn’t save it. Its storage may be full. Write the code down now.',
  /** A new code was asked for, and the answer never came. */
  codeInDoubt: 'We don’t know if your new code was made. The old one may have stopped working. Make a new one to be sure.',
  /** One line on Today: the account's only way back in is a code this phone doesn't have. */
  codeElsewhere: 'This device doesn’t have your backup code. Do you still have it?',
  codeCheck: 'Check',
}

const km: typeof en = {
  phoneFull: 'ឥឡូវនេះទូរស័ព្ទរបស់អ្នករក្សាទុកអ្វីមិនបានទេ។ ប្រហែលជាវាពេញហើយ។ សូមលុបអ្វីខ្លះចេញពីទូរស័ព្ទ រួចសាកម្តងទៀត។',
  codeNotKept: 'នេះជាលេខកូដថ្មីរបស់អ្នក តែទូរស័ព្ទរក្សាទុកវាមិនបានទេ។ ប្រហែលជាវាពេញហើយ។ សូមសរសេរលេខកូដនេះទុកឥឡូវ។',
  codeInDoubt: 'យើងមិនដឹងថាលេខកូដថ្មីបង្កើតបានឬអត់ទេ។ លេខកូដចាស់ប្រហែលជាប្រើលែងបានហើយ។ សូមបង្កើតថ្មី ដើម្បីឲ្យប្រាកដ។',
  codeElsewhere: 'ទូរស័ព្ទនេះមិនមានលេខកូដបម្រុងរបស់អ្នកទេ។ អ្នកនៅមានវាទេ?',
  codeCheck: 'ពិនិត្យមើល',
}

export default { en, km }
