# How a phrase in Say Khmer should be

Every phrase follows this. New here? [Change a phrase](../README.md) shows one, field by field.
Paths in here start in `deck/`. A name alone (`topics.yaml`) is a file beside this one, except `questions.yaml`,
`ways.yaml`, `situations.tsv`, `checked.tsv` and `thanks.txt`: they are for both courses and lie in `deck/`. (Older parts of
this text say "he" for the learner, whoever that is.)

## Who it's for

**Foreigners who live in Cambodia or stay a while**: a teacher, a volunteer with
a host family, someone in an office or an NGO, the owner of a guesthouse, a
parent, a retired couple, a traveler, someone with a Khmer partner. Women and men,
20 to 75, single or not, in Phnom Penh, a small town or a village. They can't
read Khmer script, can't hold a conversation yet, and mostly need to
**understand what people say to them**. Fun and teasing are welcome everywhere.
Business reports and news Khmer are not.

**A phrase is for everyone unless it has a topic** (decisions/0017). For
everyone means it fits all of those people:
- Nobody in it is the learner's girlfriend, boyfriend, wife or in-law. The people
  around the learner are a friend, a colleague, a neighbor, the landlady, your
  host mother, your roommate, a vendor, a driver, a nurse, a kid. Mix women and
  men, young and old.
- It assumes nothing about the learner's sex, age, job, money, town or home life:
  "Massage?" not "Massage, sir?"; "your friend's cousin", not "your girlfriend's".
- No bar, hostess, dating or flirting. No joke at the expense of women, staff or
  poor people.
- In the Khmer the learner is ខ្ញុំ. A couple's បង / អូន belongs to the topic
  `partner`.

**Topics** (`topics.yaml`) are the parts of life not everybody shares: `partner`,
`village`, `school`, `work` (an office, an NGO, a company), `business` (their own
café, bar, shop or guesthouse: customers, and staff who work for them; its phrases
stay in the theme `work`), `renting`, `travel`, `kids`, `roots` (their own Khmer
family: people whose parents or grandparents come from Cambodia), `night`,
`massage`. The learner picks some; their phrases come sooner, the other topics' last. A theme can
belong to a topic as a whole; `topic: school` on a phrase or conversation says it for
one, `topic: everyone` takes one out of its theme's topic. If most of the people
above would use it in their first year, it is for everyone, whatever its theme.
What's for everyone may not build on a topic: no `after:` a topic's phrase, and a
conversation for everyone uses words that everyone's phrases teach (the build checks).

## For women (decisions/0016)

Khmer changes with who speaks, so the build makes two decks from these files:
`deck.json` for a man, `deck-woman.json` for a woman. By itself it gives her the
woman's voice on everything she says, ចាស for បាទ in her own lines and replies, and
hears LS phrases in a man's voice. The rest is said here:

- **`[his|hers]`** in any text, the man's version first: `ctx: ❤️ to [her|him]`,
  `scene: Your [girlfriend|boyfriend] is late, and [she|he] isn't answering.`,
  `reply: "ខ្ញុំ មាន [ប្រពន្ធ|ប្តី] ហើយ | I'm married"`. For the voice of an L phrase or a
  line in a conversation: `spk: f|m`. Quote a value that starts with `[`.
- **`woman: flip`** for a couple's phrase that changes sides. He's បង and she's អូន
  whoever is learning, so បង នឹក អូន (dir S, to her) is something a woman *hears*
  (dir L, from him), and អូន នឹក បង is hers to say. The build swaps L and S, the
  voice, whose reply it is, and "to her" / "her" in the ctx. S-only fields (scene,
  cue, chunks) go when she only hears it. To give her more, use a mapping:
  `woman: {flip: true, scene: "He's been away for a week.", ctx: ❤️ to him, on the phone}`.
- **`woman: {field: value, …}`** replaces single fields (`null` removes one).
- **`woman: skip`** when nobody would say it to her or she wouldn't say it;
  `only: woman` for a phrase only she needs.
- **`woman: same`** when the text mentions a "she", a "girl" or a "man" and fits a
  woman as it is (the vendor is a woman, her mother is a neighbor).

A phrase that mentions one and says none of this stops the build.
`tools/both.py <file or ids>` shows what he and she get, side by side. Best is a
phrase that needs none of it: for everyone, write people who could be anybody's.

## The one test

> Would this come up in an ordinary week here, and can somebody learn it in 10 seconds?

If not, cut it. Never pick items by corpus frequency. Grammar glue words
(ដែល, ជា, នៃ, …) never get their own card — they live inside phrases and show
up in the word breakdown.

## Spoken Khmer, not textbook Khmer

- Write what people really say in everyday talk, the way they talk in Phnom Penh:
  អត់ over មិន, អី over អ្វី, ម៉េច over យ៉ាងម៉េច, ហ្នឹង, ណាស់, ទៅ, សិន, ណា…
- The learner is ខ្ញុំ (knyom) to most people. In a couple he is បង and she is អូន.
  Vendors, drivers and staff call the learner បង, whoever they are.
- Someone younger is ប្អូន: a waiter, a young colleague, a friend. អូន is what
  couples say, so a note never tells the learner to use it on an adult outside
  `partner`; younger people do call themselves អូន, and a child can be អូន or កូន.
- Write the man's version: his "yes" is បាទ (the build makes it ចាស for a woman).
- Keep it short. Things he hears: ≤ 8 words. Things he says: 2–5 words ideally.
- When Khmer people commonly say something two ways and both matter for
  listening, make two cards rather than cramming alternatives into one.

## Limits

