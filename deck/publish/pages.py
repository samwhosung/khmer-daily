#!/usr/bin/env python3
"""A normal web page for every theme: /khmer and /khmer/<theme>, and in English Daily /english and /english/<theme>.
For whoever comes from a search engine, wants one theme on paper, or gets a link as an answer; the app draws its own lists with
JavaScript, which is no use for any of that. Same rows as the files and the phrasebook (export.py), so nothing marked adult.

    python3 deck/publish/pages.py     → app/content/pages/   (the last step of the build, after the files to download: it links to the book if there is one)

The server hands them out (app/src/server/pages.ts) and writes its own address where they say {origin}. A theme's address is its
key, never its name, so it can be renamed. Look: pages.css. Sound: pages.js. Why it is like this: decisions/0023.
"""

import hashlib
import html
import json
import re
import shutil
import sys
from pathlib import Path

import export
import phrasebook

HERE = Path(__file__).resolve().parent
OUT = export.CONTENT / "pages"
TALK = "talk"  # the theme of the conversations

# What a page is called: what people type into a search engine. A theme that isn't here is "Khmer phrases: <its name>".
TITLES = {
    "basics": "Basic Khmer phrases",
    "learning": "Khmer phrases for learning Khmer",
    "smalltalk": "Khmer phrases for small talk",
    "numbers": "Numbers and money in Khmer",
    "food": "Khmer phrases for food and drink",
    "market": "Khmer phrases for the market",
    "transport": "Khmer phrases for getting around",
    "home": "Khmer phrases for around the house",
    "phone": "Khmer phrases for the phone",
    "time": "Days, times and plans in Khmer",
    "friends": "Khmer phrases for time with friends",
    "reactions": "Reactions and feelings in Khmer",
    "family": "Khmer phrases about family",
    "street": "Khmer phrases for your street and neighbors",
    "health": "Khmer phrases for the doctor and the pharmacy",
    "emergency": "Khmer phrases for an emergency",
    "looks": "Khmer phrases for hair, nails and clothes",
    "festivals": "Khmer phrases for ceremonies and holidays",
    TALK: "Short conversations in Khmer",
    "work": "Khmer phrases for work",
    "school": "Khmer phrases for school and teaching",
    "village": "Khmer phrases for a host family and the village",
    "renting": "Khmer phrases for renting and repairs",
    "travel": "Khmer phrases for trips and temples",
    "kids": "Khmer phrases for talking with kids",
    "love": "Khmer phrases for love and dating",
    "massage": "Khmer phrases for a massage",
    "drinking": "Khmer phrases for drinking together",
    "bar": "Khmer phrases for bars",
}

NO_ART = '<i class="art"></i>'  # keeps the room, so that the words stand under each other

