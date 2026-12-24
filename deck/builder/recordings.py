"""Native speakers' recordings, used in place of the computer voice (khmer/STYLE.md "Recordings").

People record the app's Khmer from a private link; app/deploy/recordings.sh pulls them into recorded/ (manifest.json and
the sound files). Wherever the build would ask the computer voice for a text, the newest ok recording of that text
by someone of that voice is used instead: trimmed, evened out, mono MP3, and a slowed copy for the slow clips.
Only the file names in deck.json change (rec-…). The build works without a single recording.
"""

import hashlib
import json
import os
import re
import shutil
import subprocess
import unicodedata
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from .base import AUDIO, OUT, ROOT, SLOW_RATE, VOICES

RECORDED = ROOT / "recorded"
FFMPEG = shutil.which("ffmpeg") or "/opt/homebrew/bin/ffmpeg"
REC_SLOW_TEMPO = 0.8
VOICE_CODE = {v: k for k, v in VOICES.items()}
REC = {}          # (voice code, norm_key) -> clip {key, km, voice, path, bytes, updatedAt}
REC_FILES = {}    # rec-….mp3 -> (clip, rate)
REC_HITS = Counter()


def norm_key(km):
    """One recording per text: NFC, every space (zero-width too) removed, punctuation kept.
    Twin of normKey in app/src/shared/api.ts."""
    return re.sub(r"[\s\u200b\ufeff]+", "", unicodedata.normalize("NFC", km))


def recording_for(voice, text):
    # `text` is tts_text (commas kept); the recorder and the server key on deck.json's km, which
    # khmer_of writes without commas. Drop them here so the two always match.
    v = VOICE_CODE.get(voice.split("@")[0])
    rec = REC.get((v, norm_key(text.replace(",", "")))) if v and REC else None
    if rec:
        REC_HITS[(v, rec["key"])] += 1
    return rec


def rec_name(rec, rate):
    name = "rec-" + hashlib.sha1(rec["bytes"] + rate.encode()).hexdigest()[:12] + ".mp3"
    REC_FILES[name] = (rec, rate)
    return name


def recorded_dir():
    env = os.environ.get("RECORDED_DIR")
    if not env:
        return RECORDED
    d = Path(env).expanduser()
    return d if d.is_absolute() or d.exists() else ROOT / d


def _ffmpeg(args):
    try:
        r = subprocess.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-y", *args], capture_output=True, text=True)
    except OSError as e:
        return False, str(e)
    return r.returncode == 0, r.stderr.strip()


def ffmpeg_ok():
    return Path(FFMPEG).exists() or bool(shutil.which(FFMPEG))


# Uploaded audio is untrusted: ffmpeg is told the demuxer (never guesses from the content) and
# may only open the file itself; the bytes must also start like the claimed format.
REC_DEMUXER = {"audio/webm": "matroska", "audio/mp4": "mov", "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/wav": "wav"}


def rec_magic_ok(mime, b):
    if mime == "audio/webm":
        return b[:4] == b"\x1a\x45\xdf\xa3"
    if mime == "audio/mp4":
        return b[4:8] == b"ftyp"
    if mime == "audio/ogg":
        return b[:4] == b"OggS"
    if mime == "audio/mpeg":
        return b[:3] == b"ID3" or (len(b) > 2 and b[0] == 0xFF and (b[1] & 0xE0) == 0xE0)
    if mime == "audio/wav":
        return b[:4] == b"RIFF" and b[8:12] == b"WAVE"
    return False


# Phone recordings: cut rumble, trim the silence at both ends (keeping ~120 ms), even out the level.
REC_FILTER = ("highpass=f=70,"
              "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse,"
              "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse,"
              "loudnorm=I=-16:TP=-1.5:LRA=11")
REC_OUT = ["-ac", "1", "-ar", "44100", "-codec:a", "libmp3lame", "-b:a", "96k"]


def convert_recording(rec, rate):
    """Makes the rec-….mp3 for one clip and rate in audio/ (cached). Returns an error or None."""
    out = AUDIO / rec_name(rec, rate)
    if out.exists():
        return None
    AUDIO.mkdir(exist_ok=True)
    tmp = out.with_suffix(".part.mp3")
    if rate == "+0%":
        ok, err = _ffmpeg(["-protocol_whitelist", "file", "-f", REC_DEMUXER[rec["mime"]], "-i", str(rec["path"]),
                           "-af", REC_FILTER, *REC_OUT, str(tmp)])
    else:
        normal = AUDIO / rec_name(rec, "+0%")
        if not normal.exists():
            e = convert_recording(rec, "+0%")
            if e:
                return e
        ok, err = _ffmpeg(["-protocol_whitelist", "file", "-f", "mp3", "-i", str(normal),
                           "-af", f"atempo={REC_SLOW_TEMPO}", *REC_OUT, str(tmp)])
    if not ok or not tmp.exists() or tmp.stat().st_size < 1000:
        tmp.unlink(missing_ok=True)
        return err or "empty output (all silence?)"
    tmp.rename(out)
    return None


