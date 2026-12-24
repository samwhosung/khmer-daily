# 0007 — The two courses are two apps: the domain is Khmer Daily, en. in front of it is English Daily

date: 2026-10-25
status: accepted

Supersedes 0006's app structure. 0006 put both courses in one app: a synced `course` setting, plus a one-tap Khmer link on Today and in the intro. On staging that felt bolted on, and nothing kept the two apart. So:

**The address decides the course.**
- `<domain>` is Khmer Daily, for English speakers learning Khmer, exactly as before.
- `en.<domain>` is English Daily, for Khmer speakers learning English: Khmer interface, English cards.
- Neither app has a switch or a setting for the course. Each has its own name, icon, home-screen install, service worker and local data, because browsers keep separate storage per address.
- The same server and build serve both. It picks the deck, the page title, the language and the web-app manifest from the request's host (`courseForHost`).

Why: the two audiences never share a phone. A driver in Phnom Penh shouldn't open something called Khmer Daily that greets them in romanized Khmer, and a learner of Khmer shouldn't find a Khmer-language button on their home screen. Separate apps make the English course feel made for its people, and leave the live app untouched for existing learners.

**Getting people to the right app.**
- ~~A phone set to Khmer that opens Khmer Daily with no progress and no account is sent to English Daily. `?stay` turns that off for the device.~~ Changed on 2026-12-23: nobody is sent to the other app any more. A learner who shows a Khmer friend the app and asks "is this right?" sent them away from the Khmer. Instead the first screen has one quiet line in the other app's language with a link to it.
- The bottom of each app's Settings has one quiet link to the other, for sharing.

**Still from 0006:**
- `en-` ids, so one account's events never collide.
- The note fields keep their language, and screens read notes through `face()`.
- The content spec, build and voices, and the interface-text layer.

With an account, both apps sync the same event log. Each shows only its own course's cards, and streaks and stats count only its own course. Passkeys are bound to the domain, which also covers `en.`, but each app signs in separately: its session cookie belongs to its own address.

**Admin by link.** `ADMIN_TOKEN` in the server env. Opening `/api/admin-link/<token>` sets a year-long, httpOnly `kd_admin` cookie (an HMAC of the token, never the token itself) and redirects to `/admin`. Changing the token signs every browser out. `ADMIN_USER_IDS` keeps working alongside it. `deploy/admin-link.sh` prints the link. It sits under `/api/` because once the app has been opened in a browser, its service worker answers every other page address itself and the server never sees the request (the first version, `/a/<token>`, failed that way).
