"""The study order: the starter, the bands, conversations in between, practice cards, starting levels."""

import math
from collections import Counter, defaultdict
from itertools import islice

from .base import COURSE, SAY_DELAY
from .learner import pick
from .cards import reply_card, scene_card, turn_card

DLG_PERCENTILE = 0.8    # a dialogue waits until the phrases teaching this share of its words are in (as in the app: lib/plan.ts)
DLG_MARGIN = 12         # ...plus this many positions, so the words have had a few reviews
DLG_TINY_MARGIN = 6     # ...or this many for the tiny ones of the first weeks (band 1), which may come inside the starter
DLG_SPACING = 20        # phrase notes between two dialogues, at least (fewer if there are many:
DLG_MIN_GAP = 6         # never more than half the room per dialogue, never fewer than DLG_MIN_GAP)
DLG_STARTER = 120       # none of band 2 and up among the first phrases of the starter
STARTER = COURSE / "starter.txt"


def load_starter(by_id, who="man", E=None, path=None):
    """The items listed in khmer/starter.txt, in that order. `[yes-male|yes-female]`: his|hers.
    Everybody starts here, so a phrase of a topic one may not have picked doesn't belong in it, and each line needs
    a phrase in his deck and in hers."""
    starter, path = [], path or STARTER
    if path.exists():
        for line in path.read_text().splitlines():
            sid = pick(line.split("#")[0].strip(), who)
            if E and sid and sid not in by_id:
                E.err("starter.txt", f"no phrase {sid} in the {who}'s deck (his and hers differ? [his-id|her-id])")
            if sid and sid in by_id and by_id[sid] not in starter:
                starter.append(by_id[sid])
                if E and by_id[sid].get("topic"):
                    E.err("starter.txt", f"{sid} belongs to the topic {by_id[sid]['topic']}; the first weeks are for everyone")
    return starter


FAMILY_GAP = 90  # phrases between two look-alikes: about 10 study days at 15 new cards a day


def order_items(items, families=None, who="man", starter=None):
    """Study order.

    1. khmer/starter.txt (one id per line, # comments) comes first, in that
       exact order: the hand-picked first weeks and months.
    2. Then band by band. Within a band every theme file advances
       proportionally through its own authored order (themes interleave
       evenly), and a small look-ahead window prefers cards that add fewer
       new words and avoids the same theme twice in a row. Items added later
       (`since: <date>`) advance on their own count, so a batch of additions
       is spread through its band instead of all coming at its end.
    An item with `after: <id>` never comes before that item, and members of a
    look-alike family (families.yaml) stay FAMILY_GAP phrases apart as long as
    the band has anything else to offer (the hand-picked starter is left alone).
    """
    by_id = {i["id"]: i for i in items}
    starter = load_starter(by_id, who) if starter is None else starter
    known, ordered, placed, last_file = set(), [], set(), None
    families, seen_at = families or {}, {}  # family number → position of its latest member

    def crowded(it):
        return any(len(ordered) - seen_at.get(f, -FAMILY_GAP) < FAMILY_GAP for f in families.get(it["id"], ()))

    def place(it):
        nonlocal last_file
        for f in families.get(it["id"], ()):
            seen_at[f] = len(ordered)
        ordered.append(it)
        placed.add(it["id"])
        known.update(w for w, _ in it["toks"])
        last_file = it["file"]

    for it in starter:
        place(it)
    rest = [i for i in items if i["id"] not in placed]
    for band in range(1, 6):
        in_band = [i for i in rest if i["band"] == band]
        batch = lambda i: (i["file"], str(i.get("since") or ""))
        size, rank = Counter(batch(i) for i in in_band), defaultdict(int)
        for it in sorted(in_band, key=lambda i: (i["file"], i["pos"])):
            it["_frac"] = (rank[batch(it)] + 0.5) / size[batch(it)]
            rank[batch(it)] += 1
        queue = sorted(in_band, key=lambda i: (i["_frac"], i["file"]))
        while queue:
            ready = lambda: (i for i in queue if not i.get("after") or i["after"] in placed or i["after"] not in by_id)
            window = list(islice((i for i in ready() if not crowded(i)), 5)) or list(islice(ready(), 5)) or queue[:5]

            def score(j_it):
                j, it = j_it
                new = len({w for w, _ in it["toks"]} - known)
                return min(new, 4) * 0.6 + j * 0.5 + (1.5 if it["file"] == last_file else 0)

            _, best = min(enumerate(window), key=score)
            queue.remove(best)
            place(best)
    return ordered


def check_after(E, ordered):
    """An answer (`after:`) whose question sits in a later band would be learned long before it."""
    at = {it["id"]: p for p, it in enumerate(ordered)}
    for it in ordered:
        if at.get(it.get("after"), -1) > at[it["id"]]:
            E.err(f"{it['file']}:{it['id']}", f"comes before {it['after']}, though it says after: that one. Give them the same band")


