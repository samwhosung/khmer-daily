"""The phrasebook to print: a course's data (export.py, build()) as one HTML page, and that page as a PDF.

Khmer Daily: two columns, how it sounds first, then the Khmer, then the meaning. English Daily is for Khmer adults and their
teachers: English and its meaning side by side, everything else in Khmer. Every theme starts on a page of its own with its
name on top, so that a teacher can print just one.
"""

import base64
import html
import json
import shutil
import subprocess
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
FONT = HERE.parents[1] / "app/src/web/assets/NotoSansKhmer.woff2"

# How our spelling reads: what trips people up first. All of it: khmer/STYLE.md, "Romanization". What the app's guide has, too
# (components/intro/spellings.ts), says the same there: tests/web/spellings.test.ts compares them.
SPELLING = [
    ("aa", "a long “ah”, as in “father” (na has it, too)"), ("a", "the same, short"), ("aw", "law"), ("o", "short: song"), ("oh", "oh"), ("ov", "“uh” into “oo”, no v: tov"), ("oa", "“oo-ah”"), ("ao", "cow"), ("ai", "eye"),
    ("ae", "“eye” cut off halfway: tae"), ("e", "between “eh” and “ay”: te"), ("ei", "day"), ("i", "ee"), ("u", "oo"), ("ou", "“oh” gliding into “oo”"), ("eu", "“oo” with flat lips: teuk"),
    ("uo", "“oo-uh”"), ("eua", "“euh-uh”"), ("ie, ia", "“ee-uh”"), ("ea", "“ee-ah”"), ("j", "a soft ch, no puff of air"), ("ch", "chair"),
    ("k", "close to g"), ("kh", "k with a puff"), ("ny, nh", "as in “canyon”"), ("ng", "sing, also at the start of a word"), ("’", "a tiny catch, as in “uh-oh”: s’aat"), ("-", "joins the parts of one word"),
]

# "ai" is the sentence about the phrases, the same wherever they are: in the books, the JSON and on the web pages.
TEXTS = {
    "khmer": {
        "ai": "AI wrote the phrases. No Khmer speaker has read them all yet, so some are wrong or sound odd.",
        "lang": "en", "book": "Phrasebook", "count": "{0:,} phrases and {1:,} conversations of everyday spoken Khmer", "contents": "Contents", "talks": "Conversations",
        "men": "men", "women": "women",
        "how": ["<b>In bold</b>, how it sounds. Then the Khmer, then what it means.",
                "<i>· In gray</i>: you’ll hear this one, and from whom. The rest is for you to say, too.",
                "{men} and {women}: some phrases change with who you are. The first is for a man learning Khmer, the second for a woman. "
                "<i>· {women} him</i>: a woman hears this from him; a man says it himself."],
        "spelling": "How to read the spelling",
        "spellingNote": "It’s our own, made for English speakers, and it leaves some differences out. The sounds are in the app.",
        "notes": ["<b>{ai}</b> Before you hand out copies, ask a Khmer speaker to read your pages. If one is wrong, tap the flag on that phrase in the app.",
                  "<b>Hear every phrase</b> in the free app, in a man’s and a woman’s voice: <b>{site}</b>. No account, no ads.",
                  "<b>Print it, copy it, change it</b>, also for a class people pay for. Say where it’s from and share what you change the same way."],
    },
    "english": {
        "ai": "AI ជាអ្នកសរសេរឃ្លាអង់គ្លេស និងអក្សរខ្មែរនៅទីនេះ។ មិនទាន់មានអ្នកនិយាយខ្មែរណាអានអស់ទេ ដូច្នេះមានកន្លែងខ្លះខុស ឬស្តាប់ទៅចម្លែក។",
        "lang": "km", "book": "សៀវភៅឃ្លា", "count": "ឃ្លាអង់គ្លេស {0:,} និងការសន្ទនា {1:,} សម្រាប់ប្រើប្រចាំថ្ងៃ", "contents": "មាតិកា", "talks": "ការសន្ទនា",
        "how": ["ខាងឆ្វេងជាភាសាអង់គ្លេស ខាងស្តាំជាន័យខ្មែរ។",
                "<i>· អក្សរពណ៌ប្រផេះ</i> មានន័យថា ឃ្លានោះអ្នកនឹងឮពីគេ ហើយប្រាប់ថាឮពីអ្នកណា ឬនៅពេលណា។ ឃ្លាផ្សេងទៀត អ្នកអាចនិយាយខ្លួនឯង។"],
        "notes": ["<b>{ai}</b> បើឃើញកន្លែងខុស ចុចរូបទង់នៅលើឃ្លានោះក្នុងកម្មវិធី។",
                  "<b>ចង់ស្តាប់សំឡេង</b> ចូល <b>{site}</b>។ ឥតគិតថ្លៃ គ្មានការផ្សាយពាណិជ្ជកម្ម មិនបាច់មានគណនី។",
                  "<b>អ្នកណាក៏យកទៅបោះពុម្ព ចែកគេ ឬកែបាន</b> ដោយឥតគិតថ្លៃ។ សូមប្រាប់ថាយកមកពីណា ហើយបើកែ សូមចែកឲ្យគេប្រើបានដូចគ្នា។"],
    },
}

