# 0023: The phrases as files for everybody

date: 2026-12-23
status: accepted

There is hardly any free, reusable collection of everyday spoken Khmer with meaning and context, and even less on paper for Khmer adults learning English. Teachers want to print it, others want a table or something a program can read. The app's own `deck.json` is none of that: it has to stay free to change.

- **Eleven files, made by one command** (`deck/publish/export.py`): for each course three tables, one JSON and one phrasebook to print, plus the drawings. The columns are described in `docs/using-the-phrases.md`. A new column can come at any time; renaming or removing one raises `format`.
- **The site hands them out** (`/files/<name>`), made by the same build as the decks (`npm run deck -- --sounds`) and uploaded with them. So the book has a corrected phrase on the same day as the app, and nobody has to think of it. The names never change: teachers keep these addresses. `made.json` beside them says which decks they come from, and a release stops when it isn't these.
- **The books need Chromium**, the browser of the app's tests. Without it the build goes on and makes none of the eleven files; it says so in one sentence. No files are better than old ones.
- **His and hers are two rows.** A phrase that differs for a woman in any way (words, who says it, note, answer) appears twice with the same `id`, `for: men` and `for: women`. Extra columns for hers were tried: too wide, and they still lost something.
- **Nothing marked adult is in any file, and there is no switch for it.** These files end up in schools. Whoever wants those lines finds them in the repository, marked.
- **No sounds.** We have no license to pass on for the computer voices, and people who recorded theirs agreed to an app, not to a download that can't be called back.
- **`checked` is a plain number** from `deck/checked.tsv`: how many Khmer speakers called exactly this text right. A corrected text starts again at nothing.
- **The phrasebook** shows a drawing for every heading and conversation, not for every phrase: with all of them it was 17 MB. Each theme starts on its own page, so a teacher can print one. His and hers stand together there when the words are the same, with a mark for whoever only hears them; a conversation whose roles are swapped appears twice.

And a normal web page for every theme (`/khmer/<theme>`, `/english/<theme>`): the app draws its lists with JavaScript, so a search engine sees nothing, nobody can print one theme, and a link can't answer a question.

- **Plain HTML made with the content** (`deck/publish/pages.py`), not by the app or the server: one more look at the same rows as the files. A deploy makes them again each time, so nobody has to think of them.
- **The address is the theme's key.** A theme can be renamed; its key never changes. A phrase has its place on the page (`/khmer/food#less-sugar`).
- **Drawings are in the page itself**: they follow dark mode, and one request is quicker than three hundred. The longest page is 880 KB, 140 packed.
- **His and hers stand under each other** where they differ, on the screen. Printed, only the version of the voice you picked is there (since 2026-12-24): a teacher got 52 phrases twice. Without a script, both.
- **One part can be printed alone.** Each heading has its own Print, and an address that leads to a part (`/khmer/kids#part-with-the-nanny`) prints only that part, by style sheet alone. No file per part: that would be hundreds.
- **No page per phrase**: thousands of nearly empty pages help nobody. The phrase in the app is one tap away.

## Rejected

- **Releases on GitHub**: somebody has to make one every month, and until then a mistake stays in the printed book long after it's gone from the phones.
- **An API, a copy on Hugging Face or Kaggle, a package on npm or PyPI**: each is one more home to keep in step. Others may copy; the license allows it.
- **Files made by GitHub's own machines on a schedule**: they can't see whether the site has the same phrases, and nobody notices when they break.
- **Tatoeba**: its rules don't allow sentences written by AI.
- **An Anki deck for now**: without sounds it's no use for a course about listening.
