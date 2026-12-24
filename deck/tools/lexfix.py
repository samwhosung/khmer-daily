#!/usr/bin/env python3
"""Change a word in the lexicon. An English word: English Daily's lexicon.

    tools/lexfix.py ខ្លះ roman=klah
    tools/lexfix.py ម្រេច gloss=pepper
    tools/lexfix.py ខ្មាស់ km=ខ្មាស          (rename the key; content files must match)
    tools/lexfix.py ខ្មាស់ delete
    tools/lexfix.py "take off" gloss=ដោះ      (English Daily: en=, gloss=, delete)
"""
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
norm = lambda s: unicodedata.normalize("NFC", s.replace("​", "").strip())

if len(sys.argv) < 3:
    sys.exit(__doc__)
word, changes = norm(sys.argv[1]), sys.argv[2:]
english = word.isascii()
home, columns = (ROOT / "english", {"en": 0, "gloss": 1}) if english else (ROOT / "khmer", {"km": 0, "roman": 1, "gloss": 2})
path, out, hits = home / "lexicon.tsv", [], 0
for line in path.read_text().splitlines():
    parts = line.split("\t")
    if not line.startswith("#") and len(parts) >= len(columns) and norm(parts[0]) == word:
        hits += 1
        if "delete" in changes:
            continue
        for c in changes:
            k, v = c.split("=", 1)
            parts[columns[k]] = v
        line = "\t".join(parts)
    out.append(line)
if hits:
    path.write_text("\n".join(out) + "\n")
    print(f"{path.name}: {word} {' '.join(changes)}")
else:
    print(f"NOT FOUND: {word}", file=sys.stderr)
    sys.exit(1)
