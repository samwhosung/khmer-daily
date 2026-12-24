"""checked.tsv: the phrases a Khmer speaker has confirmed, bound to their exact words.

    python3 tools/checked.py                       # how much is checked
    python3 tools/checked.py add <id>… --by gh:<login>   # after merging a correction on GitHub
    ../app/deploy/checks.sh --save                 # adds what the helpers' phones have sent (this script does the writing)

A line is an id, the hash of the words, who, and the month:

    less-sugar	5e6f7a8b	k3f2 open3	2027-01

- The hash is of the Khmer and the English on screen: the phrase with its answer, or a conversation's lines
  (textHash and checkLines in app/src/shared/). Change a word and the phrase counts as unchecked again, by itself.
  A man's and a woman's wording are two lines.
- `k3f2`: a helper we know, by the first letters of a random id. `open3`: three people on /help. `gh:name`: someone
  on GitHub. Never anybody's name unless they put it there themselves.

Lines are added, never taken away. One whose hash fits no phrase now isn't counted. Needs only Python itself.
"""

import argparse
import json
import re
import sys
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

DECK = Path(__file__).resolve().parent.parent
LEDGER = DECK / "checked.tsv"
THANKS = DECK / "thanks.txt"
README = DECK.parent / "README.md"
WEB = DECK.parent / "app" / "content"
DECK_FILES = {"km": ("deck.json", "deck-woman.json"), "en": ("deck-en.json",)}
FIRST = 300  # "the first 300 phrases": a step that can be reached before "all"
OPEN_ENOUGH = 3  # so many strangers say Right, and nobody disagrees
WHO = re.compile(r"(k[0-9a-f]{3}|open\d+|gh:[A-Za-z0-9-]{1,39})$")
GITHUB = re.compile(r"gh:[A-Za-z0-9-]{1,39}$")


# ---------------------------------------------------------------- texts

def squash(text):
    """normKey in app/src/shared/api.ts."""
    return re.sub(r"[\s\u200b\ufeff]+", "", unicodedata.normalize("NFC", text))


def text_hash(km, en):
    """textHash in app/src/shared/checks.ts: 32-bit FNV-1a. tests/test_checked.py and checkQueue.test.ts hold them together."""
    h = 0x811C9DC5
    for b in f"{squash(km)}|{squash(en)}".encode():
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


def text_of(note):
    """What is shown of a phrase for checking (checkLines and textOf): its Khmer and its English."""
    reply = note.get("reply")
    lines = note.get("lines") or ([note, reply] if reply and not reply.get("noteId") else [note])
    return "\n".join(x["km"] for x in lines), "\n".join(x["en"] for x in lines)


def read_decks(web=WEB):
    """The decks as built, by course: the man's and the woman's for Khmer Daily."""
    return {c: [json.loads((web / f).read_text()) for f in files if (web / f).exists()] for c, files in DECK_FILES.items()}


def wordings(decks):
    """id → {hash: squashed Khmer}, for every wording a deck has of it now."""
    out = {}
    for deck in decks:
        for n in deck["notes"]:
            km, en = text_of(n)
            out.setdefault(n["id"], {})[text_hash(km, en)] = squash(km)
    return out


# ---------------------------------------------------------------- the file

def read(path=LEDGER):
    """{(id, hash): (who, month)}, and what's wrong with the lines that can't be used."""
    rows, problems = {}, []
    for i, line in enumerate(path.read_text().splitlines() if path.exists() else [], 1):
        if not line.strip() or line.startswith("#"):
            continue
        cells = line.split("\t")
        who = cells[2].split() if len(cells) == 4 else []
        if not who or not all(WHO.match(w) for w in who) or not re.fullmatch(r"[0-9a-f]{8}", cells[1]) or not re.fullmatch(r"\d{4}-\d\d", cells[3]):
            problems.append(f"{path.name} line {i}: expected id, hash, who and month with tabs between them, got {line!r}")
            continue
        key = (cells[0], cells[1])
        rows[key] = (merge_who(rows[key][0], who), min(rows[key][1], cells[3])) if key in rows else (merge_who([], who), cells[3])
    return rows, problems


