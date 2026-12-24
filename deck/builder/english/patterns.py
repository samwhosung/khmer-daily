"""Mix it up (patterns.yaml)."""

import hashlib
import re

from .text import words_of
from .base import ROOT, check_en, check_km, check_note, load_list, norm_en
from .words import Glosses, chips_of, export_chips
from .audio import audio, segments

PATTERN_ID = "en-mx-"  # sentence ids: en-mx-<pattern>-<hash of the English>, so editing one leaves the others alone
PATTERN_KEYS = {"id", "en", "km", "like", "tip", "gloss", "say"}
PATTERN_MIN = 8


def load_patterns(E, items, by_id, lex):
    """patterns.yaml: a frame ("Do you have _?") and whole sentences made with it, each with its Khmer. Nothing is
    put together by machine: English needs the right a, an or the, and Khmer another order. The words in the
    sentences have to be words some phrase teaches."""
    out, seen = [], {}
    # The app brings a sentence once every chip in it has come up in a phrase, so it's chips that count, not words.
    taught, phrases = {c["km"] for it in items for c in it["chips"]}, {norm_en(it["en"]): it["id"] for it in items}
    for i, p in enumerate(load_list(E, ROOT / "patterns.yaml")):
        where = f"patterns.yaml#{i + 1}:{p.get('id')}"
        if set(p) - PATTERN_KEYS:
            E.err(where, f"unknown keys {sorted(set(p) - PATTERN_KEYS)}")
        if not re.match(r"^[a-z0-9-]+$", str(p.get("id"))) or any(o["id"] == p["id"] for o in out):
            E.err(where, "id must be unique kebab-case")
        frame, km = str(p.get("en") or ""), str(p.get("km") or "")
        if frame.count("_") != 1 or km.count("_") != 1:
            E.err(where, "en and km need exactly one _ (the slot)")
            continue
        check_km(E, where, km)
        if p.get("like") not in by_id:
            E.err(where, f"like: unknown phrase {p.get('like')!r}")
        if p.get("tip"):
            check_note(E, where, str(p["tip"]), "tip")
        head, tail = frame.split("_")
        own, sentences = Glosses(E, where, p.get("gloss")), []
        for s in p.get("say") or []:
            en, _, meaning = (x.strip() for x in str(s).partition("|"))
            if not meaning or not en.startswith(head) or not en.endswith(tail) or len(en) <= len(head) + len(tail):
                E.err(where, f"a sentence is '{frame.replace('_', '…')} | its Khmer', got {s!r}")
                continue
            check_en(E, where, en)
            check_km(E, where, meaning)
            a, b = len(head), len(en) - len(tail)
            chips = chips_of(E, f"{where} {en!r}", en, lex, own, parts=[(0, a), (a, b), (b, len(en))])
            at = [words_of(en)[c["at"]].start for c in chips]
            slot = [k for k, x in enumerate(at) if a <= x < b]
            untaught = [c["r"] for c in chips if c["km"] not in taught]
            if untaught:
                E.err(where, f"no phrase has {', '.join(untaught)} as a word of its own: {en!r} would never come up")
            if norm_en(en) in seen:
                E.err(where, f"same sentence as in {seen[norm_en(en)]}: {en}")
            seen[norm_en(en)] = p["id"]
            if norm_en(en) in phrases:
                E.warn(where, f"already a phrase ({phrases[norm_en(en)]}): {en}")
            digest = hashlib.sha1(en.encode()).hexdigest()
            sentences.append({"id": f"{PATTERN_ID}{p['id']}-{digest[:6]}", "km": meaning, "r": en, "en": en,
                              "slot": [slot[0], len(slot)] if slot else [0, 0], "words": export_chips(chips),
                              "voice": "fm"[int(digest[-1], 16) % 2]})
        own.check(E, where)
        if len(sentences) < PATTERN_MIN:
            E.err(where, f"only {len(sentences)} sentences (at least {PATTERN_MIN})")
        out.append({"id": p["id"], "en": frame, "km": km, "like": p.get("like"), "tip": p.get("tip"), "items": sentences})
    return out


def export_patterns(patterns, jobs):
    return [{"id": p["id"], "en": p["en"], "km": p["km"], "r": p["en"], "like": p["like"],
             **({"tip": segments(str(p["tip"]), "f", jobs)} if p["tip"] else {}),
             "items": [{**{k: v for k, v in s.items() if k != "voice"}, "audio": audio(s["voice"], s["r"], jobs, slow=False)}
                       for s in p["items"]]} for p in patterns]
