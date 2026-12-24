// Interface text: when something goes wrong (error screens, slow or refused storage, a sound that
// won't come), and the small lines that say who is behind the app and what it keeps. The long texts
// of the About and Privacy pages are in about.ts, which only those pages load. See GLOSSARY.md.
const en = {
  /** A screen that crashed (components/trust/Broken). */
  broken: {
    title: 'Something broke',
    body: 'Your progress is safe on this device.',
    /** The screen's own code didn't arrive: nearly always the connection. */
    codeTitle: 'This page didn’t load',
    codeBody: 'The connection may have dropped. Your progress is safe on this device.',
    reload: 'Reload',
    today: 'Back to Today',
    tell: 'Tell us what happened',
  },
  /** The browser won't let the app keep anything (components/trust/NoStorage). */
  storage: {
    title: 'This browser isn’t saving anything',
    body: 'The app keeps what you learn on your device, and this browser won’t let it. That happens in some private windows, when cookies are blocked, or when the device is full.',
    what: 'Try a normal window in Chrome or Safari, or free up some space. The app hasn’t deleted anything.',
  },
  /** Stays in the session and on Today until his answers are saved (components/trust/Unsaved). */
  unsaved: 'Your device looks full and couldn’t save your last answers. If you close the app, they’re gone. Free up some space, then come right back.',
  /** The same with an account that has them all by now. */
  unsavedInAccount: 'Your device looks full. Your answers are safe in your account, but free up some space soon.',
  /** On Today as the app opens: the phone is still full; and answers that were only in memory last time. */
  fullNow: (lost: boolean): string => `Your device looks full, so ${lost ? 'your last answers weren’t saved' : 'the app can’t save your answers'}. Free up some space before you go on.`,
  lost: 'Your device was full last time, so your last answers weren’t saved.',
  settingNotSaved: 'Your device couldn’t save that setting. Its storage may be full.',
  slowPhrases: 'Still loading the phrases. Your connection is slow.',
  slowPage: 'Still loading. Your connection is slow.',
  /** Said once, where a play button would just look dead. */
  noSoundOffline: 'You’re offline, and this sound isn’t saved on your device.',
  /** After it, where a phrase can be shown instead: on its page, and in a list. (English Daily has no such button: the English is on the screen.) */
  showOnPage: 'Tap “Show someone” and let them read it.',
  showInList: 'Open the phrase and tap “Show someone”.',
  noSound: 'Can’t load the sound right now.',
  /** Feedback that's on the phone for now: no connection, or the server has no room for it today. */
  waits: 'Thanks! It’ll go out by itself a little later.',
  /** The fourth line of "How it works" on the first day. */
  off: 'Heard something wrong?',
  offSub: 'AI wrote these phrases and a computer reads them. If one sounds wrong, tap the flag on it.',
  about: 'About',
  privacy: 'Privacy',
  /** Under "Share anonymous stats". */
  privacyMore: 'What the app keeps, and what it doesn’t',
}

const km: typeof en = {
  broken: {
    title: 'មានបញ្ហាបន្តិច',
    body: 'អ្វីដែលអ្នកបានរៀន នៅលើទូរស័ព្ទនេះដដែល មិនបាត់ទេ។',
    codeTitle: 'បើកទំព័រនេះមិនបាន',
    codeBody: 'ប្រហែលជាដាច់អ៊ីនធឺណិត។ អ្វីដែលអ្នកបានរៀន នៅលើទូរស័ព្ទនេះដដែល មិនបាត់ទេ។',
    reload: 'បើកម្តងទៀត',
    today: 'ទៅទំព័រថ្ងៃនេះ',
    tell: 'ប្រាប់យើងថាមានរឿងអ្វី',
  },
  storage: {
    title: 'អ្វីដែលអ្នករៀន រក្សាទុកមិនបានទេ',
    body: 'ប្រហែលជាទូរស័ព្ទពេញហើយ។ បើពេញមែន សូមលុបអ្វីដែលមិនត្រូវការចេញខ្លះ រួចចុច “បើកម្តងទៀត”។',
    what: 'បើនៅតែមិនបាន សូមបើកក្នុង Chrome ឬ Safari ធម្មតា (មិនមែន private)។ កម្មវិធីនេះមិនបានលុបអ្វីទេ។',
  },
  unsaved: 'ទូរស័ព្ទប្រហែលជាពេញហើយ រក្សាទុកចម្លើយចុងក្រោយមិនបានទេ។ បើបិទកម្មវិធីនេះ ចម្លើយទាំងនោះនឹងបាត់។ សូមលុបអ្វីខ្លះចេញពីទូរស័ព្ទ រួចត្រឡប់មកវិញភ្លាម។',
  unsavedInAccount: 'ទូរស័ព្ទប្រហែលជាពេញហើយ។ ចម្លើយរបស់អ្នកមានក្នុងគណនីហើយ មិនបាត់ទេ។ សូមលុបអ្វីខ្លះចេញពីទូរស័ព្ទ។',
  fullNow: (lost) => `ទូរស័ព្ទប្រហែលជាពេញហើយ ${lost ? 'ចម្លើយចុងក្រោយរបស់អ្នកមិនបានរក្សាទុកទេ' : 'កម្មវិធីនេះរក្សាទុកចម្លើយរបស់អ្នកមិនបានទេ'}។ សូមលុបអ្វីខ្លះចេញពីទូរស័ព្ទ មុនពេលរៀនបន្ត។`,
  lost: 'លើកមុន ទូរស័ព្ទពេញ ដូច្នេះចម្លើយចុងក្រោយរបស់អ្នកមិនបានរក្សាទុកទេ។',
  settingNotSaved: 'ទូរស័ព្ទរបស់អ្នករក្សាទុកការកំណត់នេះមិនបានទេ។ ប្រហែលជាវាពេញហើយ។',
  slowPhrases: 'កំពុងផ្ទុកឃ្លា សូមរង់ចាំបន្តិច។ អ៊ីនធឺណិតយឺត។',
  slowPage: 'កំពុងបើក សូមរង់ចាំបន្តិច។ អ៊ីនធឺណិតយឺត។',
  noSoundOffline: 'គ្មានអ៊ីនធឺណិត ហើយសំឡេងនេះមិនទាន់បានរក្សាទុកនៅលើទូរស័ព្ទទេ។',
  showOnPage: 'បង្ហាញអេក្រង់នេះឲ្យគេអានវិញក៏បាន។',
  showInList: 'បើកឃ្លានេះ រួចបង្ហាញឲ្យគេអានវិញក៏បាន។',
  noSound: 'ឥឡូវនេះចាក់សំឡេងមិនបានទេ។',
  waits: 'អរគុណ! វានឹងផ្ញើទៅដោយខ្លួនឯង បន្តិចទៀត។',
  off: 'ឃើញអ្វីមិនត្រូវ?',
  offSub: 'AI ជាអ្នកសរសេរឃ្លាទាំងនេះ ហើយកុំព្យូទ័រជាអ្នកអាន។ បើឃ្លាណាស្តាប់ទៅមិនត្រូវ ចុចរូបទង់នៅលើឃ្លានោះ។',
  about: 'អំពីកម្មវិធីនេះ',
  privacy: 'ឯកជនភាព',
  privacyMore: 'កម្មវិធីនេះរក្សាទុកអ្វី និងមិនរក្សាទុកអ្វី',
}

export default { en, km }
