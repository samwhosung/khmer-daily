"""deck.json and deck-woman.json."""

import hashlib
import json
from datetime import datetime, timezone

from .base import SAY_DELAY, WEB
from .words import khmer_of, reply_parts, roman_of, tts_text, word_chips
from .notes import is_adult
from .around import THEMES, topic_fields, topics_export
from .audio import segments_of
from .recordings import recorded_dir
from .sounds import word_sounds

DLG_JOIN = " · "


def dialogue_note(r, lex, practice=None, links=None):
    """A dialogue as a web Note: listen-only, so the scheduler treats it like any listen
    card. km/r join the lines and audio is line 1's, for code that only knows phrases;
    `lines` carries the real content."""
    d = r["it"]
    lines = [{"who": ln["who"], "spk": ln["spk"], "km": khmer_of(ln["toks"]), "r": roman_of(ln["toks"], lex),
              "en": ln["en"], "audio": ln["audio"], "audioSlow": ln["slow"], "words": word_chips(ln, lex),
              **({"you": True} if ln.get("you") else {}), **({"cue": ln["cue"]} if ln.get("cue") else {}),
              **({"noteId": (links or {})[i]} if i in (links or {}) else {})}
             for i, ln in enumerate(r["lines"])]
    n = {
        "id": d["id"], "pos": r["pos"], "theme": d["theme"], "band": d["band"], "dir": "L",
        "km": DLG_JOIN.join(ln["km"] for ln in lines), "r": DLG_JOIN.join(ln["r"] for ln in lines),
        "en": d["title"], "ctx": d["ctx"], "spk": lines[0]["spk"], "words": [],
        "audio": lines[0]["audio"], "audioSlow": lines[0]["audioSlow"], "lines": lines,
    }
    if d["adult"]:
        n["adult"] = True
    if d["note"]:
        n["note"] = segments_of(d["note"], lex, r["snips"])
    if d.get("find"):
        n["find"] = str(d["find"])
    if practice:
        n["practice"] = practice
    return n


