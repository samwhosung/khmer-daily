"""The lexicon, and Khmer text as words: romanization, script, what the voice reads."""

import re
from collections import Counter

from .base import HOMOGRAPHS, KHMER_RE, LEXICON, PUNCT_RE, ROMAN_RE, norm


def load_lexicon(E):
    """lexicon.tsv: how each word is spelled in romanization, and what it means."""
    lex = {}
    for n, line in enumerate(LEXICON.read_text().splitlines(), 1):
        if not line.strip() or line.startswith("#"):
            continue
        where = f"{LEXICON.name}:{n}"
        parts = line.split("\t")
        if len(parts) < 3:
            E.err(where, f"needs km<TAB>roman<TAB>gloss, got {line!r}")
            continue
        km, roman, gloss = norm(parts[0]), parts[1].strip(), parts[2].strip()
        if not KHMER_RE.match(km):
            E.err(where, f"non-Khmer characters in {km!r}")
        if not ROMAN_RE.match(roman):
            E.err(where, f"romanization must be lowercase a-z ' - : {roman!r}")
        if km in lex:
            E.err(where, f"duplicate entry {km} (also {lex[km]['where']})")
            continue
        lex[km] = {"roman": roman, "gloss": gloss, "where": where}
    return lex


def load_homographs(E, lex):
    """homographs.txt -> {word: the others our spelling writes the same and that sound different}."""
    alike = {}
    for n, line in enumerate(HOMOGRAPHS.read_text(encoding="utf-8").splitlines() if HOMOGRAPHS.exists() else [], 1):
        words = [] if line.startswith("#") else [norm(w) for w in line.split()]
        where = f"{HOMOGRAPHS.name}:{n}"
        if missing := [w for w in words if w not in lex]:
            E.err(where, f"word not in lexicon: {' '.join(missing)}")
        elif len({lex[w]["roman"] for w in words}) > 1:
            E.err(where, "not spelled the same (any more): " + ", ".join(f"{w} {lex[w]['roman']}" for w in words) + "; take out what differs")
        else:
            for w in words:
                alike.setdefault(w, []).extend(x for x in words if x != w)
    return alike


def tokenize(km):
    toks = []
    for raw in norm(km).split():
        m = PUNCT_RE.match(raw)
        toks.append((m.group(1), m.group(2)))
    return toks


def read_gloss(E, where, raw, toks):
    """A `gloss:` mapping, checked: {word: [gloss, …]}. A list has one gloss per occurrence of the word."""
    gloss = {}
    for k, v in (raw or {}).items():
        each = v if isinstance(v, list) else [v]
        for g in each:
            if not isinstance(g, str):
                E.err(where, f"gloss for {k} parsed as {type(g).__name__} {g!r}; quote it")
        n = sum(w == norm(k) for w, _ in toks)
        if not n:
            E.err(where, f"gloss override for {k} which isn't in km")
        elif isinstance(v, list) and len(v) != n:
            E.err(where, f"{len(v)} glosses for {k}, which appears {n} times")
        gloss[norm(k)] = [str(g) for g in each]
    return gloss


def check_khmer_words(E, where, field, toks, lex):
    for w, _ in toks:
        if not w:
            E.err(where, f"{field}: empty word (stray punctuation?)")
        elif not KHMER_RE.match(w):
            E.err(where, f"{field}: non-Khmer word {w!r}")
        elif w not in lex:
            E.err(where, f"{field}: word not in lexicon: {w}")


def roman_of(toks, lex):
    out = []
    for w, p in toks:
        out.append(lex[w]["roman"] + p if w in lex else f"[{w}]{p}")
    return " ".join(out)


def khmer_of(toks):
    """Khmer as written: no spaces between words, a space between clauses
    (after a comma or a mid-sentence ? or !)."""
    out = []
    for i, (w, p) in enumerate(toks):
        out.append(w + p.replace(",", ""))
        if p and i < len(toks) - 1:
            out.append(" ")
    return "".join(out)


def tts_text(toks):
    return "".join(w + p for w, p in toks)


def chip_glosses(it, lex):
    """The gloss each word of a card shows: its override (per occurrence, if it lists several) or the lexicon's."""
    seen, out = Counter(), []
    for w, _ in it["toks"]:
        own = it["gloss"].get(w)
        out.append(own[min(seen[w], len(own) - 1)] if own else lex[w]["gloss"])
        seen[w] += 1
    return out


def word_chips(it, lex):
    """A phrase's or a conversation line's words for the app, each with its meaning here."""
    return [{"km": w, "r": lex[w]["roman"], "g": g} for (w, _), g in zip(it["toks"], chip_glosses(it, lex))]


STOPWORDS = set("""the a an and or but you your yours i me my we our he she it they them his her its this that
these those is are was were be been am do does did have has had to of in on at for with from up down out
can could will would should just not no yes please what when where who why how there here then than so
very some any all one two get got let want like go going come know think say said tell""".split())


def content_words(text):
    """Words that carry meaning (for the scene lint): 4+ letters, not stop words, crude singular."""
    out = set()
    for w in re.findall(r"[a-z']+", str(text).lower()):
        w = w.strip("'")
        if len(w) >= 4 and w not in STOPWORDS:
            out.add(w[:-1] if w.endswith("s") and not w.endswith("ss") else w)
    return out


def reply_parts(it):
    km, en = (x.strip() for x in str(it["reply"]).split("|", 1))
    return tokenize(km), en
