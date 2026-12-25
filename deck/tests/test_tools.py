"""Tests for deck/tools/{setfield.py,setgloss.py,lexfix.py}."""

import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

DECK = Path(__file__).resolve().parent.parent


class ToolsTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.deck = Path(tmp.name) / "deck"
        shutil.copytree(DECK / "tools", self.deck / "tools", ignore=shutil.ignore_patterns("__pycache__"))
        (self.deck / "khmer" / "phrases").mkdir(parents=True)
        (self.deck / "english" / "phrases").mkdir(parents=True)

        self.km_file = self.deck / "khmer" / "phrases" / "01-basics.yaml"
        self.km_file.write_text(
            "# top comment\n"
            "- id: hello\n"
            "  km: សួស្តី\n"
            "  en: Hello\n"
            "  note: >\n"
            "    first line\n"
            "    second line\n"
            "  band: 1\n"
            "\n"
            "- id: bye\n"
            "  km: លា ហើយ\n"
            "  en: Goodbye\n"
            "  band: 1\n"
        )
        self.en_file = self.deck / "english" / "phrases" / "01-basics.yaml"
        self.en_file.write_text(
            "- id: en-hi\n"
            "  en: Hi\n"
            "  km: សួស្តី\n"
            "  band: 1\n"
        )
        self.km_lex = self.deck / "khmer" / "lexicon.tsv"
        self.km_lex.write_text(
            "# khmer lexicon\n"
            "សួស្តី\tsuosdei\thello\n"
            "លា\tlea\tleave\n"
        )
        self.en_lex = self.deck / "english" / "lexicon.tsv"
        self.en_lex.write_text(
            "# english lexicon\n"
            "take off\tដោះ\n"
        )

    def run_tool(self, script, *args):
        return subprocess.run(
            [sys.executable, str(self.deck / "tools" / script), *args],
            cwd=self.deck,
            capture_output=True,
            text=True,
        )

    def test_setfield_existing_new_multiline_last_and_special_chars(self):
        # Replace existing single-line field on the last phrase
        r = self.run_tool("setfield.py", "bye", "band", "2")
        self.assertEqual(r.returncode, 0, r.stderr)
        # Add a new field with colon and emoji on the last phrase
        r = self.run_tool("setfield.py", "bye", "ctx", '"👋 wave: friend"')
        self.assertEqual(r.returncode, 0, r.stderr)
        # Replace a multiline field (note: >) cleanly without leaving old lines behind
        r = self.run_tool("setfield.py", "hello", "note", '"one: line 😊"')
        self.assertEqual(r.returncode, 0, r.stderr)

        expected = (
            "# top comment\n"
            "- id: hello\n"
            "  km: សួស្តី\n"
            "  en: Hello\n"
            '  note: "one: line 😊"\n'
            "  band: 1\n"
            "\n"
            "- id: bye\n"
            "  km: លា ហើយ\n"
            "  en: Goodbye\n"
            "  band: 2\n"
            '  ctx: "👋 wave: friend"\n'
        )
        self.assertEqual(self.km_file.read_text(), expected)

    def test_setfield_missing_id_exits_nonzero_and_leaves_files_unchanged(self):
        before = self.km_file.read_text()
        r = self.run_tool("setfield.py", "nope", "band", "3")
        self.assertNotEqual(r.returncode, 0)
        self.assertEqual(self.km_file.read_text(), before)

    def test_setgloss_sets_updates_and_removes_glosses(self):
        r = self.run_tool("setgloss.py", "hello", "សួស្តី=hello")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("  gloss: {សួស្តី: hello}\n", self.km_file.read_text())

        # Drop the override again; whole file should return to its original text
        r = self.run_tool("setgloss.py", "hello", "សួស្តី=")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertNotIn("gloss:", self.km_file.read_text())

        # Missing id
        r = self.run_tool("setgloss.py", "missing-id", "សួស្តី=hi")
        self.assertNotEqual(r.returncode, 0)

    def test_lexfix_renames_updates_deletes_and_handles_missing(self):
        r = self.run_tool("lexfix.py", "សួស្តី", "roman=suos-dei")
        self.assertEqual(r.returncode, 0, r.stderr)
        r = self.run_tool("lexfix.py", "លា", "km=លាហើយ")
        self.assertEqual(r.returncode, 0, r.stderr)
        r = self.run_tool("lexfix.py", "លាហើយ", "delete")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(
            self.km_lex.read_text(),
            "# khmer lexicon\nសួស្តី\tsuos-dei\thello\n",
        )

        # English lexicon update + missing word
        r = self.run_tool("lexfix.py", "take off", "gloss=ដោះចេញ")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(
            self.en_lex.read_text(),
            "# english lexicon\ntake off\tដោះចេញ\n",
        )
        r = self.run_tool("lexfix.py", "nonexistent", "gloss=x")
        self.assertNotEqual(r.returncode, 0)


if __name__ == "__main__":
    unittest.main()
