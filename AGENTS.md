# For AI tools (and anybody in a hurry)

Khmer Daily teaches everyday spoken Khmer, English Daily teaches English to Khmer speakers. `deck/` holds the phrases as text and a
Python build that turns them into decks; `app/` is a React app that keeps everything on the phone, and a small Hono server. People
use both every day, many without an account: their progress is only on their phone, and a mistake here can't be repaired there.

## Commands

```sh
npm install
npm start                      # both apps, on http://localhost:5173 and http://en.localhost:5173
npm run check                  # phrases, types, unit tests: the same as on GitHub
npm run deck -- --check        # only the phrases
npm test tests/server/sync.test.ts                 # one file of unit tests
npm run e2e -- --project=e2e study.spec.ts         # one file of browser tests (first: npx playwright install chromium webkit)
```

## Five rules that never break

1. **Card ids are forever.** Never change a phrase's `id`, never use one again, never touch the lists of ids that went live. Only a release adds to them.
2. **Events are only added.** What people answered is an append-only log, and every schedule is worked out from it. Database changes only add.
3. **A phone with last month's app must work with today's server,** and a new app with an old deck. New fields are optional.
4. **What somebody learned never goes into a log,** an error report or somebody else's service. No analytics service, no new outside service.
5. **Phrases for adults (`adult: true`) are off until turned on,** and off means nowhere.

## Before you say it's done

- `npm run check` passes. For anything on a screen, also the browser tests that go near it.
- You looked at it: narrow phone, dark mode, big text, and in both apps. English Daily's interface is in Khmer.
- A new rule or a repaired bug has a test that fails without your change.
- Offline still works, and so does a person without an account and without a single answer.
- Say plainly what you did not check, and in the pull request which AI tool you are.

## Code

- Small changes. Match the style around you; no reformatting, no new dependency without asking first.
- Comments say why, in one or two plain sentences. No history, no names.
- A text on a screen goes into `app/src/web/lib/i18n/`, in English and Khmer. If no Khmer speaker has read the Khmer, say so in the pull request.
- Changed how something works? Change `app/ARCHITECTURE.md` with it.
- Changed what is stored or sent? The Privacy page (`app/src/web/lib/i18n/about.ts`) is a promise: change it too, in both languages.

## Phrases

- Read the style guide first: `deck/khmer/STYLE.md` for Khmer Daily, `deck/english/STYLE.md` for English Daily.
- Khmer phrases that no Khmer speaker has read are turned down (`CONTRIBUTING.md`). Never pass off Khmer as checked. A Khmer speaker's wording stays as it is, also when a textbook would say it differently.
- Never copy from other courses, books, apps or decks.
- Never invent facts about medicine, law, prices or emergency numbers. If you can't check it, leave it out and say so.
- Never romanize by hand: the spelling in English letters comes from the lexicon.
- English is plain American English, complete sentences, the everyday word.
- No phrase that shames, threatens or sexualizes anyone; "Limits" in `deck/khmer/STYLE.md` holds for both courses.

## Writing

Documents, comments, commit messages: plain American English, short, true. The learner is "they". A commit message says first what
changes for people, then how. Never who wrote to us, or somebody's private reason for wanting it.

## Where to read on

- `deck/README.md`: a phrase, field by field, and how to add one
- `app/README.md`: how the app works, and where to change what
- `app/ARCHITECTURE.md`: everything in detail, to look things up in
- `decisions/`: why it's like this, and what was tried and left out
- `deck/art/KIT.md`: how to draw
- `CONTRIBUTING.md`: what gets in, and what doesn't
