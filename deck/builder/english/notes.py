"""Phrases and conversations, read and checked."""

import re
from collections import defaultdict

from ..base import BRACE_RE, norm
from ..cues import cue_problems
from ..notes import SCENE_MAX
from .text import Chip, PIECES_FROM, key_of, pieces, words_of
from .base import BANDS, CONTENT, DIALOGUES, DLG_THEME, KHMER_RE, THEMES, VOICES, check_en, check_find, check_km, check_note, check_text, load_list, norm_en, words

ID_RE = re.compile(r"^en-[a-z0-9]+(-[a-z0-9]+)*$")
DLG_ID_RE = re.compile(r"^en-dlg-[a-z0-9]+(-[a-z0-9]+)*$")
ITEM_KEYS = {"id", "en", "km", "ctx", "dir", "band", "spk", "note", "reply", "after", "reply_by", "cue", "answers",
             "gloss", "scene", "also", "same", "chunks", "find", "since", "topic", "heading", "art"}
DLG_KEYS = {"id", "title", "title_en", "ctx", "band", "lines", "note", "turn", "topic", "find", "heading", "art"}
DLG_LINE_KEYS = {"who", "spk", "en", "km"}
DLG_LINES = (2, 5)
YOU = "អ្នក"  # the learner's role in dialogues ("you"): his lines get the your-turn card (decisions/0009)


def load_items(E):
    items, seen = [], {}
    for path in sorted(CONTENT.glob("*.yaml")):
        theme = path.stem.split("-", 1)[-1]
        if theme not in THEMES:
            E.err(path.name, f"no Khmer label for theme {theme!r} in THEMES")
        for pos, it in enumerate(load_list(E, path)):
            iid = str(it.get("id") or "")
            where = f"{path.name}:{iid or '#' + str(pos + 1)}"
            if not ID_RE.match(iid) or DLG_ID_RE.match(iid):
                E.err(where, "id must be en-kebab-case (en-dlg- is for dialogues)")
                continue
            if iid in seen:
                E.err(where, f"duplicate id (also in {seen[iid]})")
            seen[iid] = path.name
            unknown = set(it) - ITEM_KEYS
            if unknown:
                E.err(where, f"unknown keys {sorted(unknown)}")
            for k in ("en", "km", "ctx", "dir", "band"):
                if not it.get(k):
                    E.err(where, f"missing {k}")
            check_text(E, where, it, ("en", "km", "ctx", "note", "reply", "gloss", "scene", "find", "topic", "heading", "art", "after"))
            if it.get("dir") not in ("L", "S", "LS"):
                E.err(where, f"dir must be L, S or LS, got {it.get('dir')!r}")
            if isinstance(it.get("band"), bool) or it.get("band") not in BANDS:
                E.err(where, f"band must be {BANDS[0]}-{BANDS[-1]}, got {it.get('band')!r}")
                it["band"] = BANDS[-1]
            says = "S" in str(it.get("dir"))
            spk = it.get("spk") or "f"
            if spk not in VOICES:
                E.err(where, f"spk must be f or m, got {spk!r}")
                spk = "f"
            en, km, ctx = (str(it.get(k) or "") for k in ("en", "km", "ctx"))
            check_en(E, where, en)
            check_km(E, where, km)
            check_km(E, where, ctx, "ctx")
            if words(en) > 12:
                E.warn(where, f"long English ({words(en)} words): {en}")
            if it.get("dir") == "S" and words(en) > 7:
                E.warn(where, f"long for something they say ({words(en)} words): {en}")
            if it.get("note"):
                check_note(E, where, str(it["note"]))
            reply = None
            if it.get("reply"):
                parts = [x.strip() for x in str(it["reply"]).split("|")]
                if len(parts) != 2 or not all(parts):
                    E.err(where, "reply must be 'English | Khmer'")
                else:
                    check_en(E, where, parts[0], "reply")
                    check_km(E, where, parts[1], "reply")
                    reply = parts
            if it.get("reply_by") not in (None, "them", "you"):
                E.err(where, f"reply_by must be 'them' (the reply is the other person's) or 'you' (only the learner can say it), got {it.get('reply_by')!r}")
            elif it.get("reply_by") and not it.get("reply"):
                E.err(where, "reply_by without a reply")
            if it.get("cue") is not None:
                cue = str(it["cue"] or "")
                check_km(E, where, cue, "cue")
                for problem in cue_problems(cue, english=False):
                    E.err(where, f"cue: {problem}")
            if "answers" in it and it["answers"] is not False and not (isinstance(it["answers"], str) and it["answers"]):
                E.err(where, f"answers must be a note id or false, got {it['answers']!r}")
            if it.get("scene") is not None:
                scene = str(it["scene"] or "")
                check_km(E, where, scene, "scene")
                if re.search(r"[{}]", scene):
                    E.err(where, "scene is plain Khmer: no {braces} (it mustn't give the words away)")
                if len(scene) > SCENE_MAX:
                    E.err(where, f"scene is {len(scene)} characters (max {SCENE_MAX})")
                if f" {key_of(en)} " in f" {key_of(BRACE_RE.sub(' ', re.sub(KHMER_RE, ' ', scene)))} ":
                    E.err(where, "the scene has the English in it")
                if norm(km).strip("?!។ ") in norm(scene):
                    E.warn(where, f"the scene says the Khmer meaning word for word ({km}): describe the moment, not the words")
            for k in ("also", "same"):
                if it.get(k) is not None and (not isinstance(it[k], list) or not all(isinstance(x, str) for x in it[k])):
                    E.err(where, f"{k} must be a list of note ids, got {it[k]!r}")
                    it[k] = None
            if it.get("also") and not it.get("scene"):
                E.err(where, "also: (other phrases that work in the scene) needs a scene")
            if not says:
                for k in ("cue", "answers", "scene", "also", "same", "chunks"):
                    if it.get(k) is not None:
                        E.err(where, f"{k}: is for something they say; the note has no S")
            check_find(E, where, it)
            items.append({**it, "id": iid, "en": en, "km": km, "ctx": ctx, "spk": spk, "theme": theme,
                          "pos": pos, "file": path.name, "reply": reply})
    return items


