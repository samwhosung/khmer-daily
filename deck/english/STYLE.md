# How a phrase in English Daily should be

Every phrase follows this. New here? [Change a phrase](../README.md) shows how the files work.
Paths in here start in `deck/`. A name alone (`topics.yaml`) is a file beside this one.

**Who it's for:** Khmer adults who need everyday English. First, people who work or live around foreigners in Cambodia:
- tuk-tuk and ride-app drivers
- guesthouse and hotel staff
- restaurant, café and bar staff
- massage therapists
- shop and market sellers
- partners and families of foreigners

And anyone else who has a use for it: at the office, looking for a job, at school, traveling or living abroad.
Each of these is a **topic** the learner can pick (see "Topics").

They speak Khmer and read Khmer script. Many know the Latin alphabet and a few
English words; few can hold a conversation. They need to:
1. **understand what foreigners say to them**, and
2. **answer simply, correctly and politely.**

The app shows the interface in Khmer for this course. Learners hear English,
see the Khmer meaning, and say the English back.

## The one test

> Would a foreigner really say this to them this week, or would they really
> need to say it? Can they learn it in 10 seconds?

If not, cut it. Never pick items by corpus frequency.

## Items

One YAML list item per note in `english/phrases/NN-theme.yaml`:

```yaml
- id: en-where-to          # en- prefix, kebab-case, unique, never renamed
  en: Where do you want to go?    # the English being learned
  km: ចង់ទៅណា?                     # its meaning, as a Cambodian would say it
  ctx: 🛺 ជាមួយភ្ញៀវ               # emoji + situation, in Khmer, ≤ 5 words
  dir: LS                         # L = they hear it, S = they say it, LS = both
  band: 1                         # 1 = first two weeks, 2 = next month, 3 = later
  spk: m                          # TTS voice: m (Andrew) / f (Ava). Default f.
  note: ភ្ញៀវខ្លះនិយាយខ្លីៗថា {Where to?}   # optional, Khmer, {English} plays
  reply: The riverside, please | ទៅមាត់ទន្លេ   # optional: English | Khmer
```

Everything else is optional, and most phrases need none of it:

| Field | Example | What for |
|---|---|---|
| `gloss` | `no = អត់ \| get = ហៅ` | what a word means in this phrase, see "Word meanings" |
| `topic` | `topic: hotel`, `topic: everyone` | whose phrase it is, when its theme doesn't say so |
| `heading` | `heading: បង់លុយ` | its heading in the phrasebook, see "Headings" |
| `reply_by` | `them`, `you` | the reply is the other person's; or only the learner can say it ("My name is Sokha"), so a scene's answer leaves it out |
| `cue` | `🛍️ អ្នកជាអ្នកទិញ` | the line above the Say side, when `ctx` reads wrong for saying it |
| `answers` | `en-where-from`, `false` | the question it answers, when the build finds the wrong one |
| `scene`, `also` | see "Scenes" | a moment that calls for this phrase |
| `same` | `[en-food-how-many]` | phrases that are an equally right answer to this Khmer |
| `chunks` | `Nice to \| see you again`, `false` | "Build it up", cut by hand |
| `find` | `toilet, WC, បង្គន់` | words people search for that the phrase doesn't have |
| `art` | `chicken` | borrow Khmer Daily's drawing of the same thing |
| `after` | `en-where-from` | never taught before this phrase |
| `since` | `2027-01` | phrases added later: spreads them through their band instead of all at its end |

### en: the English
- American English (color, check, restroom/bathroom, gas, apartment).
- **Things they hear (L):** what foreigners naturally say, including common
  casual forms they'll meet: "Can I get a coffee?", "I'll have the fried rice",
  "Just looking, thanks", "Could you turn left here?". At most 10 words. No
  heavy slang and no regional idioms.
- **Things they say (S, and the say side of LS):** short, correct, polite
  English, 1–6 words. Teach the correct version of what learners often get
  wrong, never "broken" English:
  - "Do you need a tuk-tuk?", not "You want tuk-tuk?"
  - "It's the same", not "same same"
  - "Please wait a moment", not "wait wait"
