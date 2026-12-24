"""What we ask Khmer speakers (questions.yaml)."""

import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from builder import questions


class Questions(unittest.TestCase):
    PHRASES = {"a": {"ខ្ញុំទៅ"}, "en-a": {"ចាំបន្តិច"}, "talk": set()}

    def setUp(self):
        # What the build says while these run would stand under "OK" and look like a mistake in the real files.
        quiet = mock.patch("builtins.print")
        quiet.start()
        self.addCleanup(quiet.stop)

    def test_about_a_phrase_or_a_text_of_its_own(self):
        good = [
            {"id": "a", "ask": "You leave.", "ask_km": "អ្នកចេញទៅ។", "or": ["ទៅហើយ", " ខ្ញុំទៅហើយ "]},
            {"id": "en-a", "ask": "Clear?", "ask_km": "ច្បាស់ទេ?"},
            {"km": "ថ្មី", "en": "new", "course": "en", "ask": " Which word? ", "ask_km": "ពាក្យណា?", "or": ["ទើបទិញ"]},
        ]
        out, problems = questions.read(good, self.PHRASES)
        self.assertEqual(problems, [])
        self.assertEqual(out, [
            {"id": "a", "ask": "You leave.", "askKm": "អ្នកចេញទៅ។", "or": ["ទៅហើយ", "ខ្ញុំទៅហើយ"]},
            {"id": "en-a", "ask": "Clear?", "askKm": "ច្បាស់ទេ?"},
            {"km": "ថ្មី", "en": "new", "course": "en", "ask": "Which word?", "askKm": "ពាក្យណា?", "or": ["ទើបទិញ"]},
        ])

    def test_what_cant_be_used_is_left_out_and_named(self):
        ok = {"ask": "x", "ask_km": "ក"}
        bad = [
            {"id": "gone", **ok}, {**ok}, {"id": "a"}, {"km": "ថ្មី", **ok}, {"id": "a", **ok, "ask": "x" * 121}, {"id": "a", **ok, "question": "x"}, "a",
            {"km": "ថ្មី", "en": "new", "course": "km", **ok}, {"id": "a", "ask": "without the Khmer"}, {"id": "a", **ok, "ask_km": "ក" * 121},
            {"id": "a", **ok, "or": []}, {"id": "a", **ok, "or": "ទៅហើយ"}, {"id": "a", **ok, "or": ["ក", "ខ", "គ", "ឃ"]}, {"id": "a", **ok, "or": ["ខ្ញុំ ទៅ។"]},
            {"id": "a", **ok, "or": ["ទៅហើយ", "ទៅហើយ!"]}, {"id": "a", **ok, "or": [" "]}, {"id": "a", **ok, "or": ["ក" * 121]}, {"id": "talk", **ok, "or": ["ទៅហើយ"]},
        ]
        out, problems = questions.read(bad, self.PHRASES)
        self.assertEqual(out, [])
        self.assertEqual(len(problems), len(bad))

    def test_other_ways_for_phrases_without_a_question(self):
        out, problems = questions.read_ways({"a": ["ទៅហើយ"], "en-a": ["ចាំបន្តិច!"], "gone": ["ទៅហើយ"], True: ["ទៅហើយ"], "talk": ["ទៅហើយ"]}, self.PHRASES)
        self.assertEqual(out, {"a": ["ទៅហើយ"]})
        self.assertEqual(len(problems), 4)
        self.assertEqual(questions.read_ways(None, {}), ({}, []))
        self.assertEqual(len(questions.read_ways(["a"], {})[1]), 1)

    def test_every_wording_of_a_phrase_counts_and_its_answer_doesnt(self):
        his, hers = [{"notes": [{"id": "a", "km": km, "en": "Yes", "reply": {"km": "អរគុណ", "en": "Thanks"}}, {"id": "t", "km": "ក", "en": "", "lines": [{"km": "ក", "en": ""}]}]} for km in ("បាទ", "ចាស")]
        self.assertEqual(questions.phrases_of([his, hers]), {"a": {"បាទ", "ចាស"}, "t": set()})

    def test_situations_in_khmer(self):
        out, problems = questions.read_situations("# head\n\n🛒 you, at the market\tនៅផ្សារ\n🏠 gone\tនៅផ្ទះ\nno tab\n🛒 empty\t\n🛒 empty\tក\tខ\n", {"🛒 you, at the market", "🛒 empty"})
        self.assertEqual(out, {"🛒 you, at the market": "នៅផ្សារ"})
        self.assertEqual(len(problems), 4)

    def test_the_file(self):
        with tempfile.TemporaryDirectory() as d:
            web = Path(d)
            (web / "deck.json").write_text('{"notes": [{"id": "a", "km": "ខ្ញុំទៅ", "en": "I am leaving", "ctx": "🏠 you, leaving"}]}')
            (web / "deck-en.json").write_text('{"course": "en", "notes": [{"id": "en-a", "km": "ទៅ", "en": "Go", "ctx": "ផ្ទះ"}]}')
            (web / "q.yaml").write_text("- id: a\n  ask: You leave.\n  ask_km: អ្នកចេញទៅ។\n")
            (web / "w.yaml").write_text("a: [ទៅហើយ]\n")
            (web / "s.tsv").write_text("# who, where\n🏠 you, leaving\tអ្នកចេញពីផ្ទះ\nនៅផ្សារ\tx\n")
            with mock.patch.multiple(questions, QUESTIONS=web / "q.yaml", WAYS=web / "w.yaml", SITUATIONS=web / "s.tsv"):
                questions.write_usable(web)
            self.assertEqual(json.loads((web / "questions.json").read_text()), {"questions": [{"id": "a", "ask": "You leave.", "askKm": "អ្នកចេញទៅ។"}], "ways": {"a": ["ទៅហើយ"]}, "when": {"🏠 you, leaving": "អ្នកចេញពីផ្ទះ"}})

    def test_nothing_is_written_before_both_courses_are_built(self):
        """Else the very first build names every question about the other course as a mistake."""
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / "deck.json").write_text(json.dumps({"notes": []}))
            questions.write_questions(Path(d))
            self.assertFalse((Path(d) / "questions.json").exists())

    def test_a_slip_in_the_yaml_leaves_the_questions_and_still_counts_what_is_checked(self):
        with tempfile.TemporaryDirectory() as d:
            web = Path(d)
            (web / "questions.json").write_text("[1]")
            for name in ("deck", "deck-en"):
                (web / f"{name}.json").write_text('{"notes": []}')
            with mock.patch.object(questions, "load_yaml", side_effect=ValueError("line 3")):
                questions.write_questions(web)
            self.assertEqual((web / "questions.json").read_text(), "[1]")
            self.assertIn("thanks", json.loads((web / "checked.json").read_text()))
