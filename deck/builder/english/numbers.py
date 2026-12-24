"""The listening drill: prices, clock times and phone numbers, made from rules (english/STYLE.md)."""

import re

from ..prices import DRILL_RATE
from .text import mix_up, number_words

# In a phrase only riel is written with a comma.
PRICE_RE = re.compile(r"^(\$\d[\d,]*(\.\d\d)?|\d{1,3}(,\d{3})+)$")
DRILL_CTX = {"usd": "💵 តម្លៃ", "riel": "💵 តម្លៃ", "time": "🕒 ម៉ោង", "phone": "📱 លេខទូរស័ព្ទ"}
# Dollars. full: "four dollars and fifty cents"; short: "four fifty".
DRILL_USD = {
    **{n: "full f | full m" for n in (13, 14, 15, 16, 17, 18, 19, 30, 40, 50, 60, 70, 80, 90)},
    1: "full f", 2: "full m", 3: "full f", 4: "full m", 5: "full f", 6: "full m", 7: "full f", 8: "full m", 9: "full f",
    10: "full m", 11: "full f", 12: "full m", 20: "full f", 25: "full m", 35: "full f", 45: "full m", 55: "full f",
    65: "full m", 75: "full f", 100: "full m", 115: "full f", 150: "full m",
    1.25: "short f", 1.5: "full m | short f", 2.5: "full f | short m", 2.75: "short f", 3.5: "short m | full f", 4.15: "short f | full m",
    4.5: "short m | full f", 5.25: "short f", 6.4: "short m", 6.14: "short f", 7.5: "short f | full m", 8.3: "short m",
    8.13: "short f", 9.99: "short m", 12.5: "short f | full m", 13.5: "short m", 15.5: "short f", 30.5: "short m",
}
DRILL_RIEL = {
    500: "full f", 1000: "full m | full f", 1500: "full f", 2000: "full m", 2500: "full f | full m", 3000: "full f", 4000: "full m",
    5000: "full f | full m", 6000: "full m", 7000: "full f", 8000: "full m", 10000: "full f", 12000: "full m", 13000: "full f",
    14000: "full m", 15000: "full f | full m", 20000: "full f", 25000: "full m", 30000: "full f", 40000: "full m",
    50000: "full f | full m", 60000: "full f", 100000: "full m",
}
# Clock times. full: "seven thirty"; past: "half past seven", "a quarter to nine", "ten to nine".
DRILL_TIME = {
    "1:00": "full f", "3:00": "full m", "5:00": "full f", "7:00": "full m", "11:00": "full f", "12:00": "full m",
    "2:30": "past f", "4:30": "full m", "7:30": "full f | past m", "9:30": "past f", "11:30": "full m", "6:15": "full f | past m", "8:15": "full m",
    "10:15": "past f", "5:45": "past m", "6:45": "full f | past f", "8:45": "past m", "8:50": "full m | past f", "3:50": "full f", "1:50": "past m",
    "4:10": "past f", "9:20": "full m", "2:40": "full f", "10:05": "past m", "5:13": "full f", "5:30": "full m",
}
# Phone numbers, digit by digit in the groups people write. They start with codes no Cambodian phone company uses,
# as far as we know, so nobody's own number is in here.
DRILL_PHONE = {"019 345 678": "full f", "019 552 910": "full m", "020 415 509": "oh f", "020 768 113": "full m", "019 206 640": "oh m",
               "020 933 852": "full f", "019 880 217": "full m", "020 194 763": "oh f", "019 671 495": "full f", "020 505 159": "oh m"}


def usd_text(v):
    return f"${v:.0f}" if v == int(v) else f"${v:.2f}"


def say_price(v, way):
    whole, cents = int(v), round(v * 100) % 100
    if not cents:
        return f"{number_words(whole)} dollar{'' if whole == 1 else 's'}"
    if way == "short":
        return f"{number_words(whole)} {number_words(cents)}"
    return f"{number_words(whole)} dollar{'' if whole == 1 else 's'} and {number_words(cents)} cents"


def price_in_words(key):
    """A price in figures as it's said: "$4.50" is "four dollars and fifty cents", "2,000" (riel) "two thousand". None for other numbers."""
    if not PRICE_RE.match(key):
        return None
    amount = key.replace(",", "")
    return say_price(float(amount[1:]), "full") if key.startswith("$") else number_words(int(amount))


def say_time(text, way):
    h, m = map(int, text.split(":"))
    if way == "past" and m:
        part = {15: "a quarter", 30: "half"}.get(min(m, 60 - m)) or number_words(min(m, 60 - m))
        return f"{part} past {number_words(h)}" if m <= 30 else f"{part} to {number_words(h % 12 + 1)}"
    return f"{number_words(h)} o'clock" if not m else f"{number_words(h)} {'oh ' if m < 10 else ''}{number_words(m)}"


def say_phone(text, way):
    digit = lambda d: "oh" if d == "0" and way == "oh" else number_words(int(d))  # noqa: E731
    return ", ".join(" ".join(digit(d) for d in group) for group in text.split())


