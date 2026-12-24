"""The pronunciation guides (sounds.yaml)."""

import re

from .text import key_of, number_gloss
from .base import ROOT, check_km, check_note, load_list
from .audio import audio, segments

SOUND_KEYS = {"id", "title", "short", "hard", "steps", "trick", "check", "examples", "words", "pairs"}
SOUND_MAX = {"title": 40, "short": 90, "hard": 260}  # characters; every other text SOUND_TEXT
SOUND_TEXT = 200


def load_sounds(E, lex):
    """sounds.yaml: one guide per sound Khmer speakers drop or swap, in Khmer, with pairs to tell apart by ear."""
    out, pair_ids = [], set()
    for g in load_list(E, ROOT / "sounds.yaml"):
        sid = str(g.get("id") or "")
        where = f"sounds.yaml:{sid}"
        if not re.match(r"^[a-z0-9]+(-[a-z0-9]+)*$", sid) or any(o["id"] == sid for o in out):
            E.err(where, "id must be unique kebab-case")
        if bad := set(g) - SOUND_KEYS:
            E.err(where, f"unknown keys {sorted(bad)}")
        if gone := SOUND_KEYS - {"words"} - set(g):
            E.err(where, f"missing {sorted(gone)}")
            continue
        steps = g["steps"] if isinstance(g["steps"], list) else []
        if not 2 <= len(steps) <= 4:
            E.err(where, "wants 2-4 steps")
        for k, text in [(k, g[k]) for k in ("title", "short", "hard", "trick", "check")] + [(f"step {n}", s) for n, s in enumerate(steps, 1)]:
            check_note(E, where, str(text), k)
            check_km(E, where, str(text), k)
            if len(str(text)) > SOUND_MAX.get(k, SOUND_TEXT):
                E.err(where, f"{k}: {len(str(text))} characters (at most {SOUND_MAX.get(k, SOUND_TEXT)})")
            if k in ("title", "short") and "{" in str(text):
                E.err(where, f"{k}: no {{braces}} here (it's shown as plain text)")
        examples = [key_of(str(w)) for w in g["examples"] or []]
        if not 3 <= len(examples) <= 6:
            E.err(where, f"{len(examples)} examples (want 3-6)")
        for w in [*examples, *(tagged := [key_of(str(w)) for w in g.get("words") or []])]:
            if w in ("true", "false"):
                E.err(where, 'YAML reads yes, no, on and off as true or false: put them in quotes, "yes"')
            elif w not in lex:
                E.err(where, f"examples and words come from the lexicon; not in lexicon: {w}")
        pairs = []
        for p in g["pairs"] or []:
            pw = f"{where} pair {p.get('id')}"
            if set(p) - {"id", "a", "b", "ga", "gb", "note"}:
                E.err(pw, "a pair has id, a, b, and ga, gb, note if it needs them")
            if not re.fullmatch(rf"en-snd-{re.escape(sid)}-[1-9][0-9]*", str(p.get("id"))) or p["id"] in pair_ids:
                E.err(pw, f"id must be en-snd-{sid}-<n>, each its own")
            pair_ids.add(p.get("id"))
            sides = []
            for k in "ab":
                w = str(p.get(k) or "")
                gloss = p.get("g" + k) or lex.get(key_of(w), {}).get("gloss") or number_gloss(key_of(w))
                if not w or not gloss:
                    E.err(pw, f"{k}: {w!r} isn't in the lexicon, so it needs its meaning: g{k}")
                sides.append({"km": key_of(w), "r": w, "g": str(gloss)})
            if sides[0]["km"] == sides[1]["km"]:
                E.err(pw, "both words are the same")
            pairs.append({"id": p.get("id"), "a": sides[0], "b": sides[1], "note": p.get("note")})
        out.append({**g, "steps": steps, "examples": examples, "words": tagged, "pairs": pairs})
    return out


def export_sounds(guides, jobs):
    seg = lambda t: segments(str(t).strip(), "f", jobs)  # noqa: E731
    side = lambda w: {**w, "audio": audio("f", w["r"], jobs, slow=False), "audioM": audio("m", w["r"], jobs, slow=False)}  # noqa: E731
    return [{"id": g["id"], "title": g["title"], "short": g["short"], "hard": seg(g["hard"]), "steps": [seg(s) for s in g["steps"]],
             "trick": seg(g["trick"]), "check": seg(g["check"]), "examples": g["examples"],
             "pairs": [{"id": p["id"], "a": side(p["a"]), "b": side(p["b"]), **({"note": str(p["note"])} if p["note"] else {})}
                       for p in g["pairs"]]} for g in guides]