def load_dialogues(E, item_ids):
    out = []
    for path in sorted(DIALOGUES.glob("*.yaml")):
        for d in load_list(E, path):
            did = str(d.get("id") or "")
            where = f"{path.name}:{did}"
            if not DLG_ID_RE.match(did):
                E.err(where, "dialogue id must be en-dlg-kebab-case")
                continue
            if did in item_ids or did in {x["id"] for x in out}:
                E.err(where, "duplicate id")
            unknown = set(d) - DLG_KEYS
            if unknown:
                E.err(where, f"unknown keys {sorted(unknown)}")
            for k in ("title", "title_en", "ctx", "band", "lines"):
                if not d.get(k):
                    E.err(where, f"missing {k}")
            check_text(E, where, d, ("title", "title_en", "ctx", "note", "topic", "find", "heading", "art"))
            check_km(E, where, str(d.get("title") or ""), "title")
            check_en(E, where, str(d.get("title_en") or ""), "title_en")
            check_km(E, where, str(d.get("ctx") or ""), "ctx")
            check_find(E, where, d)
            if isinstance(d.get("band"), bool) or d.get("band") not in BANDS:
                E.err(where, f"band must be {BANDS[0]}-{BANDS[-1]}, got {d.get('band')!r}")
                d["band"] = BANDS[-1]
            lines = d.get("lines") or []
            if not DLG_LINES[0] <= len(lines) <= DLG_LINES[1]:
                E.err(where, f"{len(lines)} lines; a dialogue has {DLG_LINES[0]}-{DLG_LINES[1]}")
            good = []
            for i, ln in enumerate(lines):
                lw = f"{where} line {i + 1}"
                if not isinstance(ln, dict) or set(ln) - DLG_LINE_KEYS - {"gloss"} or not all(ln.get(k) for k in DLG_LINE_KEYS):
                    E.err(lw, f"a line has exactly {sorted(DLG_LINE_KEYS)} (and gloss: if it needs one)")
                    continue
                check_text(E, lw, ln, DLG_LINE_KEYS | {"gloss"})
                if ln["spk"] not in VOICES:
                    E.err(lw, f"spk must be f or m, got {ln['spk']!r}")
                    continue
                check_en(E, lw, str(ln["en"]))
                check_km(E, lw, str(ln["km"]))
                check_km(E, lw, str(ln["who"]), "who")
                if words(str(ln["en"])) > 12:
                    E.warn(lw, f"long line ({words(str(ln['en']))} words)")
                good.append({**ln, "en": str(ln["en"]), "you": str(ln["who"]).strip() == YOU})
            voices = defaultdict(set)
            for ln in good:
                voices[ln["spk"]].add(str(ln["who"]))
            if any(len(whos) > 1 for whos in voices.values()):
                E.err(where, "two speakers share a voice: give each speaker its own spk, so it can be followed by ear")
            if d.get("note"):
                check_note(E, where, str(d["note"]))
            if d.get("turn") not in (None, False):
                E.err(where, f"turn can only be false (no your-turn card), got {d.get('turn')!r}")
            out.append({**d, "id": did, "file": path.name, "theme": DLG_THEME, "dlg": True, "lines": good})
    return out


