# 0014 — Meet a phrase before it's asked, and forgive a missed day

date: 2026-12-22
status: accepted

The December audit found two places where the app worked against the learner.

**New phrases were asked before they were taught.** The first card of a phrase played it and asked "What does it mean?". Nobody can know, so he had to flip it and rate something he had never met.

- A phrase he has never answered now shows its answer side first ("New", listen, say it, Next). Nothing is rated or logged. The question comes about three cards later.
- A learning card he just answered doesn't come straight back. If only such cards are left, the session ends and says how many come back in a few minutes. (Since 2026-12-24 that is the real end, "Session complete", with the way to check them now in small under it: it used to say "Almost done", four times out of four for one tester, who never felt finished.)
- "N left" and Today count answers still to give, not cards, so every Got it takes one off and both screens agree. (Changed 2026-12-24: seven of eight testers stumbled over it. Every screen counts phrases now, Today's promise is what the end reports, and the session has a bar without a number: `app/src/web/lib/work.ts`, ARCHITECTURE "One way of counting".)

**A few days off punished him.** A few days off meant up to 200 reviews on top of 15 new phrases, and the streak was gone.

- After a break, the day has a goal (about as much as a usual day), no new phrases, and starts with the cards that lose most by waiting. "Do all" is one tap away.
- One missed day in any seven doesn't end a run. The number counts days studied, never the day off.
- Practice cards (0009) start after three study days, so the first days are only phrases.

All of it is worked out from the answer log, so devices agree, nothing new is stored and an older version of the app reads the same log.

## Not done

- The first look isn't an event: logging it would make a new kind of answer that means nothing to the schedule. After a reload, or the next day if he closed the app before the question, it shows once more; the phone remembers that, and then the head says "Seen once" instead of "New phrase" (2026-12-24).
- The daily number of new phrases never changes by itself. He chose it. (Still so for people with a number; with minutes a day, 0019, the reviews decide it.)
