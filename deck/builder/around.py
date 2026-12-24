"""What stands around the phrases: topics, headings, sets, look-alikes, the emergency page."""

import re
from collections import defaultdict

from .base import COURSE, DLG_THEME, ROOT, load_source
from .learner import for_learner, pick, present

# A set's search words, in English Daily also in Khmer.
FIND_TERMS_RE = re.compile(r"^[^,|{}]+(, [^,|{}]+)*$")


def load_packs(E, by_id, dialogue_ids, topics, path=None):
    """packs.yaml: small hand-picked sets for one occasion ("Heading out tonight"), in order."""
    topic_ids = {t.get("id") for t in topics}
    path, out, seen = path or COURSE / "packs.yaml", [], set()
    for i, p in enumerate(load_source(E, path) or []):
        where = f"packs.yaml#{i + 1}:{p.get('id')}"
        if extra := set(p) - {"id", "emoji", "title", "blurb", "notes", "adult", "cover", "send", "hear", "say", "topic", "find", "woman", "only"}:
            E.err(where, f"unknown keys {sorted(extra)}")
        p = for_learner(E, where, p, E.who)
        if p is None:
            continue
        was = len(p.get("notes") or [])
        p["notes"] = present(E, p.get("notes") or [], by_id)
        p["hear"] = present(E, p.get("hear") or [], by_id, "L")
        p["say"] = present(E, p.get("say") or [], by_id, "S")
        if p.get("cover") in E.elsewhere:
            p.pop("cover")
        if E.who == "woman" and len(p["notes"]) < min(was, 5):
            continue
        if not re.match(r"^[a-z0-9-]+$", str(p.get("id"))) or p["id"] in seen:
            E.err(where, "id must be unique kebab-case")
        seen.add(p.get("id"))
        for k in ("emoji", "title", "blurb"):
            if not isinstance(p.get(k), str) or not p[k].strip():
                E.err(where, f"{k} is missing")
        if p.get("find") is not None and not FIND_TERMS_RE.match(str(p["find"])):
            E.err(where, f'find: is what people might type when they need this set, "angry guest, complain", got {p["find"]!r}')
        ids = p.get("notes") or []
        for n in ids:
            if n not in by_id and n not in dialogue_ids:
                E.err(where, f"unknown note {n}")
        if len(ids) != len(set(ids)) or not 5 <= len(ids) <= 40:
            E.err(where, f"a pack has 5 to 40 different phrases, this one {len(set(ids))}")
        hear = p.get("hear") or []
        for n in hear:
            if n not in ids or n not in by_id or "L" not in by_id[n]["dir"]:
                E.err(where, f"hear: {n} is not one of its phrases with a listen card")
        say = p.get("say") or []
        for n in say:
            if n not in ids or n not in by_id or "S" not in by_id[n]["dir"] or n in hear:
                E.err(where, f"say: {n} is not one of its phrases with a say card, or it's in hear: too")
        if p.get("topic") is not None and p["topic"] not in topic_ids:
            E.err(where, f"unknown topic {p['topic']!r}")
        cover = p.get("cover") or (ids[0] if ids else None)
        if cover not in by_id and cover not in dialogue_ids:
            E.err(where, f"cover: unknown note {cover}")
        out.append({"id": p.get("id"), "emoji": p.get("emoji"), "title": p.get("title"), "blurb": p.get("blurb"),
                    "cover": cover, "notes": list(ids), **({"adult": True} if p.get("adult") else {}),
                    **({"hear": list(hear)} if hear else {}), **({"say": list(say)} if say else {}),
                    **({"send": True} if p.get("send") else {}), **({"find": str(p["find"])} if p.get("find") else {}),
                    **({"topic": p["topic"]} if p.get("topic") else {})})
    return out


def load_emergency(E, by_id):
    """emergency.yaml: the Emergency page's phrases under their headings, most urgent first. Everyone sees the
    page, so nothing on it belongs to a topic or is adult."""
    path, out, seen = COURSE / "emergency.yaml", [], set()
    for i, s in enumerate(load_source(E, path) or []):
        where = f"emergency.yaml#{i + 1}"
        if set(s) != {"label", "notes"} or not isinstance(s["label"], str) or not isinstance(s["notes"], list):
            E.err(where, "needs label: and notes: [ids]")
            continue
        for n in s["notes"]:
            it = by_id.get(n)
            if n in E.elsewhere:
                continue
            if it is None or n in seen:
                E.err(where, f"{n}: unknown phrase, or listed twice")
            elif "S" not in it["dir"] or it.get("adult") or it.get("topic"):
                E.err(where, f"{n}: not something everyone can say or show here (dir, adult or topic)")
            seen.add(n)
        out.append({"label": s["label"], "notes": present(E, s["notes"], by_id, "S")})
    return out


