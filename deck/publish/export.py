#!/usr/bin/env python3
"""The phrases as files anyone can use: tables, one JSON and a phrasebook to print per course, and the drawings.
Reads the built decks in app/content/ (their order, word meanings and his/her versions are settled there), so build first.
The server hands them out at /files/<name> (app/src/server/files.ts), so they go live with the phrases.
What every column means: docs/using-the-phrases.md. Why it is like this: decisions/0023.

    python3 deck/publish/export.py               all eleven → app/content/files/   (a step of npm run deck -- --sounds)
    python3 deck/publish/export.py --no-pdf      without the phrasebooks (they need Node and the browser of the app's tests)

Nothing marked adult is in any of these files, and no sounds: we can't license the computer voices.
"""

import argparse
import csv
import json
import re
import shutil
import sys
import zipfile
from collections import Counter
from datetime import date
from pathlib import Path

import phrasebook

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "deck"))
from tools import checked as ledger  # noqa: E402 (what Khmer speakers have confirmed)

CONTENT = ROOT / "app" / "content"
OUT = CONTENT / "files"
MADE = "made.json"  # which decks and drawings the files were made from; scripts/deck.mjs compares it before a deploy

# Both addresses stand in package.json, and only there. Without a "repository" nothing links to one.
PACKAGE = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
SITE = PACKAGE["homepage"]
REPO = PACKAGE.get("repository", "")

LICENSE = "CC BY-SA 4.0"
LICENSE_URL = "https://creativecommons.org/licenses/by-sa/4.0/"
CREDIT = f"Phrases and drawings from Khmer Daily ({SITE.split('//')[1]}), {LICENSE}"
ABOUT = f"{phrasebook.TEXTS['khmer']['ai']} \"checked\" counts the Khmer speakers who called exactly this text right."
FORMAT = 1  # goes up when a field is renamed or removed; a new field doesn't change it
DRAWINGS = "drawings.zip"

# course -> file names, the learner's app, and which built decks it is made of (who each one is for).
COURSES = {
    "khmer": {"name": "Khmer Daily", "file": "khmer-daily", "site": SITE,
              "decks": [("men", "deck.json"), ("women", "deck-woman.json")], "art": [("", "art.json"), ("women/", "art-woman.json")]},
    "english": {"name": "English Daily", "file": "english-daily", "site": SITE.replace("//", "//en."),
                "decks": [("everyone", "deck-en.json")], "art": [("", "art-en.json")]},
}

# The drawing that stands for a theme, in the app and so here too. Only written down there.
THEME_ART = ROOT / "app/src/web/components/phrases/groups.ts"
YOU = {"L": "hear", "S": "say", "LS": "both"}

# The columns, in order. "romanization" and "for" fall away for English Daily, and its English comes first.
PHRASE = ["id", "for", "order", "level", "theme", "topic", "heading", "khmer", "romanization", "english", "words", "you",
          "context", "note", "reply_khmer", "reply_romanization", "reply_english", "situation", "checked"]
TALK = ["id", "for", "line", "level", "title", "heading", "context", "who", "khmer", "romanization", "english", "words", "note", "checked"]
WORD = ["khmer", "romanization", "english", "phrases", "level", "themes"]


def columns(course, head):
    if course == "khmer":
        return head
    head = [c for c in head if c != "for" and not c.endswith("romanization")]
    order = list(head)
    for pre in ("", "reply_"):
        if pre + "khmer" in head:
            k, e = head.index(pre + "khmer"), head.index(pre + "english")
            order[k], order[e] = head[e], head[k]
    return order


# ---------------------------------------------------------------- reading the decks

def without_adult(deck):
    """The deck as if its adult phrases didn't exist; an answer that is one of them goes too (app: lib/adult.ts)."""
    hidden = {n["id"] for n in deck["notes"] if n.get("adult")}
    notes = [{k: v for k, v in n.items() if k != "reply" or v.get("noteId") not in hidden} for n in deck["notes"] if n["id"] not in hidden]
    return {**deck, "notes": notes, "topics": [t for t in deck.get("topics", []) if not t.get("adult")]}


