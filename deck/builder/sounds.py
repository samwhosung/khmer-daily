"""The pronunciation coach (sounds.yaml) and which hard sounds a word has."""

import re
from collections import Counter

from .base import BRACE_RE, COURSE, OUT, ROMAN_RE, load_source, norm
from .words import check_khmer_words, roman_of, tokenize
from .audio import segments_of

SOUNDS = COURSE / "sounds.yaml"
SOUND_KEYS = {"id", "title", "short", "hard", "steps", "trick", "check", "examples", "pairs"}
PAIR_KEYS = {"id", "a", "b", "ra", "rb", "ga", "gb", "note"}
SOUND_TITLE_MAX, SOUND_SHORT_MAX = 32, 60
SOUND_HARD_SENTENCES, SOUND_HARD_WORDS = 2, 50
SOUND_STEPS = (2, 4)
SOUND_TEXT_WORDS = 30           # each step, the trick and the check
SOUND_EXAMPLES = (3, 6)
SOUND_PAIRS_MAX = 6
SOUND_TAGS_MAX = 3              # tricky sounds shown per lexicon word
RHYTHM = "rhythm"               # the stress guide: always last, no pairs
SOUND_ID_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
# The guides are for someone with no phonetics: these words (and IPA) mean a rewrite.
JARGON_RE = re.compile(r"aspirat|palatal|implosiv|glottal|velar|alveolar|phonem|schwa|voiceless|unvoiced|"
                       r"diphthong|plosive|fricative|[ʔɲŋɨəɑɔɓɗʰːɛʋ]", re.I)
WOMEN_ONLY = {"ចាស"}            # he never says these, so they can't be his examples or pair words


def sound_text_words(text, lex):
    """Words as the learner reads them: each Khmer word in braces counts as one."""
    return len(BRACE_RE.sub(lambda m: roman_of(tokenize(m.group(1)), lex), text).split())