def place_dialogues(ordered, dlgs, n_starter, lex, E):
    """Slot the dialogues into the phrase order; returns the merged study order.

    A dialogue waits for its words: it comes DLG_MARGIN positions after the
    phrase that first teaches the DLG_PERCENTILE-th of them (words no phrase
    teaches stay unknown). Never inside the starter, never before its band's
    phrases begin (a tiny one, band 1, only waits for its words), and at least DLG_MIN_GAP phrases after the previous
    dialogue (DLG_SPACING, less when there are many). Phrases keep their
    relative order. Sets d["_slot"] = how many phrases come before it,
    d["_untaught"] = its words no phrase teaches.
    """
    first = {}
    for i, it in enumerate(ordered):
        for w, _ in it["toks"]:
            first.setdefault(w, i)
    band_start = {6: len(ordered)}
    for i in range(n_starter, len(ordered)):
        band_start.setdefault(ordered[i]["band"], i)
    for b in range(5, 0, -1):  # a band with no phrases starts where the next one does
        band_start.setdefault(b, band_start[b + 1])

    for d in dlgs:
        words = {w for w, _ in d["toks"]}
        taught = sorted(first[w] for w in words if w in first)
        anchor = taught[min(math.ceil(DLG_PERCENTILE * len(words)), len(taught)) - 1] if taught else -1
        d["_slot"] = min(anchor + 1 + DLG_TINY_MARGIN if d["band"] == 1 else max(anchor + 1 + DLG_MARGIN, band_start[d["band"]], n_starter), len(ordered))
        d["_untaught"] = sorted(words - set(first))
    gap = max(DLG_MIN_GAP, min(DLG_SPACING, (len(ordered) - n_starter) // max(1, 2 * len(dlgs))))
    prev = None
    for d in sorted(dlgs, key=lambda d: (d["_slot"], d["band"], d["id"])):
        if prev is not None:
            d["_slot"] = min(max(d["_slot"], prev + gap), len(ordered))
        prev = d["_slot"]

    by_slot = defaultdict(list)
    for d in sorted(dlgs, key=lambda d: (d["_slot"], d["band"], d["id"])):
        by_slot[d["_slot"]].append(d)
    merged = []
    for i in range(len(ordered) + 1):
        merged += by_slot.get(i, [])
        if i < len(ordered):
            merged.append(ordered[i])

    # Dialogues whose words come late in the deck: worth a simpler word or a later band.
    at = {id(it): n + 1 for n, it in enumerate(merged)}
    for d in dlgs:
        landed = ordered[d["_slot"] - 1]["band"] if d["_slot"] else 1
        if landed > d["band"] and d["_slot"] > n_starter:  # the starter mixes bands on purpose
            late = sorted((w for w in {w for w, _ in d["toks"]} if first.get(w, -1) >= band_start[d["band"] + 1]),
                          key=lambda w: (first[w], w))
            E.warn(f"{d['file']}:{d['id']}",
                   f"band {d['band']} but lands at #{at[id(d)]}, among band {landed} phrases; words first taught "
                   "later: " + " ".join(f"{w} {lex[w]['roman']} (#{at[id(ordered[first[w]])]})" for w in late))
    return merged


def card_order(it, p, kind):
    """A card's place in the app's new-card order (shared/content.ts deckCards): listen at the
    note's position, say SAY_DELAY later (+0.5), or at the position for a say-only note."""
    if kind == "say" and "L" in it["dir"]:
        return p + SAY_DELAY + 0.5
    return p


def practice_orders(sequence, reply_links, line_links=None):
    """{note id: {kind: order}} for the practice cards, on the note-position scale: each comes
    right after the last card it builds on (the app also waits until those have settled for a
    few days). reply: the note's listen card and the reply's own phrase; scene: the say card;
    turn: the dialogue. The small offsets only keep the order stable."""
    pos = {it["id"]: p for p, it in enumerate(sequence)}
    by_id = {it["id"]: it for it in sequence}
    out = defaultdict(dict)
    for p, it in enumerate(sequence):
        if it.get("dlg"):
            if turn_card(it):
                # After the dialogue's listen card and the phrases his lines are (line_links).
                after = [p] + [card_order(by_id[n], pos[n], "say" if "S" in by_id[n]["dir"] else "listen")
                               for n in (line_links or {}).get(it["id"], {}).values()]
                out[it["id"]]["turn"] = max(after) + 0.3
            continue
        if reply_card(it):
            after = [card_order(it, p, "listen")]
            link = reply_links.get(it["id"])
            if link:
                other = by_id[link]
                after.append(card_order(other, pos[link], "say" if "S" in other["dir"] else "listen"))
            out[it["id"]]["reply"] = max(after) + 0.1
        if scene_card(it):
            out[it["id"]]["scene"] = card_order(it, p, "say") + 0.2
    return {k: {kind: round(v, 2) for kind, v in d.items()} for k, d in out.items()}


# "Where are you starting?" in the app: level k skips bands 1..k. The app goes by each phrase's own band
# (levelSkips in app/src/shared/content.ts), so a band 2 line in the starter stays for level 1. The positions
# are for apps from before that rule.
LEVELS = (1, 2, 3)


def level_cutoffs(sequence, starter_ids):
    """For each level, the first position it doesn't skip: past the starter, band > level."""
    out = []
    for k in LEVELS:
        pos = next((p for p, it in enumerate(sequence) if it["id"] not in starter_ids and int(it["band"]) > k), len(sequence))
        out.append({"level": k, "pos": pos})
    return out