def read_checked(path=ledger.LEDGER):
    """{(id, hash): how many people called exactly these words right}: "open3" in the list are three."""
    return {key: sum(int(w[4:]) if w.startswith("open") else 1 for w in who) for key, (who, _) in ledger.read(path)[0].items()}


# ---------------------------------------------------------------- one course

def plain(segments):
    return "".join(s.get("t") or s.get("r") or s.get("en") or "" for s in segments or []).strip()


def context(note):
    """The app puts a small picture in front ("🍚 food word"); the words say it all."""
    first, _, rest = note["ctx"].partition(" ")
    return note["ctx"] if re.search(r"\w", first) else rest


def text(x, course):
    out = {"khmer": x["km"], "romanization": x["r"], "english": x["en"]}
    if course == "english":
        del out["romanization"]
    return out


def chips(x, course):
    if course == "english":
        return [{"english": w["r"], "khmer": w["g"]} for w in x.get("words") or []]
    return [{"khmer": w["km"], "romanization": w["r"], "english": w["g"]} for w in x.get("words") or []]


def phrase(note, who, deck, course, checked):
    reply = note.get("reply")
    return {"id": note["id"], "for": who, "order": note["pos"] + 1, "level": note["band"], "theme": deck["theme"][note["theme"]],
            "topic": deck["topic"].get(note.get("topic"), ""), "heading": note.get("group", ""), **text(note, course),
            "words": chips(note, course), "you": YOU[note["dir"]], "context": context(note), "note": plain(note.get("note")),
            "reply": {**text(reply, course), "words": chips(reply, course)} if reply else None,
            "situation": note.get("scene", ""), "checked": checked.get((note["id"], ledger.text_hash(*ledger.text_of(note))))}


def talk(note, who, deck, course, checked):
    return {"id": note["id"], "for": who, "order": note["pos"] + 1, "level": note["band"], "title": note["en"] if course == "khmer" else note["km"],
            "heading": note.get("group", ""), "context": context(note), "note": plain(note.get("note")),
            "lines": [{"who": x["who"], **text(x, course), "words": chips(x, course)} for x in note["lines"]],
            "checked": checked.get((note["id"], ledger.text_hash(*ledger.text_of(note))))}


def build(course, content=CONTENT, checked=None):
    """The whole course as its JSON file has it. A phrase that isn't the same for a man and a woman (the words, who says
    it, the note…) is in it twice, for "men" and for "women", with the same id."""
    checked = read_checked() if checked is None else checked
    spec = COURSES[course]
    decks = {}
    for who, file in spec["decks"]:
        d = without_adult(json.loads((content / file).read_text(encoding="utf-8")))
        decks[who] = {**d, "theme": {t["id"]: t["label"] for t in d["themes"]}, "topic": {t["id"]: t["title"] for t in d["topics"]},
                      "by": {n["id"]: n for n in d["notes"]}}
    # Study order; what only the second deck has goes in at its own place there.
    place = {}
    for d in decks.values():
        for n in d["notes"]:
            place.setdefault(n["id"], n["pos"])
    phrases, talks = [], []
    for note_id in sorted(place, key=lambda i: (place[i], i)):
        is_talk = any(d["by"].get(note_id, {}).get("lines") for d in decks.values())
        rows = [(talk if is_talk else phrase)(d["by"][note_id], who, d, course, checked) for who, d in decks.items() if note_id in d["by"]]
        # The place in the order and the count differ between two equal rows; everything else must be the same to be one.
        if len(rows) == len(decks) and all(same(rows[0]) == same(r) for r in rows[1:]):
            rows = [{**rows[0], "for": "everyone"}]
        (talks if is_talk else phrases).extend(rows)

    lexicon = {k: v for d in reversed(decks.values()) for k, v in d["lexicon"].items()}
    first = next(iter(decks.values()))
    used_themes = {p["theme"]: set() for p in phrases}
    for p in phrases:
        used_themes[p["theme"]].add(p["heading"])
    return {
        "format": FORMAT, "date": date.today().isoformat(), "name": spec["name"],
        "deck": {who: d["version"] for who, d in decks.items()},
        "license": LICENSE, "licenseUrl": LICENSE_URL, "credit": CREDIT, "source": spec["site"], **({"repository": REPO} if REPO else {}), "about": ABOUT,
        "themes": [{"id": t["id"], "name": t["label"], "headings": [g for g in headings(decks.values(), t["id"]) if g in used_themes[t["label"]]]}
                   for t in first["themes"] if t["label"] in used_themes],
        "conversationHeadings": [g for g in headings(decks.values(), "talk") if any(g == c["heading"] for c in talks)],
        "phrases": phrases, "conversations": talks,
        "words": count_words(phrases, talks, lexicon, course),
    }


