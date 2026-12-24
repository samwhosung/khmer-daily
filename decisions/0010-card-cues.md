# 0010 — Card cues: each side of a card shows the line it needs

date: 2026-11-27
status: accepted

On a Say card reading "Just a tiny bit", the context was easy to miss. Two things were wrong.

- **Where it sat.** `ctx` was a small grey pill in the top bar, about 220px above the prompt, styled like a label. Nobody chose that; it came with the first app commit.
- **What it said.** One `ctx` string served every side of a card, and its two jobs pull apart. A listen front needs who's talking to him without the meaning. A Say front needs whatever decides the Khmer. The listen job won: about 87% of Say fronts carried a line that added nothing ("💬 anyone", "🍚 food word", "🛒 you, bargaining" on "Too expensive!"), so he learned to skip it. On the cards where it mattered, it often said the wrong thing. "Just a tiny bit" needs the question it answers ("Can you speak Khmer?"), not "about your Khmer".

## The rule

Each side gets its own cue, shown only where it does work, as the first line of the question (body text, right above the prompt, not a pill). A line that is there means "read me".

| Side | Line | From |
|---|---|---|
| Listen, level check, drill | who says it to him, where; never the meaning | `ctx`, unless it names nobody (`BLANK_CTX`: "anyone", "you") or is a line of his own ("you, ordering"; in English Daily ប្រាប់…, សួរ…) |
| Dialogue, your turn | the dialogue's scene | dialogue `ctx` |
| Reply (0009) | who is talking to him | the note's hear line |
| Say | only what decides the Khmer: the question it answers, who he's talking to, or a short lead-in when the English is ambiguous; usually nothing | `cue:`, the derived question, S-only `ctx` |
| Scene (0009) | nothing: the scene is the situation | — |

- **Answers show their question.** A Say note that is another note's reply (the reply links of 0009) shows that question's meaning in a speech bubble, attributed to its hear line. With several askers, its `after:` wins if it's one of them, else the earliest. `answers: <id>` or `answers: false` overrides this. Variety of askers stays on the reply cards.
- **English Daily** keeps its ctx on Say fronts: it was written for both sides (ប្រាប់ភ្ញៀវ supplies the subject a Khmer prompt drops). `cue:` overrides it there too.
- **Where the whole phrase is shown, its situation stands under it,** never on top: on a first look, the answer side of a listen card and the phrase's page it's in the box, labeled "Situation" (a conversation has it under its title, without a label). It comes from `ctx`, his own lines included (`situationOf`). "When you hear it" and "When you say it", tried first, were wrong as often as right: many lines describe whoever speaks ("offered a bag, a ride, help"), and most phrases are heard and said. Nothing is there for a phrase that's anybody's ("💬 anyone") or a single word with only the kind of word as its ctx ("🔢 number", `KIND_OF_WORD`): a hint above a sound, but no news beside the meaning. In English Daily that goes for a line that says only "with a foreigner" too. Where the box names the question the phrase answers, the situation is that question's: `ctx` is about somebody else saying the phrase to him, and the two side by side contradicted each other ("a friend, when you arrive" over 'Answers "Your package is here"'). The answer side of a listen card has the line it was just said in, and no question. Until December 2026 the build wrote "you say this" over his own lines, for the listen front's sake, and it turned up on some phrases and not on others, telling nobody anything. The answer side of a Say card keeps its line on top: there it's part of what was asked.
- **Arrows are gone from ctx** ("😤 her → you" becomes words): it is read as a sentence now.

## deck.json

- A new optional `note.lead: { hear?, say?, answers?, bare? }`, always present on new builds (`{}` means no line on any front; `bare`: its `ctx` says nothing beside the meaning). `ctx` is unchanged and still required, so old cached apps keep showing their pill.
- The app falls back to `ctx` on every side except scene when `lead` is missing (an old deck in IndexedDB).

## Lints (build.py, build_en.py)

- Two Say cards with the same front (English, say line, question) are an error.
- A Say card whose Khmer has បង / អូន / ក្មួយ and whose front doesn't say who he's talking to is an error (family and address words aside).
- A cue starts with an emoji and has at most 6 words, with no arrows; in Khmer Daily it is plain English.
- A listen line that shares a content word with the meaning is a warning.
- `out/cues.tsv` lists what every front shows, for review.

## Rejected

- **Moving or enlarging the pill.** It would still say "💬 anyone" on most cards, and the wrong thing on "Just a tiny bit".
- **A say-side ctx on every note.** That would be about 1,000 lines that say nothing.
- **Stretching the English** ("I speak a tiny bit"). Short answers stay short, and the same Khmer also answers "Can you drink?".
- **Rotating questions or playing the question's audio on the Say card.** That's the reply card's job.
