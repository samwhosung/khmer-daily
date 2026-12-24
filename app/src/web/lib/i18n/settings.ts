// Interface text: settings (Settings, its sections, sign-in errors, the update toast). English is the
// Khmer course's interface; km is the English course's (Khmer UI). See GLOSSARY.md.
const en = {
  title: 'Settings',
  /** After "Khmer Daily" at the bottom of Settings. */
  footer: (version: string, phrases: string) => `· version ${version} · ${phrases} phrases`,
  /** A settings row's − and + buttons (StepperRow). */
  stepper: {
    fewer: (label: string) => `Fewer ${label.toLowerCase()}`,
    more: (label: string) => `More ${label.toLowerCase()}`,
  },
  study: {
    title: 'Study',
    note: 'Changes apply right away.',
    level: 'Starting level',
    levelBody: 'A higher level leaves out early phrases you already know. Anything you’ve started stays as it is, and you can change this any time.',
    newPerDay: 'New cards a day',
    practicePerDay: 'New real-life situations a day',
    practiceHint: 'You get a situation or a question, and you answer in Khmer.',
    autoplay: 'Play audio automatically',
    spelling: 'Show the spelling while listening',
    spellingHint: 'Easier, but your ear learns less.',
    script: 'Show Khmer script',
    scriptHint: 'On cards, small, under the spelling in English letters.',
    adult: 'Bedroom, nightlife & swearing (18+)',
    adultHint: 'Off hides these phrases everywhere. Your progress is kept.',
  },
  appearance: { title: 'Appearance', theme: 'Theme', auto: 'Auto', light: 'Light', dark: 'Dark' },
  guide: {
    title: 'Guide',
    romanization: 'How to read the spelling',
    cards: 'What aa, eu and ov sound like, and what people call each other.',
    howItWorks: 'How it works',
    howItWorksSub: 'Listen and say cards, and why phrases come back.',
  },
  /** The one link to the other app, at the very bottom of Settings. */
  feedback: {
    title: 'Help',
    row: 'Questions or feedback',
    rowSub: 'Ideas, bugs, anything. Goes to Sam, who makes the app.',
    message: 'Your message',
    messageHint: 'What’s wrong, what’s missing, what would you like to know?',
    contact: 'How to reach you (optional)',
    contactHint: 'Email or Telegram, for an answer',
    failed: 'Couldn’t send that. Please try again.',
    send: 'Send',
    thanks: 'Thanks! Sent.',
  },
  otherApp: { lead: 'Know someone who speaks Khmer?', name: 'English Daily', what: 'teaches them English' },
  offline: {
    downloading: 'Downloading audio',
    saving: (done: string, total: string) => `Saving ${done} of ${total} clips…`,
    failed: (n: string) => `${n} ${n === '1' ? 'clip' : 'clips'} didn’t download. Try again when you’re online.`,
    noCache: 'This browser can’t store audio offline.',
    stopped: 'Download stopped. Try again when you’re online.',
  },
  privacy: {
    title: 'Privacy',
    /**
     * What the switch turns on: the daily report (DailyReport in shared/api.ts), and the firsts and problems
     * (MarksReport, ProblemReport). Shown on the Privacy page (about.ts); under the switch there's one sentence (rest.ts).
     */
    note: 'Once a day the app sends which phrases you practiced, how often you missed them, how many minutes you practiced, your level, how much you chose to learn a day, and a few facts about the app (version, on the Home Screen or not, account or not). No name, no location, nothing that says which phone or account it came from. It’s only added to totals.',
    also: 'It also counts a few first times, once each, such as opening the app, your first answer, coming back another day, a week or a month later, adding it to the Home Screen or making an account. They’re counted by the week you started and how much you chose to learn a day. And when something breaks, it sends what broke, the app’s version, and the kind of phone and browser.',
    share: 'Share anonymous stats',
  },
  devices: {
    title: 'Devices',
    note: 'Add this device, and you can sign in on it with your fingerprint, face or screen lock (a passkey). Lost a phone or tablet? Remove it here if it’s listed, and make a new backup code.',
    add: 'Add this device',
    alreadyHere: 'This device already has your passkey, so it’s all set.',
    name: 'Passkey name',
    confirmRemove: 'Other devices that signed in with it are signed out. This one stays signed in.',
    used: (when: string) => `Used ${when}`,
    added: (date: string) => `Added ${date}`,
    keep: 'Keep',
    remove: 'Remove',
    renameOne: (label: string) => `Rename ${label}`,
    removeOne: (label: string) => `Remove ${label}`,
    onlyOne: 'Your only way to sign in can’t be removed',
    /** Default names for a passkey added on this device (iPhone, iPad and Mac need no words). */
    androidPhone: 'Android phone',
    windowsPc: 'Windows PC',
    thisDevice: 'This device',
  },
  /** Sign-in and passkey errors (lib/auth.ts authErrorMessage). */
  auth: {
    unsupported: 'Your fingerprint, face or screen lock doesn’t work in this browser. Use your backup code, or open the app in Chrome or Safari.',
    alreadyRegistered: 'This device already has a passkey for Khmer Daily. Use “Sign in” instead.',
    badDomain: 'Passkeys don’t work on this address. Open the app from its https:// link.',
    canceled: 'That didn’t go through. Try again whenever you’re ready.',
    offline: 'Can’t connect right now. Check your internet and try again.',
    tooMany: 'Too many tries from your network right now. Wait a while, then try again.',
    serverDown: 'Something went wrong on our side. Try again in a moment.',
    /** The server's own error message (it's written in English). */
    server: (message: string): string => message,
    unknown: 'Something went wrong. Please try again.',
  },
  /** The new-version toast (UpdatePrompt). */
  update: { available: 'New version available', reload: 'Reload', later: 'Later' },
}

