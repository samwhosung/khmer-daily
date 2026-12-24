// The About and Privacy pages, whole: English for Khmer Daily, Khmer for English Daily. Only those
// pages import this (their own chunk). Each app has its own text, not a translation of the other's.
// The privacy page is a promise: when the app starts or stops keeping something, change it here, in
// both languages, and the date with it.
import { REPO, SOUNDS_ON } from '../app'
import open from './open'
import settings from './settings'

/** A paragraph, or a list. */
export type Part = string | readonly string[]
export interface Section {
  title: string
  parts: readonly Part[]
  link?: { text: string; href: string }
}
export interface PageText {
  title: string
  intro: string
  sections: readonly Section[]
}

interface AboutTexts {
  about: PageText
  privacy: PageText
  /** Last line of the privacy page. */
  changed: string
  /** The link to licenses.txt, and what the build's list leaves out (the font, the offline worker). */
  licenses: string
  licensesAlso: string
  /** Opens the feedback form in Settings. */
  write: string
}

const en: AboutTexts = {
  about: {
    title: 'About Khmer Daily',
    intro:
      'Hi, I’m Sam. I live in Cambodia and I’m learning Khmer too. Khmer Daily teaches everyday spoken Khmer: for the market, for work, for the dinner table. It’s free. No ads, nothing to buy, no account needed.',
    sections: [
      {
        title: 'Good to know',
        parts: [
          [
            open.en.aiWrote,
            'The voices are computer voices, and they get some words wrong. If you speak Khmer and would like to lend your voice, please write to me.',
            'There’s no one official way to write Khmer in English letters, so the spelling is our own. Trust your ears first.',
          ],
        ],
      },
      {
        title: 'Heard something wrong?',
        parts: ['Tap the flag on the phrase and tell me how you’d say it. If you speak Khmer, your word beats mine.'],
      },
      {
        title: 'When it really matters',
        parts: ['At the doctor’s, with the police, or before you sign something, ask someone who speaks both languages. Don’t rely on the app.'],
      },
      {
        title: 'The small print',
        parts: [
          'I do my best, but I can’t promise that everything is right or that the app is always online. Khmer Daily isn’t a newspaper, and it isn’t connected to one, or to any school or company.',
        ],
      },
      {
        title: 'Made by one person',
        parts: ['I’m one person, and I make this with AI. If I ever stop, the phrases on your phone keep working.'],
        link: { text: 'Print the phrasebook (PDF)', href: '/files/khmer-daily-phrasebook.pdf' },
      },
      ...(REPO
        ? [
            {
              title: 'Open to everyone',
              parts: ['The phrases, the drawings and the code are open. Teachers can print them, and anyone can correct them, build something with them or carry on.'],
              link: { text: 'Everything on GitHub', href: REPO },
            },
          ]
        : []),
    ],
  },
  privacy: {
    title: 'Privacy',
    intro: 'Khmer Daily is free, with no ads and no trackers. I don’t sell your data or give it to advertisers, and you don’t need an account.',
    sections: [
      {
        title: 'On your phone',
        parts: [
          'What you learn is saved in your browser, on your phone. If you clear the browser’s data or lose the phone, it’s gone. In Safari on an iPhone it can also go if you don’t open the app for a week or so. Adding the app to your Home Screen helps, and an account keeps a copy.',
          ...(SOUNDS_ON ? ['If you record yourself to compare with the model, the recording isn’t sent anywhere. It’s gone when you leave that page.'] : []),
        ],
      },
      {
        title: 'If you make an account',
        parts: [
          'It’s only there to back up your progress and use it on another phone. My server then keeps:',
          [
            'the name you typed. Nobody else sees it in the app, and a nickname is fine.',
            'what signs you in: your passkey’s public half with a label like “iPhone”, and a scrambled copy of your backup code. Your fingerprint, face and screen lock never leave your phone.',
            'your answers: which phrase, Got it or Not yet, when, and how long you took. Also the phrases you saved or hid.',
            'your settings, such as whether you say baat or jaa and what you need Khmer for.',
          ],
          'An account needs no password, email address or phone number. The same account works in Khmer Daily and English Daily.',
        ],
      },
      {
        title: 'Anonymous numbers',
        parts: [
          'This is on until you turn it off.',
          settings.en.privacy.note,
          settings.en.privacy.also,
          'All this shows me which phrases need fixing and whether the app helps anyone. One switch turns it all off: Settings, Privacy, Share anonymous stats.',
        ],
      },
      {
        title: 'When you write to me',
        parts: [
          'If you flag a phrase, ask for one or send feedback, I get what you wrote, which phrase it was about, how it read on your screen, and a random number that stands for your phone. A flag or feedback also says which kind of phone, browser and app version you have; you see that line before you send it. If you’re signed in, it’s linked to your account.',
          'If you tell me how to say something better, it can become part of the free phrases that anyone may copy. Your name and your message don’t.',
          'An AI assistant (Claude, made by Anthropic) may help me work through these messages. It never gets what you put under “How to reach you”, and email addresses, links to a profile and phone numbers in the message itself are blanked out for it. I only use your contact to answer you.',
          'Once I’ve dealt with a message, it’s deleted about three months later.',
        ],
      },
      {
        title: 'If you check phrases',
        parts: [
          'You need no name and no account for that. My server keeps your answers and what you wrote, under a random code that your browser remembers, so that it doesn’t ask you the same phrase twice. It has your name only if you type it for the thank-you list, which anyone can see.',
          'What you suggest may go into our free phrases, which anyone may copy and use. The same AI assistant may help me work through your answers.',
        ],
      },
      {
        title: 'If you lent your voice',
        parts: [
          'Learners hear your recordings but never see your name. I keep them on the server and on my own computer, with the name on your link and the day you agreed. I don’t give them to anyone else, and I never use them to make a computer voice. They aren’t part of the phrases that others may copy.',
          'Changed your mind? Tell the person who sent you the link, or write to me. I’ll delete your recordings and take your voice out of the app. They’re gone from the backups within 30 days. What someone has already saved on their phone, I can’t take back.',
        ],
      },
      {
        title: 'Cookies',
        parts: ['There’s one, and only if you sign in. It keeps you signed in until you sign out or stay away for six months. That’s why there’s no cookie banner.'],
      },
      {
        title: 'Where it’s kept',
        parts: ['On a small rented server in Singapore. Like any website, it sees your internet address while it answers you, but it doesn’t write down who visited. Now and then I keep a backup copy on my own computer, for three weeks at most.'],
      },
      {
        title: 'Deleting it',
        parts: ['In Settings you can delete your progress, and your account with it if you have one. It’s gone from this phone and from the server right away, and from the backups within 30 days. Another phone, or the other app if you use both, keeps its own copy until you delete it there.', 'Messages you sent me are deleted with your account. What you wrote about single phrases stays, but nothing in it says which account it came from. If you wrote to me without an account and want that deleted, write to me again.'],
      },
      {
        title: 'Children and teenagers',
        parts: ['Anyone can use the app, and it never asks your age. If you’re under 16, ask a parent before you make an account. Bedroom talk, strong swearing and the rougher side of nightlife are for adults, and stay off unless you turn them on in Settings.'],
      },
      {
        title: 'Questions?',
        parts: ['Write to me. If you’d like an answer, leave an email or a Telegram name.'],
      },
    ],
  },
  changed: 'Last changed: December 24, 2026',
  licenses: 'Open-source licenses',
  licensesAlso: 'Also in the app: the font Noto Sans Khmer (SIL Open Font License 1.1) and Workbox (MIT License, © Google LLC).',
  write: 'Questions or feedback',
}

