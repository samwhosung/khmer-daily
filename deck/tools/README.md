# Small tools for the phrase files

Everything here can be done by hand in a text editor too. Run them in `deck/`, with the Python that `npm start` or
`npm run deck` has set up there (`.venv/bin/python tools/…`); without anything
behind it, each one says how it's used.

| | |
|---|---|
| `show.py khmer/phrases/03-food.yaml` | a file at a glance, one line per phrase |
| `both.py <file or ids>` | what a man and a woman get from it, side by side |
| `setfield.py <id> <field> <value>` | sets one field of one phrase |
| `setgloss.py <id> word=meaning` | sets what a word means in one phrase |
| `lexfix.py <word> roman=…` | changes a word in the lexicon (also `gloss=`, `km=`, `delete`) |

To see a drawing: `node art/sheet.mjs out.png <id>` (`art/KIT.md`).
