"""Where Say English's files are, its voices and themes, and the checks every text goes through."""

import re

from ..base import BRACE_RE, ROOT as DECK, load_source
from .text import words_of

ROOT = DECK / "english"
CONTENT = ROOT / "phrases"
DIALOGUES = ROOT / "conversations"
DECK_FILE = "deck-en.json"
ART_FILE = "art-en.json"

VOICES = {"f": "en-US-AvaNeural", "m": "en-US-AndrewNeural"}
OTHER = {"f": "m", "m": "f"}
SLOW_RATE = "-30%"
BANDS = (1, 2, 3, 4)
KHMER_RE = re.compile(r"[ក-៿]")
LATIN_RE = re.compile(r"[A-Za-z]")
FIND_RE = re.compile(r"^[^,|{}]+(, [^,|{}]+)*$")
DLG_THEME = "talk"

# Theme labels in Khmer: this course's interface is Khmer. A theme is a file english/phrases/NN-<theme>.yaml, and this
# is the order the phrasebook lists them in. The ones without a file yet are ready for the phrases to come.
THEMES = {
    "basics": ("មូលដ្ឋាន", "👋"), "numbers": ("លេខ និងតម្លៃ", "🔢"), "time-places": ("ពេលវេលា និងទីកន្លែង", "🕒"),
    "me": ("ខ្លួនខ្ញុំ និងមួយថ្ងៃៗ", "🙋"), "smalltalk": ("និយាយលេង", "💬"), "friends": ("មិត្តភក្តិ និងណាត់ជួប", "👥"),
    "home": ("ផ្ទះ និងកូនៗ", "🏠"), "phone": ("ទូរស័ព្ទ", "📱"), "help": ("ជំនួយ", "🚑"), "health": ("សុខភាព", "💊"),
    "errands": ("ធនាគារ និងទិញឥវ៉ាន់", "🏦"),
    "transport": ("ដឹកភ្ញៀវ", "🛺"), "hotel": ("សណ្ឋាគារ និងផ្ទះសំណាក់", "🏨"), "food": ("ហាងបាយ និងកាហ្វេ", "🍜"), "shop": ("លក់ដូរ", "🛍️"),
    "massage": ("ម៉ាស្សា", "💆"), "beauty": ("សក់ ក្រចក និងកាត់ដេរ", "💇"), "bar": ("បារ", "🍺"),
    "house": ("ការងារក្នុងផ្ទះ", "🧹"), "tours": ("នាំភ្ញៀវដើរលេង", "🛶"),
    "jobs": ("រកការងារ", "📄"), "office": ("ការិយាល័យ", "💼"), "school": ("សាលា និងការសិក្សា", "🏫"),
    "partner": ("សង្សារ និងគ្រួសារ", "❤️"), "travel": ("ធ្វើដំណើរ និងនៅក្រៅប្រទេស", "✈️"),
    "feelings": ("អារម្មណ៍", "💛"), "opinions": ("យោបល់", "🤔"), "stories": ("និទានរឿង", "📖"),
    "cambodia": ("អំពីស្រុកខ្មែរ", "🇰🇭"), "learning": ("រៀនអង់គ្លេស", "✏️"),
    DLG_THEME: ("ការសន្ទនា", "🎧"),
}


def norm_en(s):
    return re.sub(r"[^a-z0-9$ ]", "", s.lower()).strip()


def check_text(E, where, it, keys):
    for k in keys:
        v = it.get(k)
        if v is not None and not isinstance(v, str):
            E.err(where, f"{k} parsed as {type(v).__name__} {v!r}; quote it")


def check_en(E, where, en, field="en"):
    if KHMER_RE.search(en):
        E.err(where, f"{field} has Khmer in it: {en!r}")
    if not LATIN_RE.search(en):
        E.err(where, f"{field} has no English: {en!r}")


def check_km(E, where, km, field="km"):
    if not KHMER_RE.search(km):
        E.err(where, f"{field} has no Khmer: {km!r}")


def check_note(E, where, note, field="note"):
    if note.count("{") != note.count("}"):
        E.err(where, f"{field}: unbalanced braces")
    for chunk in BRACE_RE.findall(note):
        if KHMER_RE.search(chunk):
            E.err(where, f"{field}: {{{chunk}}} should be English (it plays as English audio)")
    if not KHMER_RE.search(BRACE_RE.sub("", note)):
        E.warn(where, f"{field} has no Khmer outside {{braces}}: the learner reads Khmer")


def check_find(E, where, it):
    if it.get("find") is not None and not FIND_RE.match(str(it["find"])):
        E.err(where, f"find: is other words people might search for, English or Khmer, \"toilet, បង្គន់\", got {it['find']!r}")


def words(s):
    return len(words_of(s))


def load_list(E, path):
    """A YAML file that is a list, or [] when it's missing or broken."""
    data = load_source(E, path) or []
    if not isinstance(data, list) or not all(isinstance(x, dict) for x in data):
        E.err(path.name, "must be a list of mappings (- id: …)")
        return []
    return data
