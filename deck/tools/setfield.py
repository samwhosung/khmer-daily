#!/usr/bin/env python3
"""Set one field of one phrase, keeping the rest of the file as it is. Works for both courses.

    tools/setfield.py <id> <field> <value>      e.g. tools/setfield.py dont band 2
    tools/setfield.py en-hello gloss "Hello = សួស្តី"
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if len(sys.argv) != 4:
    sys.exit(__doc__)
cid, field, value = sys.argv[1:]
for f in sorted((ROOT / "english" / "phrases" if cid.startswith("en-") else ROOT / "khmer" / "phrases").glob("*.yaml")):
    text = f.read_text()
    m = re.search(rf"^- id: {re.escape(cid)}\n(?:(?!^- id: ).*\n?)*", text, re.M)
    if not m:
        continue
    block = m.group(0)
    pattern = rf"^  {re.escape(field)}: .*(?:\n+(?=    )    .*)*"
    if re.search(pattern, block, re.M):
        new = re.sub(pattern, lambda _: f"  {field}: {value}", block, count=1, flags=re.M)
    else:
        new = block.rstrip("\n") + f"\n  {field}: {value}\n" + ("\n" if block.endswith("\n\n") else "")
    f.write_text(text[:m.start()] + new + text[m.end():])
    print(f"{f.name}: {cid}.{field} = {value}")
    sys.exit(0)
sys.exit(f"id not found: {cid}")
