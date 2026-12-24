"""Where things are, the YAML loader, the list of errors, and what several steps share."""

import copy
import re
import sys
import unicodedata
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent  # deck/
COURSE = ROOT / "khmer"  # Khmer Daily's own files; English Daily's are in english/base.py
CONTENT = COURSE / "phrases"
DIALOGUES = COURSE / "conversations"
LEXICON = COURSE / "lexicon.tsv"
HOMOGRAPHS = COURSE / "homographs.txt"
AUDIO = ROOT / "audio"
OUT = ROOT / "out"
WEB = ROOT.parent / "app" / "content"  # what the app gets

VOICES = {"f": "km-KH-SreymomNeural", "m": "km-KH-PisethNeural"}
SLOW_RATE = "-35%"
SAY_DELAY = 15  # a note's Say card is introduced this many positions after its Listen card: about a day later

# Dialogues (khmer/conversations/*.yaml): one listen-only note each, theme DLG_THEME.
DLG_THEME = "talk"

# Situation practice (decisions/0009): extra cards on existing notes whose cue is the real one.
#   reply  <note>:reply  hear the note said to you, answer it (the note's `reply`)
#   scene  <note>:scene  a situation in words (`scene:`), say what fits
#   turn   <dlg>:turn    the dialogue stops at each of your lines
# cards.py says which note has which; the ledger and the order both go by it.
YOU = "you"             # the learner's role in dialogues: the learner's own voice

# Two learners, one source (decisions/0016): the build makes deck.json for a man and deck-woman.json
# for a woman. Text that differs has both, man's first: "❤️ to [her|him]", spk: f|m. A line that
# changes sides in a couple (បង is him, អូន is her) says `woman: flip`. See "For women" in khmer/STYLE.md.
LEARNERS = ("man", "woman")
OWN_VOICE = {"man": "m", "woman": "f"}     # the model to copy: what the learner says
OTHER_VOICE = {"man": "f", "woman": "m"}   # what the learner hears, unless the line has its own speaker

PUNCT_RE = re.compile(r"^(.*?)([?!,.…។]*)$")
KHMER_RE = re.compile(r"^[ក-៿᧠-᧿]+$")
ROMAN_RE = re.compile(r"^[a-z' -]+$")
BRACE_RE = re.compile(r"\{([^}]+)\}")
FIND_RE = re.compile(r"^[a-z0-9' &/-]+(, [a-z0-9' &/-]+)*$")


class StrictLoader(getattr(yaml, "CSafeLoader", yaml.SafeLoader)):  # the C one reads ten times faster
    """safe_load that refuses a key given twice in one mapping (PyYAML silently keeps the last)."""


def _no_duplicates(loader, node, deep=False):
    keys = [loader.construct_object(k, deep=deep) for k, _ in node.value]
    dupes = sorted({str(k) for k in keys if keys.count(k) > 1})
    if dupes:
        raise yaml.constructor.ConstructorError(None, None, f"key given twice: {', '.join(dupes)}", node.start_mark)
    return loader.construct_mapping(node, deep)


StrictLoader.add_constructor(yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, _no_duplicates)


def load_yaml(text):
    return yaml.load(text, Loader=StrictLoader)


def norm(s: str) -> str:
    return unicodedata.normalize("NFC", s.replace("​", "").strip())


class Errors:
    def __init__(self, who="man"):
        self.errors, self.warnings = [], []
        self.who = who
        self.elsewhere = set()  # ids that exist, but not in this learner's deck

    def err(self, where, msg):
        self.errors.append(f"{where}: {msg}")

    def warn(self, where, msg):
        self.warnings.append(f"{where}: {msg}")


_raw = {}


def load_source(E, path):
    """A YAML source file, parsed once a run (both learners read it). None if it isn't there or can't be read."""
    if path not in _raw:
        try:
            _raw[path] = load_yaml(path.read_text()) if path.exists() else None
        except yaml.YAMLError as e:
            E.err(path.relative_to(ROOT), f"YAML error: {e}".replace("\n", " "))
            _raw[path] = None
    return copy.deepcopy(_raw[path])


def stop_on(E):
    """Print the errors and stop, if there are any."""
    if not E.errors:
        return
    # A file that can't be read is missing everywhere else: a thousand errors, and only this one is to be put right.
    E.errors = [e for e in E.errors if ": YAML error: " in e] or E.errors
    print("\n".join(E.errors[:200]))
    print(f"\n{len(E.errors)} errors" + (" in the deck for women" if E.who == "woman" else ""))
    missing = sorted({e.split("lexicon: ")[1] for e in E.errors if "not in lexicon: " in e})
    if missing:
        print("missing lexicon words:", " ".join(missing))
    sys.exit(1)
