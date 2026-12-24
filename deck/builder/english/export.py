"""The notes and words as the app gets them."""

from collections import defaultdict

from ..around import topic_fields
from .text import build_up
from .base import DLG_THEME, OTHER
from .words import export_chips
from .audio import audio, segments


def export_notes(sequence, jobs, practice, links, lines_by, leads, groups, same_as):
    notes = []
    for pos, it in enumerate(sequence):
        extra = {**topic_fields(it), **({"find": str(it["find"])} if it.get("find") else {}),
                 **({"group": groups[1][it["id"]]} if it["id"] in groups[1] else {}),
                 **({"practice": practice[it["id"]]} if practice.get(it["id"]) else {}), "lead": leads.get(it["id"], {})}
        if it["theme"] == DLG_THEME:
            lines = []
            for i, ln in enumerate(it["lines"]):
                a, s = audio(ln["spk"], ln["en"], jobs)
                link = lines_by.get(it["id"], {}).get(i)
                lines.append({"who": str(ln["who"]), "spk": ln["spk"], "km": str(ln["km"]), "r": ln["en"],
                              "en": ln["en"], "audio": a, "audioSlow": s, "words": export_chips(ln["chips"]),
                              **({"you": True} if ln.get("you") else {}), **({"noteId": link} if link else {})})
            n = {"id": it["id"], "pos": pos, "theme": DLG_THEME, "band": it["band"], "dir": "L",
                 "km": str(it["title"]), "r": str(it["title_en"]), "en": str(it["title_en"]), "ctx": str(it["ctx"]),
                 "spk": lines[0]["spk"], "words": [], "audio": lines[0]["audio"], "audioSlow": lines[0]["audioSlow"],
                 "lines": lines}
            if it.get("note"):
                n["note"] = segments(str(it["note"]), "f", jobs)
            notes.append({**n, **extra})
            continue
        a, s = audio(it["spk"], it["en"], jobs)
        n = {"id": it["id"], "pos": pos, "theme": it["theme"], "band": it["band"], "dir": it["dir"],
             "km": it["km"], "r": it["en"], "en": it["en"], "ctx": it["ctx"], "spk": it["spk"], "words": export_chips(it["chips"]),
             "audio": a, "audioSlow": s}
        if "S" in it["dir"]:
            # What they hear and say comes in both voices: one says it to them, the other is the model to copy.
            voice = OTHER[it["spk"]] if "L" in it["dir"] else it["spk"]
            n["sayAudio"], n["sayAudioSlow"] = audio(voice, it["en"], jobs)
            if it["parts"]:
                n["chunks"] = [{"km": "", "r": step, "audio": audio(voice, step, jobs, slow=False)} for step in build_up(it["parts"])]
            if same_as.get(it["id"]):
                n["same"] = sorted(same_as[it["id"]])
            if it.get("scene"):
                n["scene"] = str(it["scene"]).strip()
                if it.get("also"):
                    n["also"] = list(it["also"])
        if it.get("note"):
            n["note"] = segments(str(it["note"]), it["spk"], jobs)
        if it["reply"]:
            en, km = it["reply"]
            ra, rs = audio(OTHER[it["spk"]], en, jobs)
            n["reply"] = {"km": km, "r": en, "en": en, "audio": ra, "audioSlow": rs, "words": export_chips(it["reply_chips"])}
            if links.get(it["id"]):
                n["reply"]["noteId"] = links[it["id"]]
            if it.get("reply_by"):
                n["reply"]["by"] = it["reply_by"]
        notes.append({**n, **extra})
    return notes


# A word by itself that the voice reads as another one with the same letters ("live music", "close by"): what it
# gets to read instead, a word that can only be said the right way.
WORD_SOUND = {"live": "Liv", "close": "cloze", "use": "ewes", "read": "reed"}


def export_lexicon(used, lex, sounds, jobs):
    """Every word the deck shows, with its sound in both voices and the hard sounds in it."""
    said = lambda w: WORD_SOUND.get(w, lex[w]["roman"])  # noqa: E731
    tags = defaultdict(list)
    for g in sounds:
        for w in dict.fromkeys([*g["examples"], *g["words"]]):
            tags[w].append(g["id"])
    return {w: {"km": w, "r": lex[w]["roman"], "g": lex[w]["gloss"], "audio": audio("f", said(w), jobs, slow=False),
                "audioM": audio("m", said(w), jobs, slow=False), **({"sounds": tags[w][:3]} if tags[w] else {})}
            for w in sorted(used)}