- Bedroom phrases are for two adults who want each other: nothing forced, nothing degrading, nobody under 18, no
  family roles.
- "No", "not now" and "stop" come early, and the answer to them is always "yes, that's OK". Never a phrase to
  talk somebody round.
- Paid sex: nobody learns here to ask for it or arrange it. The few lines about it are ones that learners get to
  hear, so they understand them and can say no.
- No joke at the expense of women, staff, poor people, religion or Cambodia. If the person it's about were reading
  over your shoulder, would they laugh?
- No slurs for a people or a group. Curses are listen-only, with a note that you don't say them.
- Bedroom talk, strong swearing and lines about paid company are marked `adult: true` (decisions/0013). The switch
  hides them, it isn't an age check: the text is in the file every phone downloads. Don't promise more than that.
- Medicine and danger: what to say, and the one thing people do wrong if a public health body says so. No advice
  beyond that.

## Correcting a phrase people already know

A phrase that's live keeps its id and everybody's progress, so whoever learned
the old words meets the new ones weeks later and thinks they misremember. When
the Khmer changes (not for a typo), the note starts with the old wording for
two months: "Corrected in January: it used to say {…}." The search
finds the phrase by those old words, too, as long as the note begins that way.

What a stranger writes on a flag never goes straight into the deck: some write
schoolbook Khmer, some are joking. It becomes a question in `questions.yaml` for
a Khmer speaker we know. Typos, wrong English and broken sound can be fixed
without asking.

## Items

One YAML list item per card-note in `khmer/phrases/<theme>.yaml`:

```yaml
- id: eaten-yet                 # stable kebab-case, unique across the deck (never rename)
  km: ញ៉ាំ បាយ នៅ?               # Khmer with SPACES between words (removed on the card)
  en: Have you eaten yet?        # plain, complete English (see below)
  ctx: 👋 a neighbor, saying hello # emoji + who says it to him, where; ≤ 6 words (see Cues)
  dir: LS                        # L = he hears it, S = he says it, LS = both
  band: 1                        # 1 = first two weeks … 5 = later
  spk: f                         # who says it: f / m. Voice of L cards (default f); f|m = his | her deck
  lv: m                          # optional: listen-side voice for an LS card (default f; m on his own lines)
  note: Basically "what's up". Answer {ញ៉ាំ ហើយ} even if you haven't.
  reply: ញ៉ាំ ហើយ | Yes, I've already eaten
  gloss: {នៅ: yet?}              # optional per-card override of a word's gloss
```

- **km**: one space between words. A "word" is a unit worth learning on its
  own (ចូលចិត្ត = like stays together; ញ៉ាំ បាយ splits). Punctuation (? ! , …)
  sticks to the word before it. Numbers are written out in words, never digits.
- Every word must exist in `lexicon.tsv` (Khmer → romanization → short gloss).
  That's what makes the romanization identical on every card. Add new words
  there; never romanize inline.
