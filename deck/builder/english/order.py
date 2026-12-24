"""What comes when and what belongs together: the starter, the levels, links between phrases, headings."""

from collections import Counter, defaultdict

from .. import around, order
from ..base import OUT, load_source
from ..cues import answer_links, check_cues, lead_of, write_cues
from .base import BANDS, ROOT, check_km, norm_en


def load_starter(E, by_id):
    """starter.txt: the first two weeks, hand-picked, in order."""
    path = ROOT / "starter.txt"
    ids = [s for line in (path.read_text().splitlines() if path.exists() else []) if (s := line.split("#")[0].strip())]
    for i in ids:
        if i not in by_id:
            E.err("starter.txt", f"no phrase with id {i}")
        elif by_id[i].get("topic"):
            E.err("starter.txt", f"{i} belongs to the topic {by_id[i]['topic']}: the start is for everyone")
    if len(set(ids)) != len(ids):
        E.err("starter.txt", f"listed twice: {', '.join(sorted(i for i, n in Counter(ids).items() if n > 1))}")
    return order.load_starter(by_id, path=path)


def level_cutoffs(sequence, starter_ids):
    """Level k leaves out everything before the first card of band k + 1 after the starter (whose own bands
    don't count). topicPos 0: it never leaves out phrases of a topic the learner picked, because whoever
    knows some English can still be new to "Do you have a reservation?"."""
    top = max((int(it["band"]) for it in sequence), default=1)
    return [{"level": k, "pos": next(p for p, it in enumerate(sequence) if it["id"] not in starter_ids and it["band"] > k), "topicPos": 0}
            for k in BANDS if k < top and any(it["band"] > k and it["id"] not in starter_ids for it in sequence)]


def reply_links(items):
    """A reply that is word for word another phrase (its English) is that phrase."""
    by_en = defaultdict(list)
    for it in items:
        by_en[norm_en(it["en"])].append(it)
    out = {}
    for it in items:
        if it["reply"]:
            same = [o for o in by_en.get(norm_en(it["reply"][0]), []) if o["id"] != it["id"]]
            if same:
                out[it["id"]] = same[0]["id"]
    return out


def line_links(items, dialogues):
    """{dialogue id: {line index: note id}}: the learner's lines that are word for word a phrase."""
    by_en = defaultdict(list)
    for it in items:
        by_en[norm_en(it["en"])].append(it)
    out = defaultdict(dict)
    for d in dialogues:
        for i, ln in enumerate(d["lines"]):
            if ln.get("you") and by_en.get(norm_en(ln["en"])):
                out[d["id"]][i] = by_en[norm_en(ln["en"])][0]["id"]
    return out


def cue_leads(E, items, dialogues, sequence):
    """{id: lead} (decisions/0010). The Say front shows the cue, else the ctx: this course's
    ctx was written for both sides (it supplies the subject a Khmer prompt drops)."""
    by_id = {i["id"]: i for i in items}
    answers = answer_links(items, reply_links(items), {it["id"]: p for p, it in enumerate(sequence)})
    leads = {it["id"]: lead_of(it, answers, by_id, lambda it: True) for it in items}
    leads.update({d["id"]: ({"hear": str(d["ctx"])} if d.get("ctx") else {}) for d in dialogues})
    check_cues(E, items, answers, leads, by_id, english=False, prompt=lambda it: it["km"])
    write_cues(OUT / "cues-en.tsv", items, leads, by_id)
    return leads


def load_groups(E, notes):
    """groups.yaml, and every heading: on a phrase is one of its theme's labels there (a typo would make a heading of its own)."""
    path = ROOT / "groups.yaml"
    try:
        listed = {t: [g.get("label") for g in gs] for t, gs in (load_source(E, path) or {}).items()}
    except (AttributeError, TypeError) as e:
        E.err(path.name, f"each theme has a list of groups with label: and notes: ({e})".replace("\n", " "))
        return {}, {}
    for theme, labels in listed.items():
        for label in labels:
            check_km(E, f"{path.name}:{theme}", str(label), "label")
    for it in notes:
        if it.get("heading") and it["heading"] not in listed.get(it["theme"], []):
            E.err(f"{it['file']}:{it['id']}", f"heading {it['heading']!r} isn't a label of {it['theme']} in groups.yaml: a typo, or add it there first")
    return around.load_groups(E, notes, path)


def check_pack_topics(E, packs, notes):
    """A set without topic: is for everyone, so it can't bring up what only one topic has."""
    topic = {n["id"]: n["topic"] for n in notes}
    for p in packs:
        if not p.get("topic") and (theirs := [f"{i} ({topic[i]})" for i in p["notes"] if topic.get(i)]):
            E.warn(f"packs.yaml:{p['id']}", f"a set for everyone with a topic's phrases: {', '.join(theirs)} (topic: on the set, or topic: everyone on the phrase)")


def check_khmer_titles(E, name, things, keys):
    for t in things:
        for k in keys:
            check_km(E, f"{name}:{t.get('id')}", str(t.get(k) or ""), k)
