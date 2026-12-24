"""Phrases and conversations, read and checked."""

import re

from .base import BRACE_RE, CONTENT, DIALOGUES, DLG_THEME, FIND_RE, KHMER_RE, OWN_VOICE, VOICES, YOU, load_source
from .words import check_khmer_words, read_gloss, tokenize
from .learner import for_learner
from .cues import cue_problems

DLG_ID_RE = re.compile(r"^dlg-[a-z0-9]+(-[a-z0-9]+)*$")
DLG_KEYS = {"id", "title", "ctx", "band", "lines", "note", "turn", "find", "woman", "only", "topic", "adult"}
DLG_LINE_KEYS = {"who", "spk", "km", "en", "cue", "gloss"}
DLG_LINES = (2, 5)
DLG_MAX_WORDS = 10      # per line
SCENE_MAX = 220         # characters
ITEM_KEYS = {"id", "km", "en", "ctx", "dir", "band", "spk", "note", "reply", "gloss", "after", "lv",
             "scene", "also", "reply_by", "cue", "answers", "adult", "same", "chunks", "since", "find",
             "woman", "only", "topic", "move", "heading"}  # move: shown in another theme than its file's; heading: its place in groups.yaml, said here


def load_items(E, lex):
    """khmer/phrases/*.yaml as this learner (E.who) gets them."""
    items, seen = [], {}
    for path in sorted(CONTENT.glob("*.yaml")):
        theme = path.stem.split("-", 1)[-1]
        data = load_source(E, path) or []
        for pos, it in enumerate(data):
            where = f"{path.name}#{pos + 1}"
            iid = it.get("id")
            if not iid or not re.match(r"^[a-z0-9][a-z0-9-]*$", str(iid)):
                E.err(where, f"bad or missing id {iid!r}")
                continue
            where = f"{path.name}:{iid}"
            if iid in seen:
                E.err(where, f"duplicate id (also in {seen[iid]})")
            if str(iid).startswith("en-"):
                E.err(where, "en- ids belong to the English course (the app counts them as English Daily's)")
            seen[iid] = path.name
            unknown = set(it) - ITEM_KEYS
            it = for_learner(E, where, it, E.who)
            if it is None:
                E.elsewhere.add(iid)
                continue
            for k in ("km", "en", "ctx", "dir", "band"):
                if not it.get(k):
                    E.err(where, f"missing {k}")
            if it.get("dir") not in ("L", "S", "LS"):
                E.err(where, f"dir must be L, S or LS, got {it.get('dir')!r}")
            if it.get("band") not in (1, 2, 3, 4, 5):
                E.err(where, f"band must be 1-5, got {it.get('band')!r}")
            spk = it.get("spk") or ("f" if it.get("dir") == "L" else "m")
            if it.get("lv") not in (None, "f", "m"):
                E.err(where, f"lv (listen voice) must be f or m, got {it.get('lv')!r}")
            if spk not in VOICES:
                E.err(where, f"spk must be f or m, got {spk!r}")
            if unknown:
                E.err(where, f"unknown keys {sorted(unknown)}")
            toks = tokenize(str(it.get("km", "")))
            for w, _ in toks:
                if not w:
                    E.err(where, "empty word (stray punctuation?)")
                elif not KHMER_RE.match(w):
                    E.err(where, f"non-Khmer word {w!r}")
                elif w not in lex:
                    E.err(where, f"word not in lexicon: {w}")
            for k in ("km", "en", "ctx", "note", "reply", "scene"):
                if isinstance(it.get(k), (bool, int, float)) and not isinstance(it.get(k), str):
                    E.err(where, f"{k} parsed as {type(it[k]).__name__} {it[k]!r}; quote it")
            gloss = read_gloss(E, where, it.get("gloss"), toks)
            for field in ("note", "reply"):
                text = str(it.get(field) or "")
                stripped = BRACE_RE.sub("", text)
                if re.search(r"[ក-៿]", stripped.split("|")[0] if field == "reply" else stripped):
                    if field == "note":
                        E.err(where, "note has Khmer outside {braces} (the learner can't read script)")
                for chunk in BRACE_RE.findall(text):
                    for w, _ in tokenize(chunk):
                        if w not in lex:
                            E.err(where, f"{field}: word not in lexicon: {w}")
            if it.get("reply"):
                parts = [x.strip() for x in str(it["reply"]).split("|")]
                if len(parts) != 2 or not all(parts):
                    E.err(where, "reply must be 'Khmer words | English'")
                else:
                    check_khmer_words(E, where, "reply", tokenize(parts[0]), lex)
                    if re.search(r"[ក-៿]", parts[1]):
                        E.err(where, "reply: the English part has Khmer in it")
            if it.get("reply_by") not in (None, "them", "you"):
                E.err(where, f"reply_by must be 'them' (the reply is the other person's) or 'you' (only the learner can say it), got {it.get('reply_by')!r}")
            elif it.get("reply_by") and not it.get("reply"):
                E.err(where, "reply_by without a reply")
            if it.get("scene") is not None:
                sc = it["scene"]
                if not isinstance(sc, str) or not sc.strip():
                    E.err(where, f"scene must be non-empty text, got {sc!r}")
                elif re.search(r"[ក-៿{}]", sc):
                    E.err(where, "scene is plain English: no Khmer and no {braces} (it mustn't give the words away)")
                elif len(sc) > SCENE_MAX:
                    E.err(where, f"scene is {len(sc)} characters (max {SCENE_MAX})")
                if "S" not in str(it.get("dir")):
                    E.err(where, "a scene is something the learner says: the note needs S in dir")
            if it.get("also") is not None:
                if not it.get("scene"):
                    E.err(where, "also: (other phrases that work in the scene) needs a scene")
                if not isinstance(it["also"], list) or not all(isinstance(x, str) for x in it["also"]):
                    E.err(where, f"also must be a list of note ids, got {it['also']!r}")
            if it.get("adult") not in (None, True, False):
                E.err(where, f"adult must be true or false, got {it['adult']!r}")
            if it.get("same") is not None:
                if not isinstance(it["same"], list) or not all(isinstance(x, str) for x in it["same"]):
                    E.err(where, f"same must be a list of note ids, got {it['same']!r}")
                if "S" not in str(it.get("dir")):
                    E.err(where, "same: (other phrases that count as the right answer) needs S in dir")
            if it.get("chunks") is not None:
                parts = [tokenize(c) for c in str(it["chunks"]).split("|")]
                if len(parts) < 2 or [w for c in parts for w, _ in c] != [w for w, _ in toks]:
                    E.err(where, "chunks: must be the km words in order, split into 2+ pieces with |")
                if "S" not in str(it.get("dir")):
                    E.err(where, "chunks: (Build it up) is for something the learner says; the note has no S")
            if it.get("find") is not None and not FIND_RE.match(str(it["find"])):
                E.err(where, f"find: is other English words people might search for, \"toilet, loo, wc\", got {it['find']!r}")
            if it.get("cue") is not None:
                if not isinstance(it["cue"], str) or not it["cue"].strip():
                    E.err(where, f"cue must be non-empty text, got {it['cue']!r}")
                else:
                    for problem in cue_problems(it["cue"], english=True):
                        E.err(where, f"cue: {problem}")
                if "S" not in str(it.get("dir")):
                    E.err(where, "cue: is the line on the Say front; the note has no S")
            if "answers" in it:
                if it["answers"] is not False and not (isinstance(it["answers"], str) and it["answers"]):
                    E.err(where, f"answers must be a note id or false, got {it['answers']!r}")
                if "S" not in str(it.get("dir")):
                    E.err(where, "answers: goes on something the learner says; the note has no S")
            items.append({**it, "spk": spk, "theme": it.get("move") or theme, "pos": pos, "toks": toks,
                          "gloss": gloss, "file": path.name})
    return items