def merge_who(a, b):
    """Everybody once, and the bigger number of strangers."""
    everyone = [*a, *b]
    strangers = max((int(w[4:]) for w in everyone if w.startswith("open")), default=0)
    return sorted({w for w in everyone if not w.startswith("open")}) + ([f"open{strangers}"] if strangers else [])


def add(new, path=LEDGER):
    """Puts {(id, hash): (who, month)} into the file. Returns how many lines are new. Lines that can't be read stay as they are."""
    rows, problems = read(path)
    if problems:
        sys.exit("\n".join([*problems, "Nothing written: put that right first."]))
    fresh = [k for k in new if k not in rows]
    for key, (who, month) in new.items():
        rows[key] = (merge_who(rows[key][0], who), rows[key][1]) if key in rows else (merge_who([], who), month)
    head = [line for line in path.read_text().splitlines() if line.startswith("#")]
    path.write_text("\n".join([*head, *("\t".join([id, h, " ".join(who), month]) for (id, h), (who, month) in sorted(rows.items()))]) + "\n")
    return len(fresh)


# ---------------------------------------------------------------- what the helpers said

def confirmed(answers, texts):
    """
    What counts as confirmed, from the server's answers (deploy/checks.sh --save), for the texts the decks have now:
    more helpers we know say Right than "differently", or three strangers say Right and nobody says "differently".
    A stranger's "differently" that has been dealt with no longer counts. And if the deck now says exactly what
    somebody had suggested, they have confirmed it.
    """
    votes = {}
    for a in sorted(answers, key=lambda a: a["updated_at"]):
        id, now = a["note_id"], texts.get(a["note_id"], {})
        h = text_hash(a["km"], a["en"])
        month = datetime.fromtimestamp(a["updated_at"] / 1000, timezone.utc).strftime("%Y-%m")
        vote = (a["verdict"], bool(a["open"]), month)
        if h in now and not (a["verdict"] == "change" and a["open"] and a["done"]):
            votes.setdefault((id, h), {})[a["recorder_id"]] = vote
        if a["verdict"] == "change" and a["theirs"]:
            for other, km in now.items():
                if other != h and km == squash(a["theirs"]):
                    votes.setdefault((id, other), {})[a["recorder_id"]] = ("ok", *vote[1:])
    out = {}
    for key, by in votes.items():
        def who(verdict, open):
            return [r for r, v in by.items() if v[:2] == (verdict, open)]
        known, strangers = who("ok", False), who("ok", True)
        against = len(who("change", False))
        enough = len(strangers) >= OPEN_ENOUGH and not against and not who("change", True)
        if len(known) > against or enough:
            out[key] = ([f"k{r[:3]}" for r in known] + ([f"open{len(strangers)}"] if enough else []), max(v[2] for v in by.values() if v[0] == "ok"))
    return out


# ---------------------------------------------------------------- how much

def counts(decks, rows):
    """Per app, in phrases, [checked, all]: the emergency phrases, the first 300, everything. Every Khmer wording
    of a phrase has to be checked; one whose English alone differs is asked about once (buildCheckItems in app/src/shared/checkQueue.ts)."""
    out = {}
    for course, built in decks.items():
        if not built:
            continue
        texts = wordings(built)
        notes = {n["id"]: n for d in reversed(built) for n in d["notes"]}
        order = sorted(notes.values(), key=lambda n: n["pos"])
        urgent = [i for s in built[0].get("emergency", []) for i in s["notes"] if i in notes]
        steps = {
            **({"emergency": urgent} if urgent else {}),
            "first": [n["id"] for n in order if not n.get("topic") and not n.get("adult")][:FIRST],
            "all": list(notes),
        }
        done = {i: {km for h, km in of.items() if (i, h) in rows} for i, of in texts.items()}
        out[course] = {k: [sum(set(texts[i].values()) <= done[i] for i in ids), len(ids)] for k, ids in steps.items()}
    return out


def in_words(course, c):
    name = {"km": "Khmer Daily", "en": "English Daily"}[course]
    urgent = f"Emergency {c['emergency'][0]} of {c['emergency'][1]} · " if "emergency" in c else ""
    return f"{name}: {urgent}first {c['first'][1]} phrases {c['first'][0]} · all {c['all'][0]:,} of {c['all'][1]:,}"


