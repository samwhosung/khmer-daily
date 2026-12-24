#!/usr/bin/env python3
"""Build the Khmer Daily deck.

    python3 build.py             # check, make the missing sounds, write the decks to app/content/
    python3 build.py --no-sound  # the same without making a sound: to look at it, never to ship
    python3 build.py --check     # only check: no sounds, no decks
    python3 build.py --release   # nothing is built: the new cards of all three decks go on the lists of what's live

`npm run deck` (scripts/deck.mjs) runs this together with the drawings and English Daily, in the order they need. The work is done in
builder/: khmer.py has the steps in order, every other file is one of them.

Sources:
    khmer/lexicon.tsv           Khmer word -> romanization -> short gloss (one spelling per word)
    khmer/homographs.txt        words that spelling writes the same though they sound different
    khmer/phrases/*.yaml        the cards (see khmer/STYLE.md)
    khmer/conversations/*.yaml  mini-dialogues: listen-only notes, one audio clip per line (see khmer/STYLE.md)
    builder/prices.py           the price listening drill: spoken prices made from the DRILL_* rules there (see khmer/STYLE.md)
    khmer/sounds.yaml           the pronunciation coach: one guide per hard sound, with minimal pairs (see khmer/STYLE.md)
    questions.yaml              what we ask the Khmer speakers who check phrases (builder/questions.py)
    ways.yaml                   other ways to say a phrase, for them to choose from when ours isn't right
    situations.tsv              the context lines (`ctx`) in Khmer, for them
Outputs:
    app/content/deck.json (a man's), deck-woman.json, questions.json, and in app/content/audio/ the sounds they play
    audio/             every sound ever made, by what it says (a cache: nothing here is made twice)
    out/               reports to read: the study order, the warnings, what each card shows
"""

import argparse
import sys

from builder.khmer import build
from builder.ledger import release


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="only check: no sounds, no decks")
    ap.add_argument("--no-sound", action="store_true", help="write the decks without making missing sounds: to look at it, never to ship")
    ap.add_argument("--release", action="store_true", help="list the new cards of the built decks, all three, as live (with --check: only say which)")
    args = ap.parse_args()
    if args.release:
        sys.exit(not release(args.check))
    build(args)