def load_recordings(E, convert):
    """Fills REC from recorded/manifest.json (or $RECORDED_DIR). With `convert`, makes every
    usable clip's normal and slow MP3 first (cached), dropping clips ffmpeg can't read."""
    REC.clear(), REC_FILES.clear(), REC_HITS.clear()
    d = recorded_dir()
    mf = d / "manifest.json"
    if not mf.exists():
        if d != RECORDED:
            E.err(str(d), "RECORDED_DIR has no manifest.json")
        return []
    if convert and not ffmpeg_ok():
        E.warn(str(mf), f"ffmpeg not found ({FFMPEG}): recordings ignored, TTS used (brew install ffmpeg)")
        return []
    m = json.loads(mf.read_text())
    voices = {r["id"]: r["voice"] for r in m.get("recorders", [])}
    # Revoking a recorder only stops new uploads: their ok clips still count.
    newest = {}
    for c in m.get("clips", []):
        if c.get("status") != "ok" or not c.get("file"):
            continue
        v = c.get("voice") or voices.get(c["recorderId"])
        if v not in VOICES:
            continue
        mime = (c.get("mime") or "").split(";")[0].strip().lower()
        if mime not in REC_DEMUXER:
            E.warn(str(mf), f"recording of {c['km']} has an unknown type {c.get('mime')!r}: skipped")
            continue
        path = d / c["file"]
        if not path.exists():  # replaced while the pull ran: the server moved it aside
            path = d / c["recorderId"] / "old" / Path(c["file"]).name
        if not path.exists():
            E.warn(str(mf), f"recording missing: {c['file']} ({c['km']}); pull again")
            continue
        k = norm_key(c["km"])
        if (v, k) not in newest or c["updatedAt"] > newest[(v, k)]["updatedAt"]:
            newest[(v, k)] = {"key": k, "km": c["km"], "voice": v, "path": path, "updatedAt": c["updatedAt"],
                              "recorderId": c["recorderId"], "mime": mime}
    for rk, rec in list(newest.items()):
        rec["bytes"] = rec["path"].read_bytes()
        if not rec_magic_ok(rec["mime"], rec["bytes"]):
            E.warn(str(rec["path"]), f"recording of {rec['km']} isn't {rec['mime']} (TTS used instead)")
            newest.pop(rk)
    if convert:
        # One conversion per distinct audio (the same bytes can be uploaded for two texts).
        todo = list({rec_name(r, "+0%"): r for r in newest.values()
                     if not (AUDIO / rec_name(r, "+0%")).exists() or not (AUDIO / rec_name(r, SLOW_RATE)).exists()}.values())
        if todo:
            print(f"converting {len(todo)} recordings…")

        def both(r):
            return convert_recording(r, "+0%") or convert_recording(r, SLOW_RATE)

        with ThreadPoolExecutor(4) as pool:
            for r, err in zip(todo, pool.map(both, todo)):
                if err:
                    bad = rec_name(r, "+0%")
                    for twin in [t for t in newest.values() if rec_name(t, "+0%") == bad]:
                        E.warn(str(twin["path"]), f"unusable recording of {twin['km']} (TTS used instead): {err[:200]}")
                        newest.pop((twin["voice"], twin["key"]))
        REC_FILES.clear()
    REC.update(newest)
    return list(newest.values())


def write_recorded(recs, deck_path):
    """out/recorded.tsv: each usable recording and how many places in deck.json play it."""
    if not recs:
        (OUT / "recorded.tsv").unlink(missing_ok=True)
        return
    refs = Counter()

    def walk(v):
        if isinstance(v, str):
            if v.startswith("rec-"):
                refs[v] += 1
        elif isinstance(v, dict):
            for x in v.values():
                walk(x)
        elif isinstance(v, list):
            for x in v:
                walk(x)

    walk(json.loads(deck_path.read_text()))
    used = {(r["voice"], r["key"]): refs[rec_name(r, "+0%")] if REC_HITS[(r["voice"], r["key"])] else 0 for r in recs}
    lines = ["key\tkm\tvoice\tused_by"] + [f"{r['key']}\t{r['km']}\t{r['voice']}\t{used[(r['voice'], r['key'])]}"
                                          for r in sorted(recs, key=lambda r: (-used[(r["voice"], r["key"])], r["key"]))]
    (OUT / "recorded.tsv").write_text("\n".join(lines) + "\n")
    n = Counter(r["voice"] for r in recs if used[(r["voice"], r["key"])])
    print(f"recorded: {sum(n.values())} clips used (f {n['f']}, m {n['m']}), "
          f"{sum(1 for u in used.values() if not u)} recordings unused (out/recorded.tsv)")
