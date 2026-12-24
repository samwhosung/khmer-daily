"""English Daily: word meanings, pieces, levels, headings, the number drill."""

import tempfile
import unittest
from pathlib import Path
from unittest import mock

from builder.base import Errors
from builder.english import export, notes, numbers, order, text, words


class Case(unittest.TestCase):
    def setUp(self):
        self.E = Errors()

    def lex(self, *pairs):
        return {text.key_of(k): {"roman": k, "gloss": g, "where": "lexicon.tsv:1"} for k, g in pairs}

    def item(self, i, en, **more):
        return {"id": i, "en": en, "km": "ខ្មែរ", "file": "01-x.yaml", "dir": "LS", "spk": "f", "band": 1, "theme": "basics", "reply": None, **more}


class Chips(Case):
    def test_a_word_without_a_meaning_stops_the_build(self):
        words.chips_of(self.E, "x", "Hello pizza", self.lex(("hello", "សួស្តី")), words.Glosses(self.E, "x", None))
        self.assertTrue(any("pizza" in str(e) for e in self.E.errors))

    def test_the_same_word_twice_with_two_meanings(self):
        lex = self.lex(("no", "អត់ទេ"), ("sugar", "ស្ករ"))
        chips = words.chips_of(self.E, "x", "No, no sugar", lex, words.Glosses(self.E, "x", "no = ទេ | no = អត់"))
        self.assertEqual([c["g"] for c in chips], ["ទេ", "អត់", "ស្ករ"])

    def test_a_reply_that_is_a_phrase_has_its_meanings(self):
        lex = self.lex(("yes", "បាទ/ចាស"), ("is it", "តើវា"), ("far", "ឆ្ងាយ"), ("it's", "គឺ"))
        items = [self.item("en-a", "Is it far?", reply=["It's far", "ឆ្ងាយ"]), self.item("en-b", "It's far", gloss="far = ឆ្ងាយណាស់")]
        words.add_words(self.E, items, [], lex)
        self.assertEqual([c["g"] for c in items[0]["reply_chips"]], ["គឺ", "ឆ្ងាយណាស់"])
        self.assertEqual(self.E.errors, [])

    def test_a_price_in_figures_is_also_there_in_words(self):
        """Who reads "$3" still has to say it. Other numbers mean themselves, and a phrase's own meaning stays."""
        chips = lambda en, gloss=None: words.chips_of(self.E, "x", en, lex, words.Glosses(self.E, "x", gloss))  # noqa: E731
        lex = self.lex(("riel", "រៀល"), ("at", "នៅ"))
        self.assertEqual([c["g"] for c in chips("$3 at 7:30")], ["three dollars (3 ដុល្លារ)", "នៅ", "ម៉ោង 7:30"])
        self.assertEqual([c["g"] for c in chips("2,000 riel", "2,000 = ពីរពាន់")], ["two thousand (ពីរពាន់)", "រៀល"])
        self.assertEqual([c["g"] for c in chips("$4.50 at 278")], ["four dollars and fifty cents (4.50 ដុល្លារ)", "នៅ", "278"])
        self.assertEqual(self.E.errors, [])

    def test_a_gloss_for_a_word_that_isnt_there(self):
        items = [self.item("en-a", "Far", gloss="near = ជិត")]
        words.add_words(self.E, items, [], self.lex(("far", "ឆ្ងាយ")))
        self.assertEqual(len(self.E.errors), 1)

    def test_a_gloss_stays_with_its_phrase(self):
        """"Yes, I do" (I have) must not decide what "I do" means everywhere, nor hide a word without a meaning."""
        lex = self.lex(("I", "ខ្ញុំ"), ("do", "ធ្វើ"), ("yes", "បាទ/ចាស"))
        items = [self.item("en-a", "Yes, I do", gloss="I do = ខ្ញុំមាន"), self.item("en-b", "I do yoga")]
        words.add_words(self.E, items, [], lex)
        self.assertEqual([[c["g"] for c in i["chips"]] for i in items], [["បាទ/ចាស", "ខ្ញុំមាន"], ["ខ្ញុំ", "ធ្វើ"]])
        self.assertIn("yoga", str(self.E.errors))

    def test_a_word_stands_in_the_lexicon_once(self):
        with tempfile.TemporaryDirectory() as d, mock.patch.object(words, "ROOT", Path(d)):
            (Path(d) / "lexicon.tsv").write_text("# words\nbill\tវិក្កយបត្រ\nBill\tលុយ\nno khmer\tx\n")
            lex = words.load_lexicon(self.E)
        self.assertEqual(lex["bill"]["gloss"], "វិក្កយបត្រ")
        self.assertEqual(len(self.E.errors), 2)


    def test_a_word_the_voice_reads_wrong_gets_another_text(self):
        """"I live here", not "live music": the word is shown as it is, only its sound is made from "Liv"."""
        jobs = []
        out = export.export_lexicon({"live", "here"}, self.lex(("live", "រស់នៅ"), ("here", "នៅនេះ")), [], jobs)
        self.assertEqual((out["live"]["r"], out["here"]["r"]), ("live", "here"))
        self.assertEqual({j[2] for j in jobs}, {"Liv", "here"})


