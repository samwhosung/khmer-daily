// Interface text: who is learning and what for (decisions/0016, 0017): the top of the first run, "your yes",
// the topics (first run, Settings, the card on Today, "More topics"). English is the Khmer course's
// interface; km is the English course's (Khmer UI). See GLOSSARY.md.
const en = {
  /** Above the first question of the first run, under the app's name. */
  what: 'Everyday spoken Khmer, a few minutes a day.',
  free: 'Free. No account needed.',
  /** The two words as the deck spells them. */
  whichYes: (man: string, woman: string) => `Men say ${man} for yes, women say ${woman}. Which one is yours?`,
  forMen: 'for men',
  forWomen: 'for women',
  topics: {
    title: 'What do you need Khmer for?',
    pick: 'Pick any: those come sooner. Market, food, health, neighbors and phone calls come either way.',
    /** The button while nothing is picked. */
    everyday: 'Just everyday life',
    /** In the sheet (Settings, Today). */
    body: 'Pick any that fit. Those phrases come sooner, the rest later. Nothing is hidden, and your progress stays as it is.',
    save: 'Save',
  },
  settings: {
    yes: 'Your yes',
    yesHint: (man: string, woman: string) => `Men say ${man}, women say ${woman}. Your phrases and the voice you copy go with it. Nothing is deleted. Some phrases you say become ones you hear, so your numbers can drop a little.`,
    topics: 'What you need Khmer for',
    /** Nobody asked him yet. */
    notPicked: 'Not picked yet',
  },
  /** Once on Today, for people who were here before the topics. */
  tip: {
    title: 'New: phrases for your life here',
    body: 'Nothing you learned is gone. There are about twice as many phrases now, sorted by what you need them for. Pick what fits you, and those come sooner. A few everyday basics you haven’t had come first. On one you know, tap ⋯ and “I know this one”.',
    pick: 'Pick what fits',
    hide: 'No thanks',
  },
  /** The quiet row under the themes and the sets: those of topics he didn't pick. */
  more: 'More topics',
  /** The guide's last panel, Khmer Daily only. The words and their English are in components/intro/CallingPanel. */
  calling: {
    title: 'What people call each other',
    /** With gray hair he hears himself called so (the note of addr-bong says the same). */
    body: (woman: boolean) => `Khmer uses family words for “you” and “I”, with strangers too. Go by age. A wrong guess is fine. If your hair is gray, you may be called ${woman ? 'ming, om or yeay' : 'pu, om or taa'}: it’s respect. In your own family, what counts is who is older than your mom or dad.`,
    couples: 'Couples call each other bong and oun too. From a stranger it’s usually just friendly.',
    hear: (word: string) => `Hear ${word}`,
  },
}

const km: typeof en = {
  what: 'រៀនអង់គ្លេសប្រចាំថ្ងៃ មួយថ្ងៃតែប៉ុន្មាននាទី។',
  free: 'ឥតគិតថ្លៃ។ មិនបាច់បង្កើតគណនីទេ។',
  // Never shown: English has one yes.
  whichYes: (man, woman) => `ប្រុសថា ${man} ស្រីថា ${woman}។ អ្នកប្រើមួយណា?`,
  forMen: 'សម្រាប់ប្រុស',
  forWomen: 'សម្រាប់ស្រី',
  topics: {
    title: 'អ្នកត្រូវការអង់គ្លេសសម្រាប់ធ្វើអី?',
    pick: 'រើសមួយ ឬពីរ។ ឃ្លាទាំងនោះនឹងចេញឆាប់ជាង។ ឃ្លាប្រើរាល់ថ្ងៃ ចេញដដែល។',
    everyday: 'អង់គ្លេសប្រចាំថ្ងៃប៉ុណ្ណោះ',
    body: 'រើសមួយ ឬពីរ។ ឃ្លាទាំងនោះនឹងចេញឆាប់ជាង ឃ្លាផ្សេងចេញតាមក្រោយ។ គ្មានអ្វីបាត់ទេ អ្វីដែលអ្នករៀនហើយនៅដដែល។',
    save: 'រក្សាទុក',
  },
  settings: {
    // Never shown, like the question.
    yes: 'បាទ ឬ ចាស',
    yesHint: (man, woman) => `ប្រុសថា ${man} ស្រីថា ${woman}។`,
    topics: 'រៀនអង់គ្លេសសម្រាប់ធ្វើអី',
    notPicked: 'មិនទាន់រើស',
  },
  tip: {
    title: 'ថ្មី៖ ឃ្លាសម្រាប់ការងារ និងជីវិតរបស់អ្នក',
    body: 'អ្វីដែលអ្នករៀនហើយនៅដដែល។ ឥឡូវមានឃ្លាច្រើនជាងមុន ចែកតាមអ្វីដែលអ្នកត្រូវការ។ រើសអ្វីដែលត្រូវនឹងអ្នក ហើយឃ្លាទាំងនោះនឹងចេញឆាប់ជាង។ ដំបូងមានឃ្លាប្រើរាល់ថ្ងៃខ្លះ ដែលអ្នកមិនទាន់រៀន។ បើចេះហើយ ចុច ⋯ រួចចុច “ខ្ញុំចេះហើយ”។',
    pick: 'រើសឥឡូវ',
    hide: 'មិនអីទេ',
  },
  more: 'ប្រធានបទផ្សេងទៀត',
  // Never shown: English has no such words.
  calling: {
    title: 'គេហៅគ្នាម៉េច',
    body: () => 'ខ្មែរហៅគ្នាតាមអាយុ ដូចបងប្អូន។',
    couples: 'គូស្នេហ៍ក៏ហៅគ្នាថា បង អូន ដែរ។',
    hear: (word) => `ស្តាប់ ${word}`,
  },
}

export default { en, km }
