# Interface text: how it works, and the Khmer glossary

The interface speaks the learner's own language:
- **Khmer Daily** (the Khmer course): the interface is English. This is the `en` object in each area file.
- **English Daily** (the English course, at `en.` in front of the address): the interface is Khmer. This is the `km` object, typed `typeof en`, so a missing or mismatched string is a type error.

The address decides which (decisions/0007); it never changes while a page is open.

`<html lang>` follows the interface language (`useDocumentLang`). Under `lang="km"`, the page uses Noto Sans Khmer, a taller line height, no letter spacing, and nothing smaller than 13 px (`styles/app.css`). Mark English bits shown inside the Khmer interface with `lang="en"`.

## Using it

```tsx
import { useT } from '../lib/i18n'
const t = useT('today')            // this app's language
<h2>{t.firstSession}</h2>
<p>{t.cardsToday(n)}</p>           // anything with a number or a name is a function
```

Outside React (lib code, thrown errors), use `tr('area')`. An English function whose body picks between literals needs a `: string` return type (`(n: number): string => (n === 1 ? 'card' : 'cards')`), or TypeScript narrows the type and the Khmer won't fit. The time words and `plural` live in `common` and `components/ui/format.ts`.

## Rules

- **The browser tests find elements by the English strings**, so when you change one, look for it in `tests/` too. Write curly quotes (’ “ ”), `·` and `…`.
- **AI wrote the Khmer here, and no Khmer speaker has read it all.** If nobody who speaks Khmer has read your new or changed strings, say so in the pull request.
- **The Khmer strings are written for the English course, not translated word for word.** Where the English talks about the Khmer course (romanization, "say it in Khmer", the Khmer script), the Khmer says the equivalent for a Khmer speaker learning English ("say it in English"), or the element is hidden for that course.
- Keep the Khmer short, friendly, spoken and plain, the way a helpful Cambodian app talks to everyday users (drivers, shop and hotel staff):
  - no formal or literary register
  - leave "you" out where Khmer naturally does; use អ្នក when it's needed
- Write digits as Latin digits (15, not ១៥), as Cambodian apps do.
- Khmer has no plural, so a number is followed by its unit: `${n} ឃ្លា`.
- Accessible names (`aria-label`, button labels) are translated too.

## Glossary

