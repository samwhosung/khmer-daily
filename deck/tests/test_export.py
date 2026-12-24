"""The phrases as files for everybody (export.py, phrasebook.py)."""

import contextlib
import csv
import io
import json
import re
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest import mock

import export
import phrasebook
from tools import checked as ledger


def word(km, r, g):
    return {"km": km, "r": r, "g": g}


def note(id, pos, km, r, en, **more):
    return {"id": id, "pos": pos, "theme": "food", "band": 1, "dir": "LS", "km": km, "r": r, "en": en, "ctx": "🍚 anyone", "group": "Eating", "words": [], **more}


HAVE, COFFEE, Q = word("មាន", "mian", "have"), word("កាហ្វេ", "kaa-fe", "coffee"), word("ទេ", "te", "?")
RUDE = word("អាក្រក់", "a-krok", "rude")
SHARED = [
    note("coffee-q", 0, "មានកាហ្វេទេ?", "mian kaa-fe te?", "Do you have coffee?", words=[HAVE, COFFEE, Q], dir="S",
         note=[{"t": "Or just "}, {"km": "កាហ្វេ", "r": "kaa-fe"}, {"t": "."}], reply={"km": "មាន", "r": "mian", "en": "We do", "words": [HAVE]}, topic="work"),
    note("coffee", 2, "កាហ្វេ", "kaa-fe", "Coffee"),
    note("rude-one", 3, "អាក្រក់", "a-krok", "Rude", adult=True, theme="bedroom", group="Bed"),
    note("asked", 4, "មានទេ?", "mian te?", "Got any?", words=[HAVE, Q], reply={"km": "អាក្រក់", "r": "a-krok", "en": "Rude", "noteId": "rude-one", "words": [RUDE]}),
    note("dlg-coffee", 5, "មាន?", "mian?", "At the café", theme="talk", group="Out", dir="L", ctx="☕ at a café",
         lines=[{"who": "you", "km": "មានកាហ្វេទេ?", "r": "mian kaa-fe te?", "en": "Do you have coffee?", "words": [HAVE, COFFEE, Q]}, {"who": "waiter", "km": "មាន", "r": "mian", "en": "We do", "words": [HAVE]}]),
]


def deck(*own, version="v1"):
    return {"version": version, "notes": [*SHARED, *own], "topics": [{"id": "work", "title": "At work"}],
            "themes": [{"id": "food", "label": "Food", "groups": ["Eating", "Nobody"]}, {"id": "bedroom", "label": "Bedroom", "groups": ["Bed"]},
                       {"id": "talk", "label": "Conversations", "groups": ["Empty", "Out"]}],
            "lexicon": {w["km"]: w for w in (HAVE, COFFEE, Q, RUDE)}}


def english_deck():
    n = note("en-coffee", 0, "មានកាហ្វេទេ?", "Any coffee?", "Any coffee?", words=[word("any", "any", "មាន"), word("coffee", "coffee", "កាហ្វេ")], ctx="☕ ភ្ញៀវសួរ", dir="L")
    return {**deck(), "notes": [n], "lexicon": {w["km"]: w for w in n["words"]}}


# People keep these addresses. The same list as in app/tests/server/files.test.ts.
ELEVEN = sorted(["drawings.zip", *(f"{app}-daily{end}" for app in ("khmer", "english") for end in ("-phrasebook.pdf", "-phrases.csv", "-conversations.csv", "-words.csv", ".json"))])


