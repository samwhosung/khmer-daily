# Say Khmer and Say English

<p align="center"><a href="https://saykhmer.com"><img src="docs/social.png" width="640" alt="Two beans greet each other. The orange one says suo-sdei, the one with the checked scarf says Hello. Say Khmer and Say English: everyday phrases, both ways."></a></p>

**Say Khmer** teaches everyday spoken Khmer. **Say English** teaches everyday English to Khmer speakers, explained entirely in Khmer. Both are free, work offline and need no account.

**[Open Say Khmer](https://saykhmer.com)** · **[បើក Say English](https://en.saykhmer.com)** · [ពិនិត្យ 10 ឃ្លា](https://en.saykhmer.com/help) · [Use the phrases](docs/using-the-phrases.md) · [Help out](CONTRIBUTING.md)

**AI wrote the phrases. No Khmer speaker has read them all yet, so some are wrong or sound odd.**

<p align="center">
<img src="docs/img/today.png" width="155" alt="Say Khmer, Today: how many minutes, what is waiting, and a row of games">
<img src="docs/img/answer.png" width="155" alt="An answer: Do you like Cambodia? jol-jet srok khmae te? With a drawing, the sound, every word explained and a reply">
<img src="docs/img/phrasebook.png" width="155" alt="The phrasebook: a search field, how well you know each phrase, and a tile for every theme">
<img src="docs/img/game.png" width="155" alt="A game: hear a phrase, tap the drawing that fits">
</p>

## A few phrases

| Khmer | Say it like this | English |
|---|---|---|
| ញ៉ាំបាយនៅ? | nyam bai nov? | Have you eaten yet? (a way to say hello) |
| ទៅណាហ្នឹង? | tov na neung? | Where are you going? |
| ឆ្ងាញ់ណាស់! | chnganh nah! | Delicious! |
| ថ្លៃពេក! | tlai pek! | Too expensive! |
| ដោះស្បែកជើងសិន | dawh sbaek-jeung sen | Take your shoes off first |

All of them: [Khmer](deck/khmer/phrases/) · [English](deck/english/phrases/)

## ភាសាខ្មែរ

<p align="center">
<img src="docs/img/english-today.png" width="155" alt="Say English៖ មេរៀនថ្ងៃនេះ">
<img src="docs/img/english-answer.png" width="155" alt="Where do you want to go? ចង់ទៅណា?">
</p>

**Say English** រៀននិយាយភាសាអង់គ្លេស សម្រាប់ការងារ និងជីវិតប្រចាំថ្ងៃ។ ឥតគិតថ្លៃ មិនបាច់មានគណនី។ **[បើក Say English](https://en.saykhmer.com)**

**អ្នកចេះខ្មែរមែនទេ? ជួយយើងមួយនាទី។** AI ជាអ្នកសរសេរឃ្លាអង់គ្លេស និងអក្សរខ្មែរនៅទីនេះ។ មិនទាន់មានអ្នកនិយាយខ្មែរណាអានអស់ទេ ដូច្នេះមានកន្លែងខ្លះខុស ឬស្តាប់ទៅចម្លែក។ មានឃ្លាខ្លីៗ 10។ ចុចថា ត្រូវ ឬប្រាប់ថាអ្នកនិយាយយ៉ាងម៉េច។ មិនបាច់មានគណនី ឬប្រាប់ឈ្មោះទេ។ **[ពិនិត្យ 10 ឃ្លា](https://en.saykhmer.com/help)**

**Do you speak Khmer?** [Check ten phrases](https://saykhmer.com/help) on your phone: right, or how you'd say it. One minute, no account, no GitHub. Your word beats ours.

## What's inside, and what isn't checked

You hear a phrase, say it yourself, and it comes back when you're about to forget it. You pick what you need it for: a host family, teaching, renting, driving a tuk-tuk, working in a hotel.

| | Say Khmer | Say English |
|---|---|---|
| Phrases | more than 4,600 | more than 3,700 |
| Short conversations | more than 180 | more than 180 |
| Themes | 29 | 31 |
| Drawings | one for every phrase | one for every phrase |

<p align="center"><img src="docs/img/drawings.png" width="640" alt="Six drawings: a bean in the rain under a banana leaf, buying one coconut, asking a moto driver to go slower, shoes left at the door, wondering what meat this is, smiling at a baby"></p>

Say Khmer has a man's and a woman's version. About 80 more phrases are for adults; they're off until you turn them on ([more](deck/README.md#phrases-for-adults)).

Confirmed by Khmer speakers so far:

<!-- checked -->
- Say Khmer: Emergency 6 of 53 · first 300 phrases 11 · all 19 of 4,952
- Say English: first 300 phrases 0 · all 0 of 3,978
<!-- /checked -->

Automatic checks and several AI readers have gone over every phrase. That finds a lot. It doesn't replace someone who grew up with the language. At the doctor's, with the police or before you sign something, ask somebody who speaks both languages. The Khmer is spoken, mostly Phnom Penh; the spelling in English letters is our own and leaves differences out.

## Use the phrases

Print them for a class, open them in Excel, build something with them:

- **A web page for every theme**, made to print: [Khmer](https://saykhmer.com/khmer), [English](https://en.saykhmer.com/english)
- **Two books, and tables** of phrases, conversations and words by theme and level: [how to get them](docs/using-the-phrases.md)

## Help out

| You … | |
|---|---|
| speak Khmer | [Check ten phrases](https://saykhmer.com/help) |
| would lend your voice | [Write to me in the app](https://saykhmer.com/settings#feedback) |
| teach or draw | [Change a phrase or a drawing](deck/README.md) |
| write code | [Pick an open issue](https://github.com/samwhosung/say-khmer/issues) |

## Run it, and how it's made

You need [Node](https://nodejs.org) 24 or newer and [Python](https://www.python.org/downloads/) 3.10 or newer. On Windows, use WSL: nobody has tried without.

```sh
git clone https://github.com/samwhosung/say-khmer && cd say-khmer
npm install
npm start
```

Say Khmer is then at `http://localhost:5173`, Say English at `http://en.localhost:5173` (not in Safari). The sounds aren't in here: each one comes from saykhmer.com the first time you play it.

Text files, a Python build, a React app that keeps everything on the phone, a small server that's only needed for accounts. AI also made the drawings and most of the code; I decide what goes in. What you can check yourself: `npm run check` and the browser tests, `npm run e2e`.

More: [the phrases](deck/README.md) · [the app](app/README.md) · [why it's like this](decisions/) · [a copy of your own](docs/self-hosting.md)

## Who's behind it

I'm Sam. I live in Cambodia and I'm learning Khmer too. About the Khmer, a Khmer speaker's word counts more than mine or the AI's. If I ever stop, the course on your phone keeps working, and everything here is free for someone else to carry on.

No ads, no trackers. Anonymous counts are on until you turn them off ([privacy](https://saykhmer.com/privacy)).

## License

- **Phrases, word lists, notes and drawings** (`deck/khmer`, `deck/english`, `deck/art`): [CC BY-SA 4.0](deck/khmer/LICENSE). Use them anywhere, also in class or in a paid app. Give credit, say what you changed, and share a changed version under the same license.
- **Everything else, and the programs in `deck/art`:** [MIT](LICENSE). Use it, change it, sell it. Keep the notice.
- **Not included:** the sounds, the names and the icons.
  - The computer voices are made with Microsoft's text-to-speech. We can't give you rights to them.
  - Recordings belong to the people who lent us their voice. They are never in this repository.
  - Please give your own version its own name and icon. "Based on Say Khmer" is fine.

A credit line you can copy:

> Phrases and drawings from Say Khmer (saykhmer.com), CC BY-SA 4.0

Where the law gives nobody a copyright in text written by AI, you don't need our permission. We'd still love the credit, and your corrections.

The font Noto Sans Khmer is © The Noto Project Authors, under the [SIL Open Font License 1.1](app/src/web/assets/OFL.txt).

Thank you to [everyone who helped](deck/thanks.txt).