def load_groups(E, items, path=None):
    """groups.yaml: the headings inside a long theme, in the order the phrasebook shows them.
    Returns {theme: [labels]} and {note id: label}."""
    path, labels, of = path or COURSE / "groups.yaml", {}, {}
    theme_of = {it["id"]: it["theme"] for it in items}
    moved = {it["id"] for it in items if it.get("move")}
    for theme, groups in (load_source(E, path) or {}).items():
        where = f"groups.yaml:{theme}"
        groups = pick(groups, E.who)
        labels[theme] = [g.get("label") for g in groups]
        for n in (own := {it["id"]: it["heading"] for it in items if it["theme"] == theme and it.get("heading")}):
            of[n] = own[n]
            if own[n] not in labels[theme]:
                labels[theme].append(own[n])
        if len(set(labels[theme])) != len(labels[theme]) or not all(isinstance(x, str) and x for x in labels[theme]):
            E.err(where, "every group needs its own label")
        for g in groups:
            if set(g) != {"label", "notes"}:
                E.err(where, f"a group has a label and notes, got {sorted(g)}")
            for n in present(E, str(g.get("notes") or "").split(), {}):
                if theme_of.get(n) != theme:
                    if n not in moved:
                        E.err(where, f"{g.get('label')}: {n} is not a phrase of this theme")
                    continue
                if n in own:
                    continue
                if n in of:
                    E.err(where, f"{n} is in two groups: {of[n]} and {g.get('label')}")
                of[n] = g.get("label")
        if left := [n for n, t in theme_of.items() if t == theme and n not in of]:
            E.err(where, f"under no heading: {' '.join(left)} (add {'it' if len(left) == 1 else 'each'} to the notes: of one heading of {theme}:, in {path.relative_to(ROOT)})")
        used = {of.get(n) for n, t in theme_of.items() if t == theme}  # "Women's health" is empty in the man's deck
        labels[theme] = [x for x in labels[theme] if x in used]
    return labels, of


TOPICS = COURSE / "topics.yaml"
EVERYONE = "everyone"  # `topic: everyone` on a phrase whose theme belongs to a topic


def load_topics(E, items, dialogues, path=None, known=None):
    """topics.yaml: the parts of life a learner can pick ("Teaching", "Dating and my partner"), decisions/0017.
    Sets it["topic"] on every phrase and conversation: its own `topic:`, else its theme's, else none
    (it's for everyone). The app gives picked topics sooner and the others last (lib/plan.ts), so what is
    for everyone, and each topic by itself, has to stand without the other topics."""
    path = path or TOPICS
    topics, of_theme = [], {}
    themes = {it["theme"] for it in items}
    for i, t in enumerate(load_source(E, path) or []):
        where = f"topics.yaml#{i + 1}:{t.get('id')}"
        t = for_learner(E, where, t, E.who)
        if extra := set(t) - {"id", "emoji", "title", "blurb", "themes", "first", "adult"}:
            E.err(where, f"unknown keys {sorted(extra)}")
        for k in ("id", "emoji", "title", "blurb"):
            if not isinstance(t.get(k), str) or not t[k].strip():
                E.err(where, f"{k} is missing")
        for th in t.get("themes") or []:
            if th not in themes and th not in (known or THEMES):
                E.err(where, f"no theme {th!r}")
            elif th in of_theme:
                E.err(where, f"theme {th} is already in {of_theme[th]}")
            of_theme[th] = t["id"]
        topics.append(t)
    ids = {t["id"] for t in topics}
    if len(ids) != len(topics):
        E.err("topics.yaml", "two topics with the same id")
    for it in items + dialogues:
        own = it.get("topic")
        if own not in (None, EVERYONE, *ids):
            E.err(f"{it['file']}:{it['id']}", f"topic: no topic {own!r} in topics.yaml")
        it["topic"] = None if own == EVERYONE else own or of_theme.get(it["theme"])
    by_id = {it["id"]: it for it in items}
    for it in items:
        q = by_id.get(it.get("after") or "")
        if q and q["topic"] and q["topic"] != it["topic"]:
            E.err(f"{it['file']}:{it['id']}", f"after: {q['id']} is in the topic {q['topic']}, which this learner may not have picked")
    for t in topics:
        for n in t["first"] if isinstance(t.get("first"), list) else []:
            if n not in E.elsewhere and (n not in by_id or by_id[n]["topic"] not in (None, t["id"])):
                E.err(f"topics.yaml:{t['id']}", f"first: {n} is neither one of its phrases nor for everyone")
        t["first"] = [n for n in t.get("first") or [] if n in by_id]
    return topics