- Contractions as people say them: I'm, it's, don't, can't, that's, I'll.
- Numbers in prices are written the way they appear on signs: "$5",
  "2,000 riel". Number cards are words: "twenty".
- Questions end with `?`; short exclamations may end with `!`.

### km: the Khmer meaning
- Spoken Phnom Penh Khmer, the way people say the same thing in that situation. Not word for word, but the same meaning and tone.
  Use the casual spoken forms:
  - អត់ over មិន
  - អី over អ្វី
  - ម៉េច, ហ្នឹង, ណាស់, ទៅ, សិន, ណា
- Natural Khmer script with no spaces between words; use spaces only where
  Khmer writing puts them, between phrases.
- Avoid formal or literary Khmer. Write សុំទោស, not សូមអភ័យទោស; អរគុណ, not
  សូមថ្លែងអំណរគុណ.
- **The learner can be a man or a woman.** Where the Khmer needs a gendered
  particle, write both: បាទ/ចាស. Use ខ្ញុំ for "I".
- "You" addressing a foreigner: usually drop it, as Khmer does (ចង់ទៅណា?).
  Use អ្នក only when it's needed.
- Loan words keep their usual Khmer spelling: តុកតុក, ម៉ូតូ, កាហ្វេ, វ៉ាយហ្វាយ
  (Wi-Fi), ធីប (tip). When unsure of a spelling, describe the thing instead.

### ctx: the situation, in Khmer
- One emoji, then who it's with or where it happens, in ≤ 5 Khmer words.
- It must not give away the meaning.
- Prefer these frames:
  - ជាមួយភ្ញៀវ (with a customer or guest)
  - ភ្ញៀវសួរ (a customer asks)
  - ប្រាប់ភ្ញៀវ (tell the customer)
  - ជាមួយសង្សារ (with your partner)
  - នៅលើផ្លូវ (on the road)
  - តាមទូរស័ព្ទ (on the phone)
- The emoji is the scene's: 🛺 🏨 🍜 ☕ 💆 🍺 🛍️ 💬 ❤️ 📱 🕒 🚑 👋 🔢
- The ctx shows above both sides (decisions/0010): the listen front and the
  Say front. One that tells the learner to speak (ប្រាប់…, សួរ…, but not សួរថា…) is
  left out above a sound. In the box under a phrase it stands under ស្ថានការណ៍
  ("situation"), and so does the line of the question it answers, if the box names one.
- A line that only says "with a foreigner" (ជាមួយជនបរទេស, ប្រាប់គេ, កំពុងជជែកគ្នា) says nothing
  in a course for talking with foreigners, so it's shown nowhere; one that says only what kind
  of word it is (រាប់លេខ) stands above a sound alone (`builder/cues.py`). When a line reads wrong for saying it (it describes the other person),
  add `cue:` (same rules, Khmer) for the Say side. A phrase that answers
  another note's question shows that question in a bubble, automatically
  (`answers: <id>` picks one, `answers: false` turns it off).

### note
- Optional. One short Khmer sentence, only if it adds something real:
  - a pronunciation trap Khmer speakers hit (final s, "th", final consonants,
    stress)
  - a politer or more common way to say it
  - a cultural difference
  - what the foreigner probably means
- Put English in `{braces}`; it renders as a playable bit. No grammar jargon.
  Don't repeat the card.
- One way of writing: "not …" is មិនមែន, no ។ at the end of the note, and a sound is named with its Latin letter
  (កុំភ្លេចសំឡេង s ខាងចុង).

### reply
- Optional, for questions they'll be asked: the most natural short answer,
  written `English | Khmer`.
- It makes a **reply card** (decisions/0009): the note plays and the learner
  answers in English. So it must be the learner's own answer. When the reply
  is the other person's (the learner asks "How many nights?", the guest
  answers), add `reply_by: them`: no reply card.
- A reply card id (`<id>:reply`) is in the ledger once shipped: removing the
  reply or adding `reply_by: them` later means listing it in `english/ids/retired.txt`.

## Word meanings

Under every phrase, reply and conversation line the learner sees its words with what each means. The
meanings live in `english/lexicon.tsv`: English, a tab, Khmer. A word without a meaning stops the build.

