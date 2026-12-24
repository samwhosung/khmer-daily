"""The web pages (pages.py)."""

import json
import re
import tempfile
import unittest
from html.parser import HTMLParser
from pathlib import Path
from unittest import mock

import export
import pages
from tests.test_export import SHARED, deck, english_deck, note


class Look(HTMLParser):
    """The links, ids and sounds of a page; and that every tag is closed."""

    VOID = {"meta", "link", "img", "input", "br"}

    def __init__(self, text):
        super().__init__()
        self.links, self.ids, self.sounds, self.open, self.wrong = [], [], [], [], []
        self.feed(re.sub(r"<svg.*?</svg>", "", text))  # most of a page; the drawings are checked where they're made (art/load.mjs)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.links += [a[k] for k in ("href", "src") if k in a]
        self.ids += [a["id"]] if "id" in a else []
        self.sounds += [s for k in ("data-his", "data-hers") if k in a for s in a[k].split(" ")]
        if tag not in self.VOID:
            self.open.append(tag)

    def handle_endtag(self, tag):
        if not self.open or self.open.pop() != tag:
            self.wrong.append((tag, self.getpos()))


def sound(n, **more):
    return {**n, "audio": n["id"] + "-heard.mp3", **({"sayAudio": n["id"] + "-said.mp3"} if "S" in n["dir"] else {}), **more}


def with_sounds(d, voice):
    """voice: whose deck it is, in every file name."""
    out = []
    for n in d["notes"]:
        n = sound(n)
        for k in ("audio", "sayAudio"):
            if k in n:
                n[k] = f"{voice}-{n[k]}"
        if n.get("lines"):
            n["lines"] = [{**x, "audio": f"{voice}-line{i}.mp3"} for i, x in enumerate(n["lines"])]
        out.append(n)
    return {**d, "notes": out, "themes": [{"emoji": "🍚", **t} for t in d["themes"]]}