COURSES = {
    "khmer": {
        "lang": "en", "locale": "en_US", "target": "km-Latn", "icon": "favicon.svg", "touch": "apple-touch-icon.png", "card": "og.png",
        "titles": TITLES, "title": "Khmer phrases: {}", "index": "Everyday Khmer phrases, by topic",
        "lead": "{:,} phrases with sound, spelling and meaning.",
        "leadTalk": "{:,} conversations with sound, line by line.",
        "leadIndex": "{:,} phrases and {:,} conversations with sound, spelling and meaning. Pick a topic.",
        "free": "Free, no account.",
        "count": "{:,} phrases", "countTalk": "{:,} conversations",
        "learn": "Learn these in the app", "open": "Open the app", "print": "Print", "printPart": "Print: {}", "all": "All topics", "parts": "Go to a part",
        "voice": "Voice", "his": "a man’s", "hers": "a woman’s", "play": "Play “{}”", "hear": "you’ll hear", "noSound": "Can’t load the sound right now.",
        "men": "men", "women": "women",
        "legend": "{men} {women} Some phrases change with who you are.", "prints": "Print takes the ones for the voice you pick.",
        "spelling": phrasebook.TEXTS["khmer"]["spelling"], "spellingNote": "It’s our own, made for English speakers, and it leaves some differences out.",
        "twins": "Written the same on this page, but they sound different:",
        "wrong": "Something wrong? Tap the phrase, then the flag.",
        "help": "Do you speak Khmer? Help us put them right", "pdf": "All of it as a book to print (PDF)",
        "gone": "There’s no page here", "goneLead": "Pick one of these topics.",
    },
    "english": {
        "lang": "km", "locale": "km_KH", "target": "en", "icon": "favicon-en.svg", "touch": "apple-touch-icon-en.png", "card": "og-en.png",
        "titles": {}, "title": "ភាសាអង់គ្លេស៖ {}", "index": "ឃ្លាអង់គ្លេសប្រចាំថ្ងៃ តាមប្រធានបទ",
        "lead": "{:,} ឃ្លា មានសំឡេង និងន័យជាភាសាខ្មែរ។",
        "leadTalk": "ការសន្ទនា {:,} មានសំឡេង និងន័យជាភាសាខ្មែរ។",
        "leadIndex": "{:,} ឃ្លា និងការសន្ទនា {:,} មានសំឡេង និងន័យជាភាសាខ្មែរ។ សូមរើសប្រធានបទមួយ។",
        "free": "ឥតគិតថ្លៃ មិនបាច់មានគណនី។",
        "count": "{:,} ឃ្លា", "countTalk": "ការសន្ទនា {:,}",
        "learn": "រៀនឃ្លាទាំងនេះក្នុងកម្មវិធី", "open": "បើកកម្មវិធី", "print": "បោះពុម្ព", "printPart": "បោះពុម្ព៖ {}", "all": "ប្រធានបទទាំងអស់", "parts": "មើលតាមផ្នែក",
        "play": "ចាក់ “{}”", "hear": "សម្រាប់ស្តាប់", "noSound": "ឥឡូវនេះចាក់សំឡេងមិនបានទេ។",
        "wrong": "ឃើញកន្លែងខុសមែនទេ? ចុចលើឃ្លានោះ រួចចុចរូបទង់។",
        "help": "ចង់ជួយពិនិត្យឃ្លា? ចុចទីនេះ", "pdf": "សៀវភៅឃ្លាទាំងមូល សម្រាប់បោះពុម្ព (PDF)",
        "gone": "រកមិនឃើញទំព័រនេះទេ", "goneLead": "សូមរើសប្រធានបទមួយខាងក្រោម។",
    },
}


def esc(s):
    return html.escape(s)


def part_id(heading):
    """A part's place on its page, made from its heading alone: the app's printer leads there and makes the same (PrintLink.tsx)."""
    return "part-" + re.sub(r"[^a-z0-9\u0080-\uffff]+", "-", heading.lower())


def fingerprint(name):
    return hashlib.sha1((HERE / name).read_bytes()).hexdigest()[:10]


# ---------------------------------------------------------------- what stands on a page

def sounds(note):
    """The files the app plays in its phrasebook: the learner's own voice for what they say, the other's for what they only hear."""
    if note.get("lines"):
        return " ".join(x["audio"] for x in note["lines"])
    return note["sayAudio"] if "S" in note["dir"] and note.get("sayAudio") else note["audio"]


