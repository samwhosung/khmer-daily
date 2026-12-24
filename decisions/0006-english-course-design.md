# 0006 — The English course is a second deck in the same app, with a Khmer interface

date: 2026-10-25
status: superseded by 0007

Decision 0005 settled that Khmer Daily gets an English course for Khmer speakers who work or live around foreigners. This record settles how it's built.

**One app, two courses.**
- `settings.course` is `'km'` (Khmer for English speakers; the default, and what everyone has today) or `'en'`. It syncs like any other setting.
- Each course has its own deck file: `deck.json` stays exactly where it was, so installed copies of the app keep working, and the English course is `deck-en.json`. IndexedDB keeps one offline copy per course.
- Switching course swaps the deck and never touches anyone's history.
- The interface language follows the course: the English course's interface is Khmer.

**Ids can't collide.** Every English-course id starts with `en-` (dialogues `en-dlg-`), so both courses share one event log, one sync and one set of streaks without ever sharing a card id. The English course has its own shipped-id ledger (`deck/english/ids/shipped.txt`).

**Same note shape, fields keep their language.**
- `en` is always English and `km` always Khmer.
- `r` is the phrase as the learner reads it: romanized Khmer in the Khmer course, the English itself in the English course.
- Screens ask `face(course, note)` for the target, its meaning and, for Khmer, the script.
- The alternative was swapping fields per course (putting Khmer in `en`). It was rejected because every later reader would trip on it.

**Content.**
- Spec: `deck/english/STYLE.md`. Build: `deck/build_en.py`, which reuses the Khmer build's audio cache and ledger helpers.
- English TTS uses Edge voices Ava (f) and Andrew (m). American English, as in 0002.
- No Khmer-script pronunciation spelling of the English. The written English is the "spelling", and the audio is the truth.
- The first version is about 350 phrases and about 20 dialogues across the job scenes (drivers, guesthouses, restaurants, massage, bars, shops), small talk, partner and family, phone, time and help. It's written by AI, like the Khmer course was, and needs a native speaker's review. Flags from learners feed that review, as they do in the Khmer course.

**Interface text** lives in `app/src/web/lib/i18n/`, one file per area, with both languages side by side and the Khmer typed against the English. The terms are in `GLOSSARY.md`. The admin page and the price drill stay English-only: the drill is Khmer-course content.