def headings(decks, theme):
    """A theme's headings in their order. A deck leaves out those it has no phrase for ("Women's health" in the man's):
    they come in after the heading they follow in the other one."""
    out = []
    for d in decks:
        at = 0
        for h in next((t.get("groups", []) for t in d["themes"] if t["id"] == theme), []):
            if h not in out:
                out.insert(at, h)
            at = out.index(h) + 1
    return out


def same(row):
    return {k: v for k, v in row.items() if k not in ("for", "order", "level", "checked")}


def count_words(phrases, talks, lexicon, course):
    """Every word of these phrases, answers and conversations, most used first: in how many of them it is, the lowest level
    of these, and the themes whose phrases use it, those that use it most first. Counted from what is in the files, so a
    word only adult phrases or the price drill use isn't listed."""
    key = "khmer" if course == "khmer" else "english"
    by = {(v["km"] if course == "khmer" else v["r"].lower()): v for v in lexicon.values()}
    seen = {}
    for row in [*phrases, *talks]:
        for x in row.get("lines") or [row, *([row["reply"]] if row["reply"] else [])]:
            # A phrase of one word has no chips: it is the word.
            for w in [c[key] for c in x["words"]] or [re.sub(r"[?!.…។ ]+$", "", x[key])]:
                w = w if course == "khmer" else w.lower()
                if w in by:
                    seen.setdefault(w, {})[row["id"], row["for"]] = row
    out = [({"khmer": by[w]["km"], "romanization": by[w]["r"], "english": by[w]["g"]} if course == "khmer" else
            {"english": by[w]["r"], "khmer": by[w]["g"]})
           | {"phrases": len({i for i, _ in rows}), "level": min(r["level"] for r in rows.values()),
              "themes": most_first({(i, r["theme"]) for (i, _), r in rows.items() if "theme" in r})}
           for w, rows in seen.items()]
    return sorted(out, key=lambda w: (-w["phrases"], w[key]))


def most_first(pairs):
    """{(id, theme)} -> the themes, the one with the most phrases first."""
    return [t for t, _ in sorted(Counter(t for _, t in pairs).items(), key=lambda x: (-x[1], x[0]))]


# ---------------------------------------------------------------- the tables

def cell(v):
    if v is None:
        return ""
    if isinstance(v, list):
        return " · ".join(w if isinstance(w, str) else f"{w.get('romanization') or w['english']} = {w['english'] if 'romanization' in w else w['khmer']}" for w in v)
    # A meaning like "-teen": Excel takes a hyphen in front for a sum. A dash reads the same.
    return "–" + v[1:] if isinstance(v, str) and v.startswith("-") else str(v)


def tables(course, data):
    """{file name: (columns, rows)}"""
    flat = [{**p, **{"reply_" + k: v for k, v in (p["reply"] or {}).items()}} for p in data["phrases"]]
    lines = [{**t, **x, "line": i, "note": t["note"] if i == 1 else ""} for t in data["conversations"] for i, x in enumerate(t["lines"], 1)]
    out = {}
    for name, head, rows in (("phrases", PHRASE, flat), ("conversations", TALK, lines), ("words", WORD, data["words"])):
        head = columns(course, head)
        out[f"{COURSES[course]['file']}-{name}.csv"] = (head, [[cell(r.get(c)) for c in head] for r in rows])
    return out


