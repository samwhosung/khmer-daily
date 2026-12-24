// Interface text: the practice games (the strip on Today, a round and its end, one section per game).
// English is the Khmer course's interface; km is the English course's (Khmer UI), where the sets are
// for work and study more than for going out. See GLOSSARY.md.
//
// Words a game shares with the study screen come from there: "Play again", "They said", "You could
// say", "Can’t load the sound" (study.faces), the your-turn card (study.dialogue), "Missed today"
// (study.end), "Copy" and "Learn 6 of these next" (phrases), "Close" and "Done" (common).
const en = {
  /** The tiles on Today. A game's own title is the same word. */
  strip: {
    label: 'More practice',
    packs: 'Heading out',
    mix: 'Mix it up',
    comebacks: 'Comebacks',
    pictures: 'Pictures',
    part: 'Your part',
    prices: 'Prices',
    /** The same tile where there are times and phone numbers too. */
    numbers: 'Numbers',
    sounds: 'Sounds',
  },
  round: {
    progress: 'Progress',
    /** What the two answers answer, for screen readers. */
    howDidItGo: 'How did it go?',
    next: 'Next',
    notYet: 'Not yet',
    hadIt: 'I had it',
    /** The same after a line said to him: he had to understand it, not say it (one word in English, two in Khmer). */
    notYetMeaning: 'Not yet',
    hadMeaning: 'I had it',
    score: (right: number, total: number) => `${right} of ${total}`,
    again: 'Another round',
    /** Once at every end: a round is no review. */
    justForFun: 'Just for fun: your reviews don’t change.',
  },
  comebacks: {
    /** On the first line of a round. That any answer will do stands in the card's head. */
    fiveSeconds: 'You have five seconds.',
    saidIt: 'I said it',
    mineWorked: 'Mine worked',
    /** The countdown without its moving bar (reduced motion), and its name. */
    secondsLeft: (n: number) => `${n} ${n === 1 ? 'second' : 'seconds'} left`,
  },
  pictures: {
    /** The four drawings have no captions before the answer. */
    picture: (n: number) => `Picture ${n}`,
    rightAnswer: '(right answer)',
    yourAnswer: '(your answer)',
  },
  mix: {
    hint: 'Hint',
  },
  part: {
    /** On a conversation's row. */
    yourLines: (n: number) => `${n} ${n === 1 ? 'line' : 'lines'} for you`,
    /** The button on a conversation's own page. */
    play: 'Play your part',
    /** The end: hear it all once more. */
    whole: 'The whole conversation',
    again: 'Again',
    next: 'Next conversation',
  },
  packs: {
    where: 'Where are you headed?',
    met: (n: number, total: number) => `${n} of ${total} started`,
    warmUp: 'Warm up',
    /** The end of its first half, where it only showed him new phrases, and the big button there: now it asks him. */
    seen: (n: number): string => `You’ve seen ${n} new ${n === 1 ? 'phrase' : 'phrases'}.`,
    sayThem: 'Now say them',
    /** The end of a warm-up. */
    useOne: 'Go use one.',
    /** A set to copy from (Sweet texts): the next line. */
    another: 'Another',
    phrases: 'All the phrases',
  },
}

const km: typeof en = {
  strip: {
    label: 'ហាត់បន្ថែម',
    packs: 'ត្រៀមខ្លួន',
    mix: 'ផ្សំពាក្យ',
    comebacks: 'ឆ្លើយភ្លាម',
    pictures: 'រូបភាព',
    part: 'ហាត់សន្ទនា',
    prices: 'តម្លៃ',
    numbers: 'លេខ',
    sounds: 'សំឡេងពិបាក',
  },
  round: {
    progress: 'ហាត់ដល់ណាហើយ',
    howDidItGo: 'ម៉េចដែរ?',
    next: 'បន្ទាប់',
    notYet: 'មិនទាន់បាន',
    hadIt: 'និយាយបាន',
    notYetMeaning: 'មិនទាន់ចាំ',
    hadMeaning: 'ចាំបាន',
    // No-break spaces: a number stays with its words when the line wraps.
    score: (right, total) => `បាន\u00a0${right} ក្នុងចំណោម\u00a0${total}`,
    again: 'លេងមួយជុំទៀត',
    justForFun: 'គ្រាន់តែលេងកម្សាន្ត មិនរាប់ចូលក្នុងមេរៀនទេ។',
  },
  comebacks: {
    fiveSeconds: 'អ្នកមានពេល 5 វិនាទី។',
    saidIt: 'និយាយហើយ',
    mineWorked: 'ឆ្លើយបាន',
    secondsLeft: (n) => `នៅ ${n} វិនាទីទៀត`,
  },
  pictures: {
    picture: (n) => `រូបទី ${n}`,
    rightAnswer: '(ចម្លើយត្រូវ)',
    yourAnswer: '(ចម្លើយរបស់អ្នក)',
  },
  mix: {
    hint: 'ជំនួយ',
  },
  part: {
    yourLines: (n) => `អ្នកត្រូវនិយាយ ${n} ឃ្លា`,
    play: 'ហាត់សន្ទនានេះ',
    whole: 'ការសន្ទនាទាំងមូល',
    again: 'ម្តងទៀត',
    next: 'ការសន្ទនាបន្ទាប់',
  },
  packs: {
    where: 'ត្រៀមខ្លួនសម្រាប់អី?',
    met: (n, total) => `បានចាប់ផ្តើម\u00a0${n}/${total}`,
    warmUp: 'ហាត់ត្រៀម',
    seen: (n) => `បានស្តាប់ឃ្លាថ្មី ${n}\u00a0ឃ្លាហើយ។`,
    sayThem: 'ឥឡូវសាកនិយាយមើល',
    useOne: 'យកមួយទៅនិយាយមើល។',
    another: 'ឃ្លាផ្សេង',
    phrases: 'ឃ្លាទាំងអស់',
  },
}

export default { en, km }
