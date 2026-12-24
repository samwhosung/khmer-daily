"""The ledgers: every card id that has ever gone live, and the ones retired on purpose.

People's progress is keyed on these ids, so a card that's live may never silently vanish: the builds stop when
one is gone. A build never writes these files. `npm run deck -- --release` adds the new ids right before a release, and
app/deploy/deploy.sh takes nothing to production that isn't listed. So an id somebody only tried out never gets
in, and one that goes live can't be missed.

The lists can't see that they are old themselves: a folder somebody forgot to `git pull` has an old deck and the old
list to it. So deploy.sh also fetches the decks that are live (LIVE_DECKS, a folder), and what they have must be here.
"""

import json
import os
from pathlib import Path

from .base import COURSE, ROOT, WEB

SHIPPED = {"man": COURSE / "ids" / "shipped.txt", "woman": COURSE / "ids" / "shipped-woman.txt", "en": ROOT / "english" / "ids" / "shipped.txt"}
RETIRED = {"man": COURSE / "ids" / "retired.txt", "woman": COURSE / "ids" / "retired-woman.txt", "en": ROOT / "english" / "ids" / "retired.txt"}
BUILT = {"man": "deck.json", "woman": "deck-woman.json", "en": "deck-en.json"}


def read_ids(path):
    """Ids from a ledger file: first word of each line; blank lines and # comments skipped."""
    if not path.exists():
        return set()
    return {l.split()[0] for l in path.read_text().splitlines() if l.strip() and not l.startswith("#")}


def built_cards(deck):
    """The card ids of a built deck, as the app makes them from its notes (deckCards in app/src/shared/content.ts)."""
    out = set()
    for n in deck["notes"]:
        out |= {f"{n['id']}:{kind}" for kind, d in (("listen", "L"), ("say", "S")) if d in n["dir"]}
        out |= {f"{n['id']}:{kind}" for kind in n.get("practice", {})}
    return out


def some(ids):
    return " ".join(ids[:8]) + (" …" if len(ids) > 8 else "")


def live_cards(name):
    """The card ids of the deck that is live now, as deploy.sh fetched it. Empty if nobody asked for the comparison, or if
    the site doesn't have this deck yet."""
    folder = os.environ.get("LIVE_DECKS")
    if not folder:
        return set()
    if not Path(folder).is_dir():
        raise SystemExit(f"LIVE_DECKS={folder} is no folder")
    path = Path(folder) / name
    return built_cards(json.loads(path.read_text())) if path.exists() else set()


def release(only_look):
    """Compares the built decks with the ledgers and with what is live, and adds the new ids, or with `only_look` only
    says what's missing. Writes nothing if anything is wrong. False: these decks can't go live like this."""
    problems, new = [], {}
    for who, name in BUILT.items():
        if not (WEB / name).exists():
            problems.append(f"app/content/{name} is missing: run npm run deck -- --sounds first")
            continue
        deck = json.loads((WEB / name).read_text())
        if deck.get("noSound"):
            problems.append(f"app/content/{name} was built without sounds: run npm run deck -- --sounds first")
            continue
        cards, shipped, retired = built_cards(deck), read_ids(SHIPPED[who]), read_ids(RETIRED[who])
        if lost := sorted(live_cards(name) - cards - retired):
            problems.append(f"app/content/{name} lacks {len(lost)} cards that people have on the live site right now: {some(lost)}. "
                            "Most likely this folder is older than what is live: git pull, then npm run deck -- --sounds. "
                            f"(Taken out on purpose? Then they belong in deck/{RETIRED[who].relative_to(ROOT)})")
        if gone := sorted(shipped - cards - retired - set(lost)):
            problems.append(f"app/content/{name} lacks {len(gone)} cards that are live, and people's progress with them: {some(gone)}. "
                            "Build it again from the newest phrases (npm run deck -- --sounds)")
        new[who] = sorted(cards - shipped)
        if new[who] and only_look:
            problems.append(f"app/content/{name} has {len(new[who])} new cards that {SHIPPED[who].relative_to(ROOT)} doesn't list: {some(new[who])}. "
                            "Run npm run deck -- --release and commit the file")
    if problems:
        print("\n".join(problems))
        return False
    for who, ids in new.items():
        if ids:
            path = SHIPPED[who]
            text = path.read_text() if path.exists() else ""
            path.write_text(text + ("\n" if text and not text.endswith("\n") else "") + "".join(c + "\n" for c in ids))
        print(f"{SHIPPED[who].relative_to(ROOT)}: " + (f"{len(ids)} new cards added, commit this file" if ids else "every card is listed"))
    return True