| English | Khmer |
|---|---|
| Today (tab) | ថ្ងៃនេះ |
| Phrases (tab), phrase | ឃ្លា |
| Stats (tab) | ស្ថិតិ |
| Settings (tab) | ការកំណត់ |
| card | never កាត on screen (a loanword nobody uses for this): a phrase is ឃ្លា, what's asked is សំណួរ. No count of cards or answers either: everything is counted in ឃ្លា (counts.ts), practice cards in ស្ថានការណ៍ |
| new (cards) | ថ្មី |
| to review, reviews | ឃ្លាត្រូវរំលឹក, ការរំលឹក (never without its noun: រំលឹក alone reads as "remind") |
| started; known well; tricky (how well he knows a phrase, the same on every screen) | បានចាប់ផ្តើម; ចាំច្បាស់; ពិបាកចាំ |
| say for the first time | និយាយលើកដំបូង |
| situation (a practice card) | ស្ថានការណ៍ |
| listen; understanding it | ស្តាប់; ស្តាប់យល់ |
| say; saying it | និយាយ; និយាយបាន |
| Got it (pass) | ចាំបាន |
| Not yet (fail) | មិនទាន់ចាំ |
| Show the meaning (the big button; the head of the card says what to do, cards.ts) | បង្ហាញន័យ |
| Show the Khmer (en course: the English) | បង្ហាញភាសាអង់គ្លេស |
| Show one answer | បង្ហាញចម្លើយមួយ |
| Show spelling (en course: the English text) | បង្ហាញអក្សរ |
| Let’s go | តោះចាប់ផ្តើម |
| Start | ចាប់ផ្តើម |
| session (one sitting) | មេរៀន ("today’s session" = មេរៀនថ្ងៃនេះ) |
| streak (days in a row) | រៀនជាប់គ្នា; the longest: រៀនជាប់គ្នាយូរបំផុត |
| conversation (dialogue card) | ការសន្ទនា |
| audio, sound | សំឡេង |
| play | ចាក់ |
| slow | យឺតៗ |
| English (language) | ភាសាអង់គ្លេស |
| Khmer (language) | ភាសាខ្មែរ |
| meaning | អត្ថន័យ |
| level; starting level | កម្រិត; កម្រិតចាប់ផ្តើម |
| quick check | តេស្តខ្លី |
| skip; skipped, left out (below his level) | រំលង; បានរំលង |
| back up (never "sync"); backup | បម្រុងទុក; ការបម្រុងទុក |
| backup code | លេខកូដបម្រុង |
| account | គណនី |
| passkey; fingerprint, face or screen lock | Passkey, in the small print; on a button ស្នាមម្រាមដៃ; in full ស្នាមម្រាមដៃ មុខ ឬលេខចាក់សោ (never PIN) |
| sign in; sign out | ចូល; ចាកចេញ |
| offline | គ្មានអ៊ីនធឺណិត |
| download | ទាញយក |
| report a problem (flag); this price is wrong | រាយការណ៍បញ្ហា; រាយការណ៍ថាតម្លៃនេះខុស |
| Sam (the English says "Sam, who makes the app") | យើង, អ្នកបង្កើតកម្មវិធី (the name only on the About page) |
| privacy | ឯកជនភាព |
| appearance; light; dark; auto | រូបរាង; ភ្លឺ; ងងឹត; ស្វ័យប្រវត្តិ |
| new version available; reload (that message) | កម្មវិធីមានកំណែថ្មី; ប្តូរយកថ្មី |
| reload (an error screen) | បើកម្តងទៀត |
| install (the app) | ដំឡើង |
| guest, customer, passenger | ភ្ញៀវ |
| foreigner | ជនបរទេស |
| practice (reply, scene, your turn: decisions/0009) | ហាត់ឆ្លើយ, by kind ឆ្លើយតប, ស្ថានការណ៍, ដល់វេនអ្នក; how well he does the last: និយាយក្នុងសន្ទនាបាន |
| reply (card); answer back | ឆ្លើយតប; ឆ្លើយគេវិញ |
| scene, situation | ស្ថានការណ៍ |
| your turn | ដល់វេនអ្នក |
| hint | ជំនួយ |
| tricky (a phrase he keeps missing) | ឃ្លាពិបាកចាំ |
| known well | ចាំច្បាស់ |
| continue (today's session) | រៀនបន្ត |
| catching up (after days off) | រំលឹកឲ្យទាន់ |
| day off (allowed in a streak) | សម្រាក 1 ថ្ងៃ |
| They say (the bubble over an answer, decisions/0010) | គេថា |
| optional | មិនចាំបាច់ (not ស្រេចចិត្ត); after a question មិនសរសេរក៏បាន |
| Answers (a phrase page: the question it answers) | ឆ្លើយនឹង |
| build it up (a long phrase, piece by piece) | ហាត់ម្តងបន្តិចៗ |
| save, saved (a phrase) | រក្សាទុក; បានរក្សាទុក |
| theme; topic (what he needs English for, decisions/0017) | ប្រធានបទ (one word for both: on screen they're the same thing) |
| you say; you hear (whose line it is) | សម្រាប់និយាយ; សម្រាប់ស្តាប់ (អ្នកនិយាយ alone reads as "speaker") |
| round (of a practice game); another round | ជុំ; លេងមួយជុំទៀត |
| Not yet; I had it (after a try in a practice game) | មិនទាន់បាន; និយាយបាន |
| Comebacks (answer at once) | ឆ្លើយភ្លាម |
| Your part (in a conversation) | ហាត់សន្ទនា (never តួរបស់អ្នក: a game character) |
| Heading out (sets for one occasion); warm up | ត្រៀមខ្លួន; ហាត់ត្រៀម |
| Numbers (the drill: hear them, say them); price, time, phone number | លេខ; តម្លៃ, ម៉ោង, លេខទូរស័ព្ទ |
| Sounds; ear drill | សំឡេងពិបាក (សំឡេង alone is the volume); ហាត់ស្តាប់សំឡេង |
| Say it; record; the model; you (your recording) | សាកនិយាយ; ថតសំឡេង; គំរូ; សំឡេងអ្នក |
| microphone | មីក្រូហ្វូន (as Android and Chrome spell it) |
| browser | Chrome ឬ Safari where it fits: few people know កម្មវិធីរុករក |
| They answer (the other person's reply) | គេឆ្លើយថា |
| minutes a day (how much he has; decisions/0019) | រយៈពេលរៀនក្នុងមួយថ្ងៃ (នាទី) |
| off (a choice in a row of numbers) | មិនកំណត់ (បិទ reads as "close") |