class Small(unittest.TestCase):
    """A deck of our own, small enough to say what has to come out."""

    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        cls.content = Path(tmp.name)
        cls.write_decks(cls.content)
        cls.data = export.build("khmer", cls.content, {})
        cls.files = export.tables("khmer", cls.data)

    @staticmethod
    def write_decks(folder):
        """Writes the decks and their drawings; returns the names."""
        him = note("yes", 1, "បាទ", "baat", "Yes")
        her = note("yes", 6, "ចាស", "jaa", "Yes")
        only_her = note("only-her", 7, "មាន", "mian", "Only hers")
        art = {"svg": {"coffee": '<path stroke="var(--ink)" fill="var(--you)" d="M0 0"/>', "rude-one": "<path/>", "yes": "<circle/>"}, "clear": ["yes"], "version": "a1"}
        out = {"deck.json": deck(him), "deck-woman.json": deck(her, only_her), "deck-en.json": english_deck(), "art.json": art,
                           "art-woman.json": {"svg": {"yes": "<ellipse/>"}, "clear": [], "version": "a1"}, "art-en.json": {"svg": {}, "clear": [], "version": "a1"}}
        for name, data in out.items():
            (folder / name).write_text(json.dumps(data), encoding="utf-8")
        return list(out)

    def rows(self, name):
        head, rows = self.files[f"khmer-daily-{name}.csv"]
        return [dict(zip(head, r)) for r in rows]

    def test_his_and_hers_are_two_rows_and_the_rest_is_for_everyone(self):
        self.assertEqual([(r["id"], r["for"]) for r in self.rows("phrases")],
                         [("coffee-q", "everyone"), ("yes", "men"), ("yes", "women"), ("coffee", "everyone"), ("asked", "everyone"), ("only-her", "women")])
        self.assertEqual([r["khmer"] for r in self.rows("phrases")][1:3], ["បាទ", "ចាស"])

    def test_a_row(self):
        self.assertEqual(self.rows("phrases")[0], {
            "id": "coffee-q", "for": "everyone", "order": "1", "level": "1", "theme": "Food", "topic": "At work", "heading": "Eating",
            "khmer": "មានកាហ្វេទេ?", "romanization": "mian kaa-fe te?", "english": "Do you have coffee?", "words": "mian = have · kaa-fe = coffee · te = ?",
            "you": "say", "context": "anyone", "note": "Or just kaa-fe.", "reply_khmer": "មាន", "reply_romanization": "mian", "reply_english": "We do",
            "situation": "", "checked": ""})

    def test_conversations_have_a_row_per_line(self):
        self.assertEqual([(r["id"], r["line"], r["who"], r["title"], r["context"]) for r in self.rows("conversations")],
                         [("dlg-coffee", "1", "you", "At the café", "at a café"), ("dlg-coffee", "2", "waiter", "At the café", "at a café")])

    def test_nothing_adult_anywhere(self):
        # Not the phrase, not as somebody's answer, not its word, not its theme, not its drawing.
        self.assertNotRegex(json.dumps([self.data, self.files], ensure_ascii=False), "(?i)rude|bedroom|អាក្រក់")
        self.assertEqual(sorted(export.drawings("khmer", self.data, self.content)[0][""]), ["coffee", "yes"])

    def test_a_heading_only_her_deck_has_stands_in_its_place(self):
        his, hers = ([{"themes": [{"id": "health", "groups": g}]}] for g in (["Pain", "At the doctor"], ["Pain", "Women's health", "At the doctor"]))
        self.assertEqual(export.headings(his + hers, "health"), ["Pain", "Women's health", "At the doctor"])
        self.assertEqual(export.headings(his + hers, "food"), [])

    def test_words_are_counted_by_phrase(self):
        self.assertEqual({r["romanization"]: r["phrases"] for r in self.rows("words")}, {"mian": "4", "te": "3", "kaa-fe": "3"})

    def test_a_word_has_its_lowest_level_and_its_themes(self):
        def row(id, theme, level, *words, **more):
            return {"id": id, "for": "everyone", "theme": theme, "level": level, "khmer": "", "words": [{"khmer": w} for w in words], "reply": None, **more}
        phrases = [row("a", "Market", 3, "មាន"), row("b", "Food", 2, "មាន", "កាហ្វេ"), row("c", "Food", 4, "មាន"), row("c", "Food", 4, "មាន", **{"for": "women"})]
        talks = [{"id": "dlg", "for": "everyone", "level": 1, "lines": [{"khmer": "", "words": [{"khmer": "កាហ្វេ"}]}, {"khmer": "", "words": [{"khmer": "ទេ"}]}]}]
        words = {w["romanization"]: (w["phrases"], w["level"], w["themes"]) for w in export.count_words(phrases, talks, {w["km"]: w for w in (HAVE, COFFEE, Q)}, "khmer")}
        self.assertEqual(words, {"mian": (3, 2, ["Food", "Market"]), "kaa-fe": (2, 1, ["Food"]), "te": (1, 1, [])})
        self.assertEqual(export.cell(["Food", "Market"]), "Food · Market")
        self.assertEqual([(r["level"], r["themes"]) for r in self.rows("words")], [("1", "Food")] * 3)

    def test_english_daily_has_no_spelling_and_english_first(self):
        data = export.build("english", self.content, {})
        head, rows = export.tables("english", data)["english-daily-phrases.csv"]
        self.assertEqual(head, ["id", "order", "level", "theme", "topic", "heading", "english", "khmer", "words", "you", "context", "note",
                                "reply_english", "reply_khmer", "situation", "checked"])
        self.assertEqual(rows[0][6:11], ["Any coffee?", "មានកាហ្វេទេ?", "any = មាន · coffee = កាហ្វេ", "hear", "ភ្ញៀវសួរ"])

    def test_checked_counts_people_for_exactly_this_text(self):
        # The same number as textHash('មានកាហ្វេ ទេ?\nមាន', 'Do you have coffee?\nWe do') in app/src/shared/checks.ts: spaces don't count.
        h = ledger.text_hash(*ledger.text_of(SHARED[0]))
        self.assertEqual(h, "8c3b2afa")
        path = self.content / "checked.tsv"
        path.write_text(f"# id\thash\twho\tmonth\ncoffee-q\t{h}\tk3f2 gh:somebody\t2027-01\ncoffee\t00000000\tk3f2\t2027-01\ndlg-coffee\t{ledger.text_hash(*ledger.text_of(SHARED[4]))}\topen3\t2027-01\n", encoding="utf-8")
        data = export.build("khmer", self.content, export.read_checked(path))
        self.assertEqual({p["id"]: p["checked"] for p in data["phrases"]}, {"coffee-q": 2, "coffee": None, "yes": None, "asked": None, "only-her": None})
        self.assertEqual(data["conversations"][0]["checked"], 3)
        self.assertEqual(export.read_checked(self.content / "none.tsv"), {})

    def test_what_must_not_go_out_is_named(self):
        self.assertEqual(export.problems("khmer", self.data, self.files, self.content), [])
        data = json.loads(json.dumps(self.data))
        data["phrases"][0].update(english="=1+1", note="two\nlines")
        data["phrases"][3]["id"] = "rude-one"
        data["phrases"].append(data["phrases"][1])
        data["themes"][0]["headings"] = []
        bad = "\n".join(export.problems("khmer", data, export.tables("khmer", data), self.content))
        for part in ("coffee-q, english: starts like a formula", "coffee-q, note: a line break", "rude-one: marked adult", "yes: twice for men", "coffee: missing", 'yes: its heading "Eating"'):
            self.assertIn(part, bad)
        self.assertEqual(export.cell("-teen"), "–teen")

    def test_a_drawing_stands_on_its_own(self):
        art, _ = export.drawings("khmer", self.data, self.content)
        path = self.content / "drawings.zip"
        export.write_drawings(path, {"khmer": art})
        with zipfile.ZipFile(path) as z:
            self.assertEqual(z.namelist(), ["README.txt", "khmer-daily/coffee.svg", "khmer-daily/yes.svg", "khmer-daily/women/yes.svg"])
            svg = z.read("khmer-daily/coffee.svg").decode()
        self.assertIn('xmlns="http://www.w3.org/2000/svg"', svg)
        self.assertNotIn("var(", svg)

    def test_a_theme_has_the_drawing_of_the_app(self):
        art, clear = {"": {"coffee": "<a/>", "yes": "<b/>", "asked": "<i/>"}, "women/": {}}, {"yes"}
        rows = [{"id": i, "for": "everyone"} for i in ("coffee", "yes", "asked")]
        pic = export.picture(art, clear)
        # The one asked for, else one that says its phrase without words.
        self.assertEqual([re.search("<([abi])/>", pic(rows, first))[1] for first in ("asked", "not-drawn", None)], ["i", "b", "b"])

    def test_phrasebook(self):
        page = phrasebook.page("khmer", self.data, export.picture(*export.drawings("khmer", self.data, self.content)), {"food": "coffee"})
        self.assertEqual(re.search(r'<ol>.*?<(path|circle)', page)[1], "path")  # coffee's, though "yes" is the clearer one
        body = page[page.index("<section"):]
        self.assertEqual(re.findall(r"<b>(\w+)</b> <span class=\"tag\">(\w+)</span>", body), [("baat", "men"), ("jaa", "women"), ("mian", "women")])
        self.assertEqual(body.count("<section"), 2)
        self.assertEqual(body.count("At the café"), 1)
        self.assertNotIn("Nobody", body)  # a heading without a phrase

    def test_the_phrasebook_says_who_hears_a_phrase_and_who_says_it(self):
        def rows(his, hers):
            return [{"for": who, "khmer": "x", "romanization": "x", "english": "x", "you": you, "context": context} for who, (you, context) in (("men", his), ("women", hers))]
        for his, hers, heard in (
            (("hear", "a friend"), ("hear", "a friend"), [(None, "a friend")]),
            (("say", "to her"), ("hear", "him"), [("women", "him")]),
            (("hear", "her"), ("hear", "him"), [("men", "her"), ("women", "him")]),
            (("say", "to her"), ("both", "anyone"), []),
        ):
            [(_, who, out)] = phrasebook.versions(rows(his, hers))
            self.assertEqual((who, out), (None, heard))

    def test_a_conversation_is_shown_twice_when_her_lines_are_his(self):
        def book(her_lines):
            data = json.loads(json.dumps(self.data))
            his = data["conversations"][0]
            data["conversations"] = [{**his, "for": "men"}, {**his, "for": "women", "lines": [{**x, "who": w} for x, w in zip(his["lines"], her_lines)]}]
            return phrasebook.page("khmer", data, lambda rows, first=None: "", {})
        self.assertEqual(book(["you", "waitress"]).count("<h4>"), 1)
        self.assertEqual(book(["waiter", "you"]).count("<h4>"), 2)


