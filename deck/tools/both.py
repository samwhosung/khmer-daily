#!/usr/bin/env python3
"""What a man and a woman get from each phrase or conversation of Khmer Daily, side by side.

    tools/both.py khmer/phrases/08-love.yaml [start] [count]     # start and count in notes
    tools/both.py khmer/conversations/bar.yaml
    tools/both.py <id> <id> …                              # single notes, wherever they are

Prints his version, and under it (♀) only what is different for her. "♀ ?" = it mentions a "she" or
"girlfriend" and nobody has said yet what a woman gets (khmer/STYLE.md "For women").
"""
import copy
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from builder.base import CONTENT, DIALOGUES, Errors, load_yaml  # noqa: E402
from builder.learner import SHE_RE, for_learner, gendered_text, has_alt  # noqa: E402
from builder.words import khmer_of, load_lexicon, roman_of, tokenize  # noqa: E402

LEX = load_lexicon(Errors())


def rows(it):
    if it is None:
        return {"": "(not in this deck)"}
    km = lambda s: f"{khmer_of(tokenize(str(s)))} = {roman_of(tokenize(str(s)), LEX)}"  # noqa: E731
    out = {}
    if it.get("lines"):
        out["title"], out["ctx"] = it.get("title"), it.get("ctx")
        for i, ln in enumerate(it["lines"], 1):
            out[f"line {i}"] = f"{ln.get('who')} ({ln.get('spk')}): {km(ln.get('km'))} = {ln.get('en')}" + (f"  [cue: {ln['cue']}]" if ln.get("cue") else "")
    else:
        out["phrase"] = f"{it.get('dir')} {it.get('spk') or ''} {km(it.get('km'))} = {it.get('en')}"
        out["ctx"] = it.get("ctx")
        for k in ("cue", "scene", "also", "answers", "chunks"):
            out[k] = it.get(k)
        if it.get("reply"):
            r, _, en = str(it["reply"]).partition("|")
            out["reply" + (" (theirs)" if it.get("reply_by") else "")] = f"{km(r.strip())} ={en}"
    out["note"], out["topic"] = it.get("note"), it.get("topic")
    return {k: v for k, v in out.items() if v not in (None, "")}


def show(where, src):
    his = for_learner(Errors("man"), where, copy.deepcopy(src), "man")
    E = Errors("woman")
    hers = for_learner(E, where, copy.deepcopy(src), "woman")
    print(f"\n# {src.get('id')}  band {src.get('band')}" + (f"  woman: {src['woman']}" if isinstance(src.get("woman"), str) else ""))
    a, b = rows(his), rows(hers)
    for k, v in a.items():
        print(f"  {k}: {v}")
    if src.get("woman") is None and not has_alt(src) and SHE_RE.search(" ".join(gendered_text(src))):
        print("  ♀ ?")
    for k in dict.fromkeys([*a, *b]):
        if a.get(k) != b.get(k):
            print(f"  ♀ {k}: {b.get(k, '(none)')}")
    for e in E.errors:
        print("  !!", e)


args = sys.argv[1:]
if not args or args[0] in ("-h", "--help"):
    sys.exit(__doc__)
if args[0].endswith(".yaml"):
    data = load_yaml(Path(args[0]).read_text()) or []
    start = int(args[1]) if len(args) > 1 else 0
    for it in data[start:start + (int(args[2]) if len(args) > 2 else 9999)]:
        show(args[0], it)
else:
    want = set(args)
    for f in [*sorted(CONTENT.glob("*.yaml")), *sorted(DIALOGUES.glob("*.yaml"))]:
        for it in load_yaml(f.read_text()) or []:
            if it.get("id") in want:
                show(f.name, it)
