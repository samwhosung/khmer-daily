# 0017 — Topics: pick what you need Khmer for, and it comes sooner

date: 2026-12-23
status: accepted

26 of the first 100 phrases were love, bars and massage, and "the rent is due" was number 1,960: wrong for most people who live here. At a few new phrases a day, the order is the app.

- Every phrase is **for everyone** or belongs to one **topic**: love, dating and in-laws, host family and village, teaching, work, one's own business, renting a home, traveling, kids, one's own Khmer family (for those who grew up elsewhere), bars and nights out, massage (`deck/khmer/topics.yaml`). English Daily has its own by job and situation (`deck/english/topics.yaml`).
- The first run asks what fits your life. After the first four, which are everyone's, new phrases take turns: one of everyone's, one of your topics', each topic in its turn. The topics you didn't pick come last. Nothing is hidden: search finds everything, and the phrasebook keeps the other topics' themes and sets behind one row, "More topics".
  - The same in both apps since 2026-12-24. Khmer Daily began with 12 for everyone and then one in three: a teacher was told "those phrases come sooner" and met the first school phrase on day 4. What nobody can do without (thanks, sorry, no thanks, how much, where's the bathroom, I don't understand) stands early enough in the course's first phrases to be met by the end of day 3 at 10 minutes a day, whatever was picked (`tests/web/firstDays.test.ts` plays it with the real decks).
  - What someone has met takes nobody's turn: a topic picked later comes every other phrase from then on, not twenty in a row. So the order follows from the answers up to the start of the day (`lib/soFar.ts`), never from today's.
  - Lining up phrases ("Learn 10 of these next") doesn't push the basics out: every third new phrase is still the next one of the normal order, and up to two places a day stay for saying what was heard long enough ago.
  - A topic may start with phrases for everyone it needs early (`first:`). Conversations are spread over what's still to come, never two within 6 phrases.
  - A starting level leaves out what its bands teach (`levelSkips`), wherever the phrase stood. Whoever picks one without ever having been asked for topics gets the order of someone without a topic. A useful band 2 line in the first weeks ("Can you speak slowly?") stays for someone who knows the basics.
- What's for everyone may not depend on a topic, so any mix works. The build checks it.
- The app works out the order (`lib/plan.ts`) by moving the notes of the deck, where the deck is read. Everything else (queue, levels, practice, phrasebook) follows without knowing about topics.
- What the app brings up unasked stays with his topics too: new practice cards ("your girlfriend comes out dressed up…") and Comebacks never use a line of a topic he didn't pick, also when he learned the phrase before he picked.
- **People from before topics** (no `settings.topics`): the new deck puts everyone's basics first and love, bars and massage far back, although those are what they had been learning. So until they pick, they're planned for as if they had picked the topics they were already in: more than ten of its phrases answered before `DAY_MOVE_FROM` (`lib/day.ts`: 2 January 2027, 7 am in Cambodia, some days after the release). A fixed moment, so it's the same on all devices and never flips after it. Ten or fewer say nothing: the version before gave everybody the same phrases first, and 10 of its first 60 were about love. In English Daily more than three are enough: there everybody had a few of every job, and keeps that mix. With no such topic the deck keeps its own order. Their started cards keep place and schedule. One card on Today says what's new, with those topics ticked. Skipping the question in the first run is an answer (`[]`), so it's never mistaken for someone from before.

## Rejected

- **A deck per profile** (teacher, retiree…). People are several of these at once.
- **Hiding the rest.** A phrase someone looks for has to be there. Only the 18+ switch hides (0013).
- **A switch for "dating & bars" only.** It would fix the embarrassment and not bring a teacher's phrases any sooner.
