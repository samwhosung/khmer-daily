"""The drawings: borrowed from Khmer Daily (art: on a phrase) and its own (english/art/)."""

import hashlib
import json
import re
import subprocess

from ..base import ROOT as DECK, WEB
from .text import key_of
from .base import ART_FILE, ROOT


def load_art(E, items, dialogues):
    """app/content/art-en.json: Khmer Daily's drawing of the same thing (art: <its phrase id>), and the ones in
    english/art/*.mjs. A borrowed one counts as clear without words only where both phrases say the same English."""
    source, deck = WEB / "art.json", WEB / "deck.json"
    wants = {it["id"]: it["art"] for it in items + dialogues if it.get("art")}
    own = {}
    if files := sorted((ROOT / "art").glob("*.mjs")):
        run = subprocess.run(["node", str(DECK / "art" / "own.mjs"), *map(str, files)], capture_output=True, text=True)
        if run.returncode:
            E.err("english/art", (run.stdout + run.stderr).strip())
        else:
            own = json.loads(run.stdout)
    ids = {it["id"] for it in items + dialogues}
    for i in sorted(set(own) - ids):
        E.err("english/art", f"no phrase with id {i}")
    for i in sorted(set(own) & set(wants)):
        E.err(i, "has art: and a drawing of its own in english/art: keep one")
    if not source.exists() or not deck.exists():
        print(f"no app/content/{source.name if not source.exists() else deck.name}: art: isn't checked and {ART_FILE} isn't written (npm run deck makes them in the right order)")
        return None
    theirs = json.loads(source.read_text())
    english = {n["id"]: n["en"] for n in json.loads(deck.read_text())["notes"] if not n.get("adult")}
    # "One (1)" is "one", "Airport" is "The airport".
    plain = lambda s: re.sub(r"^(the|a|an) ", "", key_of(re.sub(r"\(.*?\)", "", s)))  # noqa: E731
    # english/art/clear.txt, like art/clear.txt: own drawings that say their phrase without words.
    listed = ROOT / "art" / "clear.txt"
    told = {line.split("#")[0].strip() for line in listed.read_text().splitlines()} - {""} if listed.exists() else set()
    for i in sorted(told - set(own)):
        E.err("english/art/clear.txt", f"no drawing of its own for {i}")
    svg, clear = dict(own), sorted(told & set(own))
    for it in items + dialogues:
        a = it.get("art")
        if not a:
            continue
        if a not in theirs["svg"] or a not in english:
            E.err(f"{it['file']}:{it['id']}", f"art: Khmer Daily has no drawing for {a!r}")
            continue
        svg[it["id"]] = theirs["svg"][a]
        if a in theirs["clear"] and plain(english[a]) == plain(it.get("en") or it.get("title_en")):
            clear.append(it["id"])
    body = {"svg": dict(sorted(svg.items())), "clear": sorted(clear)}
    return {"version": hashlib.sha1(json.dumps(body, sort_keys=True).encode()).hexdigest()[:12], **body}
