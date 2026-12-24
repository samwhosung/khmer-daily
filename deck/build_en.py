#!/usr/bin/env python3
"""Build the English course (English for Khmer speakers).

    python3 build_en.py             # check, make the missing sounds, write the deck to app/content/
    python3 build_en.py --no-sound  # the same without making a sound: to look at it, never to ship
    python3 build_en.py --check     # only check: no sounds, no deck

`npm run deck` (scripts/deck.mjs) runs this after Khmer Daily and the drawings: it borrows some of the drawings. The work is
done in builder/english/: course.py has the steps in order, every other file is one of them.

Sources (see english/STYLE.md):
    english/phrases/*.yaml        the cards: English to learn, its Khmer meaning
    english/conversations/*.yaml  mini-dialogues, one audio clip per line
    english/lexicon.tsv           what each word means
    english/starter.txt, families.yaml, topics.yaml, groups.yaml, packs.yaml, patterns.yaml, sounds.yaml
    english/art/*.mjs             drawings of its own (most are borrowed from Khmer Daily: art: on a card)
    builder/english/numbers.py    the listening drill: prices, clock times, phone numbers, from the DRILL_* rules there
Outputs:
    app/content/deck-en.json, app/content/art-en.json, audio in the shared cache (audio/) hardlinked into
    app/content/audio/, out/order-en.tsv (the study order), out/words-en.tsv (every phrase word by word)

Every id starts with en-, so the two courses never share a card id in a learner's event log.
The exported notes keep the fields' languages: `en` is English, `km` is Khmer. `r` (what the
app shows as the phrase being learned) is the English here, as it's the romanization there.
"""

import argparse

from builder.english.course import run


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="only check: no sounds, no deck")
    ap.add_argument("--no-sound", action="store_true", help="write the deck without making missing sounds: to look at it, never to ship")
    run(ap.parse_args())
