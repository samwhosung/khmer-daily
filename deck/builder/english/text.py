"""English text: words and their meanings, and "Build it up" pieces.

Pure functions, no files: tests in tests/test_english_text.py.
"""

import re
from collections import namedtuple
from functools import lru_cache

# One word of a phrase: as written without the punctuation around it, how the lexicon knows it,
# where it stands in the text, and whether a pause follows (a comma, a full stop…).
Word = namedtuple("Word", "text key start end pause")
# A run of words that is one entry: words[at:at + n].
Chip = namedtuple("Chip", "at n key")

EDGE = "\"'“”‘’()[]{}.,?!:;…"
PAUSE_RE = re.compile(r"[.,?!:;…]")
NUMBER_RE = re.compile(r"^\$?\d[\d,]*([.:]\d+)?%?$")


def key_of(text):
    """How the lexicon knows a word or a run of words: no capitals, no punctuation around a word,
    "p.m." as "pm", one kind of apostrophe."""
    out = []
    for w in text.replace("’", "'").lower().split():
        w = re.sub(r"\.(?!\d)", "", w.strip(EDGE))
        if w:
            out.append(w)
    return " ".join(out)


def words_of(text):
    """The words of a phrase, in order. "Wi-Fi", "I'm" and "$5" are one word each."""
    out = []
    for m in re.finditer(r"\S+", text):
        raw = m.group()
        bare = raw.strip(EDGE)
        if not bare:  # a dash or an ellipsis on its own
            if out and PAUSE_RE.search(raw):
                out[-1] = out[-1]._replace(pause=True)
            continue
        at = m.start() + raw.index(bare)
        tail = raw[raw.index(bare) + len(bare):]
        out.append(Word(bare, key_of(bare), at, at + len(bare), bool(PAUSE_RE.search(tail))))
    return out


def number_gloss(key):
    """A number means itself: "$5" is "5 ដុល្លារ", "7:30" is "ម៉ោង 7:30". None for anything else."""
    if not NUMBER_RE.match(key):
        return None
    if key.startswith("$"):
        return f"{key[1:]} ដុល្លារ"
    return f"ម៉ោង {key}" if ":" in key else key


def _runs(words, at, longest):
    """The runs of words starting at `at`, longest first, that don't cross a pause."""
    n = 1
    while n < longest and at + n < len(words) and not words[at + n - 1].pause:
        n += 1
    for k in range(n, 0, -1):
        yield k, " ".join(w.key for w in words[at:at + k])


@lru_cache(maxsize=8)
def _longest(entries):
    """Words in the longest entry. Counted once for a whole lexicon (a frozenset), not for every phrase."""
    return max([1, *(k.count(" ") + 1 for k in entries)])


def match(words, entries, own=()):
    """Cuts a phrase into lexicon entries: (chips, words that have no entry).

    entries: the lexicon's keys; own: keys this phrase gives a meaning of its own (gloss:). Those are
    cut out first, so gloss: also takes a longer entry apart. Then, from left to right, the longest
    entry that fits. A run never crosses a comma or a full stop. Numbers need no entry."""
    chips, taken = [], [False] * len(words)
    longest = max([1, *(k.count(" ") + 1 for k in own)])
    at = 0
    while at < len(words):
        k = next((k for k, key in _runs(words, at, longest) if key in own), 0)
        if k:
            chips.append(Chip(at, k, " ".join(w.key for w in words[at:at + k])))
            taken[at:at + k] = [True] * k
        at += k or 1
    longest = _longest(frozenset(entries))
    missing, at = [], 0
    while at < len(words):
        if taken[at]:
            at += 1
            continue
        for k, key in _runs(words, at, longest):
            if not any(taken[at:at + k]) and (key in entries or (k == 1 and number_gloss(key))):
                chips.append(Chip(at, k, key))
                at += k
                break
        else:
            missing.append(words[at].text)
            at += 1
    return sorted(chips), missing


def read_gloss(text):
    """A gloss: line, "no = អត់ | get = ហៅ", as [(words, key, meaning)]. The same words twice are the
    first and the second time they come. Raises ValueError for anything else."""
    out = []
    for part in str(text).split("|"):
        en, eq, km = (x.strip() for x in part.partition("="))
        if not (en and eq and km) or not key_of(en):
            raise ValueError(f"{part.strip()!r} isn't 'word = meaning'")
        out.append((en, key_of(en), km))
    return out


# ---------------------------------------------------------------- Build it up

_set = lambda s: frozenset(s.split())  # noqa: E731
JOIN = _set("and or but because if when while so than then until that who")
PREP = _set("to at on in for with from of about under after before near into by between without during like as")
DET = _set("a an the my your his her our their this that these those some any another each every")
AUX = _set("can could do does did is are am was were will would should may might must have has had don't doesn't didn't can't "
           "isn't aren't won't wasn't haven't hasn't couldn't wouldn't shouldn't let's what's where's who's how's there's here's that's it's i'm "
           "you're we're they're he's she's i'll you'll we'll they'll he'll she'll it'll i'd you'd we'd they'd i've you've we've they've")
