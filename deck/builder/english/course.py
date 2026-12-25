"""Say English, from the files to the app: the steps in order."""

import hashlib
import json
from collections import Counter
from datetime import datetime, timezone

from ..around import check_topic_talks, load_families, load_packs, load_topics, topics_export
from ..audio import make_sounds, sync_audio
from ..base import Errors, OUT, SAY_DELAY, WEB, stop_on
from ..cards import card_ids
from ..ledger import RETIRED, SHIPPED, read_ids
from ..order import check_after, order_items, place_dialogues, practice_orders
from ..questions import write_questions
from .base import ART_FILE, BANDS, DECK_FILE, ROOT, THEMES
from .words import add_words, load_lexicon
from .notes import add_pieces, check_links, check_same_texts, load_dialogues, load_items
from .order import check_khmer_titles, check_pack_topics, cue_leads, level_cutoffs, line_links, load_groups, load_starter, reply_links
from .audio import audio
from .patterns import export_patterns, load_patterns
from .sounds import export_sounds, load_sounds
from .numbers import number_drill
from .art import load_art
from .export import export_lexicon, export_notes


def compose(E):
    """Everything in english/, checked and in order. Returns the deck's body, its sounds to make and the drawings."""
    lex = load_lexicon(E)
    entries = set(lex)
    items = load_items(E)
    dialogues = load_dialogues(E, {i["id"] for i in items})
    by_id = {i["id"]: i for i in items}
    check_same_texts(E, items)
    same_as = check_links(E, items, by_id)
    add_words(E, items, dialogues, lex)
    add_pieces(E, items)
    topics = load_topics(E, items, dialogues, ROOT / "topics.yaml", THEMES)
    check_khmer_titles(E, "topics.yaml", topics, ("title", "blurb"))
    check_topic_talks(E, items, dialogues)
    starter = load_starter(E, by_id)
    families = load_families(E, by_id, ROOT / "families.yaml")
    groups = load_groups(E, items + dialogues)
    packs = load_packs(E, by_id, {d["id"] for d in dialogues}, topics, ROOT / "packs.yaml")
    check_khmer_titles(E, "packs.yaml", packs, ("title", "blurb"))
    check_pack_topics(E, packs, items + dialogues)
    patterns = load_patterns(E, items, by_id, lex)
    sounds = load_sounds(E, lex)
    prices = number_drill(E)
    art = load_art(E, items, dialogues)
    cards = card_ids(items, dialogues)
    for cid in sorted(cards & read_ids(RETIRED["en"])):
        E.err(cid, "is a living card: take it out of english/ids/retired.txt, or nobody would notice it going missing")
    for cid in sorted(read_ids(SHIPPED["en"]) - cards - read_ids(RETIRED["en"])):
        E.err(cid, "card was shipped and is gone: learners' progress is keyed on it. Restore it (a reply card goes with its "
                   "reply, reply_by: them or L; a scene card with scene: or S; a turn card with turn: false), or list it in "
                   "english/ids/retired.txt with a reason")
    stop_on(E)

    ordered = order_items(items, families, starter=starter)
    check_after(E, ordered)
    sequence = place_dialogues(ordered, dialogues, len(starter), {w: {"roman": w} for it in items + dialogues for w, _ in it["toks"]}, E)
    levels = level_cutoffs(sequence, {i["id"] for i in starter})
    leads = cue_leads(E, items, dialogues, sequence)
    stop_on(E)

    links, lines_by = reply_links(items), line_links(items, dialogues)
    practice = practice_orders(sequence, links, lines_by)
    jobs = []
    notes = export_notes(sequence, jobs, practice, links, lines_by, leads, groups, same_as)
    used = {c["km"] for n in notes for w in (n["words"], n.get("reply", {}).get("words", []), *(ln["words"] for ln in n.get("lines", []))) for c in w}
    used |= {w["km"] for p in patterns for s in p["items"] for w in s["words"]} | {w for g in sounds for w in g["examples"]}
    themes = [{"id": t, "label": THEMES[t][0], "emoji": THEMES[t][1], **({"groups": groups[0][t]} if groups[0].get(t) else {})}
              for t in THEMES if any(n["theme"] == t for n in notes)]
    # A topic is a choice in the first run: it's offered once it has phrases.
    filled = {i["topic"] for i in items}
    empty = [t["id"] for t in topics if t["id"] not in filled]
    body = {"course": "en", "sayDelay": SAY_DELAY, "themes": themes, "notes": notes, "lexicon": export_lexicon(used, lex, sounds, jobs),
            "levels": levels, "topics": topics_export([t for t in topics if t["id"] in filled]),
            "drill": {"prices": [{**p, **dict(zip(("audio", "audioSlow"), audio(p["spk"], p["r"], jobs)))} for p in prices]}}
    if packs:
        body["packs"] = packs
    if patterns:
        body["patterns"] = export_patterns(patterns, jobs)
    if sounds:
        body["sounds"] = export_sounds(sounds, jobs)
    report(E, items, dialogues, sequence, body, empty, entries, art)
    return body, jobs, art