def write_readme(how_much, path=README):
    """The same numbers between <!-- checked --> and <!-- /checked --> in the README, if it has such a place."""
    if not path.exists():
        return
    old = path.read_text()
    lines = "\n".join(f"- {in_words(c, n)}" for c, n in how_much.items())
    new = re.sub(r"(<!-- checked -->\n).*?(<!-- /checked -->)", lambda m: f"{m[1]}{lines}\n{m[2]}", old, flags=re.S)
    if new != old:
        path.write_text(new)


def thanks(path=THANKS):
    return [line.strip() for line in path.read_text().splitlines() if line.strip() and not line.startswith("#")] if path.exists() else []


def write_checked(web=WEB, ledger=LEDGER, names=THANKS):
    """content/checked.json, for the server: the numbers and names it shows, and the texts nobody has to be asked about. Never stops a build."""
    rows, problems = read(ledger)
    decks = read_decks(web)
    texts = wordings(d for built in decks.values() for d in built)
    how_much = counts(decks, rows)
    settled = sorted(f"{id}#{h}" for id, h in rows if h in texts.get(id, {}))
    (web / "checked.json").write_text(json.dumps({"counts": how_much, "thanks": thanks(names), "texts": settled}, ensure_ascii=False, separators=(",", ":")))
    print(f"wrote app/content/checked.json: {len(settled)} texts a Khmer speaker has confirmed")
    for p in problems[:20]:
        print("  ", p)


# ---------------------------------------------------------------- by hand

def save(data, web=WEB, ledger=LEDGER, names=THANKS, readme=README):
    """deploy/checks.sh --save: `data` is {"answers": […], "thanks": [{name, n}]} from the server."""
    decks = read_decks(web)
    if not any(decks.values()):
        sys.exit("No built deck in app/content/: build first, or there is nothing to compare the answers with.")
    new = add(confirmed(data["answers"], wordings(d for built in decks.values() for d in built)), ledger)
    how_much = counts(decks, read(ledger)[0])
    write_readme(how_much, readme)
    print(f"{ledger.name}: {new} new")
    for c, n in how_much.items():
        print("  ", in_words(c, n))
    # Somebody's own words: shown as one quoted line, whatever they hold.
    waiting = [t for t in data["thanks"] if t["name"] not in thanks(names)]
    if waiting:
        print(f"Would like to be on the thank-you list ({names.name}; add them by hand, from 10 answers on, as the page promises):")
        for t in waiting:
            print(f"   {json.dumps(t['name'], ensure_ascii=False)}  {t['n']} answers")


def main():
    p = argparse.ArgumentParser(description="The phrases a Khmer speaker has confirmed (checked.tsv).")
    sub = p.add_subparsers(dest="what")
    a = sub.add_parser("add", help="somebody on GitHub confirmed these phrases, as the built decks have them now")
    a.add_argument("ids", nargs="+")
    a.add_argument("--by", required=True, metavar="gh:<login>")
    sub.add_parser("save", help="used by app/deploy/checks.sh --save: the server's answers on stdin")
    args = p.parse_args()
    if args.what == "save":
        return save(json.load(sys.stdin))
    decks = read_decks()
    if args.what == "add":
        if not GITHUB.match(args.by):
            sys.exit("--by takes gh: and the person's name on GitHub, like gh:somebody")
        texts = wordings(d for built in decks.values() for d in built)
        if gone := [i for i in args.ids if i not in texts]:
            sys.exit(f"No such phrase in the built decks: {' '.join(gone)}")
        month = datetime.now(timezone.utc).strftime("%Y-%m")
        print(f"{LEDGER.name}: {add({(i, h): ([args.by], month) for i in args.ids for h in texts[i]})} new")
    rows, problems = read()
    for line in problems:
        print(line)
    how_much = counts(decks, rows)
    if args.what == "add":
        write_readme(how_much)
    for c, n in how_much.items():
        print(in_words(c, n))
    if problems:
        sys.exit(1)


if __name__ == "__main__":
    main()