class Cards(Case):
    def test_pieces_by_hand_have_to_be_the_phrase(self):
        its = [self.item("en-a", "Nice to see you again", chunks="Nice to | see you again", chips=[]),
               self.item("en-b", "Nice to see you", chunks="Nice to | meet you", chips=[]),
               self.item("en-c", "Can you wait for me here?", chunks=False, chips=[])]
        notes.add_pieces(self.E, its)
        self.assertEqual([i["parts"] for i in its], [["Nice to", "see you again"], [], []])
        self.assertEqual(len(self.E.errors), 1)

    def test_nearly_the_same_khmer_is_a_warning_unless_same_says_so(self):
        a, b = self.item("en-a", "Wait", km="ចាំ"), self.item("en-b", "Wait a bit", km="ចាំសិនណា")
        notes.check_same_texts(self.E, [a, b])
        self.assertEqual(len(self.E.warnings), 1)
        notes.check_same_texts(other := Errors(), [{**a, "same": ["en-b"]}, b])
        self.assertEqual(other.warnings, [])

    def test_levels_dont_count_the_starter(self):
        seq = [{"id": str(p), "band": b} for p, b in enumerate([1, 2, 1, 1, 2, 3, 3])]
        self.assertEqual([(lv["level"], lv["pos"]) for lv in order.level_cutoffs(seq, {"0", "1"})], [(1, 4), (2, 5)])


class Headings(Case):
    def test_a_heading_with_a_typo_stops_the_build(self):
        with tempfile.TemporaryDirectory() as d, mock.patch.object(order, "ROOT", Path(d)):
            (Path(d) / "groups.yaml").write_text("basics:\n  - label: លេខ\n    notes: en-a\n")
            order.load_groups(self.E, [self.item("en-a", "One"), self.item("en-b", "Two", heading="លេខ")])
            self.assertEqual(self.E.errors, [])
            order.load_groups(self.E, [self.item("en-a", "One"), self.item("en-b", "Two", heading="លេខៗ")])
        self.assertEqual(len(self.E.errors), 1)


class Sets(Case):
    def test_a_set_for_everyone_uses_no_topics_phrases(self):
        notes = [self.item("en-a", "Hello", topic=None), self.item("en-b", "Gate four", topic="drive")]
        order.check_pack_topics(self.E, [{"id": "ride", "topic": "drive", "notes": ["en-a", "en-b"]}, {"id": "hi", "notes": ["en-a"]}], notes)
        self.assertEqual(self.E.warnings, [])
        order.check_pack_topics(self.E, [{"id": "hi", "notes": ["en-a", "en-b"]}], notes)
        self.assertEqual(len(self.E.warnings), 1)


class Drill(Case):
    def test_every_number_has_three_other_answers(self):
        items = numbers.number_drill(self.E)
        self.assertEqual(self.E.errors, [])
        for it in items:
            self.assertEqual(len({it["display"], *it["wrong"]}), 4, it["id"])

    def test_the_one_it_sounds_like_is_always_among_them(self):
        by = {it["id"]: it for it in numbers.number_drill(self.E)}
        for i, other in {"en-pr-usd15-f": "$50", "en-pr-usd50-m": "$15", "en-pr-usd4-15-short-f": "$4.50", "en-pr-r15000-f": "50,000 riel",
                         "en-pr-t730-f": "11:30", "en-pr-t730-past-m": "6:30", "en-pr-t545-past-m": "6:15"}.items():
            self.assertIn(other, by[i]["wrong"], i)

    def test_said_the_way_people_say_it(self):
        self.assertEqual([numbers.say_price(v, w) for v, w in ((1, "full"), (4.5, "full"), (4.5, "short"), (115, "full"))],
                         ["one dollar", "four dollars and fifty cents", "four fifty", "one hundred fifteen dollars"])
        self.assertEqual([numbers.say_time(t, w) for t, w in (("3:00", "full"), ("10:05", "full"), ("2:30", "past"), ("8:45", "past"), ("12:50", "past"))],
                         ["three o'clock", "ten oh five", "half past two", "a quarter to nine", "ten to one"])
        self.assertEqual(numbers.say_phone("019 205", "oh"), "oh one nine, two oh five")

    def test_how_else_it_is_said(self):
        """Who says "two thirty" for 2:30 is right too, whichever way the clip says it."""
        also = {it["id"]: it.get("also") for it in numbers.number_drill(self.E)}
        self.assertEqual([also[i] for i in ("en-pr-t230-past-f", "en-pr-t430-m", "en-pr-usd1-25-short-f", "en-pr-t513-f", "en-pr-usd15-f")],
                         [["two thirty"], ["half past four"], ["one dollar and twenty-five cents"], None, None])
        self.assertEqual(also["en-pr-tel020415509-oh-f"], ["zero two zero, four one five, five zero nine"])

    def test_nobodys_own_phone_number(self):
        self.assertTrue(all(p.startswith(("019 ", "020 ")) for p in numbers.DRILL_PHONE))