- **en**: what the Khmer says, in plain, clear English: the full sentence a
  textbook or a friend would write down, never clipped speech or slang.
  - Questions keep their opening: "Have you eaten yet?", not "Eaten yet?";
    "Do you have a girlfriend?", not "Got a girlfriend?".
  - Statements keep their subject: "I don't know yet", not "Don't know yet".
    Short answers (Not yet, A little, Too expensive!) stay short.
  - Only everyday contractions (I'm, don't, can't, it's, that's). Never
    What'll, Where'd, Wanna, Yep, Yeah, Nah.
  - The plain word, not the idiom: "hear/understand", not "catch";
    "lower the price", not "knock a bit off"; "a moment", not "a sec".
  - American English everywhere (mom, neighbor, color, gas, check, to go,
    bills), in notes, labels and lexicon glosses too. "Moto" stays: it's the
    local word.
  - A request softened with ផង gets "Please …" (or "Can you …?"). Cries and
    offers don't: ជួយ ផង! "Help!", ឲ្យ មើល ផង "Let me see!".
  Not word for word, but the same meaning, scope and tone: never broader
  (ឆ្ងាញ់ណាស់ is "Delicious!", not "So good!"), never adding or dropping
  content (a ណាស់ is "so"). Of two plain options, pick the closer one. An idiom whose literal
  picture is nonsense in English gets its meaning (ក្តាមកាច់ "Cramp!"); the
  picture can go in the note. The same Khmer gets the same English everywhere,
  replies and dialogue lines included.
- **gloss**: a chip shows the word's lexicon gloss unless the card overrides
  it. Override when that gloss doesn't fit this card or offers two different
  meanings: បាន "can / got" → `can`; ទេ closing a negative → `(not)`, ending a
  question → `"?"`. Harmless pairs (what / anything) can stay. A word that appears twice
  can get one gloss each: `{ទៅ: [go, go on]}`. `tools/setgloss.py <id> word=gloss …`
  edits them in place.
- **note**: optional, one short sentence, only if it adds something real:
  culture, a trap, a funny bit, the natural reply. No grammar jargon, no
  repeating the card. Put Khmer in `{braces}` — it renders as romanization
  (he can't read script).
- **reply**: optional, for things people ask him: the most natural short
  answer, `Khmer words | English`.
- **adult**: optional, `true` for bedroom talk and strong swearing: hidden when
  he turns those off in Settings, and kept out of a recorder's normal batches.
  The bedroom theme is adult by default (`adult: false` opts a mild one out).
- **same**: optional, ids of phrases that are an equally right answer to this
  card's English ("Really?" has three). Shown both ways on the answer side:
  he said one of these, so he got it. Only for a real tie: not a politer, a
  narrower or a her-only version.
- **chunks**: optional, for a phrase of 5+ syllables that is hard to say in one
  go: the same words with `|` at the breath breaks (`ម្ដង ទៀត | បាន ទេ`). The build
  makes the "Build it up" steps from the end, each one a real pause in speech.
- **find**: optional, other English words he might type for this phrase
  (`find: "toilet, loo, wc"`), lowercase, separated by commas. The search already
  knows the English, the meaning of every word and the note, so only add what
  they lack, and nothing that fits ten other phrases better. Never shown.
  Conversations can have it too.
- **since**: for phrases added later, the month (`since: 2026-12`). Additions
  with the same date are spread evenly through their band; without it they'd all
  come after the older ones.
- **topic**, **woman**, **only**: see "Who it's for" and "For women" above.
- No example sentences. A phrase card *is* the example.
- YAML gotchas: wrap a value in double quotes if it starts with `{`, `[`, `"`
  or contains `: ` (e.g. `note: "{កន្លះ} = half."`), and quote gloss values
  containing `?` (`gloss: {ទេ: "?"}`). Never use `yes`/`no`/`on`/`off` as an id.

## Look-alikes (families.yaml)

Phrases people mix up, because they're one small word apart or share the English
("I'm going" / "I'm on my way" / "I have to go"), are listed in `families.yaml` with
the reason. The build keeps the members of a family about 10 study days apart. When
you add a phrase that sounds or reads like an older one, add both there, and say the
difference in the note of the less common one.

## Cues (decisions/0010)

Each side of a card shows its own line, right above the prompt, and only where
it does work. `out/cues.tsv` shows what every front gets.

- **ctx is the listen line**: who says it to him and where ("💆 masseuse, at
  the end", "🍚 host, eyeing your plate"). It must not give the meaning away:
  no word from the English, no emoji that pictures it (🥭 on Mango). Words,
  not arrows: "😤 her, annoyed", not "😤 her → you". Nor may it lead him to
  expect something else: "hearing your Khmer" promises a compliment. A ctx that names nobody
  ("💬 anyone", "⏰ anyone", "😣 you") shows no line at all; that's fine for
  phrases anyone says. A ctx that starts with "you" ("🛺 you, to the driver") is his
  own line: he hears it in the male voice, and the front has no line (the build
  does both). "You and her" is anyone's.
- **Where a phrase is shown whole its ctx stands in the box under it,** his own lines
  included, under "Situation": "🛒 you, at the market", "🛍️ offered a bag, a ride, help". So give it a
  moment: "🥺 her" is an error, "❤️ her, on the phone" is right, and where there's no more to
  say, "❤️ she says it to you". Where the box also names the question the phrase answers, its
  situation is that question's (who asks, and where), so the two always fit; for that such a question
  needs a real moment ("she says it to you" would seem to be about the answer, and is an error there). A single word has no
  situation: its ctx may say what kind of word it is ("🔢 number", "🍚 food word"). That's a hint
  above a sound and left out beside the meaning; a new kind goes into `KIND_OF_WORD` (`builder/cues.py`).
- **The Say front usually shows only the English.** It gets a line when the
  English alone doesn't decide the Khmer:
  - **Answers show their question, automatically.** A phrase that is another
    note's `reply` shows that question in a bubble ("Can you speak Khmer?"
    over "Just a tiny bit"). With several questions, its `after:` wins, else
    the earliest. A question he'll meet more than 100 cards after the answer
    isn't shown. `answers: <id>` picks one, `answers: false` turns it off
    (when the phrase isn't really an answer to it).
  - **S-only notes show their ctx**, written from his side: "❤️ to her",
    "❤️ to her, texting", "🍚 to her mom, in the kitchen".
  - **`cue:`** (LS and S notes) is the Say line when neither of those fits:
    who he's talking to when the Khmer depends on it (បង / អូន / ក្មួយ: the
    build insists), or a short lead-in when the English is ambiguous on its
    own ("🔥 in bed" on "Harder", "⛽ at the gas station" on "Fill it up").
    Emoji first, at most 6 words, English. A word whose sense is ambiguous gets
    the existing English parenthetical instead: "Back (of the body)",
    "Sweet (the taste)".
- Don't add a cue that repeats the English or only sets a mood: a line that
  is always there is a line he learns to skip.

## Dialogues

Short exchanges (2–5 lines) that train following people talking, by ear:
the vendor and him, her mom and him, a driver and him. They live in
`khmer/conversations/<topic>.yaml`; new words go in `lexicon.tsv` like all others.

```yaml
- id: dlg-mango-price          # dlg- prefix, kebab-case, never a phrase id (never rename)
  title: Buying mangoes        # English title, shown on the back
  ctx: 🛒 at the fruit stall   # emoji + scene; mustn't give away what's said
  band: 3                      # 1-5; 1 = tiny, for the first weeks
  lines:
    - who: vendor              # short English role label: vendor, you, her mom…
      spk: f                   # voice: f / m ("you" is always m here; a woman hears her own)
      km: ស្វាយ មួយ គីឡូ ប៉ុន្មាន?  # Khmer words with spaces, like km on cards; ≤ 10 words
      en: How much is a kilo of mangoes?
      gloss: {គីឡូ: a kilo}    # optional, as on cards
  note: optional, one short sentence; Khmer in {braces}
```

- Every word must be in the lexicon, as on cards. Lines follow the same
  register rules (he says បាទ, people call him បង).
- Each line gets its own audio in its speaker's voice, normal and slow. The
  study card plays them all in a row; the back shows the transcript. A tap on
  a line opens it: slow, and every word with its meaning. So check the words
  of a line like a card's chips, and give a `gloss:` where the lexicon's
  meaning doesn't fit there.
- **Placement** is automatic: a dialogue comes 12 positions after the
  phrase that first teaches 80% of its words (words no phrase teaches count as
  unknown), never inside the starter and never before its band's phrases
  begin, spaced out from other dialogues. The tiny ones of the first weeks
  (`band: 1`, 2 or 3 lines, only words of the starter) come 6 positions after
  their words and may stand inside the starter. A dialogue that lands in a later
  band than its own gets a warning in `out/warnings.txt` naming the late
  words: swap them for simpler ones or raise the band.
- **Who is who by ear**: the other person gets the voice the learner doesn't
  have (`spk: f|m`) wherever the role allows it. Where it has to be the
  learner's own (her brother in his deck), the build makes that voice deeper;
  a child's (role with boy, girl, kid, student, your son…) gets higher. Two
  others with the same voice are kept apart the same way.
- `npm run deck -- --check` validates them together with the cards (ids unique
  across both).

## Practice cards (decisions/0009)

Phrase cards train "English sentence → Khmer". In life the cue is the moment
itself, or something a Khmer person just said, so some notes get extra
**practice cards** whose front is that cue. The build decides which:

| Card | Gets one | Front | Back |
|---|---|---|---|
| `<id>:reply` | a note with `L` and a `reply` (not `reply_by: them`) | the note plays, said to him; no English | his reply, then what they said |
| `<id>:scene` | a note with `S` and a `scene` | the scene, in English; the English of the phrase is a hint | the phrase, plus `also:` |
| `<dlg>:turn` | a dialogue with a `who: you` line (not `turn: false`) | the dialogue stops at each of his lines | the transcript |

On any of them, **anything that works counts**: the back is one good answer,
the standard he compares himself to.

**Practice card ids go in the ledger like any other** (`khmer/ids/shipped.txt`).
Removing a reply, marking it `reply_by: them`, removing a scene or setting
`turn: false` after it went live fails the build: list `<id>:reply` (etc.) in
`khmer/ids/retired.txt` with a reason (the woman's deck has its own `khmer/ids/retired-woman.txt`; the
error names the file).

### reply

- `reply` is **his** natural answer to what the note says to him (male forms,
  បាទ). It's what makes a reply card, so it must be something he'd really say
  back, short (1–5 words), and right whatever the situation.
- **Reuse Khmer that's already in the deck.** Best: the exact `km` of another
  phrase (the build links it as `reply.noteId`; the reply card waits until he
  can say that phrase, and its English must match that phrase's English).
  Otherwise Khmer already in this note's own `note:` braces. Don't write new
  Khmer just for a reply.
- **`reply_by: them`** when the reply is the other person's answer (he asks
  "is it spicy?", the vendor answers): it plays in the female voice and gets no
  reply card.
- **`reply_by: you`** when only he can say it: his own name, "I miss you, oun", "two
  years" where his scene asks an old couple. A scene's answer side shows what they may
  say back, and leaves such a reply out.
- Questions with a personal answer (where he lives, how long he's been here)
  are fine: the reply is one true-sounding answer and the card says any answer
  that works counts.

### scene

```yaml
  scene: The driver has dropped you at the wrong guesthouse.   # plain English, ≤ 220 characters
  also: [not-here, go-back]                                     # optional: other phrases that also work
```

- One or two short sentences, second person, present tense, plain American
  English. **Describe the moment, not the words**: what's happening, what the
  other person just did. Name what he wants only when the moment alone can't
  point to this phrase, and then not in the phrase's words.
  - "The tuk-tuk is taking corners fast and you're gripping the seat." →
    *Please drive slowly.* Not "You want him to drive slowly."
  - "Your bowl is empty and the auntie is coming over with the pot." →
    *I'm full.*
- **What makes him speak comes first**, in front of his eyes, in at most 120
  characters or so. Start with what's happening now, not with what happened
  before ("Yesterday…", "You've been…"); a second sentence is only for what the
  moment doesn't show. He should start talking, not translating the card.
- The scene must make this phrase a natural thing to say. If other phrases fit
  as well, list them in `also:` (note ids with `S`); if the scene could mean
  many things, add a detail rather than spelling out the intent.
- No Khmer and no `{braces}` (they'd give the words away). The build warns when
  a scene shares a content word with the phrase's English: rephrase unless the
  word is the thing in the scene itself (the menu, the fish).
- Scenes are for everyday phrases worth a second cue, not every card: not for
  single words, not for notes he'll only ever hear.
- Two notes can't have the same scene (unanswerable); use `also:` on one.

### Dialogues: turn and cue

- Every dialogue with a `who: you` line gets a your-turn card. `turn: false`
  opts out where his lines can't be produced from the moment: a punchline he
  can't predict, a deliberate mistake, a line only the joke explains.
- A line of his that is word for word a phrase (its `km`) is linked: the card
  waits for that phrase, and its meaning hides behind the hint. Any other line
  of his shows its meaning, so he says it in context.
- `cue:` (on one of his lines, English, no Khmer) replaces that meaning with
  what he wants to do there, when the line before doesn't prompt it ("Ask how
  much the mangoes are."). Don't add a cue where the line before is the
  prompt.

## Direction

Learners need both understanding and speaking, so **`LS` is the default**: most
cards train both hearing it and saying it. Overall the deck should be roughly
balanced between listen and say cards.

- `LS`: anything he could plausibly say himself, including questions people
  ask him that he can ask back (eaten yet? where are you going? how old?).
- `L`: only things that realistically only *other people* say to him (the
  massage lady's "too hard?", the vendor's "sold out", the kid yelling
  "barang!", a partner's jealous accusations).
- `S`: rare — phrasing only he would use and nobody says to him.
- Single words: `LS` for building blocks he'll slot into frames (food,
  numbers, places, family words, common adjectives/verbs); `L` for words he
  mostly needs to recognize.

## Bands (order of learning)

1. First weeks: greetings, the questions everyone asks a foreigner, ordering
   food and drinks, prices, yes/no/thanks. In a topic: what someone needs in
   their first days there. Someone who says "I know the basics" never sees
   band 1, so a line nobody should miss ("Help!", "I don't understand", the
   hospital) is band 2 and stands in `khmer/starter.txt` to come early.
2. Everyday life: market, tuk-tuk, home, friends, feeling sick, visits.
3. Richer conversation: feelings, plans, teasing.
4. Wider vocabulary and situations.
5. Nice-to-have.

Within a band the build orders cards so each one adds as few new words as
possible and themes rotate, so no day is 15 massage cards in a row.

## Romanization ("say it like it reads")

Goal: an English speaker reading it aloud lands close; the audio is the truth.
One spelling per word, everywhere (the lexicon enforces it). Syllables of one
word are joined with `-`; `'` marks a little catch/break (s'aat, p'oun).

Consonants
| write | Khmer | sounds like |
|---|---|---|
| k | ក គ | k (unaspirated, a bit like g) |
| kh | ខ ឃ | k with a puff (before a vowel; in clusters like ខ្ញ/ខ្ល just k, except khmae) |
| ng | ង | si**ng** — also at the start of words |
| j | ច ជ | soft j/ch, no puff (**j**ong = want) |
| ch | ឆ ឈ | **ch**, with a puff |
| ny | ញ (start) | ca**ny**on (**ny**am = eat) |
| nh | ញ (end) | same, at the end (sro-la**nh**) |
| d | ដ ឌ | d |
| t | ត ទ ថ ធ | t (we don't mark the puff) |
| b | ប | b |
| p | ព ផ ភ | p (we don't mark the puff) |
| m n l r s h y v | | as in English; final r is silent; final ស = h |

Vowels (by sound, not by letter). The app's short guide (`app/src/web/components/intro/spellings.ts`) and
`sounds.yaml` say the same; a test compares them.
| write | sounds like | examples |
|---|---|---|
| a | short "ah" | nyam, mak |
| aa | long "aah" (father) | baat, baan, s'aat |
| aw | "aw" (law) at end of syllable | aw-kun, l'aw, skaw |
| o | "o" in closed syllables (bong) | bong, jong, ot, sok |
| oh | "oh" | toh, joh |
| ao | "ow" (cow) | kdao, kmao |
| ov | "uh" into "oo", one beat, no real v | tov, nov |
| ai | "eye" | bai, tlai |
| ae | "eye" cut off halfway, no r | khmae, haey, s'aek |
| e | "eh" / "ay" | te, pek |
| ei | "ay" (day) | bei, suo-sdei |
| i | "ee" | pi, ti |
| eu | "oo" with flat lips; more open, a long flat-lipped uh, in meul and tveu | cheu, neuk, meul |
| u | "oo" | kun, luy |
| ou | "oh-oo" | oun, p'oun |
| uo | "oo-uh" | muoy, buon, sruol |
| eua | "euh-uh" | jeua (believe), reuang |
| ie | "ee-uh" (ៀ) | tiet, rien, siem |
| ia | "ee-uh" (2nd-series ា before a final; ៀ when open) | mian, riap, bia |
| ea | "ee-ah" | jea, pteah |
| oa | "oo-ah" | poan, toat |
| uy | "ooy" | luy |

Anchors (use exactly these): សួស្តី suo-sdei · អរគុណ aw-kun · សុំ som · ទោស toh
· បាទ baat · ចាស jaa · ទេ te · អត់ ot · ខ្ញុំ knyom · ញុំ nyom · បង bong ·
អូន oun · ប្អូន p'oun · ញ៉ាំ nyam · បាយ bai · នៅ nov · ហើយ haey · ទៅ tov ·
មក mok · ណា na · អី ey · ថ្លៃ tlai · ពេក pek · ប៉ុន្មាន pon-maan · ឆ្ងាញ់ chnganh
· ស្អាត s'aat · សង្ហា sang-ha · ស្រលាញ់ sro-lanh · នឹក neuk · សង្សារ song-saa ·
ចង់ jong · បាន baan · ស្រួល sruol · ណាស់ nah · ចូលចិត្ត jol-jet · ល្អ l'aw ·
មួយ muoy · ពីរ pi · បី bei · បួន buon · ប្រាំ pram · ដប់ dop · ម្ភៃ m'pei ·
រយ roy · ពាន់ poan · ម៉ឺន meun · រៀល riel · លុយ luy · ទឹក teuk · ផ្សារ psaa ·
ផឹក peuk · ស្រាបៀរ sraa-bia · ឈឺ cheu · ធ្វើ tveu · មើល meul · ចេះ jeh ·
ចាំ jam · យក yok · មាន mian · ទិញ tinh · ដេក dek · ខ្មែរ khmae · ស្រុក srok ·
តោះ tawh · អស់ awh · ហ្នឹង neung

Series rules (checked against the whole lexicon)
- 2nd-series ា: ea when open (final រ counts as silent) and before k/ng; ia
  before other finals (mian); ាយ = eay. Short ា◌់: oa, or ea before k/ng.
- 1st-series ោះ and ◌ស់: awh (kawh, ro-bawh). 2nd-series ោះ: uoh (chmuoh).
- 2nd-series inherent + ់: uo (juol, luok, yuol), but u before p (krup, yup).
- 1st-series ើ: ae, the same as ែ; homographs (bae, laeng, prae) are accepted.
- 1st-series ូ: ou (touch, douch). ៀ: ie in a closed syllable (tiet, rien, plieng),
  matching Siem Reap, riel and how people type it; ia when open (bia), since
  a final "ie" reads like "pie".
- Final ច/ជ: ch. Final ប: p (sep).
- Place names keep the spelling he sees on signs when it reads close enough
  (kam-pot, pnom-penh, not kom-pot, pnum-penh).
- Apostrophe only for អ-clusters (s'aat, k'ok) and after an initial ម/ល
  (m'pei, l'aw); never for other ស or stop+stop clusters (sken, tpoal).
- A 2nd-series sonorant after a 1st-series presyllable reads 1st series
  (pon-maan, sro-lanh, kro-maa, jro-moh). Stops keep their own series.
- A word inside a longer one is spelled as by itself (yuol, yuol-sop): change them together.

Two words we write the same though they sound different (តា and ថា, both taa) go on one line of
`homographs.txt`: the app's sheet about a word and the web pages then say so. Not those that sound the
same (ពី, ពីរ).

Subscript ដ/ត: match whatever `lexicon.tsv` already uses for a word (the
pilot writes ្ត, e.g. ស្តាប់, ម្តង). Only ចិត្ត-type words have a real double ត.

## Drawings (decisions/0011)

Every phrase has a small drawing in `art/cards/*.mjs`, one line per id. The
rulebook is `art/KIT.md` (who is drawn, what each sign means, sizes, the
never-list) and `art/THINGS.md` lists the objects. For a new or reworded card:

1. Decide the one moment or thing, next to its look-alikes: could another card
   have this caption?
2. Draw it, look at it (`node art/sheet.mjs out.png <id>`, then `--thumbs`),
   and fix every LINT line.
3. Show the picture alone to someone fresh. If they don't land on this phrase,
   change it. If they say it outright, add the id to `art/clear.txt` (only
   those are used in the Pictures game).
4. `node art/build.mjs` writes `../app/content/art.json`; the
   phrases without a drawing are listed in `out/undrawn.txt`.

## Packs

`packs.yaml` holds small hand-picked sets for one occasion ("Heading out
tonight"): `id`, `emoji`, `title`, `blurb` (one line, when to use it), `notes`
(5–40 ids, in the order the evening goes: what people say to him first),
`cover` (the note whose drawing stands for it), `adult: true` if it needs the
bedroom switch, `send: true` for lines he texts her (shown with a Copy
button), `hear` for the ones he says elsewhere but hears here ("Come sit here"
at the bar): Warm up plays them instead of asking him to say them. It already
plays what he only ever hears and what has a `reply` of his; `say` is for the
ones among those that he says himself here ("Are you ready yet?" on date
night). `topic:` (an id
from `topics.yaml`) for a set only some people look for: those who didn't pick
it find it behind "More topics". `find:` ("barber, salon") is what people type when the
whole set is what they need: the search shows it as a row above the phrases. Its title
is found anyway, and a word that one phrase answers doesn't belong there. `woman: {notes: […], hear: […]}` where her set
differs. They only point at existing cards.

`emergency.yaml` lists the phrases that matter most in an emergency under their headings, most
urgent first: only what he says, nothing adult and nothing that belongs to a topic.

## Headings in the phrase list (groups.yaml)

`groups.yaml` cuts the long themes into groups: theme → list of `label` and
`notes` (ids). Every phrase of a theme that's listed belongs to exactly one
group, so a new card needs a place there (the build says which are missing). A
theme has 5 to 12 headings with 5 to 30 phrases each: move a phrase to a neighbor
or split a heading before it grows past that. `heading: <label>` on a card
does the same as its id there, and `move: <theme>` shows it in another theme.
A heading that's empty in one of the two decks isn't shown there. A label is 1–4
plain words that say what's inside, named after the situation, not the grammar.
The order of the groups is the order on screen; inside a group the app keeps
study order.

## Sentence patterns ("Mix it up")

`patterns.yaml` turns phrases he knows by heart into sentences of his own: a
frame with one slot and 10-18 fillers made of words other phrases taught him.
Not cards, never scheduled; the app offers a sentence once he has met the frame
(`like:`) and every word in it.

- `frame: ខ្ញុំ ចង់ _`, `en: I want to _`: exactly one `_` in each; punctuation
  belongs to the frame. `gloss:` overrides word meanings, as on a card.
- `fill:` lines are `ហែល ទឹក | go swimming`; where frame plus filler isn't good
  English add the whole sentence: `ដេក | sleep = I'm sleepy`.
- Every combination must be something people say, from English that leaves no
  doubt which words he needs, and not already a phrase (the build warns).
- `tip:` one short true line, Khmer in `{braces}`.
- `like:` is a phrase he says himself (S or LS), for everyone if the frame is. A couple's frame hangs on a phrase of
  that topic and stays hidden until he has met it. A woman gets a pattern only if she says its `like:` too.
- Each sentence gets a clip in the learner's own voice at normal speed.

## Price drill

The app's listening drill ("hear a price, pick it") isn't authored card by
card. `builder/prices.py` makes it from three tables, `DRILL_RIEL`, `DRILL_USD`
and `DRILL_MIXED` (amount → ways of saying it), and the build exports it as
`drill.prices` in deck.json.

- **Riel:** units biggest first, every unit said (ពីរ ម៉ឺន បី ពាន់). The
  colloquial `col` form drops the unit after a final ប្រាំ, but only when
  it's the next unit down (មួយ ពាន់ ប្រាំ = 1,500, ពីរ ម៉ឺន ប្រាំ = 25,000).
  10,500 has no short form. 100,000 is មួយ សែន or ដប់ ម៉ឺន.
- **Dollars:** the number, then ដុល្លារ, then កន្លះ for a half. Mixed prices
  are dollars plus 1,000–3,000 riel (បី ដុល្លារ ពីរ ពាន់), never with រៀល.
- **Extras:** `riel` adds រៀល (full forms only, since vendors mostly leave it
  off), `bong` adds បង, `total` puts អស់ in front, and `m` uses the male
  voice (a driver; about one in six items). `=<Khmer>` gives another way to
  say the same amount.
- **Range:** 500–100,000 riel and $1–$50, with 150–220 items in total. Every
  word must be in the lexicon; drill-only words too.
- `--check` reads each item's Khmer back as a number and fails unless it
  matches the item's value. It also fails on duplicate ids, the same words in
  the same voice twice, or anything outside the range. The answer text
  (`display`: "2,500 riel", "$2.50", "$3 + 2,000 riel") must match
  `formatPrice` in `app/src/web/lib/drill.ts`; a unit test checks the built
  deck.
- **Left out on purpose:** 50¢ (people mostly say ពីរ ពាន់), 12,000 as មួយ ម៉ឺន
  ពីរ, 45 as សែប្រាំ, cents, and prices over $50.
- **Not confirmed by a Khmer speaker yet:** the short form of 3,500, 4,500,
  6,500 and 7,500 (បី ពាន់ ប្រាំ …), taken over from 1,500 and 2,500; ម៉ឺន ប្រាំ without មួយ, and
  ដប់ប្រាំ ពាន់, for 15,000; dollars plus 1,000 or 3,000 riel, where some may round
  or say it all in riel; and whether anyone says រៀល after a short form.

## Recordings

Native speakers record the app's Khmer from a private link (record mode,
app/ARCHITECTURE.md). `app/deploy/recordings.sh` pulls them into
`recorded/` (`manifest.json` plus the audio), and `build.py` uses a real
recording instead of TTS wherever one exists:
- **Never in git, never passed on.** People lent their voice and may take it
  back; a repository forgets nothing. `recorded/` is ignored. The recordings
  live on the server, in its host's backups if it makes any, and in this
  folder on the operator's computer, so pull after every recording session. To keep the folder
  elsewhere, make `recorded` a link to it. (`RECORDED_DIR`, a full path, does
  the same for one command; the pull, the build and the deploy all need it.)
  Without the folder the build works and uses the computer voice.
- **Taken back:** "Take this voice out" in /admin deletes a person's
  recordings on the server. Then run `recordings.sh`, build and deploy, to
  staging too: the pull deletes them here with the MP3s made of them, the
  build is back to the computer voice, and `deploy.sh` stops until both are
  done. Pull on every computer that has the folder, and delete
  `recorded/<their id>` from any copy you made of it. If the server's database
  was lost and /admin doesn't know the person any more: put
  `{"<their id>": 1}` into `data/recordings/taken-out.json` on the server
  (beside what's in there), restart it, and go on with the pull.
- **Matching:** the voice (`f`/`m`, the recorder's) and `norm_key` of the
  Khmer: NFC, every space removed (zero-width too), punctuation kept. So one
  recording of ឆ្ងាញ់ serves its word audio, every note snippet and pair
  word, and any phrase that is just that word, in that voice. A question is
  its own text (ទៅ ណា? and ទៅ ណា are different recordings). Commas don't
  count: the recorder sees deck.json's km, which has none (`khmer_of`).
- **Which clip:** only `status: ok` (one can be rejected in /admin; skipped
  ones have no audio); the newest wins when several recorders of the same
  voice did the same text. A revoked link's ok clips still count.
- **Processing** (ffmpeg, cached in `audio/` as `rec-<hash>.mp3`): rumble
  cut, silence trimmed at both ends (~120 ms kept), loudness normalized
  (−16 LUFS), mono 44.1 kHz 96 kbps. The slow clip is the same recording at
  0.8× speed. A clip ffmpeg can't read is warned about and TTS stays.
  Uploads are untrusted: ffmpeg gets the demuxer from the manifest's type
  (`-f`, `-protocol_whitelist file`), and a file whose first bytes don't
  match that type is skipped. Without ffmpeg the build warns once and uses
  TTS everywhere.
- The build prints `recorded: N clips used …` and writes `out/recorded.tsv`
  (each recording and how many places in deck.json play it).
  `RECORDED_DIR=recorded-staging` builds from staging's pull instead (for
  testing; production refuses such a deck). With no recordings the build
  is exactly as before.

## Asking Khmer speakers (questions.yaml, ways.yaml, situations.tsv, checked.tsv)

People who speak Khmer check the phrases of both courses on their phones: anybody at `/help`, and helpers we know on
a link of their own (app/ARCHITECTURE.md "Checking phrases", decisions/0022).
They read Khmer, maybe slowly, and often no English, and they only tap.
- **A doubt goes into `questions.yaml`:** the phrase's `id` (or a `km` and `en` that aren't a phrase yet), `ask` in
  English, `ask_km` the same in everyday Khmer, and `or`. Each text at most 120 letters.
  - **`ask_km` is best one sentence, under 55 letters,** and two short ones at most: they read it on a phone, some slowly, before
    every question. Who they are, whom they talk to and what they want: what decides the wording stays, the rest goes.
  - **With `or`,** one to three other ways to say it, the page asks "Which one do people say?". `ask` is then only the
    situation ("You're in front of your house."): no question, and no hint which way is ours. Write whole sentences as people
    write them, each one something a person might really choose: an odd one beside ours proves nothing.
    Where the phrase is a single word, let the situation ask for one ("The driver asks where to.", "What does he call her?").
    Prefer this kind. Strangers on `/help` get these questions too, so nothing for adults in a text of its own.
  - **Without `or`,** `ask` is a question that "Right" can answer. Only helpers we know get it.
  - What makes it a new question is `ask`. Better Khmer or other ways ask nobody again.
- **`ways.yaml`:** other ways for phrases without a question, one line each (`stop-here: [ឈប់ត្រង់នេះ]`). They show up only when
  somebody says that ours isn't right, so that they can tap theirs instead of typing it. For Say English they are other ways to
  put the Khmer meaning. Not for conversations. A phrase that changes needs its line looked at: a way that has become the phrase
  itself is left out, and the build names it.
- **`situations.tsv`:** a phrase's `ctx` in everyday Khmer, one row per English line (`🛒 you, at the market`, a tab, the Khmer). It stands
  above the phrase, since who says it, and where, decides whether it is right; without a row they see the English. When a `ctx` changes, so
  does its row here: the build names the rows that fit no phrase.
- Questions come first, the most important on top. What the build can't use it leaves out and names.
- **Every week or so:** `app/deploy/flags.sh` and `app/deploy/checks.sh` print what people said, what matters for
  safety first, and in each phrase the sentence most of them would say on top. Fix the phrases, take the answered
  questions out, rebuild both decks, deploy, then `checks.sh --done`: it saves what is confirmed and takes off the list what has been dealt with. Where ours stays: `--clear <ids>`. A phrase
  whose Khmer or English changed (not just a space) is asked again.
- **`checked.tsv`** says which exact words somebody has confirmed. `--done` adds to it; commit it. For a correction
  that came through GitHub: `tools/checked.py add <id> --by gh:<login>` after the build. `tools/checked.py` alone
  prints how much is checked. Never write "checked by native speakers" anywhere: give the number.
- **`thanks.txt`** is the thank-you list on `/help`. `--done` prints who would like to be on it; add them by hand.

**When people disagree:**
1. A Khmer speaker beats the AI that wrote it. Several beat one.
2. Both ways are fine? Ours stays. If learners will hear both, the other one becomes a phrase of its own.
3. One against one: ask a third. Still open: everyday Phnom Penh talk wins over how it is taught in school.
4. If a helper we know says a phrase is rude, dangerous or means something else, take it out or fix it the same day,
   and ask others afterwards.
5. Emergencies, health and the police: new words need two people who agree on them. One alone may be wrong.

## Sounds

"Sounds" is the pronunciation coach (Say English has its own: english/STYLE.md). It
lives in `sounds.yaml` and `build.py` exports it as `sounds` in deck.json:
one guide per sound English speakers get wrong, most important first, and
`rhythm` (stress) always last.

**A guide** has `id`, `title`, `short`, `hard`, `steps`, `trick`, `check`,
`examples` and `pairs`. It's read on a phone by someone with no phonetics:
- `title` is at most 32 characters, `short` (its one line in the list) at
  most 60. Neither takes Khmer.
- `hard` says why it's hard for an English speaker, in at most 2 sentences.
- `steps`: 2–4 mouth instructions, each at most 30 words. Say where the
  tongue, lips and jaw go, and what it should feel like.
- `trick` is an English word that already has the sound, and `check` is a way
  to tell he got it right (a hand, a tissue, a mirror, a recording). Each is
  at most 30 words.
- Plain American English, no jargon: never "aspirated", "palatal",
  "implosive", "glottal" or IPA (the build refuses them).
- Khmer goes in `{braces}`, so it shows as romanization he can tap to hear.
  Never write a Khmer word's romanization inline (the build refuses a
  lexicon romanization like s'aat in plain text). English anchor words
  ("sing", "canyon") and mispronunciations ("took", "suh-aat") are plain
  text.
- `examples`: 3–6 lexicon words, everyday ones first. They are
  for everybody, so ចាស, which only women say, is no example or pair word.

**A pair** (`{id, a, b}`, at most 6 per guide) is two lexicon words that
differ only in the guide's sound. It feeds the "hear the difference" drill,
in both voices.
- Prefer clean pairs: same vowel and series, everyday words, nothing rude.
  A pair belongs to one guide. A guide with no good pair has `pairs: []`, and
  the drill skips it.
- `id` is `snd-<guide id>-<n>` and permanent (keep it stable for future flags and stats), so add pairs at
  the end and never renumber them.
- `ga`/`gb` give a short gloss for the button when the lexicon's is long.
- Where both words share a romanization (តា/ថា taa/taa), give the marked one
  a display spelling, `rb: thaa`, and a `note` saying what it means. The
  lexicon stays as it is.
- Every word in examples, pairs and braces is exported to the lexicon with
  female and male audio, even if no card uses it.

**Word tags.** Each exported lexicon word gets `sounds`, up to 3 guide ids in
guide order. They're read off its romanization by the `SOUND_DETECTORS` in
`builder/sounds.py` (the first Khmer letter decides the puff on t/p). A detector
tags only what the spelling shows for sure, because a missed sound is better
than a wrong one. For example, final r is silent and invisible, and closed
first syllables (pon-maan) aren't tagged for rhythm. The puff guide tags only
word-initial k, j and unpuffed t, p: kh, ch and puffed t, p come naturally to
an English speaker. `out/sounds.tsv` lists every word's tags, and the build
prints counts per sound. A guide id that a detector uses must exist.
