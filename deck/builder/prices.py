"""The price listening drill: spoken prices made from rules (khmer/STYLE.md "Price drill")."""

from .base import SLOW_RATE, VOICES
from .words import check_khmer_words, tokenize, tts_text
from .audio import audio_name

# A fixed set of spoken prices for the app's listening drill (deck.json `drill.prices`):
# hear one, pick it from four. How they're said, and what is still to be asked, is in
# khmer/STYLE.md "Price drill".
DRILL_RATE = 4000            # riel to the dollar: comparing amounts across currencies
DRILL_COUNT = (150, 220)
DRILL_CTX = {"f": "🛒 vendor", "m": "🛺 driver"}
DIGIT = {1: "មួយ", 2: "ពីរ", 3: "បី", 4: "បួន", 5: "ប្រាំ", 6: "ប្រាំមួយ", 7: "ប្រាំពីរ", 8: "ប្រាំបី", 9: "ប្រាំបួន"}
DOLLAR_NUM = {**DIGIT, 10: "ដប់", 12: "ដប់ពីរ", 15: "ដប់ប្រាំ", 20: "ម្ភៃ", 25: "ម្ភៃប្រាំ", 30: "សាមសិប",
              35: "សាមសិបប្រាំ", 40: "សែសិប", 45: "សែសិបប្រាំ", 50: "ហាសិប"}
RIEL_UNITS = ((10000, "ម៉ឺន"), (1000, "ពាន់"), (100, "រយ"))
# What's said, per amount. Ways: full = every unit said (ពីរ ពាន់ ប្រាំ រយ); col = the colloquial
# drop of the unit after a final ប្រាំ (ពីរ ពាន់ ប្រាំ = 2,500; only for X,500 and X5,000);
# riel = full + រៀល (vendors mostly leave it off; never after a dropped unit); bong = + បង
# (she's talking to him); total = អស់ ... (that comes to); m = the male voice (a driver);
# "=<Khmer>" = another way of saying the same amount.
DRILL_RIEL = {
    500: "full | full riel | full bong",
    1000: "full | full riel | full bong | full m",
    1500: "col | col bong | full | full riel | total col",
    2000: "full | full riel | full bong | full m | total full",
    2500: "col | col bong | full | full riel | col m",
    3000: "full | full bong | full riel | full m",
    3500: "col | col bong | full",
    4000: "full | full riel | full bong",
    4500: "col | full riel",
    5000: "full | full riel | full bong | full m | total full",
    5500: "col | col bong",
    6000: "full | full riel | full bong | total full",
    6500: "col",
    7000: "full | full bong | full m",
    7500: "col | full riel",
    8000: "full | full riel | full bong",
    9000: "full | full bong",
    10000: "full | full riel | full bong | full m | full bong m",
    12000: "full | full riel | full m",
    14000: "full",
    15000: "col | col bong | col m | full | full riel | =ដប់ប្រាំ ពាន់ | =ម៉ឺន ប្រាំ",
    18000: "full | full bong",
    20000: "full | full riel | full bong | full m | total full",
    23000: "total full bong",
    25000: "col | col bong | col m | full | full riel",
    30000: "full | full riel | full m",
    35000: "col | full",
    40000: "full | full m | full bong",
    45000: "col | full riel",
    50000: "full | full riel | full bong",
    60000: "full | full riel",
    70000: "full",
    80000: "full | full bong",
    100000: "=មួយ សែន | =មួយ សែន រៀល | =ដប់ ម៉ឺន",
}
# Dollars (halves with កន្លះ): f / m voice, bong, total.
DRILL_USD = {
    1: "f | f bong | m", 1.5: "f | m", 2: "f | m | f bong", 2.5: "f | m | f bong", 3: "f | m | total",
    3.5: "f", 4: "f | m", 4.5: "f", 5: "f | m | f bong | total", 6: "f | m", 7: "f | m", 7.5: "f",
    8: "f | m", 9: "f", 10: "f | m | f bong | total", 12: "f | m", 15: "f | m | f bong",
    20: "f | f bong | total | m", 25: "f | total", 30: "f | f bong", 35: "f | =សាមប្រាំ ដុល្លារ",
    40: "f", 45: "f", 50: "f | total",
}
# Dollars + riel (cents are paid in riel): បី ដុល្លារ ពីរ ពាន់ = $3 + 2,000 riel.
DRILL_MIXED = {
    (1, 2000): "f | m", (2, 1000): "f", (2, 2000): "f | f bong", (3, 1000): "f", (3, 2000): "f | m | total",
    (4, 2000): "f", (4, 3000): "f", (5, 1000): "f", (5, 2000): "f | m | f bong", (6, 2000): "f",
    (7, 3000): "f", (8, 2000): "f", (10, 2000): "f | m", (12, 2000): "f", (15, 2000): "f",
}


def riel_words(v, colloquial=False):
    """Khmer words for 500-90,000 riel, biggest unit first: 25,000 → ពីរ ម៉ឺន ប្រាំ ពាន់.
    colloquial drops the unit after a final ប្រាំ when it's the next unit down (ពីរ ម៉ឺន ប្រាំ)."""
    words, rest = [], v
    for unit, word in RIEL_UNITS:
        d, rest = divmod(rest, unit)
        if d:
            words += [DIGIT[d], word]
    if rest or not words:
        raise ValueError(f"{v} riel isn't sayable in whole hundreds")
    if colloquial:
        names = [w for _, w in RIEL_UNITS]
        if len(words) != 4 or words[2] != "ប្រាំ" or names.index(words[3]) != names.index(words[1]) + 1:
            raise ValueError(f"{v} riel has no colloquial short form (only X,500 and X5,000)")
        words = words[:3]
    return words


