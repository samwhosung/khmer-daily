# 0005 — Build admin + private stats, then levels, then an English course; stats are anonymous by construction

date: 2026-10-25
status: accepted

Four things were due: an admin page, private usage numbers, a level to start from, and an English course for Khmer speakers. The open questions were settled on engineering grounds:

- **Order:** admin + stats first (smallest, and it shows how everything after lands), then set-your-level, then the English course.
- **English course audience:** Khmer people who live or work around foreigners (drivers, guesthouse, restaurant, massage and bar staff, partners and families). It mirrors the existing scenes, and the app is built so more courses can be added.
- **Level:** pick a level on first open, then a short listening check of what gets skipped. Missed cards come back first.

**Privacy design for stats.** Most learners have no account, so the only way to see them is to ask their devices. Each device sends one report per finished study day:
- totals, plus per-card answers and fails
- no device id, account, time of day or cookie

The server folds each report into per-day counters and per-card monthly tallies inside the request and never stores the report. Nothing can link two days from the same phone. There's no access log, and rate-limit counters stay in memory. Sharing is on by default with a plain explanation and an off switch in Settings → Privacy. While it's off, days are marked covered without sending, so turning it back on never sends the past. Details are in app/ARCHITECTURE.md "Anonymous usage stats".

**Admin** is gated by `ADMIN_USER_IDS` on the server (since 0007 also by a link), and admin routes answer 404 to everyone else. It's a lazy chunk learners never download. Its flags inbox replaces `deploy/flags.sh --clear`.

**Event kinds are open-ended on the server** from now on, so later features can add kinds (for example for levels) without a rollback ever breaking sync.

**Level, as built (same day):** the level is a synced setting (`settings.levels[course]`), not a `skip` event as first sketched. Skipping is computed on each device from the deck's `levels` cutoffs and never written down, so changing the level is free to undo, the event log doesn't grow by hundreds of events, and a note with any progress is never hidden. The quick check only writes ordinary `prioritize` events. Cutoffs follow the build's own order: after the starter set, and at the ends of bands 2 and 3.

**Added 2026-12-23, for the launch to strangers:** daily reports only come from phones that open the app again, so someone who leaves on the first day was invisible. Three more things are counted, under the same rules (folded into totals on arrival, no cookie or id, off with the same switch): firsts by starting week (opened, first answer, came back after a day, a week, a month), the pace with the daily report, and problems on the phone (an answer that wasn't saved among them). The trade: a first says which week a browser started, so /admin hides groups of fewer than five. The privacy note in Settings lists all of it. Left out on purpose, to keep it small: tags in posted links, a list of the parts of the app used, answers to feedback inside the app. Details are in app/ARCHITECTURE.md "Anonymous usage stats".