def problems(course, data, files, content=CONTENT):
    """What must never go out. Run on the real files each time, before anything is written."""
    bad = []
    adult, ids = {}, set()
    for _, file in COURSES[course]["decks"]:
        for n in json.loads((content / file).read_text(encoding="utf-8"))["notes"]:
            (adult if n.get("adult") else ids).update({n["id"]: n} if n.get("adult") else [n["id"]])
    keys = [(r["id"], r["for"]) for r in data["phrases"] + data["conversations"]]
    bad += [f"{i}: twice for {who}" for i, who in sorted({k for k in keys if keys.count(k) > 1})] if len(set(keys)) < len(keys) else []
    bad += [f"{i}: marked adult" for i in sorted({i for i, _ in keys} & adult.keys())]
    bad += [f"{i}: not in the deck" for i in sorted({i for i, _ in keys} - ids - adult.keys())]
    bad += [f"{i}: missing from the files" for i in sorted(ids - {i for i, _ in keys})]
    # The phrasebook goes through the lists of headings: one that isn't in them would drop its phrases.
    listed = {(t["name"], h) for t in data["themes"] for h in t["headings"]}
    bad += [f"{p['id']}: its heading \"{p['heading']}\" isn't in the list of {p['theme']}" for p in data["phrases"] if (p["theme"], p["heading"]) not in listed]
    bad += [f"{t['id']}: its heading \"{t['heading']}\" isn't in the list" for t in data["conversations"] if t["heading"] not in data["conversationHeadings"]]
    for name, (head, rows) in files.items():
        for row in rows:
            if len(row) != len(head):
                bad.append(f"{name}: {row[0]} has {len(row)} cells, not {len(head)}")
            for c, v in zip(head, row):
                if re.search(r"[\r\n\t]", v):
                    bad.append(f"{name}: {row[0]}, {c}: a line break or a tab")
                if v[:1] in ("=", "+", "-", "@"):
                    bad.append(f"{name}: {row[0]}, {c}: starts like a formula: {v[:30]}")
    return bad


# ---------------------------------------------------------------- the drawings

# As in the app's light colors (deck/art/sheet.mjs, app/src/web/styles/app.css): a file of its own can't ask the page.
COLORS = {"ink": "#1c1a17", "you": "#c2410c", "soft": "#fde9dc", "paper": "#fbf8f3", "tint": "#e9e1d5"}


def svg(inner, **colors):
    inner = re.sub(r"var\(--(\w+)\)", lambda m: {**COLORS, **colors}[m[1]], inner)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none" stroke="{COLORS["ink"]}" stroke-width="5" stroke-linecap="round" '
            f'stroke-linejoin="round">{inner}</svg>')


def drawings(course, data, content=CONTENT):
    """{"": {id: inner svg}, "women/": …}, only for phrases that are in the files; and the ids of those that say their
    phrase without words, which stand for a whole heading in the phrasebook."""
    ids = {r["id"] for r in data["phrases"] + data["conversations"]}
    files = {folder: json.loads((content / file).read_text(encoding="utf-8")) for folder, file in COURSES[course]["art"]}
    return {folder: {i: s for i, s in f["svg"].items() if i in ids} for folder, f in files.items()}, set(files[""]["clear"])


def theme_drawings(course):
    """{theme: the id of the phrase whose drawing stands for it}, as on the app's tiles."""
    listed = re.search(rf"const {COURSES[course]['file'].replace('-', '_').upper()}_ART\b.*?{{\n(.*?)\n}}", THEME_ART.read_text(encoding="utf-8"), re.S)[1]
    return {k.strip("'"): v for k, v in re.findall(r"^  ([\w'-]+): '([\w-]+)',", listed, re.M)}