def price_display(value, kind):
    """The answer button's text. The app formats distractors the same way (lib/drill.ts)."""
    if kind == "riel":
        return f"{value:,} riel"
    if kind == "usd":
        d = value / DRILL_RATE
        return f"${d:.0f}" if d == int(d) else f"${d:.2f}"
    d, r = divmod(value, DRILL_RATE)
    return f"${d} + {r:,} riel"


def spoken_value(words):
    """The amount a list of price words means, in riel: the check that each item says its value."""
    num = {w: n for n, w in DOLLAR_NUM.items()} | {"សាមប្រាំ": 35}  # + the casual 35, with សិប swallowed
    unit = {w: u for u, w in RIEL_UNITS} | {"សែន": 100000}
    total, n, last, dollars = 0, None, None, 0
    for w in words:
        if w in ("អស់", "បង", "រៀល"):
            continue
        if w in num:
            if n is not None:
                raise ValueError(f"two numbers in a row at {w}")
            n = num[w]
        elif w in unit:
            total, last, n = total + (n or 1) * unit[w], unit[w], None
        elif w == "ដុល្លារ":
            dollars, n = n, None
        elif w == "កន្លះ":
            total += DRILL_RATE // 2
        else:
            raise ValueError(f"unexpected word {w}")
    if n is not None:  # a dropped unit: the one after the last unit said
        if last not in (1000, 10000):
            raise ValueError("a trailing number with no unit before it")
        total += n * last // 10
    return (dollars or 0) * DRILL_RATE + total


def price_drill(E, lex):
    """The drill's items: {id, value, kind, display, km, toks, spk, ctx}, validated like cards."""
    items = []

    def add(iid, value, kind, words, ways):
        spk = "m" if "m" in ways else "f"
        if "total" in ways:
            words = ["អស់", *words]
        if "bong" in ways:
            words = [*words, "បង"]
        km = " ".join(words)
        items.append({"id": iid + "".join(f"-{w}" for w in ways if w not in ("f",)), "value": value, "kind": kind,
                      "display": price_display(value, kind), "km": km, "toks": tokenize(km), "spk": spk,
                      "ctx": DRILL_CTX[spk]})

    def ways_of(spec):
        return [w.split() for w in spec.split("|")]

    for v, spec in DRILL_RIEL.items():
        for n, ways in enumerate(ways_of(spec)):
            try:
                if ways[0].startswith("="):
                    alt = " ".join(ways).lstrip("=")
                    add(f"pr-r{v}-alt{n}", v, "riel", alt.split(), [])
                    continue
                words = riel_words(v, colloquial="col" in ways)
                if "riel" in ways:
                    words.append("រៀល")
                add(f"pr-r{v}", v, "riel", words, ways)
            except ValueError as e:
                E.err(f"price drill {v} riel ({' '.join(ways)})", str(e))
    for d, spec in DRILL_USD.items():
        whole = int(d)
        for n, ways in enumerate(ways_of(spec)):
            tag = f"pr-usd{whole}" + ("-50" if d != whole else "")
            if ways[0].startswith("="):
                add(f"{tag}-alt{n}", round(d * DRILL_RATE), "usd", " ".join(ways).lstrip("=").split(), [])
                continue
            words = [DOLLAR_NUM[whole], "ដុល្លារ"] + (["កន្លះ"] if d != whole else [])
            add(tag, round(d * DRILL_RATE), "usd", words, ways)
    for (d, r), spec in DRILL_MIXED.items():
        for ways in ways_of(spec):
            add(f"pr-mix{d}-{r}", d * DRILL_RATE + r, "mixed", [DOLLAR_NUM[d], "ដុល្លារ", *riel_words(r)], ways)

    seen, sounds = {}, {}
    for it in items:
        where = f"price drill {it['id']}"
        if it["id"] in seen:
            E.err(where, "duplicate id")
        seen[it["id"]] = it
        check_khmer_words(E, where, "km", it["toks"], lex)
        key = (it["km"], it["spk"])
        if key in sounds:
            E.err(where, f"says the same as {sounds[key]} in the same voice")
        sounds[key] = it["id"]
        try:
            said = spoken_value([w for w, _ in it["toks"]])
            if said != it["value"]:
                E.err(where, f"{it['km']} means {said:,} riel, not {it['value']:,} ({it['display']})")
        except (ValueError, TypeError) as e:
            E.err(where, f"can't read {it['km']}: {e}")
        lo, hi = (500, 100000) if it["kind"] == "riel" else (DRILL_RATE, 50 * DRILL_RATE + 3000)
        if not lo <= it["value"] <= hi:
            E.err(where, f"{it['display']} is outside the market range")
    if not DRILL_COUNT[0] <= len(items) <= DRILL_COUNT[1]:
        E.err("price drill", f"{len(items)} items (want {DRILL_COUNT[0]}-{DRILL_COUNT[1]})")
    return items


def drill_jobs(items, jobs):
    """Adds each price's audio (its voice, normal and slow) to `jobs`; sets it['audio'/'slow']."""
    for it in items:
        text, voice = tts_text(it["toks"]), VOICES[it["spk"]]
        it["audio"], it["slow"] = audio_name(voice, text, "+0%"), audio_name(voice, text, SLOW_RATE)
        jobs += [(it["audio"], voice, text, "+0%"), (it["slow"], voice, text, SLOW_RATE)]