```
can I get	សុំ
coffee	កាហ្វេ
I'm	ខ្ញុំ
```

- **New words** go in `english/lexicon.tsv`, sorted. A word stands there once.
- **Words that belong together are one entry**: `can I get`, `take off`, `how much`, `bus station`. The build takes
  the longest entry that fits, from left to right, and never across a comma or a full stop. Make one when the parts
  don't add up to the meaning. Don't make entries of whole sentences.
- Capitals and punctuation don't matter. Write an entry the way it should look by itself: small letters, except I,
  names and days. Contractions are words of their own: `I'm`, `don't`, `what's`.
- Numbers, prices and times written in digits ($5, 7:30) need no entry. The build puts a price in words under its
  figures ("$3": three dollars), before the meaning.
- **The meaning** is one short everyday Khmer word or phrase, what a friend would whisper. No explanations, no word
  class. Small words get the Khmer that does the same job (`the` = ហ្នឹង, `is` = គឺ).
- **A different meaning in one phrase:** `gloss: late = យប់ជ្រៅ` on the phrase, or on the conversation line (there it's
  a line of its own under `km:`). Several with `|`. The same word twice in the phrase: write it twice, in order. It also
  takes a longer entry apart (`gloss: get = យកមកឲ្យ` in "What can I get you?") and covers the reply too.
- Words for the reply only: name more of them, so they aren't in the phrase as well. "Do you have change?", "Yes, I do":
  `gloss: I do = ខ្ញុំមាន`. What a `gloss:` says never counts for another phrase.
- A reply or a line that is word for word a phrase shows that phrase's meanings by itself.
- **The sound of a word by itself** comes from the word as it's written. Where the voice reads it as another word with the
  same letters ("live" as in "live music"), `WORD_SOUND` in `builder/english/export.py` gives it something else to read ("Liv").
- `out/words-en.tsv` has every phrase word by word after a build: read yours there.

## Scenes

`scene:` describes a moment, and the learner says what fits (decisions/0009). Only for things they say, and only where
the moment really calls for this phrase:

```yaml
  scene: តម្លៃ 2 ដុល្លារ ភ្ញៀវហុចលុយ 100 ដុល្លារមក។ ក្នុងថតអ្នកនៅតែ 5 ដុល្លារ។   # → I don't have change
```

- Plain Khmer, one or two short sentences, at most 220 characters. Say what happens, never what the phrase means: the
  build warns when the Khmer meaning is in it, and stops when the English is.
- `also: [en-…]`: other phrases that would be right too.
- A scene makes a card of its own (`<id>:scene`, in the ledger once shipped).

## Build it up

A phrase of five words or more that they say is also practiced in growing pieces from its end: "please?", "your passport,
please?", "Can I see your passport, please?". The build cuts it at natural places by itself. Look at yours in the last
column of `out/words-en.tsv`; where a piece sounds odd, cut it yourself (`chunks: Nice to | see you again`: the whole
phrase, in order) or turn it off (`chunks: false`).

## Topics

`english/topics.yaml`: what the learner can pick under "What do you want English for?" (decisions/0017). Phrases of a picked
topic come sooner, the others' last, and a starting level never leaves out a picked topic's phrases.

- A theme listed in a topic belongs to it whole. One phrase can say otherwise: `topic: everyone` (chicken, in the
  food file), or `topic: hotel` ("I work at a hotel", in small talk). Conversations have no theme of their own: give
  each `topic:` if it's about a job.
- What's for everyone has to stand by itself: a phrase for everyone can't come `after:` a topic's phrase (error), and a
  conversation shouldn't need words only another topic teaches (warning).
- `first:` the phrases a topic starts with, in order. It may name phrases for everyone that this work needs early, too.
- A topic can also live in other topics' themes, phrase by phrase: `repair` (electricians, plumbers, phones, motorbikes) has
  no theme of its own, its phrases stand in `21-house` and `08-shop` with `topic: repair`. So the nanny
  and the clothes seller don't get the electrician's lines.
- A topic shows up in the app once it has a phrase.

## Order

1. `english/starter.txt`: about the first 100 phrases, hand-picked, for everyone: the first two weeks, then what everybody
   needs in the first two months (days, the weather, a phone number, the family). A level leaves out a phrase by its own
   `band`, here too: a band 2 line among them stays for someone who starts at level 1.
