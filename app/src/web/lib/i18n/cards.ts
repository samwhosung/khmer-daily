// Interface text: what a card asks of him (decisions/0024): the words in its head, the big button under it, and one sentence the
// first time a kind comes up. English is the Khmer course's interface; km is the English course's (Khmer UI). See GLOSSARY.md.

/** `verb` and `line`: the head of the front. `back`: its one row on the answer side, also what a screen reader hears of a say card. */
interface TaskText {
  verb: string
  line: string
  back: string
}

const en = {
  tasks: {
    listen: { verb: 'Listen', line: 'What does it mean?', back: 'What does it mean?' },
    talk: { verb: 'Listen', line: 'A conversation: what’s going on?', back: 'Did you get what’s going on?' },
    say: { verb: 'Say this', line: 'in Khmer, out loud', back: 'Say this in Khmer' },
    reply: { verb: 'Answer them', line: 'in Khmer, any answer that works', back: 'Would your answer have worked?' },
    scene: { verb: 'Say something', line: 'in Khmer, any phrase that fits', back: 'Would your phrase have fit?' },
    // A conversation with a part for him: they talk, it's his turn, his line is shown.
    theirTurn: { verb: 'Listen', line: 'Then it’s your turn', back: 'Could you have kept it going?' },
    /** After his last line. */
    turnEnd: { verb: 'Listen', line: 'It’s almost over', back: 'Could you have kept it going?' },
    turn: { verb: 'Your turn', line: 'Keep it going in Khmer', back: 'Could you have kept it going?' },
    /** His line is given: these words, in Khmer. */
    turnSay: { verb: 'Your turn', line: 'Say this in Khmer', back: 'Could you have kept it going?' },
    turnShown: { verb: 'Your line', line: 'Was yours close?', back: 'Could you have kept it going?' },
    look: { verb: 'New phrase', line: 'Listen, then say it out loud', back: 'New phrase' },
    /** He closed the app after the first look, before the question: some days later it isn't new to him. */
    lookAgain: { verb: 'Seen once', line: 'Listen, then say it out loud', back: 'Seen once' },
  } satisfies Record<string, TaskText>,
  /** The big button, where one tap shows the answer: it says what comes. */
  show: {
    listen: 'Show the meaning',
    talk: 'Show the meaning',
    say: 'Show the Khmer',
    reply: 'Show one answer',
    scene: 'Show one answer',
  },
  /** Once per kind and phone, under the head. */
  first: {
    reply: 'Someone says this to you. Don’t translate it: answer them, out loud, in Khmer.',
    scene: 'You’re in the middle of this. Don’t translate it: what would you say, in Khmer?',
    turn: 'You take turns. While the top is orange, it’s your line: say it out loud.',
  },
}

const km: typeof en = {
  tasks: {
    listen: { verb: 'ស្តាប់', line: 'មានន័យថាម៉េច?', back: 'មានន័យថាម៉េច?' },
    talk: { verb: 'ស្តាប់', line: 'ការសន្ទនា៖ គេនិយាយពីអី?', back: 'ស្តាប់យល់ថាគេនិយាយពីអីទេ?' },
    say: { verb: 'និយាយឃ្លានេះ', line: 'ជាភាសាអង់គ្លេសឲ្យឮៗ', back: 'និយាយឃ្លានេះជាភាសាអង់គ្លេស' },
    reply: { verb: 'ឆ្លើយគេវិញ', line: 'ឆ្លើយជាភាសាអង់គ្លេស បែបណាក៏បាន', back: 'ចម្លើយរបស់អ្នកប្រើបានទេ?' },
    scene: { verb: 'អ្នកនិយាយថាម៉េច?', line: 'និយាយជាភាសាអង់គ្លេស បែបណាក៏បាន', back: 'ឃ្លារបស់អ្នកប្រើបានទេ?' },
    theirTurn: { verb: 'ស្តាប់', line: 'បន្ទាប់មកដល់វេនអ្នក', back: 'អ្នកអាចនិយាយបន្តបានទេ?' },
    turnEnd: { verb: 'ស្តាប់', line: 'ជិតចប់ហើយ', back: 'អ្នកអាចនិយាយបន្តបានទេ?' },
    turn: { verb: 'ដល់វេនអ្នក', line: 'និយាយបន្តជាភាសាអង់គ្លេស', back: 'អ្នកអាចនិយាយបន្តបានទេ?' },
    turnSay: { verb: 'ដល់វេនអ្នក', line: 'និយាយឃ្លានេះជាភាសាអង់គ្លេស', back: 'អ្នកអាចនិយាយបន្តបានទេ?' },
    turnShown: { verb: 'ឃ្លារបស់អ្នក', line: 'អ្នកនិយាយស្រដៀងទេ?', back: 'អ្នកអាចនិយាយបន្តបានទេ?' },
    look: { verb: 'ឃ្លាថ្មី', line: 'ស្តាប់ រួចនិយាយតាមឲ្យឮៗ', back: 'ឃ្លាថ្មី' },
    lookAgain: { verb: 'ធ្លាប់ឃើញម្តង', line: 'ស្តាប់ រួចនិយាយតាមឲ្យឮៗ', back: 'ធ្លាប់ឃើញម្តង' },
  },
  show: {
    listen: 'បង្ហាញន័យ',
    talk: 'បង្ហាញន័យ',
    say: 'បង្ហាញភាសាអង់គ្លេស',
    reply: 'បង្ហាញចម្លើយមួយ',
    scene: 'បង្ហាញចម្លើយមួយ',
  },
  first: {
    reply: 'គេនិយាយមកកាន់អ្នក។ កុំបកប្រែ ឆ្លើយគេវិញជាភាសាអង់គ្លេសឲ្យឮៗ។',
    scene: 'បើអ្នកជួបរឿងនេះ អ្នកនិយាយថាម៉េច? កុំបកប្រែ និយាយជាភាសាអង់គ្លេសឲ្យឮៗ។',
    turn: 'អ្នក និងគេ និយាយម្តងម្នាក់។ ពេលខាងលើមានពណ៌ទឹកក្រូច ដល់វេនអ្នកហើយ៖ និយាយឃ្លារបស់អ្នកឲ្យឮៗ។',
  },
}

export default { en, km }