def load_sounds(E, lex):
    """sounds.yaml -> validated guides (the source dicts, with pairs normalized)."""
    raw = load_source(E, SOUNDS) or []
    if not isinstance(raw, list):
        E.err("sounds.yaml", "must be a list of guides")
        return []
    hyphenated = {e["roman"] for e in lex.values() if re.search(r"[-']", e["roman"])}
    guides, seen, pair_ids, pair_words = [], set(), set(), {}
    for n, g in enumerate(raw):
        where = f"sounds.yaml #{n + 1} {g.get('id', '?') if isinstance(g, dict) else ''}"
        if not isinstance(g, dict):
            E.err(where, "a guide must be a mapping")
            continue
        for k in sorted(set(g) - SOUND_KEYS):
            E.err(where, f"unknown key {k!r}")
        for k in sorted(SOUND_KEYS - set(g)):
            E.err(where, f"missing {k!r}")
        sid = str(g.get("id", ""))
        if not SOUND_ID_RE.match(sid):
            E.err(where, f"bad id {sid!r}")
        if sid in seen:
            E.err(where, "duplicate id")
        seen.add(sid)
        title, short = str(g.get("title", "")), str(g.get("short", ""))
        if not 0 < len(title) <= SOUND_TITLE_MAX:
            E.err(where, f"title is {len(title)} characters (1-{SOUND_TITLE_MAX}): {title!r}")
        if not 0 < len(short) <= SOUND_SHORT_MAX:
            E.err(where, f"short is {len(short)} characters (1-{SOUND_SHORT_MAX}): {short!r}")
        steps = g.get("steps") or []
        if not isinstance(steps, list) or not SOUND_STEPS[0] <= len(steps) <= SOUND_STEPS[1]:
            E.err(where, f"wants {SOUND_STEPS[0]}-{SOUND_STEPS[1]} steps")
            steps = steps if isinstance(steps, list) else []
        texts = {"title": title, "short": short, "hard": str(g.get("hard") or ""),
                 "trick": str(g.get("trick") or ""), "check": str(g.get("check") or "")}
        texts |= {f"step {i + 1}": str(s) for i, s in enumerate(steps)}
        for field, text in texts.items():
            if not text.strip() and field not in ("title", "short"):
                E.err(where, f"{field}: empty")
            if text.count("{") != text.count("}") or re.search(r"\{[^}]*\{", text):
                E.err(where, f"{field}: unbalanced braces")
            for m in BRACE_RE.finditer(text):
                check_khmer_words(E, where, f"{field} {{{m.group(1)}}}", tokenize(m.group(1)), lex)
            plain = BRACE_RE.sub(" ", text)
            if JARGON_RE.search(plain):
                E.err(where, f"{field}: phonetics jargon or IPA ({JARGON_RE.search(plain).group(0)!r}); say it plainly")
            if re.search(r"[ក-៿]", plain):
                E.err(where, f"{field}: Khmer outside braces")
            inline = sorted({w for w in re.findall(r"[a-z]+(?:['-][a-z]+)+", plain) if w in hyphenated})
            if inline:
                E.err(where, f"{field}: romanization written inline ({', '.join(inline)}); put the Khmer in braces")
            if field in ("title", "short") and "{" in text:
                E.err(where, f"{field}: no Khmer in braces here (it's shown as plain text)")
            words = sound_text_words(text, lex)
            if field == "hard":
                sentences = [s for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s]
                if len(sentences) > SOUND_HARD_SENTENCES or words > SOUND_HARD_WORDS:
                    E.err(where, f"hard: {len(sentences)} sentences, {words} words "
                                 f"(at most {SOUND_HARD_SENTENCES} and {SOUND_HARD_WORDS})")
            elif field not in ("title", "short") and words > SOUND_TEXT_WORDS:
                E.err(where, f"{field}: {words} words (at most {SOUND_TEXT_WORDS})")
        examples = [norm(str(w)) for w in g.get("examples") or []]
        if not SOUND_EXAMPLES[0] <= len(examples) <= SOUND_EXAMPLES[1]:
            E.err(where, f"{len(examples)} examples (want {SOUND_EXAMPLES[0]}-{SOUND_EXAMPLES[1]})")
        if len(set(examples)) != len(examples):
            E.err(where, "an example is listed twice")
        check_khmer_words(E, where, "examples", [(w, "") for w in examples], lex)
        for w in set(examples) & WOMEN_ONLY:
            E.err(where, f"example {w} is what women say; examples are for everybody")
        pairs = []
        raw_pairs = g.get("pairs")
        if not isinstance(raw_pairs, list):
            E.err(where, "pairs: must be a list ([] when there's no good pair)")
            raw_pairs = []
        if len(raw_pairs) > SOUND_PAIRS_MAX:
            E.err(where, f"{len(raw_pairs)} pairs (at most {SOUND_PAIRS_MAX})")
        if sid == RHYTHM and raw_pairs:
            E.err(where, "the rhythm guide has no pairs")
        for p in raw_pairs:
            pw = f"{where} pair {p.get('id', '?') if isinstance(p, dict) else p}"
            if not isinstance(p, dict):
                E.err(pw, "a pair must be a mapping {id, a, b}")
                continue
            for k in sorted(set(p) - PAIR_KEYS):
                E.err(pw, f"unknown key {k!r}")
            pid = str(p.get("id", ""))
            if not re.fullmatch(rf"snd-{re.escape(sid)}-[1-9][0-9]*", pid):
                E.err(pw, f"id must be snd-{sid}-<n>")
            if pid in pair_ids:
                E.err(pw, "duplicate pair id")
            pair_ids.add(pid)
            a, b = norm(str(p.get("a", ""))), norm(str(p.get("b", "")))
            check_khmer_words(E, pw, "a/b", [(a, ""), (b, "")], lex)
            if a == b:
                E.err(pw, "both words are the same")
            for w in {a, b} & WOMEN_ONLY:
                E.err(pw, f"{w} is what women say; examples are for everybody")
            key = frozenset((a, b))
            if key in pair_words:
                E.err(pw, f"the same pair is already {pair_words[key]}")
            pair_words[key] = pid
            if a not in lex or b not in lex:
                continue
            ra, rb = str(p.get("ra") or lex[a]["roman"]), str(p.get("rb") or lex[b]["roman"])
            if ra == rb:
                E.err(pw, f"both words show as {ra!r}: give the puffed (or otherwise marked) one ra/rb")
            for k in ("ra", "rb"):
                if p.get(k) and not ROMAN_RE.match(str(p[k])):
                    E.err(pw, f"{k} must be lowercase romanization: {p[k]!r}")
            if (p.get("ra") or p.get("rb")) and not p.get("note"):
                E.err(pw, "a display spelling (ra/rb) needs a note saying why")
            pairs.append({"id": pid, "a": a, "b": b, "ra": ra, "rb": rb,
                          "ga": str(p.get("ga") or lex[a]["gloss"]), "gb": str(p.get("gb") or lex[b]["gloss"]),
                          "note": str(p["note"]).strip() if p.get("note") else None})
        guides.append({"id": sid, "title": title, "short": short, "hard": texts["hard"].strip(),
                       "steps": [str(s).strip() for s in steps], "trick": texts["trick"].strip(),
                       "check": texts["check"].strip(), "examples": examples, "pairs": pairs})
    if guides and guides[-1]["id"] != RHYTHM:
        E.err("sounds.yaml", f"the last guide must be {RHYTHM!r}")
    unknown = set(SOUND_DETECTORS) - {g["id"] for g in guides}
    if guides and unknown:
        E.err("sounds.yaml", f"SOUND_DETECTORS knows sounds that have no guide: {', '.join(sorted(unknown))}")
    return guides