SUBJECT = _set("i you we they he she it i'm i'll i'd i've you're you'll we're we'll they're he's she's it's you've we've they've")
OBJECT = _set("me him them us it")
TAIL = _set("up down off out over back away on in here there too now yet again please")  # may end a piece, never start one next to a verb
WH = _set("what where when who how why which")
PHRASAL = _set("turn put take try get come go fill switch hold log sign move check")  # "turn | on the light" would be two halves of one verb

PIECES_FROM = 5  # a phrase of this many words gets pieces by itself
NEVER = -9


def _cut(words, i):
    """How good a cut before words[i] is: what follows has to sound right on its own."""
    prev, w = words[i - 1], words[i]
    if prev.pause:
        return 5
    p, k = prev.key, w.key
    last = i == len(words) - 1
    if p == "like" and i > 1 and words[i - 2].key in SUBJECT | _set("to would don't"):
        p = "want"  # "Would you like | some tea?": the verb, not "like a bird"
    if p in DET or p in JOIN or (p in PREP and (p not in TAIL or k in DET)) or p in ("not", "very", "really", "so", "too", "more"):
        return NEVER
    if NUMBER_RE.match(p) and not p.startswith("$"):
        return NEVER
    if k == "you" and (last or words[i + 1].key in DET):
        return NEVER  # "meet | you", "give | you a discount"
    if k in SUBJECT and p in AUX | WH:
        return NEVER
    if k in OBJECT and p not in WH and (last or p not in JOIN):
        return NEVER
    if k in ("on", "in") and p not in PHRASAL and not last:
        return 3  # "show me | on the map"
    if k in TAIL and (last or words[i + 1].key in DET | OBJECT) and k not in ("here", "there", "now", "again", "please", "too"):
        return NEVER  # "take | off your shoes"
    if k in ("not", "too", "enough", "yet"):
        return NEVER if k != "too" else 0
    if p in AUX:
        return 0 if k in DET else -1
    if k in JOIN:
        return 3
    if k in PREP:
        return 3
    if k in DET:
        return 2
    if k in SUBJECT:
        return 2
    if p in SUBJECT:
        return 0  # "want it spicy?" after "Do you"
    if k in ("today", "tomorrow", "tonight", "later"):
        return 1
    return -1


def _size(n):
    """What a piece of n words costs: two to four are easy to say."""
    return {1: 2, 2: 0.5, 3: 0, 4: 0.5}.get(n, 2 * (n - 4) + 1)


def pieces(text, chips):
    """A phrase cut at natural places, as "|"-ready parts, or [] when there's no good cut.
    Never inside a lexicon entry of several words."""
    words = words_of(text)
    n = len(words)
    inside = {c.at + j for c in chips for j in range(1, c.n)}
    best = {n: (0.0, ())}  # from word i to the end: (cost, cuts)
    for i in range(n - 1, -1, -1):
        options = []
        for j in range(i + 1, n + 1):
            if j < n and (j in inside or _cut(words, j) <= NEVER):
                continue
            cost, cuts = best[j]
            options.append((cost + _size(j - i) - (_cut(words, j) if j < n else 0), ((j,) if j < n else ()) + cuts))
        best[i] = min(options)
    cuts = (0, *best[0][1], n)
    if len(cuts) < 3:
        return []
    starts = [words[i].start for i in cuts[:-1]] + [len(text)]
    return [text[a:b].strip() for a, b in zip(starts, starts[1:])]


def build_up(parts):
    """The steps of "Build it up", short to long from the end, without the whole phrase:
    "the airport?", "to the airport?"."""
    return [" ".join(parts[-k:]) for k in range(1, len(parts))]


# ---------------------------------------------------------------- numbers in words

ONES = ("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen "
        "sixteen seventeen eighteen nineteen").split()
TENS = "- - twenty thirty forty fifty sixty seventy eighty ninety".split()


def number_words(n):
    """45 → "forty-five", 12500 → "twelve thousand five hundred"."""
    if n < 20:
        return ONES[n]
    if n < 100:
        return TENS[n // 10] + (f"-{ONES[n % 10]}" if n % 10 else "")
    for unit, name in ((1000, "thousand"), (100, "hundred")):
        if n >= unit:
            return f"{number_words(n // unit)} {name}" + (f" {number_words(n % unit)}" if n % unit else "")


def mix_up(n):
    """What a number sounds like: 15 ↔ 50, 13 ↔ 30. None for the ones nobody mixes up."""
    if 13 <= n <= 19:
        return (n - 10) * 10
    return n // 10 + 10 if n in range(30, 100, 10) else None
