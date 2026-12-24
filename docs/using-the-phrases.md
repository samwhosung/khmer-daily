# Using the phrases

All the phrases, conversations, words and drawings of Khmer Daily and English Daily, as files. Print them for a class, sort them in Excel, or build something with them. They're free, and you don't need to ask.

These addresses never change, and what they lead to is made from the same phrases the apps have today:

| | Khmer Daily: spoken Khmer, explained in English | English Daily: everyday English, explained in Khmer |
|---|---|---|
| **To print** (A4, by topic) | [khmer-daily-phrasebook.pdf](https://tabard.gg/files/khmer-daily-phrasebook.pdf) | [english-daily-phrasebook.pdf](https://tabard.gg/files/english-daily-phrasebook.pdf) |
| **Phrases** | [khmer-daily-phrases.csv](https://tabard.gg/files/khmer-daily-phrases.csv) | [english-daily-phrases.csv](https://tabard.gg/files/english-daily-phrases.csv) |
| **Conversations** | [khmer-daily-conversations.csv](https://tabard.gg/files/khmer-daily-conversations.csv) | [english-daily-conversations.csv](https://tabard.gg/files/english-daily-conversations.csv) |
| **Words** | [khmer-daily-words.csv](https://tabard.gg/files/khmer-daily-words.csv) | [english-daily-words.csv](https://tabard.gg/files/english-daily-words.csv) |
| **All of it, for programs** | [khmer-daily.json](https://tabard.gg/files/khmer-daily.json) | [english-daily.json](https://tabard.gg/files/english-daily.json) |

[drawings.zip](https://tabard.gg/files/drawings.zip) has the drawings of both, one SVG per phrase, named by the phrase's id. Those in `khmer-daily/women/` replace the ones with the same name when the learner is a woman. Not every phrase has a drawing yet.

**AI wrote the phrases. No Khmer speaker has read them all yet, so some are wrong or sound odd.** Before you print a stack for a class, have someone who speaks both languages read your pages.

## Printing

Just one theme? Every theme has a web page of its own, made to print: `https://tabard.gg/khmer` lists them, and `https://en.tabard.gg/english` for English Daily. Each part of a page has its own Print, too.

In the books, every theme starts on a page of its own, and the second page lists them, so you can print just "At the market" or "Health". Both books have more than 200 pages; in most print dialogs you can type the pages you want.

## The tables

The CSV files open in Excel, LibreOffice and Google Sheets (File → Import). A meaning that starts with a hyphen, like "-teen", has a dash there instead, because Excel would take it for a sum. The JSON has the hyphen.

### Phrases

| Column | What it is |
|---|---|
| `id` | The phrase's name. It never changes and is never used for another phrase. |
| `for` | Who the learner is: `everyone`, `men` or `women`. See below. Khmer Daily only. |
| `order`, `level` | Its place in the order the app teaches it, and a level from 1 (first weeks) to 5. |
| `theme`, `heading` | Where it stands in the phrasebook. |
| `topic` | The part of life it belongs to ("Teaching"). Empty: it's for everybody. |
| `khmer`, `romanization`, `english` | The phrase. English Daily has no `romanization`. |
| `words` | Word by word: `chnganh = delicious · nah = very / so`. Empty when the phrase is a single word. |
| `you` | `hear`, `say` or `both`: whether the learner will hear it, say it, or both. |
| `context` | Who says it, or where. |
| `note` | A bit of culture, a trap, another way to say it. |
| `reply_khmer`, `reply_romanization`, `reply_english` | A natural answer. |
| `situation` | A moment that calls for this phrase, good for a role play. |
| `checked` | How many Khmer speakers have looked at exactly this text and called it right. Empty: nobody yet. 1 means one person. A corrected phrase starts again at empty. |

In English Daily, `theme`, `heading`, `topic`, `context`, `note` and `situation` are in Khmer: it's made for Khmer speakers.

**Men and women.** About one phrase in ten is different for a woman learning Khmer: *jaa* instead of *baat*, *oun* instead of *bong*, or a different person says it. Such a phrase has two complete rows with the same `id`, one `men`, one `women`. For a man's list, leave out the `women` rows; for a woman's, the `men` rows. One row is told apart by `id` and `for` together. `order` counts through the man's list, and through the woman's for `women` rows.

### Conversations

One row per line of a conversation: `line` is its number, `who` speaks it (`you`, អ្នក in English Daily, is the learner), `title` and `context` are the same on every line, and `note` stands on the first.

### Words

Every word in the phrases, answers and conversations, once, the most used first.

| Column | What it is |
|---|---|
| `khmer`, `romanization`, `english` | The word and its usual meaning. What it means in one phrase is in that phrase's `words`. |
| `phrases` | In how many phrases and conversations it is. |
| `level` | The lowest level it turns up at, 1 to 5. |
| `themes` | The themes whose phrases use it, those that use it most first: `Market · Food & drink`. Empty: only conversations do. |

For the words of the market, keep the rows whose `themes` contain "Market"; for a beginners' class, only those with `level` 1. It isn't a dictionary.

## The JSON

The same content with words, answers and lines as lists instead of text:

```json
{
  "format": 1, "date": "2026-12-24", "license": "CC BY-SA 4.0", "credit": "…",
  "themes": [{ "id": "food", "name": "Food & drink", "headings": ["Ordering", "…"] }],
  "phrases": [{ "id": "coffee-q", "for": "everyone", "khmer": "…", "words": [{ "khmer": "…", "romanization": "…", "english": "…" }], "reply": { "…": "…" }, "checked": null }],
  "conversations": [{ "id": "dlg-…", "title": "…", "lines": [{ "who": "you", "khmer": "…" }] }],
  "words": [{ "khmer": "…", "romanization": "…", "english": "…", "phrases": 12, "level": 1, "themes": ["…"] }]
}
```

New fields can appear at any time. If one is renamed or taken out, `format` goes up. Please use these files and not the ones the app loads (`/content/deck.json`): those change whenever the app needs it.

Khmer is written without spaces between words, so `words` is also a word-by-word split of every phrase, made when it was written.

## The spelling in English letters

It's our own, made for English speakers to read aloud, and every word is spelled the same everywhere. It isn't one of the official systems (UN, Library of Congress), and it leaves some differences out: t and p, for example, look the same with or without a puff of air. You can't get back from it to the Khmer, so use the `khmer` column for that. The whole table is in [deck/khmer/STYLE.md](../deck/khmer/STYLE.md#romanization-say-it-like-it-reads).

## What isn't in the files

- **Sounds.** The app's voices are computer voices we can't license to you, and recordings belong to the people who made them. To hear a phrase, open `https://tabard.gg/phrases/<id>`, or `https://en.tabard.gg/phrases/<id>` for English Daily.
- **Bedroom talk and strong swearing.** They are in the app behind a switch and in the text files of this repository, marked `adult: true`, but not here, where a school may pick them up. Phrases about love, bars, drinking and massage are included, at the back of the phrasebook. Leave them out by `theme` if you like.
- **Prices to listen to, and sentences the app mixes from patterns.** Nobody has read all of those.

## The license

[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/): use, print, sell and change them, in class, in a book or in your own app. Say where they're from, say what you changed, and share a changed version under the same license. A line to copy:

> Phrases and drawings from Khmer Daily (tabard.gg), CC BY-SA 4.0

Please don't upload them to collections that don't take text written by AI, such as Tatoeba.

## Something is wrong?

Tell us, that's how they get better. Open the phrase in the app and tap the flag; you need no account. Or open an issue here with the phrase's `id`.

## Making the files yourself

Get a copy of the repository, run `npm install` and `npx playwright install chromium` (it prints the books), once. Then `npm run deck` builds the phrases and `deck/.venv/bin/python deck/publish/export.py` writes the files to `app/content/files/`. `--no-pdf` leaves out the books and needs no Chromium.