def sound_texts(g):
    return [g["hard"], *g["steps"], g["trick"], g["check"]]


def sound_words(guides):
    """Every Khmer word the guides use (examples, pairs, braces): each gets word audio."""
    out = set()
    for g in guides:
        out |= set(g["examples"])
        out |= {w for p in g["pairs"] for w in (p["a"], p["b"])}
        for text in sound_texts(g):
            out |= {w for m in BRACE_RE.finditer(text) for w, _ in tokenize(m.group(1))}
    return out


# Which tricky sounds a word has, read off its romanization (syllables split on "-"). Only what
# the spelling shows for sure: a missed sound is better than a wrong one. Where the romanization
# hides it (the puff on t and p), the first Khmer letter decides.
ONSET_UNITS = ("ch", "kh", "ng", "ny")
ENGLISH_ONSETS = {("s", "t"), ("s", "d"), ("s", "p"), ("s", "b"), ("s", "k"), ("s", "l"), ("s", "m"), ("s", "n"),
                  ("p", "l"), ("p", "r"), ("t", "r"), ("k", "l"), ("k", "r"), ("b", "l")}


def bare_first(km):
    """True when the word's first consonant (with any subscript under it) carries no vowel sign:
    the quick, mumbled first syllable of ro-hout, pro-pun, sa-bai. A written vowel (អា a-haa,
    ម៉ូ mo-to) makes it a full syllable."""
    i = 1
    while i + 1 < len(km) and km[i] == "្":
        i += 2
    return i < len(km) and "ក" <= km[i] <= "អ"


def syllables(roman):
    """[(onset, apostrophe?, nucleus, coda)]: onset as units (ch, kh, ng, ny or one letter)."""
    out = []
    for syl in re.split(r"[- ]", roman):
        m = re.match(r"^([^aeiou]*)([aeiou]+)(.*)$", syl)
        if not m:
            continue
        onset, nucleus, coda = m.groups()
        if coda.startswith("w") and nucleus == "a":
            nucleus, coda = "aw", coda[1:]
        elif coda == "v" and nucleus == "o":
            nucleus, coda = "ov", ""
        units, rest = [], onset.replace("'", "")
        while rest:
            u = next((d for d in ONSET_UNITS if rest.startswith(d)), rest[0])
            units.append(u)
            rest = rest[len(u):]
        mark = None
        if "'" in onset:
            mark = "catch" if onset.endswith("'") else "uh"   # ' + vowel is the catch; ' + consonant a tiny "uh"
        out.append((tuple(units), mark, nucleus, coda))
    return out


def _puff(km, syl):
    """No puff on a word-initial k, j, t, p (a lone consonant, not a cluster): what he gets wrong.
    kh/ch and puffed t/p (ថ ធ ផ ភ) come naturally to an English speaker, so they aren't tagged."""
    units = syl[0][0] if syl else ()
    if len(units) != 1 or syl[0][1]:
        return False
    if units[0] in ("k", "j"):
        return True
    if units[0] == "t":
        return km[:1] in ("ត", "ទ")
    if units[0] == "p":
        return km[:1] == "ព" or km.startswith("ប៉")
    return False


O_SERIES = set("គឃងជឈញឌឍទធនពភមយរលវ")
SONORANTS = set("ងញនមយរលវ")


def _series_o(km, i):
    """Whether the consonant (or cluster) written right before the vowel sign at km[i] is o-series.
    ៉ makes an o-series consonant a-series, ៊ the reverse. In a cluster a sonorant subscript
    leaves the series to the first consonant; any other subscript sets it."""
    j, shift = i - 1, None
    while j >= 0 and km[j] in "៉៊":
        shift = km[j]
        j -= 1
    if j < 0:
        return False
    base = km[j]
    while j >= 2 and km[j - 1] == "្":
        first = km[j - 2]
        base = first if base in SONORANTS else base
        j -= 2
    if shift:
        return shift == "៊"
    return base in O_SERIES


def _ae_glide(km):
    """ae is the ah-to-eh glide only after an a-series consonant: o-series ែ (លែង, មែន) is a plain,
    held "e" of "bed". ើ romanized ae is a-series already (o-series ើ is written eu)."""
    return any(ch == "ើ" or (ch == "ែ" and not _series_o(km, i)) for i, ch in enumerate(km))


