#!/usr/bin/env python3
"""A file of phrases at a glance, one line each: band, direction, id, the phrase, what it means, who says it.

    tools/show.py khmer/phrases/03-food.yaml [start] [count]
    tools/show.py english/phrases/01-basics.yaml
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from builder.base import Errors, load_yaml  # noqa: E402
from builder.words import khmer_of, load_lexicon, roman_of, tokenize  # noqa: E402

if len(sys.argv) < 2 or sys.argv[1] in ("-h", "--help"):
    sys.exit(__doc__)
lex = load_lexicon(Errors())
start = int(sys.argv[2]) if len(sys.argv) > 2 else 0
count = int(sys.argv[3]) if len(sys.argv) > 3 else 9999
for it in (load_yaml(Path(sys.argv[1]).read_text()) or [])[start:start + count]:
    if it["id"].startswith("en-"):
        phrase = f"{it['en']} | {it['km']}"
    else:
        toks = tokenize(it["km"])
        phrase = f"{khmer_of(toks)} | {roman_of(toks, lex)} | {it['en']}"
    answer = f"  ↩ {it['reply']}" if it.get("reply") else ""
    note = f"  ✎ {it['note']}" if it.get("note") else ""
    print(f"{it['band']} {it['dir']:2} {it['id']:26} {phrase} | {it['ctx']}{answer}{note}")