def report(E, items, dialogues, sequence, body, empty, entries, art):
    dirs, bands = Counter(i["dir"] for i in items), Counter(i["band"] for i in items)
    notes, listed = body["notes"], lambda xs: " ".join(f"{k or 'everyone'}:{n}" for k, n in xs.most_common())
    print(f"{len(items)} notes → {sum(len(i['dir']) for i in items)} cards "
          f"(L {dirs['L']}, S {dirs['S']}, LS {dirs['LS']}); bands " + " ".join(f"{b}:{bands[b]}" for b in BANDS))
    print("themes: " + listed(Counter(i["theme"] for i in items)))
    print("topics: " + listed(Counter(i["topic"] for i in items)) + (f"; not offered yet, no phrases: {' '.join(empty)}" if empty else ""))
    print(f"dialogues: {len(dialogues)}")
    kinds = Counter(k for n in notes for k in n.get("practice", {}))
    print("practice cards: " + ", ".join(f"{kinds[k]} {k}" for k in ("reply", "scene", "turn")))
    print("levels: " + ", ".join(f"{l['level']} skips the first {l['pos']} of {len(sequence)}" for l in body["levels"]))
    print(f"words: {len(body['lexicon'])} in use, {len(entries - set(body['lexicon']))} in the lexicon that no phrase uses; "
          f"build it up: {sum('chunks' in n for n in notes)}; search words: {sum('find' in n for n in notes)}; "
          f"drawings: {len(art['svg']) if art else '?'}")
    print(f"packs: {len(body.get('packs', []))}; patterns: {len(body.get('patterns', []))} "
          f"({sum(len(p['items']) for p in body.get('patterns', []))} sentences); sounds: {len(body.get('sounds', []))} guides; "
          f"number drill: {len(body['drill']['prices'])}")
    OUT.mkdir(exist_ok=True)
    (OUT / "order-en.tsv").write_text("".join(
        f"{p}\t{it['id']}\t{it['band']}\t{it.get('dir', 'L')}\t{it.get('en') or it.get('title_en')}\t{it.get('km') or it.get('title')}\t{it['topic'] or ''}\n"
        for p, it in enumerate(sequence)))
    spelled = lambda chips: " + ".join(f"{c['r']} = {c['g']}" for c in chips)  # noqa: E731
    rows = []
    for n in notes:
        rows += [(f"{n['id']} {i}", ln["r"], ln["km"], spelled(ln["words"]), "") for i, ln in enumerate(n["lines"], 1)] if n.get("lines") else [
            (n["id"], n["r"], n["km"], spelled(n["words"]), " / ".join(c["r"] for c in n.get("chunks", [])))]
        if n.get("reply"):
            rows.append((f"{n['id']} reply", n["reply"]["r"], n["reply"]["km"], spelled(n["reply"]["words"]), ""))
    rows += [(s["id"], s["r"], s["km"], spelled(s["words"]), "") for p in body.get("patterns", []) for s in p["items"]]
    (OUT / "words-en.tsv").write_text("".join("\t".join(r) + "\n" for r in rows))
    (OUT / "warnings-en.txt").write_text("".join(w + "\n" for w in E.warnings))
    if E.warnings:
        print(f"{len(E.warnings)} warnings (see out/warnings-en.txt)")


def run(args):
    E = Errors()
    try:
        body, jobs, art = compose(E)
    except (TypeError, AttributeError, KeyError):
        stop_on(E)  # a text where a list should be trips up what comes after: say what was found first
        raise
    if args.check:
        return
    make_sounds(jobs, args.no_sound, "english")
    version = hashlib.sha1(json.dumps(body, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12]
    deck = {"version": version, "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            **({"noSound": True} if args.no_sound else {}), **body}  # deploy.sh refuses a deck with noSound
    WEB.mkdir(parents=True, exist_ok=True)
    (WEB / DECK_FILE).write_text(json.dumps(deck, ensure_ascii=False, separators=(",", ":")))
    if art:
        (WEB / ART_FILE).write_text(json.dumps(art, ensure_ascii=False, separators=(",", ":")))
        print(f"wrote app/content/{ART_FILE} ({art['version']}): {len(art['svg'])} drawings, {len(art['clear'])} clear without words")
    print(f"wrote app/content/{DECK_FILE} ({version}): {len(body['notes'])} notes")
    write_questions()
    if args.no_sound:
        return
    files = {j[0] for j in jobs}
    stale = sync_audio(files)
    print(f"{len(files)} audio files ({stale} stale removed)")
