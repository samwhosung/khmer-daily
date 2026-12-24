#!/usr/bin/env python3
"""Set what single words mean in one phrase of Khmer Daily, keeping what it says about its other words.

    tools/setgloss.py <id> ថ្លៃ=cost ភ្លើង=electricity
    tools/setgloss.py <id> 'ទៅ=go|go on'      (one per occurrence, in order, when a word appears twice)
    tools/setgloss.py <id> ថ្លៃ=              (drop the override)
"""
import re
import sys
import unicodedata
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
norm = lambda s: unicodedata.normalize("NFC", s.replace("​", "").strip())
PLAIN = re.compile(r"^[A-Za-z(][A-Za-z0-9 ()'/.-]*$")


def show(v):
    if isinstance(v, list):
        return "[" + ", ".join(show(x) for x in v) + "]"
    ok = PLAIN.match(v) and v.lower() not in ("yes", "no", "on", "off", "true", "false", "null", "y", "n")
    return v if ok else '"' + v.replace('"', '\\"') + '"'


def main(cid, pairs):
    if cid.startswith("en-"):
        sys.exit(f"English Daily writes a phrase's glosses in one line: tools/setfield.py {cid} gloss 'word = ខ្មែរ; two words = ខ្មែរ'")
    for f in sorted((ROOT / "khmer" / "phrases").glob("*.yaml")):
        text = f.read_text()
        m = re.search(rf"^- id: {re.escape(cid)}\n(?:(?!^- id: ).*\n?)*", text, re.M)
        if not m:
            continue
        block = m.group(0)
        gloss = dict(yaml.safe_load(block)[0].get("gloss") or {})
        for p in pairs:
            w, v = p.split("=", 1)
            w = norm(w)
            if v:
                gloss[w] = v.split("|") if "|" in v else v
            else:
                gloss.pop(w, None)
        line = "  gloss: {" + ", ".join(f"{k}: {show(v)}" for k, v in gloss.items()) + "}\n" if gloss else ""
        if re.search(r"^  gloss: .*\n", block, re.M):
            new = re.sub(r"^  gloss: .*\n", lambda _: line, block, count=1, flags=re.M)
        else:
            body = block.rstrip("\n")
            new = body + "\n" + line + block[len(body) + 1:]
        f.write_text(text[:m.start()] + new + text[m.end():])
        print(f"{f.name}: {cid} {line.strip()}")
        return
    sys.exit(f"id not found: {cid}")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2:])
