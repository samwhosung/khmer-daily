# Change a phrase

Everything people learn is text in this folder. A build turns it into the two apps.

| | |
|---|---|
| `khmer/`, `english/` | the two courses, with the same names inside: `phrases/`, `conversations/`, `lexicon.tsv` (every word once), `topics.yaml` … |
| `art/` | the drawings, and [how to draw one](art/KIT.md) |
| `questions.yaml`, `ways.yaml` | what we'd like to ask Khmer speakers, and other ways to say a phrase that they can tap |
| `checked.tsv` | which exact words a Khmer speaker has confirmed |
| `builder/`, `publish/`, `tools/` | the build · the tables, books and web pages · [small helpers](tools/README.md) |

## One phrase, field by field

From [khmer/phrases/03-food.yaml](khmer/phrases/03-food.yaml):

```yaml
- id: so-delicious            # its name forever: never change it, never use it again
  km: ឆ្ងាញ់ ណាស់!              # spaces between the words, none on the card
  en: Delicious!              # plain American English
  ctx: 🍽️ a friend, after one bite  # who says it, or where; must not give the meaning away
  dir: LS                     # L: you'll hear it, S: you'll say it, LS: both
  band: 1                     # 1: the first weeks … 5: later
```

Its spelling in English letters isn't here. It's put together from [khmer/lexicon.tsv](khmer/lexicon.tsv), so that a word looks the same everywhere. **Change a spelling there, never on a phrase.**

There are more fields, for a note, a natural answer, a woman's version. All of them, and how a phrase should sound: [khmer/STYLE.md](khmer/STYLE.md), [english/STYLE.md](english/STYLE.md).

## Add a phrase

You need up to three files. For example "Do you have carrots?":

1. The phrase, at the end of `khmer/phrases/04-market.yaml`:

   ```yaml
   - id: have-carrots-q
     km: មាន ការ៉ុត ទេ?
     en: Do you have carrots?
     ctx: 🛒 you, at a stall
     dir: LS
     band: 3
   ```

2. Its `id` under a heading of its theme in `khmer/groups.yaml`: `have-carrots-q` goes to the `notes:` of "Fruit and vegetables".

3. `khmer/lexicon.tsv` has all three already. A new word gets a line of its own there, with tabs in between, where it belongs in the order. This one reads:

   ```
   ការ៉ុត	kaa-rot	carrot
   ```

Then, in the folder above this one (`npm install` first, once):

```sh
npm run deck -- --check    # says what's missing or wrong
npm start                  # look at it: http://localhost:5173, search for "carrots"
```

Say English works the same way. Its ids start with `en-`, and the Khmer in it is the meaning. A new phrase has no drawing yet, and that's fine.

## Leave alone

Every `id`, and the `ids/` folders. They list every card that ever went live, and people's progress hangs on them. Only a release adds to them.

## Phrases for adults

About 80 phrases: bedroom talk, strong swearing and a few about paid company, so that people understand them and can say no. They're marked `adult: true`; in `khmer/phrases/12-bedroom.yaml` that goes for every line that doesn't say otherwise. The app hides them until someone turns them on in Settings. That's a switch, not an age check: the text is in the file every phone downloads. What we don't write at all stands in khmer/STYLE.md, ["Limits"](khmer/STYLE.md#limits).

## When it goes live

After it's merged, with sounds, usually within a week. Until then a new phrase is silent on your computer.