def picture(art, clear):
    """What the phrasebook puts beside a theme, a heading or a conversation: the drawing of `first`, if that is one of its
    rows, or of another one."""
    def pic(rows, first=None):
        drawn = [r for r in rows if r["id"] in art[""]]
        r = next((r for r in drawn if r["id"] == first), None) or next((r for r in drawn if r["id"] in clear), drawn[0] if drawn else None)
        return svg((r["for"] == "women" and art["women/"].get(r["id"])) or art[""][r["id"]], paper="#fff") if r else ""
    return pic


def write_drawings(path, art):
    readme = (f"{CREDIT}\n{LICENSE_URL}\n\nOne drawing per phrase, named by the phrase's id in the tables.\n"
              "khmer-daily/women/ has the ones that are different when the learner is a woman.\n"
              f"Not every phrase has a drawing yet. The solid orange bean is always the learner.\n" + (f"{REPO}\n" if REPO else ""))
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        def add(name, body):
            z.writestr(zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0)), body, zipfile.ZIP_DEFLATED)  # a fixed date: same drawings, same file
        add("README.txt", readme)
        for course, folders in art.items():
            for folder, svgs in folders.items():
                for i in sorted(svgs):
                    add(f"{COURSES[course]['file']}/{folder}{i}.svg", svg(svgs[i]))


# ---------------------------------------------------------------- all of it

def versions(content=CONTENT):
    """{file: its version} of everything the files are made from."""
    return {f: json.loads((content / f).read_text(encoding="utf-8"))["version"] for c in COURSES.values() for _, f in [*c["decks"], *c["art"]]}


def make(content=CONTENT, out=OUT, books=True, checked=None):
    """All the files. Without the books it isn't written down what they were made from: then they aren't complete."""
    data = {course: build(course, content, checked) for course in COURSES}
    files = {course: tables(course, d) for course, d in data.items()}
    if bad := [p for course, d in data.items() for p in problems(course, d, files[course], content)]:
        sys.exit("export: nothing written\n  " + "\n  ".join(bad[:40]))
    # Beside the old ones first: half a folder must never go to the server.
    fresh = out.with_name(out.name + ".new")
    shutil.rmtree(fresh, ignore_errors=True)
    fresh.mkdir(parents=True)
    try:
        for course, d in data.items():
            for name, (head, rows) in files[course].items():
                # utf-8-sig: without the mark at the start Excel shows Khmer as garbage.
                with open(fresh / name, "w", encoding="utf-8-sig", newline="") as f:
                    csv.writer(f).writerows([head, *rows])
            (fresh / f"{COURSES[course]['file']}.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        art = {course: drawings(course, d, content) for course, d in data.items()}
        write_drawings(fresh / DRAWINGS, {c: a for c, (a, _) in art.items()})
        if books:
            phrasebook.write({fresh / f"{COURSES[c]['file']}-phrasebook.pdf": phrasebook.page(c, d, picture(*art[c]), theme_drawings(c)) for c, d in data.items()})
            (fresh / MADE).write_text(json.dumps(versions(content)) + "\n", encoding="utf-8")
        shutil.rmtree(out, ignore_errors=True)
        fresh.rename(out)
    finally:
        shutil.rmtree(fresh, ignore_errors=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--no-pdf", action="store_true", help="without the phrasebooks")
    args = ap.parse_args()
    if missing := [f for c in COURSES.values() for _, f in [*c["decks"], *c["art"]] if not (CONTENT / f).exists()]:
        sys.exit(f"export: app/content/{missing[0]} is missing: build the decks first (npm run deck)")
    if not args.no_pdf and not phrasebook.can_print():
        shutil.rmtree(OUT, ignore_errors=True)  # those of older decks: no files are better than old ones
        print("No files to download (books, tables, drawings): the books are printed with Chromium, and it isn't here. "
              "Run npm install and npx playwright install chromium (on Linux with --with-deps), once, then this again.", file=sys.stderr)
        sys.exit(3)  # for scripts/deck.mjs: nothing is wrong with the phrases
    make(books=not args.no_pdf)
    for f in sorted(OUT.iterdir()):
        if f.name != MADE:
            print(f"{f.stat().st_size / 1e6:6.2f} MB  {f.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
