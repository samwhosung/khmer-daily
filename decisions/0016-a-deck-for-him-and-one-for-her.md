# 0016 — One source, a deck for a man and one for a woman

date: 2026-12-23
status: accepted

Until now the course had one learner in mind, a man: he said baat, heard every model in a man's voice, and had a girlfriend. In a test, a woman was taught the men's yes on day one, was never asked to say hers, and got "Your girlfriend comes out dressed up" as her first scene.

- The first run asks which yes is yours: baat (men) or jaa (women). `settings.learner` holds it, Settings can change it. Whoever was here before keeps the man's deck without being asked.
- The build makes both decks from the same files (`deck/khmer/STYLE.md` "For women"): `[her|him]` inside a text, `woman: flip` for a couple's line that changes sides, `woman: skip`. Same note ids, so progress stays with the phrase. Every check runs on both decks, and a phrase that mentions a "she" and doesn't say what a woman gets is listed.
- The app reads one file or the other. No screen needs to know; where one plays a single word, `ownWord()` picks the learner's own voice.
- Each deck has its own ledger of shipped card ids: a line that changed sides has a listen card where the man's has a say card.

## Rejected

- **Neutral content only.** Right for everyday phrases, and they were rewritten that way. But Khmer couples are bong and oun, by who speaks, so half of the love theme would have been wrong for a woman.
- **Sorting it out in the app.** Cues, order, practice cards and voices are all worked out by the build. A second copy of that logic would drift.
- **Asking about the partner too.** A man with a boyfriend gets the man's deck, with "her" in the love topic. Making four decks from the same notation is possible if people ask.