CSS = """
@font-face{font-family:Km;src:url(data:font/woff2;base64,FONT);unicode-range:U+1780-17FF,U+19E0-19FF,U+200B-200D}
@page{size:A4;margin:16mm 15mm 15mm;@bottom-center{content:counter(page);font:9pt Km,Arial,sans-serif;color:#6b655d}}
@page front{@bottom-center{content:none}}
*{box-sizing:border-box;margin:0;padding:0}
body{font:10pt/1.3 Km,Arial,"Liberation Sans",sans-serif;color:#1c1a17;-webkit-print-color-adjust:exact}
:lang(km){line-height:1.6}:lang(km) h3{font-size:13pt}
h1,h2,h3,b{font-weight:700}i{font-style:normal;color:#6b655d}
.front{page:front;break-after:page}
.front h1{font-size:34pt;line-height:1.1;margin-top:8mm}.front h1+p{font-size:20pt;color:#c2410c;font-weight:700}
.front .n{font-size:12.5pt;margin:3mm 0 1mm}.front .d{color:#6b655d;margin-bottom:7mm}
.beans{display:flex;gap:7mm;margin:7mm 0 3mm}.beans svg{width:30mm;height:30mm}
.front ul{list-style:none;margin:0 0 6mm}.front li{margin-bottom:1.8mm;font-size:10.5pt}
svg text{font-family:Arial,"Liberation Sans",sans-serif}
:lang(km) .front li{font-size:11.5pt}
.front h3{font-size:11pt;margin-bottom:1.5mm}
.spell{columns:3;column-gap:7mm;margin-bottom:1.5mm;font-size:9.5pt}.spell p{break-inside:avoid;padding:.4mm 0;display:flex}.spell b{flex:none;width:13mm;color:#c2410c}
.small{font-size:8.5pt;color:#6b655d}
.toc{page:front;break-after:page}.toc h2{margin-bottom:5mm}
.toc ol{list-style:none;columns:2;column-gap:12mm}.toc a{display:flex;align-items:center;gap:3mm;padding:1mm 0;color:inherit;text-decoration:none;break-inside:avoid;border-bottom:.2mm solid #e9e1d5}
.toc svg{width:9.5mm;height:9.5mm;flex:none}.toc span:first-of-type{flex:1;font-weight:700}.toc span:last-child{color:#6b655d}
section{break-before:page}
h2{font-size:19pt;line-height:1.3;color:#c2410c;margin-bottom:3mm}
h3{display:flex;align-items:center;gap:2.5mm;font-size:12pt;color:#c2410c;break-after:avoid;margin:3.5mm 0 1mm}h3 svg{width:13mm;height:13mm;flex:none}
.tag{font-size:7.5pt;font-weight:700;color:#fff;background:#6b655d;border-radius:1mm;padding:.15mm 1.3mm;vertical-align:.3mm;white-space:nowrap}
.p{break-inside:avoid;padding:.7mm 0}
.two{columns:2;column-gap:9mm;font-size:9.5pt}.two h3:first-child,.one h3:first-child{margin-top:0}
.two .p b{font-size:10.5pt}.two .km{font-size:10.5pt;line-height:1.4}
.one .p{display:flex;gap:4mm;align-items:baseline;border-bottom:.2mm solid #e9e1d5}.one .p div{flex:1;min-width:0}
.one .p b{font-size:12pt}.one .p div.km{font-size:12pt;line-height:1.65}.one .p i{font-size:9.5pt}
.t{break-inside:avoid;margin-bottom:5mm}.h{display:flex;align-items:center;gap:2.5mm;margin-bottom:.5mm}.h svg{width:13mm;height:13mm;flex:none}.t h4{font-size:11pt}
.t .p{display:flex;gap:2.5mm;padding:.4mm 0;border:0}.t .p div{flex:1;min-width:0}
.t .p .w{flex:none;width:17mm;font-size:8.5pt;color:#6b655d;padding-top:.5mm;overflow-wrap:break-word}.t .p .you{color:#c2410c;font-weight:700}
.one .t{margin-bottom:6mm}.one .t .p .w{width:22mm;font-size:9.5pt}.one .t h4{font-size:12.5pt}
"""