def wrong_prices(v):
    """Other dollar prices it could have been: 15 and 50 first, in the dollars or in the cents."""
    whole, cents = int(v), round(v * 100) % 100
    out = [mix_up(whole) and mix_up(whole) + cents / 100, cents and mix_up(cents) and whole + mix_up(cents) / 100]
    if whole > 100:
        out.append(mix_up(whole - 100) and 100 + mix_up(whole - 100))
    if 20 < whole < 100 and whole % 10:
        out.append(whole // 10 + 10 * (whole % 10))  # 25 and 52
    if cents:
        out += [whole + 1 + cents / 100, whole + (cents + 10 if cents <= 80 else cents - 10) / 100, whole, 2 * whole + cents / 100]
    else:
        step = 1 if whole < 20 else 10
        out += [{5: 9, 9: 5}.get(whole), whole + step, whole - step, whole + 2 * step, whole * 10]
    return [usd_text(x) for x in out if x and x >= 1]


def wrong_riel(v):
    k = v // 1000
    out = [mix_up(k) and mix_up(k) * 1000 + v % 1000, v * 10 if v < 20000 else v // 10, v // 10 if 5000 <= v < 20000 else None]
    step = 500 if v < 5000 else 1000 if v < 20000 else 10000
    return [f"{x:,} riel" for x in [*out, v + step, v - step, v + 2 * step] if x and x % 500 == 0]  # no smaller notes than 500


def wrong_times(text, way):
    h, m = map(int, text.split(":"))
    at = lambda h, m: f"{(h - 1) % 12 + 1}:{m:02d}"  # noqa: E731
    out = [m > 12 and mix_up(m) and mix_up(m) < 60 and at(h, mix_up(m))]
    if way == "past" and m > 30:
        out += [at(h + 1, 60 - m), at(h + 1, m)]  # "to" heard as "past", and the hour it says
    elif way == "past" and m:
        out += [at(h - 1, 60 - m)] + [at(h - 1, m)]
    out += [{7: at(11, m), 11: at(7, m), 5: at(9, m), 9: at(5, m)}.get(h), at(h + 1, m), at(h - 1, m), at(h, 30 if m != 30 else 15)]
    return [x for x in out if x]


def wrong_phones(text):
    """The same number with two digits swapped, or a five heard as a nine."""
    d = list(text)
    swap = lambda i, j: "".join(d[j] if k == i else d[i] if k == j else c for k, c in enumerate(d))  # noqa: E731
    five = next((k for k in range(4, len(d)) if d[k] in "59"), None)
    return [swap(9, 10), swap(4, 5), five and "".join({"5": "9", "9": "5"}[c] if k == five else c for k, c in enumerate(d)), swap(5, 6), swap(8, 9)]


def number_drill(E):
    """[{id, value, kind, display, wrong, also, km, r, spk, ctx}]: value is riel (a dollar is DRILL_RATE), minutes after 12, or the digits.
    also: how else it's said, for who says it himself ("two thirty" where the clip says "half past two")."""
    items = []

    def add(kind, tag, value, display, km, spec, say, wrong, ways=()):
        for way, voice in (w.split() for w in spec.split("|")):
            others = [x for x in dict.fromkeys(wrong(way)) if x and x != display][:3]
            also = [say(w) for w in ways if w != way]
            items.append({"id": f"en-pr-{tag}" + (f"-{way}" if way != "full" else "") + f"-{voice}", "value": value, "kind": kind,
                          "display": display, "wrong": others, **({"also": also} if also else {}), "km": km, "r": say(way), "spk": voice, "ctx": DRILL_CTX[kind]})

    for v, spec in DRILL_USD.items():
        cents = round(v * 100) % 100
        add("usd", f"usd{int(v)}" + (f"-{cents:02d}" if cents else ""), round(v * DRILL_RATE), usd_text(v),
            f"{int(v)} ដុល្លារ" + (f" {cents} សេន" if cents else ""), spec, lambda way, v=v: say_price(v, way), lambda way, v=v: wrong_prices(v),
            ("full", "short") if cents else ())
    for v, spec in DRILL_RIEL.items():
        add("riel", f"r{v}", v, f"{v:,} riel", f"{v:,} រៀល", spec, lambda way, v=v: f"{number_words(v)} riel", lambda way, v=v: wrong_riel(v))
    for t, spec in DRILL_TIME.items():
        h, m = map(int, t.split(":"))
        add("time", f"t{t.replace(':', '')}", h % 12 * 60 + m, t, f"ម៉ោង {t}", spec, lambda way, t=t: say_time(t, way), lambda way, t=t: wrong_times(t, way),
            ("full", "past") if m and m % 5 == 0 else ())
    for p, spec in DRILL_PHONE.items():
        digits = p.replace(" ", "")
        add("phone", f"tel{digits}", int(digits), p, "លេខទូរស័ព្ទ", spec, lambda way, p=p: say_phone(p, way), lambda way, p=p: wrong_phones(p),
            ("full", "oh"))
    seen = set()
    for it in items:
        where = f"number drill {it['id']}"
        if it["id"] in seen or (it["r"], it["spk"]) in seen:
            E.err(where, "twice the same")
        seen |= {it["id"], (it["r"], it["spk"])}
        if len(it["wrong"]) != 3:
            E.err(where, f"needs three wrong answers, has {it['wrong']}")
    return items
