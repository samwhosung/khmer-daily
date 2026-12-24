"""What a build prints and writes to out/ for people to read."""

from collections import Counter

from .base import OUT
from .words import khmer_of, roman_of
from .export import DLG_JOIN


def report_woman(E, items, dialogues, rows):
    """How her deck differs."""
    flipped = sum(bool(it.get("partner")) for it in items)
    print(f"for women: {len(items)} notes and {len(dialogues)} dialogues ({len(E.elsewhere)} left out, {flipped} change sides)")


def write_order(rows, lex, practice=None):
    """Study order as a readable TSV (one line per note). The last
    column lists the note's practice cards (reply, scene, turn)."""
    OUT.mkdir(exist_ok=True)
    practice = practice or {}
    kinds = lambda it: " ".join(sorted(practice.get(it["id"], {})))  # noqa: E731
    lines = ["pos\tid\ttheme\tband\tdir\tkhmer\troman\tenglish\tctx\treply\tnote\tpractice"]
    clean = lambda x: str(x).replace("\t", " ").replace("\n", " ")  # noqa: E731
    for r in rows:
        it = r["it"]
        if r.get("dlg"):  # one row; the lines joined, speakers in the English column
            lines.append("\t".join(clean(x) for x in (
                r["pos"] + 1, it["id"], it["theme"], it["band"], "L",
                DLG_JOIN.join(khmer_of(ln["toks"]) for ln in it["lines"]),
                DLG_JOIN.join(roman_of(ln["toks"], lex) for ln in it["lines"]),
                f"{it['title']}: " + DLG_JOIN.join(f"{ln['who']}: {ln['en']}" for ln in it["lines"]),
                it["ctx"], "", it["note"], kinds(it))))
            continue
        lines.append("\t".join(str(x).replace("\t", " ").replace("\n", " ") for x in (
            r["pos"] + 1, it["id"], it["theme"], it["band"], it["dir"], khmer_of(it["toks"]),
            roman_of(it["toks"], lex), it["en"], it["ctx"], it.get("reply") or "", it.get("note") or "", kinds(it))))
    (OUT / "order.tsv").write_text("\n".join(lines) + "\n")


def report(items, ordered, lex, used, warnings=(), rows=(), prices=(), practice=None):
    by_band = Counter(i["band"] for i in items)
    by_theme = Counter(i["theme"] for i in items)
    listen = sum("L" in i["dir"] for i in items)
    say = sum("S" in i["dir"] for i in items)
    print(f"{len(items)} notes → {listen + say} cards ({listen} listen, {say} say)")
    kinds = Counter(k for d in (practice or {}).values() for k in d)
    print("practice cards: " + ", ".join(f"{kinds[k]} {k}" for k in ("reply", "scene", "turn")))
    print("bands:", " ".join(f"{b}:{by_band[b]}" for b in range(1, 6)))
    print("themes:", " ".join(f"{t}:{n}" for t, n in by_theme.most_common()))
    dlg = [r for r in rows if r.get("dlg")]
    if dlg:
        pos = [r["pos"] + 1 for r in dlg]
        untaught = {w for r in dlg for w in r["it"]["_untaught"]}
        print(f"dialogues: {len(dlg)} ({sum(len(r['lines']) for r in dlg)} lines) at #{min(pos)}–#{max(pos)} "
              f"of {len(rows)}; bands " + " ".join(f"{b}:{sum(r['it']['band'] == b for r in dlg)}" for b in range(1, 6))
              + f"; {len(untaught)} words no phrase teaches")
    if prices:
        kinds = Counter(p["kind"] for p in prices)
        print(f"price drill: {len(prices)} prices ({', '.join(f'{n} {k}' for k, n in kinds.items())}), "
              f"{len({p['value'] for p in prices})} amounts, {sum(p['spk'] == 'm' for p in prices)} in the male voice")
    known, loads = set(), []
    for it in ordered:
        ws = {w for w, _ in it["toks"]}
        loads.append(len(ws - known))
        known |= ws
    heavy = [(it["id"], n) for it, n in zip(ordered, loads) if n >= 4]
    print(f"new words per card: avg {sum(loads) / max(len(loads), 1):.2f}, "
          f"{len(heavy)} cards add 4+ new words")
    if heavy:
        print("  heavy:", ", ".join(f"{i}({n})" for i, n in heavy[:15]))
    if warnings:
        print(f"{len(warnings)} warnings (see out/warnings.txt)")
        OUT.mkdir(exist_ok=True)
        (OUT / "warnings.txt").write_text("\n".join(warnings) + "\n")
    unused = [w for w in lex if w not in used]
    print(f"lexicon: {len(lex)} words, {len(unused)} not used by any card")