2. Then band by band. Inside a band all files advance together, each in its own order, and phrases that bring fewer new
   words come a little sooner. `after:` and `since:` are respected.
3. `english/families.yaml`: phrases people mix up (fifteen and fifty) are kept days apart. `ids:` and `why:`.
4. A conversation comes 12 phrases after four fifths of its words have been taught (6 after, in band 1). The build warns when that
   is long after its band.

`out/order-en.tsv` is the result.

## Headings

`english/groups.yaml` puts headings inside a long theme: only the labels, and the order the phrasebook shows them in. Every
phrase says its own: `heading: <label>`, spelled as in the file. Once a theme is listed there, each of its phrases needs one.

## Sets

`english/packs.yaml`: 5 to 40 phrases for one occasion, in the order they come up. `title` and `blurb` in Khmer, `cover` is the
phrase whose drawing stands for it, `hear: [ids]` the ones the learner will only hear there, `say: [ids]` the ones with
a reply that the learner says there ("Are you OK?" after an accident). `topic:` is the set's topic. A set without one is
for everyone and may not use a topic's phrases or conversations (warning). `find: complain, ភ្ញៀវខឹង` are words people
type when this set is what they need: the search shows it as a row above the phrases. Not a word that one phrase answers.

## Sentence patterns

`english/patterns.yaml`, "Mix it up": a frame and at least 8 whole sentences made with it.

```yaml
- id: do-you-have
  en: Do you have _?          # exactly one _
  km: មាន_ទេ?
  like: en-have-change        # the phrase that teaches the frame
  tip: optional, Khmer, {English} plays
  gloss: optional, like on a phrase; for all its sentences
  say:
    - Do you have a map? | មានផែនទីទេ?
```

Nothing is put together by machine, so write every sentence out: the right a, an or the, and Khmer in its own order.
Every word chip in it has to come from a phrase of the deck (the app brings a sentence once the learner has met them all),
and the sentence can't be a phrase already.

## Sounds

`english/sounds.yaml`: one guide per sound Khmer speakers drop or swap (final s, fifteen and fifty), most important first,
written in Khmer for someone who never heard of phonetics.

- `title` (≤ 40 characters), `short` (≤ 90), `hard` (≤ 260), 2 to 4 `steps`, `trick` and `check` (≤ 200 each).
  `{English}` plays. No English letters read as Khmer, no terms: say what the mouth does.
- `examples`: 3 to 6 words of the lexicon. `words`: others with the sound, so their word page links here. Write `"yes"`,
  `"no"` and `"on"` in quotes in these lists: YAML reads them as true and false.
- `pairs`: two words that differ only in this sound. `ga`, `gb`: the meaning, when the word isn't in the lexicon. Ids
  `en-snd-<guide>-<n>` are permanent: only add.

## Number drill

Not written by hand: `DRILL_*` in `builder/english/numbers.py` lists the prices, times and phone numbers, the ways each is said and the
voice (`"full f | short m"`). `also` holds the other right ways ("two thirty" beside "half past two"), for who says it himself. The wrong answers come from what sounds alike, 15 and 50 first. Its phone numbers start with
019 and 020, which no Cambodian company uses as far as we know: keep it that way, so nobody's own number is in there.

## Drawings

- `art: <id>` borrows Khmer Daily's drawing. Look at it first (`node art/sheet.mjs out.png <id>`): the orange bean is the
  learner, so in a job scene the roles are often the wrong way round. Words (food, days, numbers, places) nearly always work.
- Own drawings go in `english/art/<name>.mjs`, written like `art/cards/*.mjs` with the rules of `art/KIT.md`. The ones that
  say their phrase without words go in `english/art/clear.txt`, one id per line (for the Pictures game).
- The build writes them to `app/content/art-en.json`. It needs Khmer Daily's `art.json` and `deck.json` in `app/content`.

## Checking your work

```sh
npm run deck -- --check     # both courses, and the tests; errors stop it, warnings are in out/warnings-en.txt
npm run deck                # also writes the decks without new sounds, to look at them in the app
.venv/bin/python build_en.py --check   # in deck/: only this course, faster
```

