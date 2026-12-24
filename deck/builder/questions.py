"""What people who speak Khmer are asked: questions.yaml, ways.yaml and situations.tsv → app/content/questions.json.

    questions.yaml   what we'd like to know, most important first: a situation and other ways to say it, or a question
    ways.yaml        other ways to say a phrase, for whoever says that ours isn't right: they tap instead of typing
    situations.tsv   Khmer Daily's context lines (`ctx`) in Khmer: who says a phrase, and where

(app/ARCHITECTURE.md "Checking phrases".) Both builds write the file, once the decks of both courses are there: a
question may be about either. And with it content/checked.json: what is confirmed already (tools/checked.py).
"""

import json

from tools.checked import squash, text_of, write_checked

from .base import ROOT, WEB, load_yaml

QUESTIONS = ROOT / "questions.yaml"
WAYS = ROOT / "ways.yaml"
SITUATIONS = ROOT / "situations.tsv"
KEYS = {"id", "km", "en", "ask", "ask_km", "or", "course"}
MAX_TEXT = 120  # three lines or four on a small phone
MAX_WAYS = 3


def sentence(text):
    """The same sentence, whatever stands at its end (sentence in app/src/shared/checkQueue.ts)."""
    return squash(text).translate(dict.fromkeys(map(ord, "?!.,។៕…\"'“”()")))


def phrases_of(decks):
    """{id: its Khmer in every deck}; a conversation has none, since no single sentence can stand for it."""
    out = {}
    for deck in decks:
        for n in deck["notes"]:
            out.setdefault(n["id"], set()).update([] if n.get("lines") else [text_of(n)[0].split("\n")[0]])
    return out


def why_not(ways, ours):
    """What is wrong with other ways to say `ours` (its wordings), or None."""
    if not isinstance(ways, list) or not 0 < len(ways) <= MAX_WAYS:
        return f"one to {MAX_WAYS} other ways, as a list, got {ways!r}"
    if not ours:
        return "a conversation can't have other ways: no single sentence stands for it"
    seen = {sentence(km) for km in ours}
    for way in ways:
        if not isinstance(way, str) or not 0 < len(way.strip()) <= MAX_TEXT:
            return f"another way is a text of at most {MAX_TEXT} letters, got {way!r}"
        if sentence(way) in seen:
            return f"{way} is the phrase itself, or there twice"
        seen.add(sentence(way))
    return None


def read(rows, phrases):
    """The questions as the app gets them, and what's wrong with the others. `phrases`: phrases_of the built decks."""
    out, problems = [], []
    for i, q in enumerate(rows or []):
        where = f"questions.yaml #{i + 1}"
        if not isinstance(q, dict) or set(q) - KEYS or bool(q.get("id")) == bool(q.get("km") and q.get("en")) or q.get("course") not in (None, "en"):
            problems.append(f"{where}: a question has `ask`, `ask_km`, and an `id` or else `km` and `en` (and `course: en`), got {q!r}")
            continue
        where += f" ({q.get('id') or q['km']})"
        texts = {k: str(q.get(k) or "").strip() for k in ("ask", "ask_km")}
        if bad := [k for k, text in texts.items() if not 0 < len(text) <= MAX_TEXT]:
            problems.append(f"{where}: `{'` and `'.join(bad)}` missing or longer than {MAX_TEXT} letters")
        elif q.get("id") and q["id"] not in phrases:
            problems.append(f"{where}: no such phrase in any deck")
        elif "or" in q and (wrong := why_not(q["or"], phrases[q["id"]] if q.get("id") else {q["km"]})):
            problems.append(f"{where}: {wrong}")
        else:
            out.append({
                **{k: str(q[k]).strip() for k in ("id", "km", "en", "course") if q.get(k)},
                "ask": texts["ask"], "askKm": texts["ask_km"],
                **({"or": [way.strip() for way in q["or"]]} if "or" in q else {}),
            })
    return out, problems


def read_ways(rows, phrases):
    """{id: other ways} as the app gets them, and what's wrong with the others."""
    if not isinstance(rows or {}, dict):
        return {}, ["ways.yaml: one line a phrase, `id: [another way, …]`"]
    out, problems = {}, []
    for id, ways in (rows or {}).items():
        wrong = "no such phrase in any deck" if id not in phrases else why_not(ways, phrases[id])
        if wrong:
            problems.append(f"ways.yaml {id}: {wrong}")
        else:
            out[id] = [way.strip() for way in ways]
    return out, problems


def read_situations(text, contexts):
    """{English context line: the same in Khmer}, and what's wrong with the others. `contexts`: those the phrases have."""
    out, problems = {}, []
    for i, line in enumerate(text.splitlines(), 1):
        if not line.strip() or line.startswith("#"):
            continue
        en, _, km = (part.strip() for part in line.partition("\t"))
        if not km or "\t" in km or len(km) > MAX_TEXT:
            problems.append(f"situations.tsv line {i}: an English line, a tab and at most {MAX_TEXT} letters of Khmer, got {line!r}")
        elif en not in contexts:
            problems.append(f"situations.tsv line {i}: no phrase has the context {en!r}")
        else:
            out[en] = km
    return out, problems


def write_questions(web=WEB):
    """questions.json and checked.json. Never stops a build: what can't be used is left out and named."""
    write_usable(web)
    write_checked(web)


def write_usable(web):
    if not (web / "deck.json").exists() or not (web / "deck-en.json").exists():
        return  # the first build ever: the other course's build is still to come
    rows = []
    for path in (QUESTIONS, WAYS):
        try:
            rows.append(load_yaml(path.read_text()) if path.exists() else None)
        except Exception as e:  # a slip in the YAML
            print(f"{path.name} can't be read, the questions stay as they were: {e}")
            return
    decks = [json.loads(f.read_text()) for f in sorted(web.glob("deck*.json"))]
    phrases = phrases_of(decks)
    questions, problems = read(rows[0], phrases)
    ways, more = read_ways(rows[1], phrases)
    contexts = {n.get("ctx") for deck in decks if deck.get("course") != "en" for n in deck["notes"]}
    when, unused = read_situations(SITUATIONS.read_text(encoding="utf-8") if SITUATIONS.exists() else "", contexts)
    problems += more + unused
    (web / "questions.json").write_text(json.dumps({"questions": questions, "ways": ways, "when": when}, ensure_ascii=False, separators=(",", ":")))
    print(
        f"wrote app/content/questions.json: {len(questions)} questions for Khmer speakers, {sum('or' in q for q in questions)} of them with other ways to choose from, "
        f"other ways for {len(ways)} phrases and {len(when)} situations in Khmer" + (f"; {len(problems)} left out:" if problems else "")
    )
    for p in problems[:20]:
        print("  ", p)
