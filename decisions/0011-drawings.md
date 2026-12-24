# 0011 — A drawing for every phrase: "Beans"

date: 2026-12-22
status: accepted

Every phrase gets a very simple, clear drawing. Three styles were drawn for the same phrases and compared side by side; the beans won.

## The style

People are beans. **The solid orange bean is always him**, the learner; everyone else is an outline, told apart by one thing (her long hair, a vendor's krama, a driver's cap). Objects, times and places wear the orange themselves when no bean is in the picture. One moment or thing per drawing, thick lines, five colours, readable at 44 px. No words or letters, so a drawing never needs translating.

- The rulebook is `deck/art/KIT.md`; the cast, faces and signs are `kit.mjs`; about 550 shared objects are in `things/`. A card is one line in `cards/*.mjs`, so a fix to an object fixes every card that uses it.
- **Look-alikes were settled in words first.** Each phrase got a written scene with its nearest neighbours in view, and clashes were removed across the whole deck before anything was drawn.
- **Tested blind.** Someone who only sees the picture says what it means, then picks the phrase out of its look-alikes. Misses were redrawn. A tester may know nothing about the project, or the notes give phrases away. The ones that were guessed outright, with no choices offered, are listed in `deck/art/clear.txt`.
- **Never sexual.** Bedroom and flirting phrases get an innocent everyday picture: the words carry the heat. Children are never in a picture about love, bars or drinking; monks and elders are treated with respect.

## Where a drawing may appear

It shows the meaning, so it must never be on a side that asks for the meaning.

| Yes | No |
|---|---|
| Say front, beside the English | listen, reply, scene, your-turn and conversation fronts |
| every answer side | the level check before the answer, the price and sound drills |
| phrase list, phrase page, word sheet, "Show someone" | the flag sheet, card cues |

`tests/web/art.test.ts` and `tests/e2e/art.spec.ts` hold this.

On a Say card the drawing stands above the English, never instead of it (see Rejected). The drawings in `clear.txt` are the ones the Pictures game uses, where four of them stand without a caption.

## How it ships

- `node deck/art/build.mjs` checks every drawing and writes `app/content/art.json`: `{ version, svg: { noteId: markup }, clear: [noteId] }`: 2,309 drawings, 3.9 MB, about 770 KB on the wire. Served like the deck (ETag, revalidated), fetched after it, kept in IndexedDB for offline.
- Inline SVG with the app's colour tokens, so dark mode works and nothing is a separate request. Only our own checked shapes get in: no ids, links, styles or scripts.
- A phrase without a drawing simply shows none, and an older server without `art.json` is fine.
- Khmer Daily only at first, as English Daily's phrases are different. Since the end of December 2026 each app has its own file (`art-en.json`): English Daily borrows the drawing of the phrase that says the same thing and has its own for the rest.

## Rejected

- **The drawing alone on phrases he knows well**, with the English one tap away and a switch in Settings. Built, tried on staging and taken out: nobody needed it.
- **Generated images.** Not minimal, no two alike, heavy, no dark mode.
- **An icon set or emoji.** They name things, not moments ("Don't be mad", "I'm on my way"), and look-alikes would share one icon.
- **Drawings on listen fronts.** They'd give the answer away, which is the one thing a listening card tests.
