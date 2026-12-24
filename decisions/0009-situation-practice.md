# 0009 — Situation practice: reply, scene and your-turn cards

date: 2026-11-27
status: accepted

After some weeks of daily use the right words still don't come in real situations. The Say card's only cue is a written English sentence, so the learner has trained "English sentence → Khmer". In life the cue is a scene, or something a Khmer person just said. Memory retrieves best from the cue it practised (encoding specificity, transfer-appropriate processing), so we add practice whose cue is the real one. Nothing existing changes: listen and say cards, their ids and their history stay as they are.

## Three new card kinds, all on existing notes

| Kind | Card id | Front (the cue) | Back |
|---|---|---|---|
| **reply** | `<noteId>:reply` | The note's audio plays (someone says it to you). No English; "Show what they said" is a hint behind a tap. | His natural reply big (romanization, English, script, male voice normal + slow, word chips), then what they said. |
| **scene** | `<noteId>:scene` | A situation in plain words ("The tuk-tuk is about to leave and you need ten more minutes"): what's happening and what you want, never the words. The English is a hint behind a tap. | The phrase, as on a Say card, plus other phrases that also work (`also:`). |
| **turn** | `<dlgId>:turn` | The dialogue plays and stops at each of your lines ("Your turn"). A tap shows and plays your line, with what they said, and it stays there to compare until you tap "Go on" (until December 24, 2026 the conversation ran on by itself). Hint: the first word. | The full transcript, rated once. |

- **Any answer that works counts.** The front says so; the back gives the model answer as the standard to compare against.
- **The cards hang off existing notes and dialogues**, so the phrase page, flags, admin labels and the server's "card is in a deck" check keep working. No new content entity, no new notes.

## Content: no new unreviewed Khmer

- **Replies** reuse the `reply` field (140 notes). A reply the other person says (he asks "is it spicy?", the vendor answers) is marked `reply_by: them`: it gets the other voice and no reply card. New replies come from Khmer already in the deck (an answer note's exact `km`, linked as `reply.noteId`).
- **Scenes** (`scene:`, `also:`) are English only, written for the core everyday Say phrases, not all 1,272.
- **Turns** need nothing new; a line can carry an English `cue` when the line before doesn't prompt it, and a dialogue can opt out with `turn: false` (a punchline he can't predict, a deliberate mistake).
- English Daily gets reply and turn cards from its own content (learner lines are `who: អ្នក`). It gets no scenes yet: they'd be new Khmer writing.

## deck.json: only new optional fields

Old cached apps load the new deck.json (it isn't service-worker cached), so nothing existing changes meaning:
- `note.practice: { reply?, scene?, turn? }`: which extra cards a note has and their order key (note-pos scale), computed by the build. The client builds cards from it; the build's shipped-id ledger derives the same ids from the same data.
- `note.scene`, `note.also`, `reply.audioSlow`, `reply.words`, `reply.noteId`, `line.you`, `line.cue`.
- Old clients ignore all of it. Events for the new card ids reach old clients through sync; they're dropped from replay (no card) and still count toward the streak.

## Scheduling

- **Their own daily limit**, `settings.practicePerDay` (default 5, 0 = off, in Settings), separate from new phrases, so phrase intake doesn't slow. Reviews follow FSRS like every card.
- **Gated on the source being settled**: a practice card waits until its prerequisite cards were introduced at least 3 study days ago (reply: the note's listen card and, if the reply is its own phrase, that phrase's say card; scene: the note's say card; turn: the dialogue's listen card). Varied cues help once a thing is learned and hurt before. A phrase marked "I know this one" is left in peace for longer: until that card has come back once.
- **Not on the same day as a sibling**: a new practice card isn't introduced while its note (or reply note) has a card in today's queue or answered today, so the listen card's back can't give the reply away.
- **Starting level:** a note the level leaves out counts as known, so its practice cards are available (this is exactly what someone who's been in the country a while needs). Answering a practice card doesn't un-skip the note's listen and say cards, except while its last answer is Not yet: then he doesn't know the phrase after all, and it comes as a new one.

## Compatibility

- Server anonymous reports: practice card tallies go in a new optional `practiceCards` field. An older server strips it (zod objects strip unknown keys) instead of rejecting the batch, so a `--rollback` can't block a device's reports. The server only tallies card ids that exist in a deck (now checked per card, not per note).
- Sync, events and the DB need no change: practice answers are ordinary `review` events on new card ids.