const unknownKm = 'មានបញ្ហាអ្វីមួយ។ សូមសាកម្តងទៀត។'

/** The server's auth errors (server/routes/auth.ts, account.ts, webauthn.ts) in Khmer; anything else is the generic one. */
const serverErrorsKm: [RegExp, string][] = [
  [/new accounts/, 'ពេលនេះមិនទាន់ទទួលគណនីថ្មីទេ។ អ្វីដែលអ្នកបានរៀន នៅតែមាននៅលើទូរស័ព្ទនេះ។'],
  [/code doesn’t match/, 'លេខកូដនេះមិនត្រូវនឹងគណនីណាទេ។ សូមពិនិត្យលេខម្តងទៀត។'],
  [/enter your name/, 'សូមបញ្ចូលឈ្មោះរបស់អ្នក។'],
  [/request expired/, 'ការស្នើ Passkey ហួសពេលហើយ។ សូមសាកម្តងទៀត។'],
  [/could not be verified/, 'មិនអាចផ្ទៀងផ្ទាត់ Passkey បានទេ។ សូមសាកម្តងទៀត។'],
  [/already registered/, 'Passkey នេះមានរួចហើយ។'],
  [/sign in again/, 'សូមចូលម្តងទៀត ដើម្បីបន្ថែម Passkey។'],
  [/isn't registered here/, 'Passkey នេះមិនមាននៅទីនេះទេ (ប្រហែលជាត្រូវបានលុបហើយ)។'],
  [/only passkey/, 'មិនអាចលុប Passkey តែមួយគត់របស់អ្នកបានទេ។'],
  [/^Passkey not found/, 'រកមិនឃើញ Passkey នោះទេ។'],
  [/^Not signed in/, 'អ្នកមិនទាន់បានចូលទេ។'],
]

const km: typeof en = {
  title: 'ការកំណត់',
  footer: (version, phrases) => `· កំណែ ${version} · ${phrases} ឃ្លា`,
  stepper: {
    fewer: (label) => `បន្ថយ${label}`,
    more: (label) => `បន្ថែម${label}`,
  },
  study: {
    title: 'ការរៀន',
    note: 'អ្វីដែលអ្នកប្តូរ នឹងប្រើចាប់ពីសំណួរបន្ទាប់ទៅ។',
    level: 'កម្រិតចាប់ផ្តើម',
    levelBody: 'កម្រិតខ្ពស់ជាង រំលងឃ្លាដំបូងៗដែលអ្នកចេះរួចហើយ។ ឃ្លាដែលអ្នកបានចាប់ផ្តើមរៀន នៅដដែល ហើយអ្នកអាចប្តូរកម្រិតបានគ្រប់ពេល។',
    newPerDay: 'សំណួរថ្មីក្នុងមួយថ្ងៃ',
    practicePerDay: 'ស្ថានការណ៍ហាត់ឆ្លើយថ្មី ក្នុងមួយថ្ងៃ',
    practiceHint: 'គេសួរ អ្នកឆ្លើយជាភាសាអង់គ្លេស។',
    autoplay: 'ចាក់សំឡេងដោយស្វ័យប្រវត្តិ',
    spelling: 'បង្ហាញអក្សរពេលស្តាប់',
    spellingHint: 'ស្រួលជាង តែហាត់ស្តាប់បានតិចជាង។',
    // Hidden in the English course (there's no Khmer script to show).
    script: 'បង្ហាញអក្សរខ្មែរ',
    scriptHint: 'តូចៗ នៅក្រោមអក្សរឡាតាំង',
    adult: 'រឿងលើគ្រែ និងពាក្យអាក្រក់',
    adultHint: 'បិទ គឺលាក់វាគ្រប់កន្លែង។ អ្វីដែលអ្នកបានរៀន នៅដដែល។',
  },
  appearance: { title: 'រូបរាង', theme: 'ពណ៌អេក្រង់', auto: 'ស្វ័យប្រវត្តិ', light: 'ភ្លឺ', dark: 'ងងឹត' },
  // Hidden in the English course (there's no romanization).
  guide: {
    title: 'ការណែនាំ',
    romanization: 'របៀបអានអក្សរឡាតាំង',
    cards: 'និងរបៀបរៀនស្តាប់ រៀននិយាយ',
    howItWorks: 'របៀបរៀន',
    howItWorksSub: 'ស្តាប់ និយាយ និងហេតុអ្វីឃ្លាដដែលចេញម្តងទៀត',
  },
  feedback: {
    title: 'ជំនួយ',
    row: 'សំណួរ ឬមតិយោបល់',
    rowSub: 'គំនិត បញ្ហា ឬអ្វីក៏បាន។ ទៅដល់អ្នកបង្កើតកម្មវិធីផ្ទាល់។',
    message: 'សាររបស់អ្នក',
    messageHint: 'មានបញ្ហាអី ខ្វះអី ឬចង់សួរអី?',
    contact: 'ចង់ឲ្យយើងឆ្លើយទៅណា? (មិនសរសេរក៏បាន)',
    contactHint: 'លេខ Telegram ឬអ៊ីមែល',
    failed: 'ផ្ញើមិនបានទេ។ សូមសាកម្តងទៀត។',
    send: 'ផ្ញើ',
    thanks: 'អរគុណ! បានផ្ញើហើយ។',
  },
  otherApp: { lead: 'ស្គាល់ជនបរទេសដែលចង់រៀនខ្មែរ?', name: 'Khmer Daily', what: 'បង្រៀនគេនិយាយខ្មែរ' },
  offline: {
    downloading: 'កំពុងទាញយកសំឡេង',
    saving: (done, total) => `កំពុងរក្សាទុកសំឡេង ${done}/${total}…`,
    failed: (n) => `មានសំឡេង ${n} ទាញយកមិនបានទេ។ សាកម្តងទៀតពេលមានអ៊ីនធឺណិត។`,
    noCache: 'រក្សាទុកសំឡេងនៅទីនេះមិនបានទេ។ សាកបើកក្នុង Chrome ឬ Safari។',
    stopped: 'ការទាញយកបានឈប់។ សាកម្តងទៀតពេលមានអ៊ីនធឺណិត។',
  },
  privacy: {
    title: 'ឯកជនភាព',
    note: 'មួយថ្ងៃម្តង កម្មវិធីផ្ញើព័ត៌មានទាំងនេះ៖ អ្នកបានហាត់ឃ្លាណាខ្លះ ចុច “មិនទាន់ចាំ” ប៉ុន្មានដង ហាត់អស់ប៉ុន្មាននាទី កម្រិតរបស់អ្នក ចំនួនដែលអ្នកជ្រើសរៀនក្នុងមួយថ្ងៃ និងព័ត៌មានខ្លះអំពីកម្មវិធី (កំណែ នៅលើអេក្រង់ដើមឬអត់ មានគណនីឬអត់)។ វាមិនផ្ញើឈ្មោះ គណនី លេខសម្គាល់ទូរស័ព្ទ ឬទីតាំងរបស់អ្នកទេ។ វាគ្រាន់តែបូកចូលក្នុងចំនួនសរុបប៉ុណ្ណោះ។',
    also: 'កម្មវិធីក៏ផ្ញើមកប្រាប់ម្តងដែរ ពេលអ្នកធ្វើរឿងខ្លះជាលើកដំបូង ដូចជា បើកកម្មវិធី ឆ្លើយសំណួរ ត្រឡប់មកវិញ (ថ្ងៃផ្សេង មួយសប្តាហ៍ ឬមួយខែក្រោយ) ដាក់កម្មវិធីលើអេក្រង់ដើម និងបង្កើតគណនី។ វាប្រាប់ទាំងសប្តាហ៍ដែលអ្នកចាប់ផ្តើម និងចំនួនដែលអ្នកជ្រើសរៀនក្នុងមួយថ្ងៃ។ ពេលមានអ្វីខូច វាប្រាប់ថាខូចអ្វី កំណែកម្មវិធី ប្រភេទទូរស័ព្ទ និងកម្មវិធីរុករក។',
    share: 'ផ្ញើស្ថិតិមកយើង ដោយមិនបញ្ចេញឈ្មោះ',
  },
  devices: {
    // The list is of passkeys, not of phones: one that signed in with the code isn't on it.
    title: 'ចូលដោយស្នាមម្រាមដៃ',
    note: 'លើកក្រោយ អ្នកចូលបានដោយស្នាមម្រាមដៃ មុខ ឬលេខចាក់សោ (Passkey) មិនបាច់វាយលេខកូដទេ។ បាត់ទូរស័ព្ទ? លុបវានៅទីនេះ ហើយបង្កើតលេខកូដបម្រុងថ្មី។',
    add: 'ប្រើស្នាមម្រាមដៃលើទូរស័ព្ទនេះ',
    alreadyHere: 'ឧបករណ៍នេះមាន Passkey របស់អ្នករួចហើយ មិនបាច់ធ្វើអ្វីទៀតទេ។',
    name: 'ឈ្មោះ Passkey',
    confirmRemove: 'លុបចោល? ទូរស័ព្ទផ្សេងដែលបានចូលដោយ Passkey នេះ នឹងចាកចេញពីគណនី។ ទូរស័ព្ទនេះនៅដដែល។',
    used: (when) => `បានប្រើ ${when}`,
    added: (date) => `បានបន្ថែម ${date}`,
    keep: 'ទុក',
    remove: 'លុប',
    renameOne: (label) => `ប្តូរឈ្មោះ ${label}`,
    removeOne: (label) => `លុប ${label}`,
    onlyOne: 'មិនអាចលុបវិធីចូលតែមួយគត់របស់អ្នកបានទេ',
    androidPhone: 'ទូរស័ព្ទ Android',
    windowsPc: 'កុំព្យូទ័រ Windows',
    thisDevice: 'ឧបករណ៍នេះ',
  },
  auth: {
    unsupported: 'ស្នាមម្រាមដៃ មុខ ឬលេខចាក់សោ ប្រើមិនបាននៅទីនេះទេ។ ប្រើលេខកូដបម្រុង ឬបើកកម្មវិធីនេះក្នុង Chrome ឬ Safari។',
    alreadyRegistered: 'ឧបករណ៍នេះមាន Passkey រួចហើយ។ សូមចុច “ចូល” ជំនួសវិញ។',
    badDomain: 'Passkey ប្រើមិនបាននៅលើអាសយដ្ឋាននេះទេ។ សូមបើកកម្មវិធីពីតំណ https:// របស់វា។',
    canceled: 'មិនបានសម្រេចទេ។ សាកម្តងទៀតបានគ្រប់ពេល។',
    offline: 'ភ្ជាប់មិនបានទេ។ សូមពិនិត្យអ៊ីនធឺណិត ហើយសាកម្តងទៀត។',
    tooMany: 'ពេលនេះមានមនុស្សប្រើច្រើនពេក។ រង់ចាំបន្តិច រួចសាកម្តងទៀត។',
    serverDown: 'កម្មវិធីមានបញ្ហា។ រង់ចាំបន្តិច រួចសាកម្តងទៀត។',
    server: (message) => serverErrorsKm.find(([re]) => re.test(message))?.[1] ?? unknownKm,
    unknown: unknownKm,
  },
  update: { available: 'កម្មវិធីមានកំណែថ្មី', reload: 'ប្តូរយកថ្មី', later: 'ពេលក្រោយ' },
}

export default { en, km }