def write_web(rows, lex, used, word_audio, alike=None, prices=(), levels=(), practice=None, reply_links=None, line_links=None, leads=None,
              word_audio_m=None, sounds=None, sound_order=(), packs=(), patterns=(), groups=({}, {}), topics=(), emergency=(), who="man", no_sound=False):
    """Export a deck for the web app (app/content/deck.json, deck-woman.json). Returns the audio files it plays."""
    WEB.mkdir(parents=True, exist_ok=True)
    notes, files = [], set()
    for r in rows:
        it = r["it"]
        if r.get("dlg"):
            notes.append({**dialogue_note(r, lex, (practice or {}).get(it["id"]), (line_links or {}).get(it["id"])),
                          "lead": (leads or {}).get(it["id"], {}), **topic_fields(it),
                          **({"group": groups[1][it["id"]]} if it["id"] in groups[1] else {})})
            files |= {f for ln in r["lines"] for f in (ln["audio"], ln["slow"])} | set(r["snips"].values())
            continue
        n = {
            "id": it["id"], "pos": r["pos"], "theme": it["theme"], "band": it["band"], "dir": it["dir"],
            "km": khmer_of(it["toks"]), "r": roman_of(it["toks"], lex), "en": str(it["en"]),
            "ctx": str(it["ctx"]), "lead": (leads or {}).get(it["id"], {}), "spk": it["spk"],
            "words": word_chips(it, lex) if len(it["toks"]) > 1 else [],
            "audio": r["audio"], "audioSlow": r["slow"], **topic_fields(it),
        }
        if "S" in it["dir"]:
            n["sayAudio"], n["sayAudioSlow"] = r["say_audio"], r["say_slow"]
            files |= {r["say_audio"], r["say_slow"]}
        if it.get("note"):
            n["note"] = segments_of(str(it["note"]), lex, r["snips"])
        if it.get("reply"):
            toks, en = reply_parts(it)
            n["reply"] = {"km": khmer_of(toks), "r": roman_of(toks, lex), "en": en, "audio": r["snips"][tts_text(toks)],
                          "audioSlow": r["reply_slow"],
                          "words": [{"km": w, "r": lex[w]["roman"], "g": lex[w]["gloss"]} for w, _ in toks] if len(toks) > 1 else []}
            if (reply_links or {}).get(it["id"]):
                n["reply"]["noteId"] = reply_links[it["id"]]
            if it.get("reply_by"):
                n["reply"]["by"] = it["reply_by"]
            files.add(r["reply_slow"])
        if it.get("scene"):
            n["scene"] = str(it["scene"]).strip()
            if it.get("also"):
                n["also"] = list(it["also"])
        if (practice or {}).get(it["id"]):
            n["practice"] = practice[it["id"]]
        if is_adult(it):
            n["adult"] = True
        if groups[1].get(it["id"]):
            n["group"] = groups[1][it["id"]]
        if it.get("find"):
            n["find"] = str(it["find"])
        if r["same"]:
            n["same"] = r["same"]
        if r["steps"]:
            n["chunks"] = [{"km": khmer_of(toks), "r": roman_of(toks, lex), "audio": f} for toks, f in r["steps"]]
            files |= {f for _, f in r["steps"]}
        files |= set(r["snips"].values())
        notes.append(n)
        files |= {r["audio"], r["slow"]}
    lexicon = {}
    for w in sorted(used):
        e = lexicon[w] = {"km": w, "r": lex[w]["roman"], "g": lex[w]["gloss"], "audio": word_audio[w]}
        if word_audio_m:
            e["audioM"] = word_audio_m[w]
        tags = word_sounds(w, lex[w]["roman"], sound_order) if sound_order else []
        if tags:
            e["sounds"] = tags
        if others := [x for x in (alike or {}).get(w, []) if x in used]:
            e["alike"] = others
    files |= set(word_audio.values()) | set((word_audio_m or {}).values())
    drill = {"prices": [{"id": p["id"], "value": p["value"], "kind": p["kind"], "display": p["display"],
                         "km": khmer_of(p["toks"]), "r": roman_of(p["toks"], lex), "spk": p["spk"], "ctx": p["ctx"],
                         "audio": p["audio"], "audioSlow": p["slow"]} for p in prices]}
    files |= {f for p in prices for f in (p["audio"], p["slow"])}
    themes = [{"id": t, "label": THEMES.get(t, (t.title(), "•"))[0], "emoji": THEMES.get(t, (t, "•"))[1],
               **({"groups": groups[0][t]} if groups[0].get(t) else {})}
              for t in sorted({n["theme"] for n in notes}, key=lambda t: (list(THEMES).index(t) if t in THEMES else len(THEMES), t))]
    body = {**({"learner": who} if who != "man" else {}), "sayDelay": SAY_DELAY, "themes": themes, "notes": notes, "lexicon": lexicon, "drill": drill, "levels": list(levels)}
    if topics:
        body["topics"] = topics_export(topics)
    if packs:
        body["packs"] = list(packs)
    if emergency:
        body["emergency"] = list(emergency)
    if patterns:
        body["patterns"] = list(patterns)
        files |= {it["audio"] for p in patterns for it in p["items"]}
        files |= {seg["audio"] for p in patterns for seg in p.get("tip") or [] if seg.get("audio")}
    if sounds:
        body["sounds"] = sounds
        files |= {seg["audio"] for g in sounds for t in (g["hard"], g["trick"], g["check"], *g["steps"])
                  for seg in t if seg.get("audio")}
        files |= {w[k] for g in sounds for p in g["pairs"] for w in (p["a"], p["b"]) for k in ("audio", "audioM")}
    version = hashlib.sha1(json.dumps(body, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12]
    deck = {"version": version, "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            **({"noSound": True} if no_sound else {}),  # deploy.sh refuses a deck with noSound, and production one with this:
            **({"stagingVoices": True} if recorded_dir().name == "recorded-staging" else {}), **body}
    name = "deck.json" if who == "man" else f"deck-{who}.json"
    (WEB / name).write_text(json.dumps(deck, ensure_ascii=False, separators=(",", ":")))
    print(f"wrote app/content/{name} ({version}): {len(notes)} notes, {len(prices)} drill prices, "
          f"{len(sounds or [])} sound guides, {len(lexicon)} words")
    return files