def esc(s):
    return html.escape(s, quote=False)


def said(x):
    return esc(x.get("romanization") or x["english"]).replace("'", "’")


def versions(rows):
    """One phrase's rows (one, or his and hers) as the book shows them: together if they read the same, whatever else differs.
    [(row, "men" | "women" | None, [(for whom it's one to hear: "men" | "women" | None for both, from whom)])]"""
    first = rows[0]
    words = [{k: r.get(k) for k in ("khmer", "romanization", "english")} for r in rows]
    if len(rows) > 1 and words[0] == words[1]:
        heard = [(r["for"], r["context"]) for r in rows if r["you"] == "hear"]
        if len(heard) == len(rows) and len({context for _, context in heard}) == 1:
            heard = [(None, first["context"])]
        return [(first, None, heard)]
    return [(r, None if r["for"] == "everyone" else r["for"], [(None, r["context"])] if r["you"] == "hear" else []) for r in rows]


def page(course, data, pic, theme_art):
    """pic(rows, first) -> a drawing of one of them as inline SVG, of `first` if it's among them, or "".
    theme_art: {theme: the phrase whose drawing stands for it}; "talk" is the conversations."""
    T = TEXTS[course]
    khmer = course == "khmer"

    def tag(who):
        return f'<span class="tag">{T[who]}</span>' if who else ""

    def phrase(p, who, heard):
        gray = "".join(f' <i>·&nbsp;{tag(who) + " " if who else ""}{esc(context)}</i>' for who, context in heard)
        if khmer:
            return (f'<div class="p"><div><b>{said(p)}</b> {tag(who)}<br><span class="km" lang="km">{esc(p["khmer"])}</span><br>'
                    f'{esc(p["english"])}{gray}</div></div>')
        return f'<div class="p"><div lang="en"><b>{said(p)}</b></div><div class="km">{esc(p["khmer"])}{gray}</div></div>'

    def talk(t, who):
        lines = []
        for x in t["lines"]:
            w = f'<div class="w{" you" if x["who"] in ("you", "អ្នក") else ""}">{esc(x["who"])}</div>'
            if khmer:
                lines.append(f'<div class="p">{w}<div><b>{said(x)}</b><br><span class="km" lang="km">{esc(x["khmer"])}</span><br>{esc(x["english"])}</div></div>')
            else:
                lines.append(f'<div class="p">{w}<div lang="en"><b>{said(x)}</b></div><div class="km">{esc(x["khmer"])}</div></div>')
        return (f'<div class="t"><div class="h">{pic([t])}<div><h4>{esc(t["title"])} {tag(who)}</h4><i>{esc(t["context"])}</i></div></div>'
                f'{"".join(lines)}</div>')

    def by_id(rows):
        out = {}
        for r in rows:
            out.setdefault(r["id"], []).append(r)
        return list(out.values())

    def section(key, name, headings, groups, show, pictured=True):
        by = {h: [g for g in groups if g[0]["heading"] == h] for h in headings}
        inner = "".join(f'<h3>{pic([r for g in by[h] for r in g]) if pictured else ""}{esc(h)}</h3>' + "".join(show(g) for g in by[h]) for h in headings)
        n = len(toc)
        toc.append(f'<li><a href="#t{n}">{pic([r for g in groups for r in g], theme_art.get(key)) or "<svg></svg>"}<span>{esc(name)}</span><span data-page="t{n}">000</span></a></li>')
        # The theme's name on top of each of its pages.
        heads.append(f'@page t{n}{{@top-right{{content:"{name}";font:9pt Km,Arial,sans-serif;color:#6b655d}}}}')
        body.append(f'<section id="t{n}" style="page:t{n}"><h2>{esc(name)}</h2><div class="{"two" if khmer else "one"}">{inner}</div></section>')

    def show_talk(rows):
        # The same words can still be two: his line is hers when the roles are the other way round.
        lines = [[(x["khmer"], x["english"], x["who"] == "you") for x in t["lines"]] for t in rows]
        if len(rows) > 1 and lines[0] == lines[1]:
            return talk(rows[0], None)
        return "".join(talk(t, None if t["for"] == "everyone" else t["for"]) for t in rows)

    phrases, talks = by_id(data["phrases"]), by_id(data["conversations"])
    body, toc, heads = [], [], []
    for t in data["themes"]:
        section(t["id"], t["name"], t["headings"], [g for g in phrases if g[0]["theme"] == t["name"]], lambda g: "".join(phrase(*v) for v in versions(g)))
    section("talk", T["talks"], data["conversationHeadings"], talks, show_talk, pictured=False)

    site = data["source"].split("//")[1]
    y, m, d = data["date"].split("-")
    how = "".join(f"<li>{x.replace('{men}', tag('men')).replace('{women}', tag('women')) if khmer else x}</li>" for x in T["how"])
    spelling = ("" if not khmer else f'<h3>{T["spelling"]}</h3><div class="spell">' + "".join(f"<p><b>{a}</b>{b}</p>" for a, b in SPELLING)
                + f'</div><p class="small" style="margin-bottom:6mm">{T["spellingNote"]}</p>')
    beans = "".join(pic([r for r in data["phrases"] if r["theme"] == t["name"]], theme_art.get(t["id"])) for t in data["themes"][:5])
    front = (f'<div class="front"><div class="beans">{beans}</div><h1 lang="en">{data["name"]}</h1><p>{T["book"]}</p>'
             f'<p class="n">{T["count"].format(len(phrases), len(talks))}</p><p class="d">{data["date"] if khmer else f"{int(d)}/{int(m)}/{y}"}</p>'
             f'<ul>{how}</ul>{spelling}<ul>{"".join(f"<li>{x.format(site=site, ai=T["ai"])}</li>" for x in T["notes"])}</ul>'
             f'<p class="small" lang="en">{esc(data["credit"])}<br>{"<br>".join(filter(None, [data["licenseUrl"], data.get("repository")]))}</p></div>')
    css = CSS.replace("FONT", base64.b64encode(FONT.read_bytes()).decode())
    return (f'<!doctype html><html lang="{T["lang"]}"><meta charset="utf-8"><title>{data["name"]}: {T["book"]}</title><style>{css}{"".join(heads)}</style>'
            f'<body>{front}<div class="toc"><h2>{T["contents"]}</h2><ol>{"".join(toc)}</ol></div>{"".join(body)}</body></html>')


def can_print():
    """Whether Chromium is here. It comes with the app's browser tests."""
    return bool(shutil.which("node")) and not subprocess.run(["node", HERE / "pdf.mjs", "[]"], capture_output=True).returncode


def write(pages):
    """{path of the PDF: its HTML}, printed by the browser the app's tests use."""
    with tempfile.TemporaryDirectory() as tmp:
        jobs = []
        for path, text in pages.items():
            src = Path(tmp) / (path.stem + ".html")
            src.write_text(text, encoding="utf-8")
            jobs.append({"html": str(src), "pdf": str(path)})
        subprocess.run(["node", HERE / "pdf.mjs", json.dumps(jobs)], check=True)