class Make(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.content = Path(tmp.name)
        self.out = self.content / "files"
        Small.write_decks(self.content)
        self.out.mkdir()
        (self.out / "old.csv").write_text("of older phrases")

    def names(self):
        return sorted(f.name for f in self.out.iterdir())

    def test_all_eleven_and_what_they_were_made_from(self):
        with mock.patch.object(phrasebook, "write", lambda jobs: [p.write_bytes(b"%PDF") for p in jobs]):
            export.make(self.content, self.out, checked={})
        self.assertEqual(self.names(), sorted([*ELEVEN, "made.json"]))
        self.assertEqual(json.loads((self.out / "made.json").read_text()),
                         {"deck.json": "v1", "deck-woman.json": "v1", "deck-en.json": "v1", "art.json": "a1", "art-woman.json": "a1", "art-en.json": "a1"})

    def test_the_tables_alone_are_never_taken_for_all_of_them(self):
        export.make(self.content, self.out, books=False, checked={})
        self.assertEqual(self.names(), [n for n in ELEVEN if not n.endswith(".pdf")])

    def test_if_printing_fails_nothing_half_done_is_left(self):
        with mock.patch.object(phrasebook, "write", side_effect=RuntimeError), self.assertRaises(RuntimeError):
            export.make(self.content, self.out, checked={})
        self.assertEqual(self.names(), ["old.csv"])
        self.assertFalse(self.out.with_name("files.new").exists())

    def test_without_chromium_there_are_none_and_one_sentence_says_why(self):
        said = io.StringIO()
        with (mock.patch.multiple(export, CONTENT=self.content, OUT=self.out), mock.patch.object(phrasebook, "can_print", lambda: False),
              mock.patch.object(sys, "argv", ["export.py"]), contextlib.redirect_stderr(said), self.assertRaises(SystemExit) as stopped):
            export.main()
        self.assertEqual(stopped.exception.code, 3)  # scripts/deck.mjs knows it
        self.assertFalse(self.out.exists())
        self.assertEqual(said.getvalue().count("\n"), 1)
        self.assertIn("npx playwright install chromium", said.getvalue())


@unittest.skipUnless(all((export.CONTENT / f).exists() for c in export.COURSES.values() for _, f in c["decks"]), "the decks aren't built")
class Real(unittest.TestCase):
    """What the build has made here."""

    def test_every_theme_has_its_drawing(self):
        for course in export.COURSES:
            data = export.build(course)
            art, _ = export.drawings(course, data)
            own = export.theme_drawings(course)
            self.assertEqual({t["id"] for t in data["themes"] if own.get(t["id"]) not in art[""]}, set(), f"{course}: name a phrase with a drawing for each in {export.THEME_ART.name}")
            self.assertIn(own["talk"], art[""])

    def test_the_page_about_them_has_their_addresses(self):
        text = (export.ROOT / "docs/using-the-phrases.md").read_text(encoding="utf-8")
        self.assertEqual(sorted(set(re.findall(r"\]\(\S+/files/([\w.-]+)\)", text))), ELEVEN)
        for head in (export.PHRASE, export.TALK, export.WORD):
            self.assertEqual([c for c in head if f"`{c}`" not in text], [])

    def test_the_files_are_sound(self):
        for course in export.COURSES:
            data = export.build(course)
            files = export.tables(course, data)
            self.assertEqual(export.problems(course, data, files), [])
            for name, (head, rows) in files.items():
                with self.subTest(name):
                    self.assertGreater(len(rows), 100)
                    out = io.StringIO()
                    csv.writer(out).writerows([head, *rows])
                    self.assertEqual(list(csv.reader(io.StringIO(out.getvalue(), newline=""))), [head, *rows])


if __name__ == "__main__":
    unittest.main()