class Course:
    def __init__(self, course, content=export.CONTENT):
        self.key, self.T, spec = course, COURSES[course], export.COURSES[course]
        self.name, self.file, self.data = spec["name"], spec["file"], export.build(course, content, {})
        self.art, self.clear = export.drawings(course, self.data, content)
        self.theme_art = export.theme_drawings(course)
        self.book = f"{self.file}-phrasebook.pdf" if (content / "files" / f"{self.file}-phrasebook.pdf").exists() else ""
        decks = {who: json.loads((content / file).read_text(encoding="utf-8")) for who, file in spec["decks"]}
        self.notes = {who: {n["id"]: n for n in d["notes"]} for who, d in decks.items()}
        self.lexicon = {km: w for d in decks.values() for km, w in d["lexicon"].items()}
        self.emoji = {t["id"]: t["emoji"] for d in decks.values() for t in d["themes"]}
        groups = {}
        for r in self.data["phrases"]:
            groups.setdefault(r["theme"], {}).setdefault(r["id"], []).append(r)
        # [(key, name, headings, the rows of each phrase)]
        self.themes = [(t["id"], t["name"], t["headings"], list(groups[t["name"]].values())) for t in self.data["themes"]]
        talks = {}
        for r in self.data["conversations"]:
            talks.setdefault(r["id"], []).append(r)
        if talks:
            self.themes.append((TALK, phrasebook.TEXTS[course]["talks"], self.data["conversationHeadings"], list(talks.values())))

    # ---- pieces

    def picture(self, inner):
        return f'<svg class="art" viewBox="0 0 120 120" aria-hidden="true">{inner}</svg>' if inner else ""

    def drawing(self, row, first, hers):
        """A woman's own drawing beside her wording, if she has one. Otherwise the shared one, once: beside the first wording."""
        own, shared = self.art.get("women/", {}).get(row["id"]) if hers else None, self.art[""].get(row["id"])
        if own or first or not shared:
            return self.picture(own or (f'<g id="art-{row["id"]}">{shared}</g>' if shared else "")) or NO_ART
        # Only its room, until her version is printed alone (pages.css).
        return f'<svg class="art again" viewBox="0 0 120 120" aria-hidden="true"><use href="#art-{row["id"]}"/></svg>'

    def cover(self, key, groups):
        """The drawing that stands for a theme in the app, too; else the first that says its phrase without words. Its emoji until there is one."""
        drawn = [g[0]["id"] for g in groups if g[0]["id"] in self.art[""]]
        if not drawn:
            return f'<i class="art" aria-hidden="true">{self.emoji[key]}</i>'
        own = self.theme_art.get(key)
        return self.picture(self.art[""][own if own in drawn else next((i for i in drawn if i in self.clear), drawn[0])])

    def tag(self, who):
        return f'<span class="tag">{self.T[who]}</span>'

    def button(self, rows, label):
        """rows: the ones this button speaks for. His voice and hers where both have the phrase, and one for a line only one of them has."""
        files = []
        for who in (["men", "women"] if self.key == "khmer" else ["everyone"]):
            if any(r["for"] in (who, "everyone") for r in rows):
                files.append(sounds(self.notes[who][rows[0]["id"]]))
        hers = f' data-hers="{esc(files[1])}"' if len(files) > 1 and files[1] != files[0] else ""
        return f'<button type="button" class="play" data-his="{esc(files[0])}"{hers} aria-label="{esc(self.T["play"].format(label))}"></button>'

    def when(self, row):
        """Who says it, or where."""
        if row.get("you") == "hear":
            return f'{self.T["hear"]} · {esc(row["context"])}'
        return "" if row["context"] == "anyone" else esc(row["context"])

    def linked(self, note_id, inner):
        """To the phrase in the app. Not for one that only a man's or only a woman's deck has: the other's app can't find it."""
        return f'<a href="/phrases/{note_id}" rel="nofollow">{inner}</a>' if all(note_id in notes for notes in self.notes.values()) else inner

    def words(self, x, link=None):
        target = esc(x.get("romanization") or x["english"]).replace("&#x27;", "’")
        if link:
            target = self.linked(link, target)
        said = f'<b lang="{self.T["target"]}" translate="no">{target}</b>'
        if self.key == "khmer":
            return f'{said}<span class="km" lang="km" translate="no">{esc(x["khmer"])}</span><span>{esc(x["english"])}</span>'
        return f'{said}<span class="km">{esc(x["khmer"])}</span>'

    def phrase(self, rows):
        """One phrase: once if his and hers read the same, else one under the other."""
        first = rows[0]
        same = len(rows) > 1 and all(rows[0].get(k) == rows[1].get(k) for k in ("khmer", "romanization", "english"))
        out = []
        for i, row in enumerate(rows[:1] if same else rows):
            art = self.drawing(row, first=not i, hers=row["for"] == "women" and not same)
            when, notes = self.when(row), [row["note"]]
            if same:
                notes = [row["note"]] if rows[1]["note"] == row["note"] else []
                if when != self.when(rows[1]):
                    when = "<br>".join(f"{self.tag(r['for'])} {self.when(r) or esc(r['context'])}" for r in rows)
            elif row["for"] != "everyone":
                when = f"{self.tag(row['for'])} {when}".strip()
            small = (f'<small>{when}</small>' if when else "") + "".join(f"<em>{esc(n)}</em>" for n in notes if n)
            out.append(f'<div class="p{self.version(row, rows, same)}">{art}<div>{self.words(row, row["id"])}{small}</div>{self.button(rows if same else [row], row["english"])}</div>')
        return f'<li id="{esc(first["id"])}">{"".join(out)}</li>'

    def version(self, row, rows, same):
        """" his" or " hers" where there are both: on paper only one of them (pages.css)."""
        return {"men": " his", "women": " hers"}[row["for"]] if len(rows) > 1 and not same else ""

    def talk(self, rows):
        # The same words can still be two: his lines are hers to hear when the roles are the other way round.
        said = [[(x["who"] == "you", x["khmer"], x["english"]) for x in t["lines"]] for t in rows]
        same = len(rows) > 1 and said[0] == said[1]
        out = []
        for i, t in enumerate(rows[:1] if same else rows):
            tag = "" if same or t["for"] == "everyone" else " " + self.tag(t["for"])
            lines = "".join(f'<div class="line{" you" if x["who"] in ("you", "អ្នក") else ""}"><i>{esc(x["who"])}</i><div>{self.words(x)}</div></div>' for x in t["lines"])
            note = f'<em>{esc(t["note"])}</em>' if t["note"] else ""
            art = self.drawing(t, first=not i, hers=t["for"] == "women" and not same)
            which = self.version(t, rows, same)
            out.append(f'<div class="p{which}">{art}<div><h3>{self.linked(t["id"], esc(t["title"]))}{tag}</h3><small>{esc(t["context"])}</small></div>'
                       f'{self.button(rows if same else [t], t["title"])}</div><div class="lines{which}">{lines}{note}</div>')
        return f'<li id="{esc(rows[0]["id"])}">{"".join(out)}</li>'

    def twins(self, groups):
        """The words here that are spelled alike in English letters and sound different (deck/khmer/homographs.txt)."""
        here = {w["khmer"]: w["romanization"] for g in groups for r in g for x in r.get("lines") or [r] for w in x["words"]}
        alike = {}
        for km, r in here.items():
            if any(other in here for other in self.lexicon.get(km, {}).get("alike", [])):
                alike.setdefault(r, []).append(km)
        rows = "".join(f'<div><dt>{esc(r)}</dt><dd>{" · ".join(f"""{esc(self.lexicon[km]["g"])} <span lang="km" translate="no">{esc(km)}</span>""" for km in words)}</dd></div>'
                       for r, words in sorted(alike.items()))
        return f'<p>{self.T["twins"]}</p><dl>{rows}</dl>' if rows else ""

    def spelling(self, groups=()):
        if self.key != "khmer":
            return ""
        rows = "".join(f"<div><dt>{esc(a)}</dt><dd>{esc(b)}</dd></div>" for a, b in phrasebook.SPELLING)
        return f'<details class="screen"><summary>{self.T["spelling"]}</summary><dl>{rows}</dl><p>{self.T["spellingNote"]}</p>{self.twins(groups)}</details>'

    # ---- whole pages

    def shell(self, path, title, description, body, up=False, search=True):
        """up: a theme's page: the corner leads to the list of them, not into the app. search: whether search engines should list it."""
        T, base = self.T, f"/{self.key}"
        meta = {"og:type": "website", "og:site_name": self.name, "og:title": title, "og:description": description, "og:url": "{origin}" + path,
                "og:image": "{origin}/" + T["card"], "og:image:width": "1200", "og:image:height": "630", "og:locale": T["locale"]}
        head = [
            '<meta charset="utf-8">', '<meta name="viewport" content="width=device-width, initial-scale=1">',
            f"<title>{esc(title)} · {self.name}</title>", f'<meta name="description" content="{esc(description)}">',
            f'<link rel="canonical" href="{{origin}}{path}">' if search else '<meta name="robots" content="noindex">',
            *(f'<meta property="{k}" content="{esc(v)}">' for k, v in meta.items()), '<meta name="twitter:card" content="summary_large_image">',
            '<meta name="theme-color" content="#fbf8f3" media="(prefers-color-scheme: light)">', '<meta name="theme-color" content="#121316" media="(prefers-color-scheme: dark)">',
            # A page in Khmer for people who read Khmer: Chrome on Android would lay "Translate page?" over it (as in server/static.ts).
            *(['<meta name="google" content="notranslate">'] if T["lang"] == "km" else []),
            f'<link rel="icon" href="/{T["icon"]}" type="image/svg+xml">', f'<link rel="apple-touch-icon" href="/{T["touch"]}">',
            f'<link rel="stylesheet" href="{base}/pages.css?v={fingerprint("pages.css")}">', f'<script src="{base}/pages.js?v={fingerprint("pages.js")}" defer></script>',
            "<noscript><style>.play,.voice{display:none!important}</style></noscript>",
        ]
        source = f' <span class="screen">· <a href="{export.REPO}">everything on GitHub</a></span>' if export.REPO else ""
        wrong = f'<span class="screen">{T["wrong"]}</span> ' if up else ""
        foot = (f'<p><b>{phrasebook.TEXTS[self.key]["ai"]}</b> {wrong}<a class="screen" href="/help">{T["help"]}</a></p>'
                f'<p lang="en">{esc(export.CREDIT)}<br class="paper"> <span class="screen">·</span> <a href="{export.LICENSE_URL}"><span class="screen">license</span><span class="paper">{export.LICENSE_URL}</span></a>{source}</p>')
        return ("<!doctype html>\n" + f'<html lang="{T["lang"]}">\n<head>\n' + "\n".join(head) + "\n</head>\n"
                f'<body data-no-sound="{esc(T["noSound"])}">\n<header class="screen"><a href="/" lang="en"><img src="/{T["icon"]}" alt="" width="28" height="28">{self.name}</a>'
                f'<a href="{base if up else "/"}">{T["all"] if up else T["open"]}</a></header>\n'
                f"<main>\n{body}\n</main>\n<footer>{foot}</footer>\n</body>\n</html>\n")

    def theme(self, key, name, headings, groups):
        T, talk = self.T, key == TALK
        title = T["titles"].get(key) or T["title"].format(name)
        parts = [(h, "\n".join((self.talk if talk else self.phrase)(g) for g in groups if g[0]["heading"] == h)) for h in headings]
        if not any("<svg" in rows for _, rows in parts):  # nothing drawn yet: no empty column for it
            parts = [(h, rows.replace(NO_ART, "")) for h, rows in parts]
        lead = T["leadTalk" if talk else "lead"].format(len(groups))
        voices = split = ""
        if self.key == "khmer":
            voices = (f'<fieldset class="voice screen"><legend>{T["voice"]}</legend>' + "".join(
                f'<label><input type="radio" name="voice" value="{v}"{" checked" if v == "his" else ""}><span>{T[v]}</span></label>' for v in ("his", "hers")) + "</fieldset>")
            if any('class="tag"' in rows for _, rows in parts):
                split = '<p class="legend">' + T["legend"].replace("{men}", self.tag("men")).replace("{women}", self.tag("women")) + f' <span class="screen" data-prints hidden>{T["prints"]}</span></p>'
        jump = "".join(f'<li><a href="#{part_id(h)}">{esc(h)}</a></li>' for h, _ in parts)
        body = [
            f'<h1>{esc(title)}</h1>', f'<p class="lead"><span class="all">{lead}</span> <span class="screen">{T["free"]}</span><span class="paper" lang="en">{{host}}/{self.key}/{key}</span></p>',
            f'<p class="do screen"><a class="go" href="/phrases?theme={key}">{T["learn"]}</a><button type="button" data-print="" hidden>{T["print"]}</button></p>',
            f'<details class="screen"><summary>{T["parts"]}</summary><ul class="parts">{jump}</ul></details>' if len(parts) > 2 else "", self.spelling(groups), voices, split,
            *(f'<section id="{part_id(h)}"><div class="part"><h2>{esc(h)}</h2>'
              f'<button type="button" class="screen" data-print="{part_id(h)}" aria-label="{esc(T["printPart"].format(h))}" hidden>{T["print"]}</button></div>\n'
              f'<ul class="{"talks" if talk else "list"}">\n{rows}\n</ul></section>' for h, rows in parts),
            f'<p class="do screen"><a class="go" href="/phrases?theme={key}">{T["learn"]}</a></p>',
        ]
        about = f'{lead} {T["free"]} {", ".join(headings[:6])}'
        return self.shell(f"/{self.key}/{key}", title, about, "\n".join(filter(None, body)), up=True)

    def tiles(self):
        def tile(key, name, _, groups):
            count = self.T["countTalk" if key == TALK else "count"].format(len(groups))
            return f'<li><a href="/{self.key}/{key}">{self.cover(key, groups)}<span>{esc(name)}<small>{count}</small></span></a></li>'
        return '<ul class="tiles">' + "\n".join(tile(*t) for t in self.themes) + "</ul>"

    def index(self):
        T = self.T
        talks = sum(len(t[3]) for t in self.themes if t[0] == TALK)
        lead = T["leadIndex"].format(sum(len(t[3]) for t in self.themes) - talks, talks)
        pdf = f'<p class="screen"><a href="/files/{self.book}">{T["pdf"]}</a></p>' if self.book else ""
        body = [f'<h1>{T["index"]}</h1>', f'<p class="lead">{lead} {T["free"]}</p>', self.tiles(), self.spelling(), pdf]
        return self.shell(f"/{self.key}", T["index"], f'{lead} {T["free"]}', "\n".join(filter(None, body)))

    def gone(self):
        T = self.T
        return self.shell(f"/{self.key}", T["gone"], T["goneLead"], f'<h1>{T["gone"]}</h1>\n<p class="lead">{T["goneLead"]}</p>\n{self.tiles()}', search=False)

    def sitemap(self):
        paths = ["/", f"/{self.key}", *(f"/{self.key}/{t[0]}" for t in self.themes)]
        return ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                + "".join(f"<url><loc>{{origin}}{p}</loc></url>\n" for p in paths) + "</urlset>\n")

    def files(self):
        """{file name: its text}. 404.html is what an address without a page answers."""
        return {"index.html": self.index(), "404.html": self.gone(), "sitemap.xml": self.sitemap(),
                **{f"{t[0]}.html": self.theme(*t) for t in self.themes}, **{f: (HERE / f).read_text(encoding="utf-8") for f in ("pages.css", "pages.js")}}


def write(out=OUT, content=export.CONTENT):
    """All of them, beside the old ones first: a half-written folder must never go to the server."""
    fresh = out.with_name(out.name + ".new")
    shutil.rmtree(fresh, ignore_errors=True)
    for course in COURSES:
        (fresh / course).mkdir(parents=True)
        for name, text in Course(course, content).files().items():
            (fresh / course / name).write_text(text, encoding="utf-8")
    shutil.rmtree(out, ignore_errors=True)
    fresh.rename(out)


def main():
    if missing := [f for c in export.COURSES.values() for _, f in [*c["decks"], *c["art"]] if not (export.CONTENT / f).exists()]:
        sys.exit(f"pages: app/content/{missing[0]} is missing: build the decks first")
    write()
    sizes = {f: f.stat().st_size for f in OUT.rglob("*.html")}
    big = max(sizes, key=sizes.get)
    print(f"wrote app/content/pages: {len(sizes)} pages, the biggest {big.relative_to(OUT)} ({sizes[big] // 1000} KB)")


if __name__ == "__main__":
    main()