"Say cards with near-identical Khmer" means the learner can't know which one is asked: `same:` if either answer is
right, a `cue:` that tells them apart if not.

## Direction

- **LS is the default:** anything they could plausibly say themselves.
- **L:** only things that, realistically, only the foreigner says:
  - "Could you turn the AC down?"
  - "Can I get the check?"
  - "Keep the change"
- **S:** only things that only the learner says:
  - "Do you need a tuk-tuk?"
  - "Please lie on your stomach"
- Aim for roughly 40% L, 15% S and 45% LS overall.

## Bands

1. **First two weeks** (about 125 notes in total). These come first:
   - greetings, thanks, sorry
   - yes, no, I don't understand, please say it again
   - how much it is, and numbers 1–10, 20, 50, 100
   - the core lines of each job scene: where to?, how many people?, what would
     you like?, one hour?, etc.
2. **Next month** (about 150 notes): the rest of each scene, small talk,
   phone, time and places.
3. **Later** (about 100 notes): richer talk, partner and family, problems and
   help, polite extras.
4. **Much later**: longer and more precise sentences, for those who stay.

Within a band the build interleaves the files proportionally, so order each
file **most essential first**.

## Boundaries

- Massage and bar scenes stay strictly professional:
  - prices, pressure, comfort, drinks, paying, closing time
  - nothing sexual and nothing suggestive
  - include the professional lines staff need to set limits politely (for
    example "Please be respectful", "That is not allowed here")
- Partner and family content is warm and everyday (missing someone, meals,
  meeting the family, plans, small arguments and making up). Nothing sexual.
- Never use slurs or the word "barang" in the English. No stereotypes about
  nationalities. Foreigners are tourists, expats, volunteers and partners.
- No real brand names except widely used local ones (ABA, PassApp, Grab,
  Telegram, WhatsApp) where the scene needs them.

## Ownership (no duplicates across files)

Each common phrase lives in exactly one file:

| File | Owns |
|---|---|
| `01-basics` | greetings, thanks, sorry, please, yes/no, understanding and repeating, names, goodbye, "wait a moment", "I don't know" |
| `02-numbers` | numbers, prices, how much, change, discounts, paying (cash, QR) |
| `12-time-places` | the time, days, now/later, where is…, here/there, near/far, restroom, open/closed |
| `13-help` | problems, sick, lost, police, hospital, pharmacy, safety |

A new file is `NN-<theme>.yaml`; the themes and their Khmer names are in `THEMES` in `builder/english/base.py` (`me`, `friends`, `home`,
`health`, `errands`, `beauty`, `jobs`, `office`, `school` and `travel` are ready to be filled).

Scene files (03–11) hold only what's specific to their scene and refer to the
owners above for the rest.

## Dialogues

Short exchanges (2–5 lines) in `english/conversations/<scene>.yaml`, for following a
conversation by ear:

```yaml
- id: en-dlg-airport-fare        # en-dlg- prefix
  title: ទៅព្រលានយន្តហោះ          # Khmer title
  title_en: Going to the airport   # English title (for the admin and search)
  ctx: 🛺 ជាមួយភ្ញៀវ               # mustn't give away what's said
  band: 2                         # 1-4
  topic: drive                    # if it's about a job (see "Topics")
  lines:
    - who: ភ្ញៀវ                  # short Khmer role label: ភ្ញៀវ, អ្នក, អ្នកបើកតុកតុក…
      spk: m                      # voice
      en: How much to the airport?
      km: ទៅព្រលានយន្តហោះប៉ុន្មាន?
  note: optional, Khmer, {English} plays
```

- Lines follow the card rules: at most 12 words; the learner's lines are short
  and correct.
- `who: អ្នក` is the learner ("you"). A dialogue with a learner line gets a
  **your-turn card**: it stops at each of the learner's lines. `turn: false`
  opts out (a line the learner can't produce from the moment). A learner line
  that is word for word a phrase's English is linked (the card waits for it);
  other learner lines show their Khmer meaning, so they're said in context.
- Each line gets its own audio. The card plays them in a row, and the back
  shows the transcript.