def check_topic_talks(E, items, dialogues):
    """A conversation should be understandable from everyone's phrases and its own topic's."""
    lanes = defaultdict(set)
    for it in items:
        lanes[it["topic"]] |= {w for w, _ in it["toks"]}
    for d in dialogues:
        words = {w for w, _ in d["toks"]}
        missing = words - lanes[None] - (lanes[d["topic"]] if d["topic"] else set())
        if len(missing) > 0.2 * len(words):
            E.warn(f"{d['file']}:{d['id']}", f"{len(missing)} of its {len(words)} words are only taught in topics the learner may not have picked: "
                   + " ".join(sorted(missing)))


FAMILIES = COURSE / "families.yaml"


def load_families(E, by_id, path=None):
    """families.yaml → {id: [family number, …]}: phrases people mix up (one small word apart, or
    the same English), which the study order keeps well apart."""
    of, path = defaultdict(list), path or FAMILIES
    for n, fam in enumerate(load_source(E, path) or []):
        ids = fam.get("ids") if isinstance(fam, dict) else None
        if not isinstance(ids, list) or len(ids) < 2 or not fam.get("why"):
            E.err(f"families.yaml#{n + 1}", "needs ids: [two or more note ids] and why: what gets mixed up")
            continue
        for i in present(E, ids, by_id):
            if i not in by_id:
                E.err(f"families.yaml#{n + 1}", f"no phrase with id {i!r}")
            elif n not in of[i]:
                of[i].append(n)
    return of


# In the order the phrasebook shows them: what everybody needs, then the parts of life one can pick (topics.yaml).
THEMES = {
    "basics": ("Basics", "👋"), "learning": ("Learning Khmer", "🗣️"), "smalltalk": ("Small talk", "💬"),
    "numbers": ("Numbers & money", "🔢"), "food": ("Food & drink", "🍜"), "market": ("Market", "🛒"),
    "transport": ("Getting around", "🛺"), "home": ("Home", "🏠"), "phone": ("Phone", "📱"),
    "time": ("Time & plans", "🕒"), "friends": ("Friends", "👥"), "reactions": ("Reactions & feelings", "😄"),
    "family": ("Family", "👪"), "street": ("Street & neighbors", "🏘️"), "health": ("Health", "💊"),
    "emergency": ("Emergencies", "🚨"), "looks": ("Hair, nails & clothes", "💇"),
    "festivals": ("Ceremonies & holidays", "🎉"), DLG_THEME: ("Conversations", "🎧"),
    "work": ("At work", "💼"), "school": ("At school", "🏫"), "village": ("Host family & village", "🌾"),
    "renting": ("Renting, repairs, cleaner", "🔑"), "travel": ("Trips & temples", "🧳"), "kids": ("Kids & nanny", "🧒"),
    "love": ("Love", "❤️"), "massage": ("Massage", "💆"), "drinking": ("Drinking", "🍻"), "bar": ("Bars", "🎱"),
    "bedroom": ("Bedroom", "🔥"),
}


def topics_export(topics):
    return [{"id": t["id"], "emoji": t["emoji"], "title": t["title"], "blurb": t["blurb"],
             **({"first": t["first"]} if t["first"] else {}), **({"adult": True} if t.get("adult") else {})} for t in topics]


def topic_fields(it):
    """What the app needs to put a phrase or conversation in a learner's own order (lib/plan.ts)."""
    return {**({"topic": it["topic"]} if it.get("topic") else {}), **({"after": it["after"]} if it.get("after") else {})}