# What a Khmer sentence can end in without meaning anything else: two that differ only here look the same on a card.
SOFT_END_RE = re.compile(r"(ណា|ផង|ដែរ|សិន|បន្តិច|ទៅ|ទេ|អត់)$")


def check_same_texts(E, items):
    """Phrases a learner can't tell apart, by ear (the same English) or on a Say card (nearly the same Khmer)."""
    by_en, by_km = defaultdict(list), defaultdict(list)
    for it in items:
        by_en[norm_en(it["en"])].append(it)
        if "S" in it["dir"]:
            core = re.sub(r"[\s?!.,។]", "", it["km"])
            while (shorter := SOFT_END_RE.sub("", core)) and shorter != core:
                core = shorter
            by_km[core + "?" * ("?" in it["km"])].append(it)
    for its in by_en.values():
        where = ", ".join(f"{i['file']}:{i['id']}" for i in its)
        # Two listen cards with the same English sound the same: unanswerable. A say card's
        # front is its Khmer, so the same English on a say-only card is fine (Hello / Hello?).
        if sum("L" in i["dir"] for i in its) > 1:
            E.err(where, f"same English on several listen cards: {its[0]['en']!r}")
        elif len(its) > 1:
            E.warn(where, f"same English on several cards: {its[0]['en']!r}")
    for its in by_km.values():
        named = {x for i in its for x in i.get("same") or []}
        if sum(i["id"] not in named for i in its) > 1:
            E.warn(", ".join(f"{i['file']}:{i['id']}" for i in its), "Say cards with near-identical Khmer: "
                   + " | ".join(f"{i['km']} = {i['en']}" for i in its) + " (same: if either answer is right, else a cue:)")


def check_links(E, items, by_id):
    """also:, same: and scene: point at things they say. Returns {id: the phrases that are as right} both ways."""
    same_as, scenes = defaultdict(set), defaultdict(list)
    for it in items:
        where = f"{it['file']}:{it['id']}"
        if it.get("after") and it["after"] not in by_id:
            E.err(where, f"after: unknown id {it['after']}")
        for k in ("also", "same"):
            for other in it.get(k) or []:
                if other not in by_id:
                    E.err(where, f"{k}: unknown id {other}")
                elif other == it["id"]:
                    E.err(where, f"{k}: lists the note itself")
                elif "S" not in by_id[other]["dir"]:
                    E.err(where, f"{k}: {other} isn't something they say (no S)")
                elif k == "same":  # an equally right answer works both ways
                    same_as[it["id"]].add(other)
                    same_as[other].add(it["id"])
        if it.get("scene"):
            scenes[re.sub(r"\W", "", str(it["scene"]))].append(it)
    for its in scenes.values():
        if len(its) > 1:
            E.err(", ".join(f"{i['file']}:{i['id']}" for i in its), "two notes with the same scene, unanswerable (use also: on one)")
    return same_as


def add_pieces(E, items):
    """it["parts"], "Build it up": what they say, cut at natural places. By itself from PIECES_FROM words on;
    chunks: cuts it by hand ("Can I see | your passport, | please?"), chunks: false leaves it whole."""
    for it in items:
        own, where = it.get("chunks"), f"{it['file']}:{it['id']}"
        it["parts"] = []
        if own is None:
            if "S" in it["dir"] and words(it["en"]) >= PIECES_FROM:
                it["parts"] = pieces(it["en"], [Chip(c["at"], c["n"], c["km"]) for c in it["chips"]])
        elif own is not False:
            parts = [p.strip() for p in str(own).split("|")]
            if len(parts) < 2 or [w.key for p in parts for w in words_of(p)] != [w.key for w in words_of(it["en"])]:
                E.err(where, "chunks: must be the English in order, cut into 2 or more pieces with | (or false: no pieces)")
            else:
                it["parts"] = parts