def _eu_flat(km):
    """The flat-lipped "oo" (and its long "uh", ើ written eu) comes after an o-series consonant:
    a-series ឹ/ឺ (ម៉ឺន, with ៉) start from "uh" and glide, a different vowel."""
    return "ឮ" in km or any(ch == "ើ" or (ch in "ឹឺឿ" and _series_o(km, i)) for i, ch in enumerate(km))


SOUND_DETECTORS = {
    "puff-or-no-puff": _puff,
    "short-a-long-aa": lambda km, s: any(n in ("a", "aa") and c and c != "y" for _, _, n, c in s),
    "clusters-no-uh": lambda km, s: any(len(u) >= 2 and not m and tuple(u[:2]) not in ENGLISH_ONSETS
                                        for u, m, _, _ in s),
    "ng-start": lambda km, s: any("ng" in u for u, _, _, _ in s),
    "final-h": lambda km, s: any(c == "h" for _, _, _, c in s),
    "final-stops": lambda km, s: any(c in ("k", "t", "p", "ch") for _, _, _, c in s),
    "eu-vowel": lambda km, s: any(n.startswith("eu") for _, _, n, _ in s) and _eu_flat(km),
    "ny-nh": lambda km, s: any("ny" in u or c == "nh" for u, _, _, c in s),
    "catch": lambda km, s: any(m == "catch" for _, m, _, _ in s),
    "gliding-vowels": lambda km, s: any(n in ("uo", "ie", "ia", "ea", "oa") for _, _, n, _ in s),
    "ae-vowel": lambda km, s: any(n == "ae" for _, _, n, _ in s) and _ae_glide(km),
    # aw anywhere; o only where it's full (a last syllable, or closed), not the mumbled ro-/pro-.
    "o-aw": lambda km, s: any(n == "aw" or (n == "o" and (c or i == len(s) - 1))
                              for i, (_, _, n, c) in enumerate(s)),
    "ao-ov": lambda km, s: any(n in ("ao", "ov") for _, _, n, _ in s),
    "r": lambda km, s: any("r" in u for u, _, _, _ in s),
    "b-d": lambda km, s: any(x in ("b", "d") and not (x == "d" and i and u[i - 1] == "s")
                             for u, _, _, _ in s for i, x in enumerate(u)),
    # m'/l' + consonant (m'pei, l'ngiach) is a mumbled first syllable too, written as one chunk.
    RHYTHM: lambda km, s: bool(s) and (s[0][1] == "uh" or (len(s) >= 2 and not s[0][3] and s[0][2] in ("o", "a")
                                                          and bare_first(km))),
}


def word_sounds(km, roman, order):
    """The guide ids for a word's tricky sounds, in guide order, at most SOUND_TAGS_MAX."""
    s = syllables(roman)
    return [sid for sid in order if sid in SOUND_DETECTORS and SOUND_DETECTORS[sid](km, s)][:SOUND_TAGS_MAX]


def write_sounds_report(lex, guides, words):
    """out/sounds.tsv (every exported word with its tags) and per-sound counts on stdout."""
    order = [g["id"] for g in guides]
    rows, counts, untagged = ["khmer\troman\tgloss\tsounds"], Counter(), 0
    for w in sorted(words, key=lambda w: (lex[w]["roman"], w)):
        tags = word_sounds(w, lex[w]["roman"], order)
        counts.update(tags)
        untagged += not tags
        rows.append(f"{w}\t{lex[w]['roman']}\t{lex[w]['gloss']}\t{' '.join(tags)}")
    OUT.mkdir(exist_ok=True)
    (OUT / "sounds.tsv").write_text("\n".join(rows) + "\n")
    print(f"sounds: {len(guides)} guides, {sum(len(g['pairs']) for g in guides)} pairs; words tagged "
          + ", ".join(f"{sid} {counts[sid]}" for sid in order) + f"; {untagged} of {len(words)} untagged")


def sounds_export(guides, lex, word_f, word_m, snips):
    """deck.json `sounds`: guides with text as segments and pairs with both voices."""
    def word(w, r, g):
        return {"km": w, "r": r, "g": g, "audio": word_f[w], "audioM": word_m[w]}

    out = []
    for g in guides:
        seg = lambda t: segments_of(t, lex, snips)  # noqa: E731
        out.append({
            "id": g["id"], "title": g["title"], "short": g["short"], "hard": seg(g["hard"]),
            "steps": [seg(s) for s in g["steps"]], "trick": seg(g["trick"]), "check": seg(g["check"]),
            "examples": g["examples"],
            "pairs": [{"id": p["id"], "a": word(p["a"], p["ra"], p["ga"]), "b": word(p["b"], p["rb"], p["gb"]),
                       **({"note": p["note"]} if p["note"] else {})} for p in g["pairs"]],
        })
    return out
