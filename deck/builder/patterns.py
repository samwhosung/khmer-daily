"""Mix it up (patterns.yaml)."""

import hashlib
import re

from .base import BRACE_RE, COURSE, VOICES, load_source, norm
from .words import check_khmer_words, khmer_of, roman_of, tokenize, tts_text
from .learner import pick
from .audio import audio_name, segments_of

PATTERNS = COURSE / "patterns.yaml"
PATTERN_ID = "mx-"  # sentence ids: mx-<pattern>-<hash of the Khmer>, so editing one leaves the others alone


def load_patterns(E, lex, by_id, taught, by_km):
    """patterns.yaml, the "Mix it up" drill: a frame he knows with words he knows ("I want to _" +
    "go swimming"). Every filler becomes a whole sentence with its own clip in the male voice."""
    out, seen = [], {}
    for i, p in enumerate(load_source(E, PATTERNS) or []):
        where = f"patterns.yaml#{i + 1}:{p.get('id')}"
        p = pick(p, E.who)
        if p.get("like") in E.elsewhere or (E.who == "woman" and p.get("like") in by_id and "S" not in by_id[p["like"]]["dir"]):
            if p["like"] in by_id:
                E.warn(where, f"a woman doesn't get this pattern: she never says {p['like']} (like:)")
            continue  # nobody taught her the frame
        if set(p) - {"id", "frame", "en", "like", "tip", "gloss", "fill"}:
            E.err(where, f"unknown keys {sorted(set(p) - {'id', 'frame', 'en', 'like', 'tip', 'gloss', 'fill'})}")
        if not re.match(r"^[a-z0-9-]+$", str(p.get("id"))) or any(o["id"] == p["id"] for o in out):
            E.err(where, "id must be unique kebab-case")
        frame, en = str(p.get("frame", "")), str(p.get("en", ""))
        if frame.count("_") != 1 or en.count("_") != 1:
            E.err(where, "frame and en need exactly one _ (the slot)")
            continue
        if p.get("like") not in by_id:
            E.err(where, f"like: unknown phrase {p.get('like')!r}")
        before = len(tokenize(frame.split("_")[0]))
        gloss = {norm(k): v for k, v in (p.get("gloss") or {}).items()}
        items = []
        for f in p.get("fill") or []:
            m = re.match(r"^(.+?)\s*\|\s*(.+?)(?:\s*=\s*(.+))?$", str(f))
            if not m:
                E.err(where, f"filler must be 'Khmer | English' or 'Khmer | English = whole sentence', got {f!r}")
                continue
            toks = tokenize(frame.replace("_", m[1]))
            sent = m[3] or en.replace("_", m[2])
            km = khmer_of(toks)
            check_khmer_words(E, where, "fill", toks, lex)
            untaught = [w for w, _ in toks if w not in taught]
            if untaught:
                E.err(where, f"words no phrase teaches: {' '.join(untaught)} in {km}")
            if km in seen:
                E.err(where, f"same sentence as in {seen[km]}: {km}")
            seen[km] = p["id"]
            if by_km.get(km.rstrip("?!")):
                E.warn(where, f"already a phrase ({by_km[km.rstrip('?!')][0]['id']}): {km}")
            items.append({"id": f"{PATTERN_ID}{p['id']}-{hashlib.sha1(km.encode()).hexdigest()[:6]}", "toks": toks,
                          "en": sent[:1].upper() + sent[1:], "slot": [before, len(tokenize(m[1]))],
                          "words": [{"km": w, "r": lex[w]["roman"], "g": gloss.get(w, lex[w]["gloss"])}
                                    for w, _ in toks if w in lex]})
        if len(items) < 8:
            E.err(where, f"only {len(items)} fillers (at least 8)")
        out.append({"id": p["id"], "frame": frame, "en": en, "like": p.get("like"), "tip": p.get("tip"), "items": items})
    return out


def pattern_jobs(patterns, jobs, voice):
    """Each sentence's clip (the learner's own voice, normal speed) → jobs; sets item['audio']. Khmer in a tip plays on tap."""
    for p in patterns:
        for it in p["items"]:
            it["audio"] = audio_name(voice, tts_text(it["toks"]), "+0%")
            jobs.append((it["audio"], voice, tts_text(it["toks"]), "+0%"))
        p["snips"] = {}
        for m in BRACE_RE.finditer(str(p["tip"] or "")):
            t = tts_text(tokenize(m.group(1)))
            p["snips"][t] = audio_name(VOICES["f"], t, "+0%")
        jobs += [(name, VOICES["f"], t, "+0%") for t, name in p["snips"].items()]


def patterns_export(patterns, lex):
    out = []
    for p in patterns:
        toks, (at, n) = p["items"][0]["toks"], p["items"][0]["slot"]
        frame = [roman_of(toks[:at], lex) if at else "", "_" + toks[at + n - 1][1], roman_of(toks[at + n:], lex) if toks[at + n:] else ""]
        out.append({"id": p["id"], "en": p["en"], "r": " ".join(x for x in frame if x), "like": p["like"],
                    **({"tip": segments_of(str(p["tip"]), lex, p["snips"])} if p["tip"] else {}),
                    "items": [{"id": it["id"], "km": khmer_of(it["toks"]), "r": roman_of(it["toks"], lex), "en": it["en"],
                               "slot": it["slot"], "words": it["words"], "audio": it["audio"]} for it in p["items"]]})
    return out