class Small(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        cls.content = Path(tmp.name)
        his = [note("yes", 1, "បាទ", "baat", "Yes"), note("miss", 8, "នឹក", "neuk", "I miss <you>", dir="S", ctx="💛 to her")]
        hers = [note("yes", 1, "ចាស", "jaa", "Yes"), note("miss", 8, "នឹក", "neuk", "I miss <you>", dir="L", ctx="💛 him"), note("only-hers", 9, "មាន", "mian", "Only hers")]
        art = {"svg": {"coffee": '<path stroke="var(--you)" d="M0 0"/>', "yes": '<path d="his"/>', "rude-one": '<path d="rude"/>'}, "clear": ["yes"]}
        for name, data in {"deck.json": with_sounds(deck(*his), "m"), "deck-woman.json": with_sounds(deck(*hers), "f"), "deck-en.json": with_sounds(english_deck(), "e"), "art.json": art,
                           "art-woman.json": {"svg": {"yes": '<path d="hers"/>'}, "clear": []}, "art-en.json": {"svg": {}, "clear": []}}.items():
            (cls.content / name).write_text(json.dumps(data), encoding="utf-8")
        cls.khmer = pages.Course("khmer", cls.content).files()
        cls.english = pages.Course("english", cls.content).files()
        cls.food = cls.khmer["food.html"]

    def row(self, id):
        return re.search(rf'<li id="{id}">.*?</li>', self.food, re.S)[0]

    def test_one_page_per_theme_that_has_something_to_show(self):
        self.assertEqual(sorted(self.khmer), ["404.html", "food.html", "index.html", "pages.css", "pages.js", "sitemap.xml", "talk.html"])
        self.assertIn('href="/khmer/food"', self.khmer["index.html"])
        self.assertIn("<loc>{origin}/khmer/talk</loc>", self.khmer["sitemap.xml"])
        self.assertNotIn("bedroom", "".join(self.khmer.values()).lower())

    def test_nothing_adult(self):
        for name, text in self.khmer.items():
            self.assertNotRegex(text, "(?i)rude|អាក្រក់", name)

    def test_a_phrase(self):
        row = self.row("coffee-q")
        for part in ('<b lang="km-Latn" translate="no"><a href="/phrases/coffee-q" rel="nofollow">mian kaa-fe te?</a></b>', 'lang="km" translate="no">មានកាហ្វេទេ?<',
                     "<span>Do you have coffee?</span>", "<em>Or just kaa-fe.</em>", 'data-his="m-coffee-q-said.mp3" data-hers="f-coffee-q-said.mp3"'):
            self.assertIn(part, row)
        self.assertNotIn("anyone", row)

    def test_his_and_hers_stand_under_each_other_when_the_words_differ(self):
        row = self.row("yes")
        self.assertEqual(re.findall(r'nofollow">(\w+)<|class="tag">(\w+)<|data-his="([\w.-]+)"|d="(his|hers)"', row),
                         [("", "", "", "his"), ("baat", "", "", ""), ("", "men", "", ""), ("", "", "m-yes-said.mp3", ""),
                          ("", "", "", "hers"), ("jaa", "", "", ""), ("", "women", "", ""), ("", "", "f-yes-said.mp3", "")])
        self.assertNotIn("data-hers", row)
        # On paper only one of them, whichever voice is picked.
        self.assertEqual(re.findall(r'<div class="p( \w+)?"', row), [" his", " hers"])
        self.assertNotRegex(self.row("miss") + self.row("only-hers"), r'class="p (his|hers)"')

    def test_her_sheet_has_the_drawing_she_shares(self):
        his, hers = ({"id": "coffee", "for": who} for who in ("men", "women"))
        course = pages.Course("khmer", self.content)
        self.assertIn('<g id="art-coffee">', course.drawing(his, first=True, hers=False))
        self.assertIn('class="art again"', course.drawing(hers, first=False, hers=True))
        self.assertIn('href="#art-coffee"', course.drawing(hers, first=False, hers=True))

    def test_a_part_has_an_address_made_from_its_heading(self):
        # The same headings as in app/tests/web/phrasebook.test.ts: the app's printer leads there.
        self.assertEqual([pages.part_id(h) for h in ("With the nanny", "Don't know, can't remember", "លេខ 0 ដល់ 19")],
                         ["part-with-the-nanny", "part-don-t-know-can-t-remember", "part-លេខ-0-ដល់-19"])
        self.assertIn('<section id="part-eating"><div class="part"><h2>Eating</h2><button type="button" class="screen" data-print="part-eating" aria-label="Print: Eating" hidden>', self.food)

    def test_words_spelled_alike_that_sound_different(self):
        self.assertNotIn("Written the same", self.food)
        with tempfile.TemporaryDirectory() as tmp:
            for f in self.content.glob("*.json"):
                d = json.loads(f.read_text(encoding="utf-8"))
                if f.name.startswith("deck") and "មាន" in d["lexicon"] and "កាហ្វេ" in d["lexicon"]:
                    d["lexicon"]["មាន"]["alike"], d["lexicon"]["កាហ្វេ"]["alike"] = ["កាហ្វេ"], ["មាន"]
                    d["lexicon"]["ទេ"]["alike"] = ["អាក្រក់"]  # only an adult phrase has that one
                (Path(tmp) / f.name).write_text(json.dumps(d), encoding="utf-8")
            food = pages.Course("khmer", Path(tmp)).files()["food.html"]
        self.assertIn('<dd>have <span lang="km" translate="no">មាន</span></dd>', food)
        self.assertNotRegex(food, "rude|អាក្រក់")

    def test_the_same_words_are_there_once_with_who_says_them_to_whom(self):
        row = self.row("miss")
        self.assertEqual(row.count("neuk"), 1)
        self.assertIn('<span class="tag">men</span> to her<br><span class="tag">women</span> you’ll hear · him', row)
        self.assertIn('data-his="m-miss-said.mp3" data-hers="f-miss-heard.mp3"', row)
        self.assertIn("I miss &lt;you&gt;", row)

    def test_a_phrase_only_she_has(self):
        self.assertIn('data-his="f-only-hers-said.mp3"', self.row("only-hers"))
        self.assertNotIn("/phrases/", self.row("only-hers"))  # an app set to a man's deck can't find it

    def test_a_conversation_plays_line_by_line(self):
        self.assertIn('data-his="m-line0.mp3 m-line1.mp3" data-hers="f-line0.mp3 f-line1.mp3"', self.khmer["talk.html"])
        self.assertIn('<div class="line you"><i>you</i>', self.khmer["talk.html"])

    def test_a_conversation_with_the_roles_the_other_way_round_is_there_for_each(self):
        def talk(*who):
            lines = [{"who": w, "km": "មាន", "r": "mian", "en": "Have", "words": []} for w in who]
            return note("dlg-mad", 7, "មាន", "mian", "Mad?", theme="talk", group="Out", dir="L", lines=lines)

        with tempfile.TemporaryDirectory() as tmp:
            for f in self.content.glob("*.json"):
                (Path(tmp) / f.name).write_bytes(f.read_bytes())
            for name, who in (("deck", ("you", "her")), ("deck-woman", ("him", "you"))):
                (Path(tmp) / f"{name}.json").write_text(json.dumps(with_sounds(deck(talk(*who)), name)), encoding="utf-8")
            for name, d in (("art", "his"), ("art-woman", "hers")):
                (Path(tmp) / f"{name}.json").write_text(json.dumps({"svg": {"dlg-mad": f'<path d="{d}"/>'}, "clear": []}), encoding="utf-8")
            row = re.search(r'<li id="dlg-mad">.*?</li>', pages.Course("khmer", Path(tmp)).files()["talk.html"], re.S)[0]
        self.assertEqual(re.findall(r'class="tag">(\w+)<|class="line( you)?"><i>(\w+)<', row),
                         [("men", "", ""), ("", " you", "you"), ("", "", "her"), ("women", "", ""), ("", "", "him"), ("", " you", "you")])
        self.assertEqual(re.findall(r'path d="(\w+)"', row), ["his", "hers"])

    def test_a_link_to_the_repository_only_if_there_is_one(self):
        for repo in ("", "https://git.example.com/me/mine"):
            with mock.patch.object(export, "REPO", repo):
                food = pages.Course("khmer", self.content).files()["food.html"]
            self.assertEqual(re.findall(r'<a href="([^"]+)">everything on GitHub', food), [repo] if repo else [])

    def test_a_link_to_the_book_only_if_it_is_there(self):
        self.assertNotIn("phrasebook.pdf", "".join(self.khmer.values()))
        book = self.content / "files" / "khmer-daily-phrasebook.pdf"
        book.parent.mkdir()
        book.write_bytes(b"%PDF")
        self.addCleanup(lambda: (book.unlink(), book.parent.rmdir()))
        self.assertIn('<a href="/files/khmer-daily-phrasebook.pdf">', pages.Course("khmer", self.content).files()["index.html"])
        self.assertNotIn("phrasebook.pdf", pages.Course("english", self.content).files()["index.html"])

    def test_at_the_bottom_who_wrote_it_and_how_to_put_it_right(self):
        for files, honest, wrong in ((self.khmer, "No Khmer speaker has read them all yet", "Tap the phrase, then the flag."), (self.english, "មិនទាន់មានអ្នកនិយាយខ្មែរណាអានអស់ទេ", "ចុចរូបទង់")):
            for name in ("food.html", "index.html"):
                foot = files[name][files[name].index("<footer>"):]
                self.assertIn(honest, foot)
                self.assertIn('href="/help"', foot)
                self.assertEqual(wrong in foot, name == "food.html")  # the list has no phrase to tap

    def test_english_daily_is_in_khmer_and_has_no_voice_to_choose(self):
        food = self.english["food.html"]
        self.assertIn('<html lang="km">', food)
        self.assertIn('<b lang="en" translate="no"><a href="/phrases/en-coffee" rel="nofollow">Any coffee?</a></b><span class="km">មានកាហ្វេទេ?</span>', food)
        self.assertIn('data-his="e-en-coffee-heard.mp3"', food)
        self.assertNotIn('name="voice"', food)
        self.assertNotIn('<i class="art">', food)  # nothing drawn: no empty column

    def test_writing_replaces_the_old_ones(self):
        out = self.content / "pages"
        pages.write(out, self.content)
        (out / "khmer" / "gone.html").write_text("an old theme")
        pages.write(out, self.content)
        self.assertFalse((out / "khmer" / "gone.html").exists())
        self.assertEqual(sorted(p.name for p in out.iterdir()), ["english", "khmer"])


@unittest.skipUnless(all((export.CONTENT / f).exists() for c in export.COURSES.values() for _, f in [*c["decks"], *c["art"]]), "the decks aren't built")
class Real(unittest.TestCase):
    """What the build has made here."""

    @classmethod
    def setUpClass(cls):
        cls.courses = {key: pages.Course(key) for key in pages.COURSES}

    def test_every_theme_and_phrase_has_its_place_and_every_link_leads_somewhere(self):
        for key in pages.COURSES:
            decks = [json.loads((export.CONTENT / f).read_text(encoding="utf-8")) for _, f in export.COURSES[key]["decks"]]
            themes, shown, adult = {}, set(), set()
            for d in decks:
                for n in d["notes"]:
                    (adult if n.get("adult") else shown).add(n["id"])
                    if not n.get("adult"):
                        themes.setdefault(n["theme"], set()).add(n["id"])
            files = self.courses[key].files()
            self.assertEqual({f[:-5] for f in files if f.endswith(".html")}, {"index", "404", *themes})
            self.assertTrue(all(re.fullmatch(r"[a-z0-9-]+", t) for t in themes))  # what server/pages.ts takes for an address
            here = {f"/{key}", *(f"/{key}/{t}" for t in themes)}
            public = {f"/{p.name}" for p in (export.ROOT / "app" / "public").iterdir()}
            for name, text in files.items():
                if not name.endswith(".html"):
                    continue
                with self.subTest(f"{key}/{name}"):
                    look = Look(text)
                    self.assertEqual((look.wrong, look.open), ([], []))
                    self.assertEqual(len(look.ids), len(set(look.ids)))
                    ids = {i for i in look.ids if not i.startswith("part-")}
                    self.assertEqual(ids, themes.get(name[:-5], set()))
                    self.assertFalse(ids & (adult - shown))
                    for link in look.links:
                        path = re.sub(r"^\{origin\}", "", link).split("?")[0]
                        ok = (link.startswith("https://") or path in here or path in public or path in ("/", "/help", "/phrases", f"/files/{key}-daily-phrasebook.pdf", f"/{key}/pages.css", f"/{key}/pages.js")
                              or (path.startswith("/phrases/") and path[9:] in shown) or (path[:1] == "#" and path[1:] in look.ids))
                        self.assertTrue(ok, link)
                    self.assertTrue(all(re.fullmatch(r"[\w-]+\.mp3", s) for s in look.sounds))
                    # A slow phone: this is what it has to load, before packing (about a sixth of it after).
                    self.assertLess(len(text.encode()), 1_500_000)

    def test_a_title_is_for_a_theme_there_is(self):
        self.assertEqual(pages.TITLES.keys() - {t[0] for t in self.courses["khmer"].themes}, set())


if __name__ == "__main__":
    unittest.main()
