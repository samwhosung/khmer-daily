// Interface text: Today (Greeting, StartCard, the level picker and its quick check, the week card,
// first steps, install tip, sync badge; the practice strip is in play.ts). English is the Khmer course's interface; km is
// the English course's (Khmer UI). See GLOSSARY.md.
import { num } from '../num'

const en = {
  /** Greeting: a plain English hello in both, until Say Khmer has a real opener he knows (lib/openers.ts). */
  greeting: {
    hello: 'Hello',
    first: 'Welcome! Let’s learn your first phrases.',
    /** Shows what to say back to the opener. */
    answer: 'Answer',
  },
  start: {
    allDone: 'All done for today',
    nothingDue: 'Nothing to review now',
    clearBody: 'Your reviews are scheduled for later. Want something new?',
    learnMore: (n: number, _talks?: boolean): string => `Learn ${n} more`,
    firstSession: 'Your first session',
    todaysSession: 'Today’s session',
    firstBody: 'Meet each phrase first, then see what you remember.',
    breakdown: 'Breakdown',
    letsGo: 'Let’s go',
    start: 'Start',
    /** Once he has answered something today. */
    continue: 'Continue',
    /** A catch-up day: many reviews waiting after some days off, so a goal (the phrases under it) and nothing new. */
    catchUp: 'Catching up. New phrases wait until you’re caught up.',
    doAll: (n: number) => `Do all ${n}`,
    /** Takes that back. */
    doFewer: 'Do fewer today',
  },
  /** LevelPicker. */
  level: {
    group: 'Starting level',
    /** After the level's sub-line: "Markets, tuk-tuks, small talk · skips 1,200 phrases". */
    skips: (n: number) => `skips ${num(n)} phrases`,
    quickCheck: 'Quick check · about 2 minutes',
  },
  /** The quick check (routes/LevelCheck) and its end screen. */
  check: {
    fromBeginning: 'You’re starting from the beginning, so there’s nothing to check.',
    nothingLeft: 'Nothing left to check at this level: you’ve started all of it.',
    backToToday: 'Back to Today',
    progress: 'Check progress',
    end: 'End check',
    title: 'Quick check',
    playAgain: 'Play again',
    didntKnow: 'Didn’t know',
    knewIt: 'Knew it',
    score: (knew: number, total: number) => `You knew ${knew} out of ${total}`,
    /** Below 80% right there's no score, which would read like a school grade: what he has, then why the level below
     *  is the better start. `n` = phrases the level skips that he doesn't know. */
    knowsSome: (knew: number) => (knew ? `You know ${knew} of these already` : 'These are still new to you'),
    tooHigh: (n: number) => `This level skips about ${num(n)} ${n === 1 ? 'phrase' : 'phrases'} you don’t know yet, so start lower.`,
    /** More than half right: both ways are fine, so it says what each one means. `back` = what the level below brings back. */
    either: (n: number, title: string, back: number) =>
      `This level skips about ${num(n)} ${n === 1 ? 'phrase' : 'phrases'} you don’t know yet. “${title}” brings back about ${num(back)}, and you know most of those.`,
    tooLow: 'You know this level. The next one may suit you better.',
    /** Staying, or a step down he may take: phrases he knows will come up. */
    knowOne: 'When a new phrase is one you know, tap ⋯ and “I know this one”.',
    checkNext: (title: string) => `Check “${title}”`,
    missed: (n: number) => `The ${n === 1 ? 'one' : n} you didn’t know ${n === 1 ? 'is' : 'are'} coming up soon.`,
    allKnown: 'You know this level. Your new phrases start after it.',
    startAt: (title: string) => `Start at “${title}”`,
    keepLevel: 'Keep this level',
  },
  /** WeekCard: the streak and the last 7 days (its counts are in counts.ts). */
  week: {
    /** Under the bold number: "59 days". */
    streak: (n: number): string => (n === 1 ? 'day' : 'days'),
    /** One missed day in any 7 is allowed (lib/day.ts streakOf). */
    dayOff: '1 day off a week is fine',
    best: (n: number) => `Best streak: ${n} ${n === 1 ? 'day' : 'days'}`,
    day: (weekday: string, minutes: number) => `${weekday}: ${minutes} min`,
  },
  /** FirstSteps: the day-one explainer. */
  steps: {
    title: 'How it works',
    guide: 'Quick guide',
    listen: 'Listen',
    listenSub: 'Hear a phrase, work out what it means.',
    say: 'Say',
    saySub: 'See the English, say it in Khmer.',
    back: 'Come back',
    backSub: 'Phrases return right before you’d forget.',
  },
  /**
   * InstallTip. `share` and `addToHome` are the iPhone's own menu words, which stay English in
   * km: iOS has no Khmer interface, so that's what the learner sees on screen.
   */
  install: {
    notNow: 'Not now',
    iosTitle: 'Put it on your Home Screen',
    title: 'Install the app',
    iosBody: 'It opens like an app and keeps what you learn there. Safari can clear it after a week away.',
    body: 'It opens full screen, one tap from your Home Screen.',
    tap: 'Tap',
    share: 'Share',
    shareWhere: ' (maybe under •••)',
    choose: 'Choose',
    addToHome: 'Add to Home Screen',
    openThere: 'Open it from there',
    freshSignedIn: 'Sign in there under Settings, and your progress comes along.',
    freshLocal: 'Your progress doesn’t come along by itself. Back it up here first, then sign in there.',
    turnOnSync: 'Back it up',
    install: 'Install',
  },
  /** SyncBadge: mostly an icon; these are its accessible names, and words when something needs attention. */
  sync: {
    waiting: (n: number) => `${n} ${n === 1 ? 'answer' : 'answers'} waiting to be backed up`,
    toSync: (n: number) => `${n} not backed up`,
    synced: 'All backed up',
    syncing: 'Backing up',
    offline: 'Offline',
    notSynced: 'Not backed up',
    failed: 'Couldn’t back up, tap to retry',
    last: (label: string, when: string) => `${label}. Last backed up ${when}`,
  },
}