def load_dialogues(E, lex, phrase_ids):
    """khmer/conversations/*.yaml: a list of {id, title, ctx, band, lines: [{who, spk, km, en}], note?}.
    `phrase_ids` maps every phrase id to its file (dialogue ids must not collide)."""
    dlgs, seen = [], {}
    for path in sorted(DIALOGUES.glob("*.yaml")) if DIALOGUES.is_dir() else []:
        name = f"{DIALOGUES.name}/{path.name}"
        data = load_source(E, path) or []
        if not isinstance(data, list):
            E.err(name, "must be a YAML list of dialogues")
            continue
        for n, d in enumerate(data):
            where = f"{name}#{n + 1}"
            if not isinstance(d, dict):
                E.err(where, "each dialogue must be a mapping")
                continue
            did = d.get("id")
            if not isinstance(did, str) or not DLG_ID_RE.match(did):
                E.err(where, f"bad or missing id {did!r} (dlg- prefix, kebab-case)")
                continue
            where = f"{name}:{did}"
            if did in seen:
                E.err(where, f"duplicate id (also in {seen[did]})")
            if did in phrase_ids:
                E.err(where, f"id is already a phrase id in {phrase_ids[did]}")
            seen[did] = name
            unknown = set(d) - DLG_KEYS
            if unknown:
                E.err(where, f"unknown keys {sorted(unknown)}")
            d = for_learner(E, where, d, E.who)
            if d is None:
                E.elsewhere.add(did)
                continue
            for k in ("title", "ctx", "note"):
                v = d.get(k)
                if v is None and k == "note":
                    continue
                if not isinstance(v, str) or not v.strip():
                    E.err(where, f"{k} must be non-empty text, got {v!r}"
                          + ("; quote it" if isinstance(v, (bool, int, float)) else ""))
                elif k != "note" and re.search(r"[ក-៿]", v):
                    E.err(where, f"{k} has Khmer (the learner can't read script)")
            if d.get("find") is not None and not FIND_RE.match(str(d["find"])):
                E.err(where, f"find: is other English words people might search for, \"toilet, loo, wc\", got {d['find']!r}")
            band = d.get("band")
            if isinstance(band, bool) or band not in (1, 2, 3, 4, 5):
                E.err(where, f"band must be 1-5, got {band!r}")
            note = str(d.get("note") or "")
            if re.search(r"[ក-៿]", BRACE_RE.sub("", note)):
                E.err(where, "note has Khmer outside {braces} (the learner can't read script)")
            for chunk in BRACE_RE.findall(note):
                check_khmer_words(E, where, "note", tokenize(chunk), lex)
            lines = d.get("lines")
            if not isinstance(lines, list):
                E.err(where, f"lines must be a list, got {type(lines).__name__}")
                lines = []
            elif not DLG_LINES[0] <= len(lines) <= DLG_LINES[1]:
                E.err(where, f"{len(lines)} lines (need {DLG_LINES[0]}-{DLG_LINES[1]})")
            out = []
            for i, ln in enumerate(lines, 1):
                lw = f"{where} line {i}"
                if not isinstance(ln, dict):
                    E.err(lw, "each line must be a mapping with who/spk/km/en")
                    continue
                unknown = set(ln) - DLG_LINE_KEYS
                if unknown:
                    E.err(lw, f"unknown keys {sorted(unknown)}")
                for k in ("who", "km", "en"):
                    if not isinstance(ln.get(k), str) or not ln[k].strip():
                        E.err(lw, f"{k} must be non-empty text, got {ln.get(k)!r}"
                              + ("; quote it" if isinstance(ln.get(k), (bool, int, float)) else ""))
                if ln.get("spk") not in VOICES:
                    E.err(lw, f"spk must be f or m, got {ln.get('spk')!r}")
                toks = tokenize(str(ln.get("km") or ""))
                check_khmer_words(E, lw, "km", toks, lex)
                if len(toks) > DLG_MAX_WORDS:
                    E.err(lw, f"{len(toks)} words (max {DLG_MAX_WORDS})")
                you = str(ln.get("who") or "").strip() == YOU
                if you and ln.get("spk") != OWN_VOICE[E.who]:
                    E.err(lw, f"{YOU} is always the male voice (spk: m; a woman hears her own by itself)")
                cue = ln.get("cue")
                if cue is not None:
                    if not you:
                        E.err(lw, f"cue is the hint for one of the learner's lines (who: {YOU})")
                    if not isinstance(cue, str) or not cue.strip():
                        E.err(lw, f"cue must be non-empty text, got {cue!r}")
                    elif re.search(r"[ក-៿{}]", cue):
                        E.err(lw, "cue is plain English: no Khmer and no {braces}")
                out.append({"who": str(ln.get("who") or "").strip(), "spk": ln.get("spk"),
                            "en": str(ln.get("en") or "").strip(), "toks": toks, "you": you,
                            "gloss": read_gloss(E, lw, ln.get("gloss"), toks),
                            "cue": str(cue).strip() if isinstance(cue, str) else None})
            if d.get("adult") not in (None, True):
                E.err(where, f"adult can only be true, got {d.get('adult')!r}")
            if d.get("turn") not in (None, False):
                E.err(where, f"turn can only be false (no your-turn card), got {d.get('turn')!r}")
            dlgs.append({"id": did, "title": str(d.get("title") or "").strip(), "turn": d.get("turn", True), "find": d.get("find"),
                         "ctx": str(d.get("ctx") or "").strip(), "band": band, "note": note, "topic": d.get("topic"), "adult": d.get("adult") is True,
                         "lines": out, "file": name, "theme": DLG_THEME, "dlg": True,
                         "toks": [t for ln in out for t in ln["toks"]]})
    return dlgs


def build_up(it):
    """The steps of "Build it up" (chunks:), short to long from the end of the phrase, without the
    whole phrase itself: "te?", "baan te?", "m'dong tiet baan te?"."""
    parts, steps, n = [len(tokenize(c)) for c in str(it.get("chunks") or "").split("|")], [], 0
    if len(parts) < 2:
        return []
    for k in reversed(parts[1:]):
        n += k
        steps.append(it["toks"][-n:])
    return steps


def is_adult(it):
    """Bedroom talk and strong swearing: the whole bedroom theme unless adult: false, elsewhere
    only what says adult: true. The app can hide these, and recorders don't get them unasked."""
    return bool(it.get("adult", it["theme"] == "bedroom"))
