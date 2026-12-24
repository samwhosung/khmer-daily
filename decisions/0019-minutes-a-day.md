# 0019 — New people pick minutes a day, not a number of new cards

date: 2026-12-23
status: accepted

Everyone started with 15 new cards and 5 practice cards a day. In simulations with the app's own scheduler, an average learner then needs 26 minutes on day 7 and 42 a day by week 4. People in language apps spend about 8 to 13. A smaller number doesn't hold either: with 5 a day, the day grows from 6 to 22 minutes by week 12. A stranger knows how many minutes he has. He can't know what a number of cards will cost him in a month.

- **5, 10, 20 or 30 minutes; a new person starts at 10** (and 2 practice cards). What he has learned comes back first, new cards fill the time that's left, at most 5 / 7 / 12 / 16 of them, and never fewer than one. Everything tunable is in `lib/minutes.ts`.
- The time counts reviews at his own speed over his last 14 study days. The number of new cards stands all day, and "tomorrow" on the end screen says what will come.
- When more than one and a half times his minutes is waiting, the day asks for as many reviews as fit and one new card. "Do all" is one tap away, as in 0014.
- With minutes, the card where he says a phrase comes after 5 to 16 more phrases heard (the most new cards his choice brings in a day), instead of after 15: at 7 cards a day that would be a week or more. The app counts what he has heard, not places in the deck, so a new order never puts it off (this part is for everyone).
- **The question stands on Today for the first three study days**, not in the first run: it blocks nothing, the numbers above it react at once, and on day two he knows what 10 minutes feel like. After that it's in Settings.
- **Nobody from before is changed.** Whoever has an answer, or a number of his own, keeps his number, order and catch-up day. Settings shows "Minutes a day: Off" with the number under it, so he can try minutes and go back. Signing in on a new phone never replaces the amount he learned with.

"10 minutes" is a typical day, not a timer: the first days are shorter, single days longer (up to 15 for an average learner in the simulations). After a month an average learner on 10 minutes gets about 2 new cards a day; "Learn 5 more" or 20 minutes is the way out. The numbers come from 23 simulated learners and a long log of daily use. After some weeks, compare them with "Time a day" in /admin, and change `most` or `REVIEW_SECONDS` if they're off.

## Rejected

- **Relaxed / Steady / Fast (3, 5, 10 new cards).** Three ideas (names, cards, minutes) for one choice, and over its limit there was nothing new at all on two days of five.
- **A plain 5 for everyone.** It breaks its promise just when people have settled in.
- **Suggesting or changing the amount for him.** More to maintain, and the rule already adapts every day.
- **Minutes for people from before.** It would have cut a long-time user to one new card on most days.
