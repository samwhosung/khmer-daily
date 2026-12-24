"""The list of what Khmer speakers have confirmed: tools/checked.py."""

import io
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path

from tools import checked

JAN = 1_798_800_000_000  # 2027-01-01


def note(id, km="ខ្មែរ", en="English", pos=0, **more):
    return {"id": id, "km": km, "en": en, "pos": pos, **more}


def answer(verdict="ok", who="aaa111", id="where-to", km="ទៅណា?", en="Where to?", open=0, done=0, theirs=None, at=JAN):
    return {"note_id": id, "km": km, "en": en, "verdict": verdict, "recorder_id": who, "open": open, "done": done, "theirs": theirs, "updated_at": at}


class Checked(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.dir = Path(folder.name)
        self.ledger, self.names, self.readme = self.dir / "checked.tsv", self.dir / "thanks.txt", self.dir / "README.md"
        self.ledger.write_text("# What this is\n")
        self.names.write_text("# Names\nDara\n")

    def decks(self, *man, woman=None, en=None, **more):
        for file, notes in (("deck.json", man), ("deck-woman.json", woman or man), ("deck-en.json", en)):
            if notes is not None:
                (self.dir / file).write_text(json.dumps({"notes": list(notes), **more}))

    def save(self, *answers, thanks=()):
        with redirect_stdout(io.StringIO()) as out:
            checked.save({"answers": answers, "thanks": list(thanks)}, self.dir, self.ledger, self.names, self.readme)
        return out.getvalue()

    def lines(self):
        return [line.split("\t") for line in self.ledger.read_text().splitlines() if not line.startswith("#")]

    # ------------------------------------------------ the words

    def test_the_hash_is_the_apps(self):
        # The same pair stands in app/tests/web/checkQueue.test.ts: lines in the ledger and rows on the server carry it.
        self.assertEqual(checked.text_hash("ទៅណា?", "Where to?"), "0e41e37a")
        self.assertEqual(checked.text_hash("ទៅ ណា\u200b?", " Where to?"), "0e41e37a")
        self.assertNotEqual(checked.text_hash("ទៅណា", "Where to?"), "0e41e37a")

    def test_an_answer_comes_along_unless_it_is_a_phrase_of_its_own(self):
        reply = {"km": "បាទ", "en": "Yes"}
        self.assertEqual(checked.text_of(note("a", "ក", "1", reply=reply)), ("ក\nបាទ", "1\nYes"))
        self.assertEqual(checked.text_of(note("a", "ក", "1", reply={**reply, "noteId": "yes"})), ("ក", "1"))
        self.assertEqual(checked.text_of(note("a", "ក · បាទ", "Title", lines=[{"km": "ក", "en": "1"}, reply])), ("ក\nបាទ", "1\nYes"))

    # ------------------------------------------------ who decides

    def confirmed(self, *answers, texts=None):
        return {id: " ".join(who) for (id, _), (who, _) in checked.confirmed(answers, texts or {"where-to": {"0e41e37a": "ទៅណា?"}}).items()}

    def test_one_helper_we_know_is_enough_and_more_right_than_differently(self):
        self.assertEqual(self.confirmed(answer()), {"where-to": "kaaa"})
        self.assertEqual(self.confirmed(answer(), answer("change", "bbb222")), {})
        self.assertEqual(self.confirmed(answer(), answer("change", "bbb222"), answer(who="ccc333")), {"where-to": "kaaa kccc"})
        self.assertEqual(self.confirmed(answer("change")), {})

    def test_three_strangers_and_nobody_against(self):
        three = [answer(who=w, open=1) for w in ("a", "b", "c")]
        self.assertEqual(self.confirmed(*three[:2]), {})
        self.assertEqual(self.confirmed(*three), {"where-to": "open3"})
        self.assertEqual(self.confirmed(*three, answer("change", "d", open=1)), {})
        self.assertEqual(self.confirmed(*three, answer("change", "d", open=1, done=1)), {"where-to": "open3"})
        self.assertEqual(self.confirmed(*three, answer("change", "ddd444", done=1)), {})  # somebody we know still counts
        self.assertEqual(self.confirmed(*three, answer("change", "d", open=1), answer(who="eee555")), {"where-to": "keee"})

    def test_the_same_khmer_with_other_english_counts_once(self):
        """The woman's deck says boyfriend for girlfriend: only his is asked about (buildCheckItems in checkQueue.ts)."""
        note = {"id": "gf", "pos": 0, "km": "សង្សារខ្ញុំ", "en": "My girlfriend"}
        his, hers = {"notes": [note, {**note, "id": "b"}]}, {"notes": [{**note, "en": "My boyfriend"}, {**note, "id": "b", "km": "ប្តីខ្ញុំ"}]}
        rows = {(id, checked.text_hash(note["km"], note["en"])): (["kaaa"], "2026-12") for id in ("gf", "b")}
        self.assertEqual(checked.counts({"km": [his, hers]}, rows)["km"]["all"], [1, 2])

    def test_a_persons_last_answer_counts(self):
        self.assertEqual(self.confirmed(answer("change", at=JAN + 1), answer(at=JAN)), {})
        self.assertEqual(self.confirmed(answer("change", at=JAN), answer(at=JAN + 1)), {"where-to": "kaaa"})

    def test_what_they_suggested_is_in_the_deck_now(self):
        new = {"where-to": {"12345678": "ទៅណាហ្នឹង?"}}
        said = answer("change", theirs="ទៅ ណាហ្នឹង?", done=1)
        self.assertEqual(self.confirmed(said, texts=new), {"where-to": "kaaa"})
        self.assertEqual(self.confirmed({**said, "theirs": "អត់"}, texts=new), {})

    def test_a_way_they_tapped_comes_with_the_answer_under_the_phrase(self):
        """`theirs` is the whole text, so that it is the deck's once the phrase says it (otherWays in checkQueue.ts)."""
        new = {"where-to": {"12345678": checked.squash("ទៅណាហ្នឹង?\nទៅផ្សារ")}}
        three = [answer("change", w, open=1, km="ទៅណា?\nទៅផ្សារ", theirs="ទៅណាហ្នឹង?\nទៅផ្សារ") for w in ("a", "b", "c")]
        self.assertEqual(self.confirmed(*three, texts=new), {"where-to": "open3"})
        self.assertEqual(self.confirmed(*three[:2], texts=new), {})

    def test_words_that_are_in_no_deck_now_are_not_saved(self):
        self.assertEqual(self.confirmed(answer(km="ពាក្យចាស់")), {})
        self.assertEqual(self.confirmed(answer(id="made-up")), {})

    # ------------------------------------------------ the file

    def test_saving_adds_and_never_takes_away(self):
        self.decks(note("where-to", "ទៅណា?", "Where to?"), note("b"))
        self.readme.write_text("a\n<!-- checked -->\nold\n<!-- /checked -->\nb\n")
        self.ledger.write_text("# What this is\ngone\t00000000\tkfff\t2026-12\nwhere-to\t0e41e37a\tgh:some-body open2\t2026-12\n")
        out = self.save(answer(), thanks=[{"name": "Dara", "n": 40}, {"name": 'Bopha"\n#', "n": 31}])
        self.assertEqual(self.lines(), [["gone", "00000000", "kfff", "2026-12"], ["where-to", "0e41e37a", "gh:some-body kaaa open2", "2026-12"]])
        self.assertTrue(self.ledger.read_text().startswith("# What this is\n"))
        self.assertEqual(self.readme.read_text(), "a\n<!-- checked -->\n- Khmer Daily: first 2 phrases 1 · all 1 of 2\n<!-- /checked -->\nb\n")
        self.assertIn('"Bopha\\"\\n#"  31 answers', out)
        self.assertNotIn("Dara", out)
        before = self.ledger.read_text()
        self.assertIn("0 new", self.save(answer()))
        self.assertEqual(self.ledger.read_text(), before)

    def test_a_slip_in_the_file_stops_saving_but_no_build(self):
        self.decks(note("where-to", "ទៅណា?", "Where to?"))
        self.ledger.write_text("where-to 0e41e37a kaaa 2026-12\nwhere-to\t0e41e37a\tkaaa\t2026-12\n")
        with self.assertRaises(SystemExit):
            self.save(answer())
        with redirect_stdout(io.StringIO()) as out:
            checked.write_checked(self.dir, self.ledger, self.names)
        self.assertIn("line 1", out.getvalue())
        self.assertEqual(json.loads((self.dir / "checked.json").read_text())["texts"], ["where-to#0e41e37a"])

    def test_the_repos_own_file_can_be_read(self):
        self.assertEqual(checked.read()[1], [])

    # ------------------------------------------------ how much

    def test_counts_phrases_and_every_wording_has_to_be_checked(self):
        a, b, c = note("a"), note("b", pos=1), note("c", pos=2, topic="work")
        self.decks(a, b, c, woman=[a, {**b, "km": "ចាស"}, c, note("hers", pos=3)], en=[note("en-a")], emergency=[{"label": "1", "notes": ["c", "gone"]}])
        same = checked.text_hash("ខ្មែរ", "English")
        self.ledger.write_text("".join(f"{i}\t{same}\topen3\t2027-01\n" for i in "abc"))
        with redirect_stdout(io.StringIO()):
            checked.write_checked(self.dir, self.ledger, self.names)
        out = json.loads((self.dir / "checked.json").read_text())
        self.assertEqual(out["counts"], {"km": {"emergency": [1, 1], "first": [1, 3], "all": [2, 4]}, "en": {"first": [0, 1], "all": [0, 1]}})
        self.assertEqual(out["thanks"], ["Dara"])
        self.assertEqual(out["texts"], sorted(f"{i}#{same}" for i in "abc"))


if __name__ == "__main__":
    unittest.main()
