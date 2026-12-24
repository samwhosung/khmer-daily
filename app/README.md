# How the app works, and where to change what

One React app and one small server for both courses: Khmer Daily (Khmer for English speakers) and English Daily (English
for Khmer speakers). Studying never waits for the network.

```
deck/  ──build──▶  app/content/  ──▶  server  ──▶  phone
phrases, words,    the decks,         hands out     keeps the deck, the sounds and every answer,
drawings           drawings, sounds   files, keeps  works out what comes next, and sends its
                                      accounts      answers up if there is an account
```

- **The phone:** React and Vite, an installable web app (`src/web`): screens in `routes/`, their parts in `components/`, everything that isn't a screen in `lib/`.
- **The server:** Hono on Node with its built-in SQLite (`src/server`). What both sides need: `src/shared`.
- **Two apps by address:** in front of the domain `en.` is English Daily, without it Khmer Daily. Same build, same server; there's no setting for it ([why](../decisions/0007-two-apps-by-address.md)).

## Someone taps "Got it"

1. The answer becomes an *event*: which card, which button, when. It goes into the phone's database (IndexedDB) before the screen changes (`lib/events.ts`).
2. When the card comes back is worked out from all its events, oldest first, with the FSRS algorithm (`lib/scheduler.ts`). The result isn't stored anywhere: it can always be worked out again, and two phones with the same events get the same dates.
3. `lib/studySession.ts` picks the next card. Undo takes the event back.
4. With an account, new events go to the server after a pause of a few seconds (`lib/sync.ts`). It numbers them, and other phones ask for everything after the last number they know.

**What the server knows:** phrases, and for people with an account a name, their passkeys, their answers and settings. Without an account it gets only anonymous counts, also of what broke on a phone (one switch in Settings turns them off), and what people send on purpose: a flag, a message, a checked phrase.
**What it doesn't:** who somebody is, an email address or a phone number, and what a person without an account has learned.

## Five rules that never break

1. **Card ids are forever.** People's progress hangs on them. A phrase can be rewritten; its id never changes and is never used again.
2. **Events are only added.** No change to the code may need an old event to look different. The same goes for the server's tables: columns are added, never renamed or removed.
3. **A phone with last month's app works with today's server,** and today's app with last month's deck. New fields are optional.
4. **What somebody learned never goes into a log,** an error report or somebody else's service.
5. **Phrases for adults are off until turned on,** and off means nowhere: no list, no search, no count.

## You want to change …

| | Look here |
|---|---|
| a phrase, its spelling, a drawing | [deck/README.md](../deck/README.md), not in this folder |
| a text on a screen | `src/web/lib/i18n/`, English and Khmer side by side; Khmer words for our terms in `GLOSSARY.md` there |
| Today | `src/web/routes/Today.tsx`, `src/web/components/today/` |
| a card, its front or its back | `src/web/components/study/CardFaces.tsx`, `PracticeFaces.tsx` there, `src/web/components/NoteBack.tsx` |
| when a card comes back, how many a day | `src/web/lib/scheduler.ts`, `minutes.ts`, `day.ts` |
| which card comes next in a session | `src/web/lib/studySession.ts` |
| the order of the phrases for someone's topics | `src/web/lib/plan.ts` (the deck's own order: `deck/builder/order.py`) |
| the phrasebook and its search | `src/web/components/phrases/`, `src/web/lib/search.ts` |
| a game | `src/web/lib/play/`, `src/web/routes/play/` |
| colors, sizes, dark mode | `src/web/styles/app.css` |
| what the server answers | `src/server/routes/`, its types in `src/shared/api.ts`, its tables in `src/server/db.ts` |
| accounts and backup codes | `src/web/lib/auth.ts`, `src/server/routes/auth.ts` |
| the admin page | `src/web/components/admin/`, `src/server/overview.ts` |
| checking phrases, recording | `src/web/components/help/` and `record/`, `src/server/routes/checks.ts` and `record.ts` |
| the web pages for every theme | `deck/publish/pages.py`, `src/server/pages.ts` |

Everything in detail: [ARCHITECTURE.md](ARCHITECTURE.md), to look things up in. Why it is like that: [decisions/](../decisions/).
A copy on a server: [docs/self-hosting.md](../docs/self-hosting.md).

## Working on it

All commands run in the folder above this one. `npm start` runs both apps. The first time it sets up Python in `deck/.venv` and
builds the phrases, which takes a minute or two; after that, what you edit shows up by itself.

- **Sounds** aren't in the repository. `npm start` gets each one from the public site when it's first played. A phrase you just wrote has none there yet. To hear it, let your computer make it: `deck/.venv/bin/python -m pip install -r deck/requirements-sound.txt`, once.
- **Passkeys** only work at exactly `http://localhost:5173`. Chrome's developer tools have a WebAuthn panel that plays the fingerprint reader. Accounts can't be tried from a phone against your computer: use a deployed copy for that.
- **Your test data** is in `app/data/`. Delete that folder to start again.
- **The admin page:** `ADMIN_TOKEN=any-32-letters-or-digits-or-more npm start`, then open `/api/admin-link/` with that word behind it, once.
- **Another port:** `WEB_PORT=5183 PORT=8797 npm start`.

```sh
npm run check                                  # phrases, types, unit tests: the same as on GitHub
npm test tests/server/sync.test.ts             # one file of unit tests; -- -t "name" for one test
npx playwright install chromium webkit         # once, for the next two
npm run e2e                                    # builds the app and tries it in a browser
npm run e2e -- --project=e2e study.spec.ts     # one file of them; E2E_SKIP_BUILD=1 in front takes the last build
```

The browser tests run the built app with a throwaway database on port 8787: stop `npm start` first, or choose another port
with `E2E_PORT=8801`. The `perf` ones come last, alone, and play a slow phone. On GitHub the browser tests are started by hand (Actions, Browser tests).
