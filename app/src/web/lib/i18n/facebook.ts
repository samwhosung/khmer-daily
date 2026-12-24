// Interface text for whoever comes from a post or a friend's link: the way out of Facebook's own browser
// (components/leave), the Home Screen row in Settings, the line for strangers on a phrase page, and passing the app on.
// English is the Khmer course's interface; km is the English course's. See GLOSSARY.md.
const en = {
  leave: {
    /** `browser`: Chrome or Safari, the names stay as they are. */
    title: (browser: string) => `Keep your progress: open this in ${browser}`,
    /** `app`: Facebook, Messenger … or null when it doesn't say. */
    where: (app: string | null) => (app ? `You’re in ${app}’s own browser. What you learn here can get lost.` : 'What you learn in this browser can get lost.'),
    /** Not for someone with an account: his progress is there when he signs in. */
    fresh: (browser: string) => `You’ll start fresh in ${browser}, so it’s best to switch now.`,
    openChrome: 'Open in Chrome',
    /** The first screen of the first run, in one line: "Keep your progress: Open in Chrome". */
    keep: 'Keep your progress:',
    open: (browser: string) => `Open in ${browser}`,
    /** With an account, on Today: nothing can get lost, but in Chrome he has to sign in. */
    backedUpTitle: (browser: string) => `Open this in ${browser}`,
    backedUp: (browser: string) => `Your progress is backed up. Copy your backup code first. Then, in ${browser}, tap “Sign in” and paste it.`,
    showCode: 'Show my backup code',
    /** The button didn't get him out. Same words as the iPhone's steps below. */
    nothing: 'Still here? Do it by hand:',
    tap: 'Tap',
    /** What a screen reader says for the ••• button. */
    menu: 'the menu',
    /** After the picture of the ••• button. */
    corner: ' in the corner of the screen',
    choose: 'Choose',
    /** The menu's own words, as Facebook writes them in English. */
    external: 'Open in external browser',
    or: 'or',
    openIn: (browser: string) => `Open in ${browser}`,
    paste: (browser: string) => `Not there? Copy the link and paste it in ${browser}.`,
    /** After `paste`, with an account. */
    thenCode: 'Then come back here to copy the code.',
    copy: 'Copy link',
    copied: 'Copied',
    byHand: 'Couldn’t copy it. Press and hold the link:',
    already: 'Already have the app? Open it from your Home Screen.',
  },
  install: {
    /** Settings: opens the steps. */
    how: 'Show me how',
    /** Android without an Install button: the browser's own menu, ⋮ or ☰. */
    openMenu: 'Open the browser menu (⋮ or ☰)',
    addTo: 'Add to Home screen',
    or: 'or',
    installApp: 'Install…',
    /** On an iPhone new enough to hand the sign-in over. */
    accountComes: 'Your progress comes along.',
    syncFirst: 'It starts fresh there. To bring your progress, back it up here first.',
  },
  /** On a phrase page, for someone with no answers. `n`: 2,200. */
  stranger: { about: (n: string) => `Khmer Daily: ${n} everyday phrases like this. Free, no account.`, start: 'Start' },
  share: {
    phrase: 'Send to a friend',
    app: 'Tell a friend',
    appHint: 'Send them a link to the app',
    /** The message that goes along with the link. */
    appText: 'Khmer Daily: everyday spoken Khmer, a few minutes a day. Free, no account.',
    copied: 'Link copied',
    failed: 'Couldn’t copy the link',
  },
}

const km: typeof en = {
  leave: {
    title: (browser) => `បើកក្នុង ${browser} កុំឲ្យបាត់អ្វីដែលអ្នករៀន`,
    where: (app) => (app ? `អ្នកកំពុងបើកនៅក្នុង ${app}។ អ្វីដែលអ្នករៀននៅទីនេះ អាចនឹងបាត់។` : 'អ្វីដែលអ្នករៀននៅទីនេះ អាចនឹងបាត់។'),
    fresh: () => 'អ្នកទើបតែចាប់ផ្តើម ដូច្នេះប្តូរឥឡូវល្អបំផុត។',
    openChrome: 'បើកក្នុង Chrome',
    keep: 'កុំឲ្យបាត់អ្វីដែលអ្នករៀន៖',
    open: (browser) => `បើកក្នុង ${browser}`,
    backedUpTitle: (browser) => `បើកក្នុង ${browser}`,
    backedUp: (browser) => `អ្វីដែលអ្នកបានរៀន បានបម្រុងទុកហើយ។ សូមចម្លងលេខកូដបម្រុងសិន រួចបើក ${browser} ចុច “ចូល” ហើយដាក់លេខកូដនោះចូល។`,
    showCode: 'បង្ហាញលេខកូដបម្រុង',
    nothing: 'នៅតែមិនចេញ? សាកធ្វើបែបនេះវិញ៖',
    tap: 'ចុច',
    menu: 'ម៉ឺនុយ',
    corner: ' នៅជ្រុងអេក្រង់',
    choose: 'រើស',
    external: 'Open in external browser',
    or: 'ឬ',
    openIn: (browser) => `Open in ${browser}`,
    paste: (browser) => `រកមិនឃើញ? ចម្លងតំណ រួចយកទៅដាក់ក្នុង ${browser}។`,
    thenCode: 'បន្ទាប់មក ត្រឡប់មកទីនេះវិញ ដើម្បីចម្លងលេខកូដ។',
    copy: 'ចម្លងតំណ',
    copied: 'បានចម្លង',
    byHand: 'ចម្លងមិនបានទេ។ ចុចឲ្យជាប់លើតំណនេះ៖',
    already: 'មានកម្មវិធីនេះហើយ? បើកវាពីអេក្រង់ដើម។',
  },
  install: {
    how: 'បង្ហាញរបៀប',
    openMenu: 'បើកម៉ឺនុយ (⋮ ឬ ☰)',
    addTo: 'Add to Home screen (បន្ថែមទៅអេក្រង់ដើម)',
    or: 'ឬ',
    installApp: 'Install… (ដំឡើង…)',
    accountComes: 'អ្វីដែលអ្នកបានរៀន ទៅជាមួយដែរ។',
    syncFirst: 'នៅទីនោះ អ្នកចាប់ផ្តើមពីដំបូងវិញ។ បើមិនចង់ឲ្យបាត់អ្វីដែលបានរៀន សូមបម្រុងទុកសិន។',
  },
  stranger: { about: (n) => `English Daily៖ មានឃ្លាបែបនេះ ${n} សម្រាប់ប្រើរាល់ថ្ងៃ។ ឥតគិតថ្លៃ មិនបាច់មានគណនី។`, start: 'ចាប់ផ្តើម' },
  share: {
    phrase: 'ផ្ញើឲ្យមិត្តភក្តិ',
    app: 'ប្រាប់មិត្តភក្តិ',
    appHint: 'ផ្ញើតំណកម្មវិធីនេះឲ្យគេ',
    appText: 'English Daily៖ រៀនអង់គ្លេសប្រចាំថ្ងៃ មួយថ្ងៃតែប៉ុន្មាននាទី។ ឥតគិតថ្លៃ មិនបាច់មានគណនី។',
    copied: 'បានចម្លងតំណ',
    failed: 'ចម្លងតំណមិនបានទេ',
  },
}

export default { en, km }