const km: typeof en = {
  greeting: {
    hello: 'Hello',
    first: 'សូមស្វាគមន៍! តោះរៀនឃ្លាដំបូងរបស់អ្នក។',
    answer: 'ឆ្លើយតប',
  },
  start: {
    allDone: 'ថ្ងៃនេះរៀនរួចហើយ',
    nothingDue: 'ពេលនេះគ្មានឃ្លាត្រូវរំលឹកទេ',
    clearBody: 'ពេលក្រោយ ឃ្លាចាស់នឹងចេញម្តងទៀត។ ចង់រៀនឃ្លាថ្មីទេ?',
    learnMore: (n, talks) => `រៀន ${n} ${talks ? 'ការសន្ទនា' : 'ឃ្លា'}ទៀត`,
    firstSession: 'មេរៀនដំបូងរបស់អ្នក',
    todaysSession: 'មេរៀនថ្ងៃនេះ',
    firstBody: 'ស្តាប់ឃ្លានីមួយៗសិន រួចសាកមើលថាអ្នកចាំបានប៉ុណ្ណា។',
    breakdown: 'លម្អិត',
    letsGo: 'តោះចាប់ផ្តើម',
    start: 'ចាប់ផ្តើម',
    continue: 'រៀនបន្ត',
    catchUp: 'រំលឹកឃ្លាចាស់ឲ្យអស់សិន ចាំរៀនឃ្លាថ្មី។',
    doAll: (n) => `រៀនទាំងអស់ ${n} ឃ្លា`,
    doFewer: 'ថ្ងៃនេះ រៀនតែខ្លះ',
  },
  level: {
    group: 'កម្រិតចាប់ផ្តើម',
    skips: (n) => `រំលង ${num(n)} ឃ្លា`,
    quickCheck: 'តេស្តខ្លី · ប្រហែល 2 នាទី',
  },
  check: {
    fromBeginning: 'អ្នកចាប់ផ្តើមពីដំបូង ដូច្នេះគ្មានអ្វីត្រូវតេស្តទេ។',
    nothingLeft: 'កម្រិតនេះគ្មានអ្វីត្រូវតេស្តទៀតទេ៖ អ្នកបានចាប់ផ្តើមរៀនទាំងអស់ហើយ។',
    backToToday: 'ត្រឡប់ទៅទំព័រថ្ងៃនេះ',
    progress: 'វឌ្ឍនភាពតេស្ត',
    end: 'បញ្ចប់តេស្ត',
    title: 'តេស្តខ្លី',
    playAgain: 'ចាក់ម្តងទៀត',
    didntKnow: 'មិនដឹង',
    knewIt: 'ដឹងស្រាប់',
    score: (knew, total) => `អ្នកដឹង ${knew} ក្នុងចំណោម ${total}`,
    knowsSome: (knew) => (knew ? `អ្នកចេះ ${knew} ឃ្លាហើយ` : 'ឃ្លាទាំងនេះថ្មីសម្រាប់អ្នក'),
    tooHigh: (n) => `កម្រិតនេះរំលងប្រហែល ${num(n)} ឃ្លាដែលអ្នកមិនទាន់ចេះ។ ចាប់ផ្តើមពីកម្រិតងាយជាងនេះល្អជាង។`,
    either: (n, title, back) =>
      `កម្រិតនេះរំលងប្រហែល ${num(n)} ឃ្លាដែលអ្នកមិនទាន់ចេះ។ បើចាប់ផ្តើមពី “${title}” នឹងមានប្រហែល ${num(back)} ឃ្លាថែមទៀត តែភាគច្រើនអ្នកចេះហើយ។`,
    tooLow: 'អ្នកចេះកម្រិតនេះហើយ។ កម្រិតបន្ទាប់ប្រហែលជាសមនឹងអ្នកជាង។',
    knowOne: 'បើឃ្លាថ្មីណាអ្នកចេះហើយ ចុច ⋯ រួចចុច “ខ្ញុំចេះហើយ”។',
    checkNext: (title) => `តេស្តកម្រិត “${title}”`,
    missed: (n) => `${n === 1 ? 'ឃ្លា' : `${n} ឃ្លា`}ដែលអ្នកមិនទាន់ចេះ នឹងចេញឆាប់ៗនេះ។`,
    allKnown: 'អ្នកចេះកម្រិតនេះហើយ។ ឃ្លាថ្មីចាប់ផ្តើមបន្ទាប់ពីកម្រិតនេះ។',
    startAt: (title) => `ចាប់ផ្តើមពី “${title}”`,
    keepLevel: 'នៅកម្រិតនេះដដែល',
  },
  week: {
    streak: () => 'ថ្ងៃ',
    dayOff: 'សម្រាក 1\u00a0ថ្ងៃក្នុងមួយសប្តាហ៍ក៏បាន',
    best: (n) => `រៀនជាប់គ្នាយូរបំផុត៖ ${n}\u00a0ថ្ងៃ`,
    day: (weekday, minutes) => `${weekday}៖ ${minutes} នាទី`,
  },
  steps: {
    title: 'របៀបរៀន',
    guide: 'ការណែនាំខ្លី',
    listen: 'ស្តាប់',
    listenSub: 'ស្តាប់ឃ្លាអង់គ្លេស ហើយទាយមើលអត្ថន័យ។',
    say: 'និយាយ',
    saySub: 'មើលអត្ថន័យជាភាសាខ្មែរ ហើយនិយាយជាភាសាអង់គ្លេស។',
    back: 'រំលឹក',
    backSub: 'ឃ្លាដដែលនឹងចេញម្តងទៀត មុនពេលអ្នកភ្លេច។',
  },
  install: {
    notNow: 'ពេលក្រោយ',
    iosTitle: 'ដាក់កម្មវិធីនេះនៅលើអេក្រង់ដើម',
    title: 'ដំឡើងកម្មវិធី',
    iosBody: 'វាបើកដូចកម្មវិធីផ្សេង ហើយរក្សាទុកអ្វីដែលអ្នករៀននៅទីនោះ។ ក្នុង Safari អ្វីដែលបានរៀនអាចនឹងបាត់ បើអ្នកមិនបានបើកមួយសប្តាហ៍។',
    body: 'ដំឡើងរួច ចុចតែម្តងពីអេក្រង់ដើម វាបើកពេញអេក្រង់។',
    tap: 'ចុច',
    share: 'Share',
    shareWhere: ' (បើមិនឃើញ ចុច ••• សិន)',
    choose: 'រើស',
    addToHome: 'Add to Home Screen',
    openThere: 'រួចបើកវាពីអេក្រង់ដើម',
    freshSignedIn: 'ពេលបើកពីអេក្រង់ដើម បើមិនឃើញអ្វីដែលអ្នកបានរៀន សូមចូលគណនីម្តងទៀត ក្នុង ការកំណត់។',
    freshLocal: 'អ្វីដែលអ្នកបានរៀន មិនទៅជាមួយដោយខ្លួនឯងទេ។ សូមបម្រុងទុកនៅទីនេះសិន រួចចូលគណនីនៅទីនោះ។',
    turnOnSync: 'បម្រុងទុក',
    install: 'ដំឡើង',
  },
  sync: {
    waiting: (n) => `${n} ចម្លើយ រង់ចាំបម្រុងទុក`,
    toSync: (n) => `${n} មិនទាន់បម្រុងទុក`,
    synced: 'បានបម្រុងទុកទាំងអស់',
    syncing: 'កំពុងបម្រុងទុក',
    offline: 'គ្មានអ៊ីនធឺណិត',
    notSynced: 'មិនទាន់បម្រុងទុក',
    failed: 'បម្រុងទុកមិនបាន ចុចដើម្បីសាកម្តងទៀត',
    last: (label, when) => `${label}។ បម្រុងទុកចុងក្រោយ ${when}`,
  },
}

export default { en, km }