const km: AboutTexts = {
  about: {
    title: 'អំពី English Daily',
    intro:
      'សួស្តី ខ្ញុំឈ្មោះ Sam ជាជនបរទេសរស់នៅកម្ពុជា ហើយខ្ញុំក៏កំពុងរៀនភាសាខ្មែរដែរ។ English Daily ជួយបងប្អូនខ្មែរឲ្យចេះភាសាអង់គ្លេស ដែលត្រូវការពេលធ្វើការ និងក្នុងជីវិតប្រចាំថ្ងៃ។ ប្រើដោយឥតគិតថ្លៃ៖ គ្មានការផ្សាយពាណិជ្ជកម្ម គ្មានអ្វីត្រូវទិញ ហើយមិនចាំបាច់មានគណនីទេ។',
    sections: [
      {
        title: 'គួរដឹង',
        parts: [
          [
            open.km.aiWrote,
            'សំឡេងដែលអ្នកឮ ជាសំឡេងកុំព្យូទ័រ មិនមែនសំឡេងមនុស្សទេ។',
          ],
        ],
      },
      {
        title: 'ឃើញអ្វីមិនត្រូវ?',
        parts: ['ចុចរូបទង់ 🚩 នៅលើឃ្លានោះ ហើយប្រាប់ខ្ញុំថា អ្នកនិយាយបែបណា។ ខាងភាសាខ្មែរ អ្នកចេះច្បាស់ជាងខ្ញុំ។'],
      },
      {
        title: 'ពេលមានរឿងសំខាន់',
        parts: ['នៅពេទ្យ ជាមួយប៉ូលិស ឬមុនពេលចុះហត្ថលេខា សូមសួរអ្នកដែលចេះទាំងពីរភាសា។ កុំពឹងតែលើកម្មវិធីនេះ។'],
      },
      {
        title: 'រឿងតូចតាចផ្សេងទៀត',
        parts: ['ខ្ញុំខំធ្វើឲ្យល្អ តែមិនអាចសន្យាថាអ្វីៗត្រូវទាំងអស់ ឬកម្មវិធីប្រើបានគ្រប់ពេលទេ។ ឈ្មោះ English Daily ស្តាប់ទៅដូចឈ្មោះកាសែត តែវាមិនមែនជាកាសែតទេ ហើយក៏មិនមែនរបស់សាលា ឬក្រុមហ៊ុនណាដែរ។'],
      },
      {
        title: 'ខ្ញុំធ្វើតែម្នាក់ឯង',
        parts: ['ខ្ញុំធ្វើកម្មវិធីនេះតែម្នាក់ឯង ដោយមាន AI ជួយ។ បើថ្ងៃណាមួយខ្ញុំឈប់ធ្វើ ឃ្លាដែលមាននៅក្នុងទូរស័ព្ទរបស់អ្នក នៅតែប្រើបាន។'],
        link: { text: 'បោះពុម្ពសៀវភៅឃ្លា (PDF)', href: '/files/english-daily-phrasebook.pdf' },
      },
      ...(REPO
        ? [
            {
              title: 'យកទៅប្រើបាន',
              parts: ['ឃ្លា រូបគំនូរ និងកូដរបស់កម្មវិធីនេះ អ្នកណាក៏យកទៅប្រើបានដោយឥតគិតថ្លៃ។ គ្រូបង្រៀនអាចបោះពុម្ពសម្រាប់សិស្ស ហើយអ្នកណាក៏អាចជួយកែ យកទៅធ្វើអ្វីថ្មី ឬធ្វើបន្តបាន។'],
              link: { text: 'មើលទាំងអស់នៅលើ GitHub', href: REPO },
            },
          ]
        : []),
    ],
  },
  privacy: {
    title: 'ឯកជនភាព',
    intro: 'English Daily ប្រើដោយឥតគិតថ្លៃ គ្មានការផ្សាយពាណិជ្ជកម្ម ហើយមិនតាមដានអ្នកទេ។ ខ្ញុំមិនលក់ព័ត៌មានរបស់អ្នកទេ ហើយក៏មិនឲ្យវាទៅក្រុមហ៊ុនផ្សាយពាណិជ្ជកម្មដែរ។ អ្នកមិនចាំបាច់មានគណនីទេ។',
    sections: [
      {
        title: 'នៅលើទូរស័ព្ទរបស់អ្នក',
        parts: [
          'អ្វីដែលអ្នករៀន រក្សាទុកក្នុងកម្មវិធីរុករក (ដូចជា Chrome ឬ Safari) នៅលើទូរស័ព្ទរបស់អ្នក។ បើអ្នកលុបទិន្នន័យកម្មវិធីរុករក ឬបាត់ទូរស័ព្ទ វាក៏បាត់ដែរ។ ក្នុង Safari លើ iPhone វាអាចបាត់ បើអ្នកមិនបើកកម្មវិធីនេះប្រហែលមួយសប្តាហ៍។ ដាក់កម្មវិធីនៅលើអេក្រង់ដើម ជួយកុំឲ្យបាត់ ហើយបើមានគណនី គឺមានច្បាប់ចម្លងមួយទៀត។',
          'បើអ្នកថតសំឡេងខ្លួនឯង ដើម្បីស្តាប់ប្រៀបធៀបនឹងគំរូ សំឡេងនោះមិនផ្ញើទៅណាទេ ហើយបាត់ទៅវិញពេលអ្នកចាកចេញពីទំព័រនោះ។',
        ],
      },
      {
        title: 'បើអ្នកបង្កើតគណនី',
        parts: [
          'គណនីគ្រាន់តែសម្រាប់ទុកអ្វីដែលអ្នកបានរៀន ហើយប្រើលើទូរស័ព្ទផ្សេងទៀត។ ម៉ាស៊ីនមេ (server) របស់ខ្ញុំរក្សាទុក៖',
          [
            'ឈ្មោះដែលអ្នកបានសរសេរ។ អ្នកផ្សេងមើលមិនឃើញក្នុងកម្មវិធីទេ ហើយដាក់ឈ្មោះហៅក្រៅក៏បាន។',
            'អ្វីដែលប្រើសម្រាប់ចូលគណនី៖ ផ្នែកមួយនៃ Passkey (មិនមែនផ្នែកសម្ងាត់ទេ) ជាមួយឈ្មោះដូចជា “iPhone” និងលេខកូដបម្រុងរបស់អ្នក ដែលបានបំប្លែងមិនឲ្យអានបាន។ ស្នាមម្រាមដៃ មុខ និងលេខចាក់សោ មិនចេញពីទូរស័ព្ទរបស់អ្នកទេ។',
            'ចម្លើយរបស់អ្នក៖ ឃ្លាណា ចាំបាន ឬមិនទាន់ចាំ ពេលណា និងប្រើពេលប៉ុន្មាន។ ហើយនិងឃ្លាដែលអ្នកបានរក្សាទុក ឬលាក់។',
            'ការកំណត់របស់អ្នក ដូចជា អ្នករៀនអង់គ្លេសសម្រាប់ធ្វើអី។',
          ],
          'បង្កើតគណនីមិនត្រូវការពាក្យសម្ងាត់ អ៊ីមែល ឬលេខទូរស័ព្ទទេ។ គណនីតែមួយប្រើបានទាំង English Daily និង Khmer Daily។',
        ],
      },
      {
        title: 'ស្ថិតិដែលមិនបញ្ចេញឈ្មោះ',
        parts: [
          'ស្ថិតិនេះបើកស្រាប់ រហូតដល់អ្នកបិទវា។',
          settings.km.privacy.note,
          settings.km.privacy.also,
          'វាប្រាប់ខ្ញុំថាឃ្លាណាត្រូវកែ ហើយកម្មវិធីនេះជួយបានឬអត់។ បិទទាំងអស់បានដោយប៊ូតុងតែមួយ៖ ការកំណត់ > ឯកជនភាព > ផ្ញើស្ថិតិមកយើង ដោយមិនបញ្ចេញឈ្មោះ។',
        ],
      },
      {
        title: 'ពេលអ្នកសរសេរមកខ្ញុំ',
        parts: [
          'ពេលអ្នករាយការណ៍ពីឃ្លាណាមួយ សុំឃ្លាថ្មី ឬផ្ញើមតិ ខ្ញុំទទួលបានអ្វីដែលអ្នកសរសេរ ឃ្លាណា ពាក្យដែលអ្នកឃើញលើអេក្រង់ និងលេខចៃដន្យមួយដែលតំណាងឲ្យទូរស័ព្ទរបស់អ្នក (មិនមែនលេខទូរស័ព្ទទេ)។ ការរាយការណ៍ និងមតិយោបល់ក៏ប្រាប់ប្រភេទទូរស័ព្ទ កម្មវិធីរុករក និងកំណែកម្មវិធីដែរ ហើយអ្នកឃើញវាមុនពេលផ្ញើ។ បើអ្នកបានចូលគណនី វាភ្ជាប់នឹងគណនីរបស់អ្នក។',
          'បើអ្នកប្រាប់ថាឃ្លាណាមួយគួរនិយាយយ៉ាងម៉េចវិញ វាអាចចូលទៅក្នុងឃ្លាឥតគិតថ្លៃរបស់យើង ដែលអ្នកណាក៏យកទៅប្រើបាន។ តែឈ្មោះ និងសាររបស់អ្នក មិនចូលទៅជាមួយទេ។',
          'ជំនួយការ AI (Claude របស់ក្រុមហ៊ុន Anthropic) អាចជួយខ្ញុំមើលសារទាំងនេះ។ វាមិនឃើញអ្វីដែលអ្នកសរសេរក្នុង “ចង់ឲ្យយើងឆ្លើយទៅណា?” ទេ ហើយអ៊ីមែល លេខទូរស័ព្ទ និងតំណទៅគណនី (Facebook, Telegram) ក្នុងសារ ក៏ត្រូវបិទបាំងដែរ។ ខ្ញុំប្រើអ៊ីមែល ឬ Telegram ដែលអ្នកទុកឲ្យ សម្រាប់តែឆ្លើយតបអ្នក។',
          'សារដែលខ្ញុំបានដោះស្រាយហើយ នឹងត្រូវលុបប្រហែលបីខែក្រោយ។',
        ],
      },
      {
        title: 'បើអ្នកជួយពិនិត្យឃ្លា',
        parts: [
          'មិនបាច់មានឈ្មោះ ឬគណនីទេ។ ម៉ាស៊ីនមេរបស់ខ្ញុំរក្សាទុកចម្លើយ និងអ្វីដែលអ្នកសរសេរ ជាមួយលេខកូដចៃដន្យមួយ ដែលទុកក្នុងកម្មវិធីរុករករបស់អ្នក ដើម្បីកុំឲ្យសួរឃ្លាដដែលពីរដង។ វាមានឈ្មោះអ្នក តែពេលអ្នកសរសេរឈ្មោះសម្រាប់បញ្ជីអរគុណ ដែលអ្នកណាក៏អាចឃើញ។',
          'អ្វីដែលអ្នកកែ អាចចូលទៅក្នុងឃ្លាឥតគិតថ្លៃរបស់យើង ដែលអ្នកណាក៏យកទៅប្រើបាន។ ជំនួយការ AI ខាងលើ ក៏អាចជួយខ្ញុំមើលចម្លើយរបស់អ្នកដែរ។',
        ],
      },
      {
        // Recording is for Khmer Daily, but the people who do it read this page.
        title: 'បើអ្នកបានថតសំឡេងឲ្យ Khmer Daily',
        parts: [
          'អ្នករៀនខ្មែរឮសំឡេងដែលអ្នកថត តែមិនដែលឃើញឈ្មោះអ្នកទេ។ ខ្ញុំរក្សាទុកវានៅលើម៉ាស៊ីនមេ និងក្នុងកុំព្យូទ័ររបស់ខ្ញុំ ជាមួយឈ្មោះនៅលើតំណរបស់អ្នក និងថ្ងៃដែលអ្នកបានយល់ព្រម។ ខ្ញុំមិនឲ្យវាទៅអ្នកផ្សេងទេ ហើយមិនយកវាទៅបង្កើតសំឡេងកុំព្យូទ័រទេ។',
          'ប្តូរចិត្តហើយ? ប្រាប់អ្នកដែលផ្ញើតំណមក ឬសរសេរមកខ្ញុំ។ ខ្ញុំនឹងលុបសំឡេងដែលអ្នកបានថត ហើយដកវាចេញពីកម្មវិធី។ វាបាត់ពីច្បាប់ចម្លងរបស់ម៉ាស៊ីនមេ ក្នុងរយៈពេល 30 ថ្ងៃ។ តែបើមានគេរក្សាទុកក្នុងទូរស័ព្ទរបស់គេហើយ ខ្ញុំយកវាមកវិញមិនបានទេ។',
        ],
      },
      {
        title: 'ខូឃី (cookie)',
        parts: ['មានតែមួយ ហើយមានតែពេលអ្នកចូលគណនី។ វាធ្វើឲ្យអ្នកមិនបាច់ចូលម្តងទៀត រហូតដល់អ្នកចាកចេញ ឬមិនប្រើប្រាំមួយខែ។'],
      },
      {
        title: 'រក្សាទុកនៅណា',
        parts: ['នៅលើម៉ាស៊ីនមេតូចមួយដែលជួលនៅសិង្ហបុរី។ ដូចគេហទំព័រទាំងអស់ដែរ វាឃើញអាសយដ្ឋានអ៊ីនធឺណិត (IP) របស់អ្នកពេលឆ្លើយតប តែវាមិនកត់ទុកថាអ្នកណាបានចូលមើលទេ។ ម្តងម្កាល ខ្ញុំក៏ទុកច្បាប់ចម្លងមួយក្នុងកុំព្យូទ័ររបស់ខ្ញុំដែរ យ៉ាងយូរបំផុតបីសប្តាហ៍។'],
      },
      {
        title: 'លុប',
        parts: ['ក្នុងការកំណត់ អ្នកអាចលុបអ្វីដែលបានរៀន ព្រមទាំងគណនី បើអ្នកមាន។ វាបាត់ពីទូរស័ព្ទនេះ និងពីម៉ាស៊ីនមេភ្លាម ហើយបាត់ពីច្បាប់ចម្លងរបស់ម៉ាស៊ីនមេ ក្នុងរយៈពេល 30 ថ្ងៃ។ ទូរស័ព្ទផ្សេង ឬកម្មវិធីមួយទៀត (បើអ្នកប្រើទាំងពីរ) នៅមានដដែល រហូតដល់អ្នកលុបនៅទីនោះ។', 'សារដែលអ្នកបានផ្ញើមកខ្ញុំ ក៏ត្រូវលុបជាមួយគណនីដែរ។ អ្វីដែលអ្នកសរសេរអំពីឃ្លាណាមួយនៅដដែល តែមិនប្រាប់ថាមកពីគណនីណាទេ។ បើអ្នកធ្លាប់សរសេរមកខ្ញុំដោយគ្មានគណនី ហើយចង់ឲ្យលុប សូមសរសេរមកម្តងទៀត។'],
      },
      {
        title: 'ក្មេងៗ និងយុវវ័យ',
        parts: ['អ្នកណាក៏ប្រើបាន ហើយកម្មវិធីមិនសួរអាយុទេ។ បើអ្នកអាយុក្រោម 16 ឆ្នាំ សូមសួរឪពុកម្តាយមុនពេលបង្កើតគណនី។'],
      },
      {
        title: 'មានសំណួរ?',
        parts: ['សរសេរមកខ្ញុំ។ បើចង់បានចម្លើយ សូមទុកអ៊ីមែល ឬឈ្មោះ Telegram។'],
      },
    ],
  },
  changed: 'កែចុងក្រោយ៖ 24 ធ្នូ 2026',
  licenses: 'អាជ្ញាប័ណ្ណកូដបើកចំហ (ភាសាអង់គ្លេស)',
  licensesAlso: 'មានក្នុងកម្មវិធីនេះដែរ៖ ពុម្ពអក្សរ Noto Sans Khmer (SIL Open Font License 1.1) និង Workbox (MIT License, © Google LLC)។',
  write: 'សំណួរ ឬមតិយោបល់',
}

export default { en, km }
