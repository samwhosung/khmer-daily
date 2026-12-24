# 0025 — The apps are called Say Khmer and Say English, and live at saykhmer.com

date: 2026-12-24
status: accepted

Until today they were Khmer Daily and English Daily, at tabard.gg. That address was left over from another project and says nothing about the apps, and "Khmer Daily" sounds like a newspaper: the About page had to say that it isn't one. "Say Khmer" says what people do here, it's the address too, and the twin follows by itself. It had to be now, before the first post: progress without an account, passkeys and Home Screen icons all belong to an address, and only a handful of people had any. Rejected: a new address with the old names (nobody could guess one from the other), and waiting (each week would cost more people their progress).

- **Say Khmer** is saykhmer.com, **Say English** is en.saykhmer.com, the repository is `say-khmer`. The rest of 0007 stands: the address decides the course.
- **The old address leads to the same page at the new one** (`MOVED_FROM` in `server.env`). A phone with the old app on its Home Screen would go on showing its own copy, so there the old address hands out an `sw.js` that takes itself away and loads the page anew. Nothing on the phone is deleted. It's a 302, so that there's a way back.
- **Backup codes work at the new address, passkeys don't:** a browser ties them to the one they were made for. What somebody learned without an account stays behind at the old one.
- **Names nobody sees stay `khmer-daily`:** the service, its folders and its settings on the server, the database file, the backups, and the database in the browser (`lib/db.ts`). Changing them could only lose something.
