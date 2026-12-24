# 0008 — Each app keeps its own settings; the server picks the row by the request's address

date: 2026-10-25
status: accepted

Amends 0007, which kept one settings object per account for both apps. A review found that any settings change in English Daily replaced all of Khmer Daily's settings on every synced device, not just its level: new cards per day, theme, retention and the day start (which reschedules reviews). Anyone who uses both apps signed in would hit it the first time.

**The address decides, on the server too.**
- `POST /api/sync` reads the course from the request's `Origin` (already vetted by the CSRF guard) with `courseForHost`, the same rule that serves the page.
- Khmer Daily keeps the original `settings` table. Other apps get a row in `course_settings (user_id, course, …)` (migration 4, additive).
- No client change: copies of English Daily already installed are separated the moment the server updates.

Why the server, not a `course` field from the client: it covers old clients, it can't be forgotten in a future app, and a `--rollback` to an older server still reads Khmer Daily's settings where they always were (English Daily can't sync on an older server anyway).

The event log stays shared, as in 0007: each app only replays and counts its own course's cards.

**Added 2026-12-22: joining an account keeps the account's settings.** Last write wins between devices that are already on the account. A phone that joins later is different: its settings are newer but mostly untouched defaults, and they used to replace what he had chosen. Now the account's settings win when a device joins, except for what he changes on it after joining. The device's go up only if the account has none yet. Progress still merges both ways, as always.

**Added 2026-12-23: defaults nobody chose don't count as the account's.** Since the adult switch (0013), every Khmer Daily device sends its settings up once by itself, so an account made on a device he had barely used held a full set of defaults and wiped what he had set up on his phone. Such a row has `updatedAt` 0 (or 1): it now counts as none. For the switch itself nothing may disappear for whoever learned with it on: the account's "on" always holds, its "off" only if someone has studied there and changed settings.
