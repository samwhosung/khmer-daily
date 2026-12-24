// Interface text: the first minute (components/intro/FirstRun), what's left of it on Today (the level
// line, the backup line), and the guide ("How this works", components/intro/IntroSheet). English is the Khmer
// course's interface; km is the English course's (Khmer UI), which explains that course: hear
// English, say it in English, and no romanization panel. See GLOSSARY.md.
const en = {
  /** FirstRun: baat or jaa and the topics (i18n/people.ts), the level, then two real cards. */
  first: {
    label: 'Getting started',
    step: (i: number, n: number) => `Step ${i} of ${n}`,
    level: 'How much Khmer can you speak?',
    check: 'Quick check · 2 min',
    elsewhere: 'Already have an account?',
    signIn: 'Sign in',
    /** In its place in a new Home Screen app on an iPhone: it starts empty, and what he did in Safari waits in his backup. */
    inSafari: 'Backed up in Safari?',
    bring: 'Bring your progress here',
    hear: 'Your first phrase',
    hearHint: 'Never heard it? Just guess, then look.',
    hearAnswer: 'Listen once more. Know it now? Tap Got it. If not, tap Not yet and it comes back sooner.',
    say: 'Now you say it',
    sayAnswer: 'Close enough? Tap Got it. If not, tap Not yet and it comes back sooner.',
  },
  /** The line on Today for the first days: "Starting level: New to Khmer. Change". */
  levelLine: { level: 'Starting level:', change: 'Change' },
  /** The line on Today once there's something to lose and no account (components/today/BackUp). */
  backUp: { action: 'Back them up', hide: 'Not now' },
  label: 'How this works',
  step: (i: number, n: number, title: string) => `Step ${i} of ${n}: ${title}`,
  skip: 'Skip',
  next: 'Next',
  gotIt: 'Got it',
  /** Panel 1: listen and say cards, each with a tiny card front. */
  kinds: {
    title: 'Two kinds of cards',
    listen: 'Listen',
    listenCtx: '🍉 fruit seller',
    listenCaption: 'What does it mean?',
    listenBody: 'You hear it. Work out the meaning.',
    say: 'Say',
    sayCtx: '🛒 you, at the market',
    /** The meaning shown on the say card's front, in the learner's language. */
    sayFront: 'How much?',
    sayCaption: 'Say it out loud',
    sayBody: 'You see English. Say it in Khmer.',
  },
  /** Panel 2: new cards. */
  newCards: {
    title: 'New cards aren’t a test',
    body: 'You’re not supposed to know them yet. The first time a phrase shows up, just:',
    listen: 'Listen',
    say: 'Say it out loud',
    tapNext: 'Tap Next',
    comesBack: 'A few cards later, you’re asked about it, and once more later that day. Then it comes back a day or two later, then less and less. That’s how it sticks.',
  },
  /** Panel 3, the Khmer course only: the romanization sound guide (its rows live in IntroSheet). */
  spelling: {
    title: 'Reading the spelling',
    hear: (r: string, ex: string) => `${r}: hear “${ex}”`,
    trust: 'Trust the audio over the spelling.',
  },
}

const km: typeof en = {
  first: {
    label: 'ចាប់ផ្តើម',
    step: (i, n) => `ជំហានទី ${i} នៃ ${n}`,
    level: 'អ្នកនិយាយភាសាអង់គ្លេសបានប៉ុណ្ណាហើយ?',
    check: 'តេស្តខ្លី · 2 នាទី',
    elsewhere: 'មានគណនីហើយ?',
    signIn: 'ចូល',
    inSafari: 'បានបម្រុងទុកក្នុង Safari ហើយ?',
    bring: 'យកអ្វីដែលបានរៀនមកទីនេះ',
    hear: 'ឃ្លាដំបូងរបស់អ្នក',
    hearHint: 'មិនធ្លាប់ឮទេ? ទាយសិន រួចមើលចម្លើយ។',
    hearAnswer: 'ស្តាប់ម្តងទៀត។ បើចាំហើយ ចុច “ចាំបាន”។ បើមិនទាន់ ចុច “មិនទាន់ចាំ” យើងនឹងសួរម្តងទៀតឆាប់ៗ។',
    say: 'ឥឡូវដល់វេនអ្នកនិយាយ',
    sayAnswer: 'បើនិយាយបានស្រដៀងគ្នាហើយ ចុច “ចាំបាន”។ បើមិនទាន់ត្រូវ ចុច “មិនទាន់ចាំ” យើងនឹងសួរម្តងទៀតឆាប់ៗ។',
  },
  levelLine: { level: 'កម្រិតចាប់ផ្តើម៖', change: 'ប្តូរ' },
  backUp: { action: 'បម្រុងទុកឥឡូវ', hide: 'ពេលក្រោយ' },
  label: 'របៀបរៀន',
  step: (i, n, title) => `ជំហានទី ${i} នៃ ${n}៖ ${title}`,
  skip: 'រំលង',
  next: 'បន្ទាប់',
  gotIt: 'យល់ហើយ',
  kinds: {
    title: 'រៀនពីរបែប',
    listen: 'ស្តាប់',
    listenCtx: '👋 មិត្តថ្មីសួរ',
    listenCaption: 'មានន័យថាម៉េច?',
    listenBody: 'ស្តាប់ភាសាអង់គ្លេស ហើយទាយមើលអត្ថន័យ។',
    say: 'និយាយ',
    sayCtx: '🛒 នៅហាង',
    sayFront: 'ថ្លៃប៉ុន្មាន?',
    sayCaption: 'និយាយជាភាសាអង់គ្លេស',
    sayBody: 'មើលអត្ថន័យជាភាសាខ្មែរ ហើយនិយាយជាភាសាអង់គ្លេសឲ្យឮៗ។',
  },
  newCards: {
    title: 'ឃ្លាថ្មី មិនមែនជាការប្រឡងទេ',
    body: 'មិនទាន់ចេះក៏មិនអីដែរ។ ពេលឃ្លាមួយចេញជាលើកដំបូង គ្រាន់តែ៖',
    listen: 'ស្តាប់',
    say: 'និយាយតាមឲ្យឮៗ',
    tapNext: 'ចុច “បន្ទាប់”',
    comesBack: 'បន្តិចទៀត យើងនឹងសួរអ្នកពីឃ្លានេះ ហើយសួរម្តងទៀតនៅថ្ងៃដដែល។ មួយពីរថ្ងៃក្រោយសួរទៀត រួចយូរៗម្តង។ ធ្វើបែបនេះទើបចាំបានយូរ។',
  },
  // Never shown: the English course has no romanization panel.
  spelling: {
    title: 'របៀបអានអក្សរឡាតាំង',
    hear: (r, ex) => `${r}៖ ស្តាប់ “${ex}”`,
    trust: 'ជឿសំឡេងជាងអក្សរ។',
  },
}

export default { en, km }
