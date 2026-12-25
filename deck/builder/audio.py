"""Sound files: their names, making the missing ones, linking them into the app.

    python3 -m builder.audio kd-0123456789ab.mp3    makes one sound of the decks just built (npm start asks for a new phrase's)
"""

import asyncio
import contextlib
import hashlib
import importlib.util
import json
import re
import shutil
import subprocess
import sys

from .base import AUDIO, BRACE_RE, OUT, VOICES, WEB
from .words import khmer_of, roman_of, tokenize, tts_text
from .recordings import FFMPEG, REC_FILES, convert_recording, ffmpeg_ok, rec_name, recording_for


def audio_name(voice, text, rate):
    """The audio file for `text` in `voice` at `rate`: a native speaker's recording when there is
    one (rec-…, see recordings.py), else Edge TTS (kd-…)."""
    rec = recording_for(voice, text)
    if rec:
        return rec_name(rec, rate)
    h = hashlib.sha1(f"{voice}|{rate}|{text}".encode()).hexdigest()[:12]
    return f"kd-{h}.mp3"


def silent(path):
    """The voices answer a few single letters with two seconds of silence. Without ffmpeg nobody can tell."""
    if not ffmpeg_ok():
        return False
    out = subprocess.run([FFMPEG, "-hide_banner", "-nostats", "-f", "mp3", "-i", str(path), "-af", "volumedetect", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    loudest = re.search(r"max_volume: (-?[\d.]+) dB", out)
    return bool(loudest) and float(loudest.group(1)) < -45


async def synth_all(jobs):
    AUDIO.mkdir(exist_ok=True)
    # One job per file: the same text and voice can come from a word, a note and a reply.
    todo = list({j[0]: j for j in jobs if not (AUDIO / j[0]).exists()}.values())
    # Recordings are made by load_recordings; one missing here (audio/ cleaned meanwhile) is remade.
    failed = []
    for j in [j for j in todo if j[0].startswith("rec-")]:
        err = convert_recording(*REC_FILES[j[0]]) if j[0] in REC_FILES else "unknown recording"
        if err:
            failed.append((j[0], j[2], err))
    todo = [j for j in todo if not j[0].startswith("rec-")]
    if not todo:
        return failed
    try:
        import edge_tts  # only here: nothing else needs it
    except ImportError:
        sys.exit(f"{len(todo)} sounds have to be made, and the Python package edge-tts makes them:\n"
                 f"{sys.executable} -m pip install -r deck/requirements-sound.txt\n"
                 "(or build without sounds: npm run deck)")
    print(f"synthesizing {len(todo)} audio files…")
    # When the service is busy it answers "no audio" to most slowed-down clips, whatever we do;
    # asking again right away works sooner or later.
    sem = asyncio.Semaphore(10)
    made, refused = 0, []

    async def one(name, voice, text, rate):
        nonlocal made
        voice, _, pitch = voice.partition("@")  # line_voice
        async with sem:
            if len(refused) >= 10 and not made:
                return  # it won't work for the others either, and each would be tried for minutes
            err = "next to nothing came back"
            for attempt in range(12):
                try:
                    tmp = AUDIO / (name + ".part")
                    await asyncio.wait_for(edge_tts.Communicate(text, voice, rate=rate, pitch=pitch or "+0Hz").save(str(tmp)), 15)
                    if await asyncio.to_thread(silent, tmp):
                        err = "nothing but silence came back"
                    elif tmp.stat().st_size > 1000:
                        tmp.rename(AUDIO / name)
                        made += 1
                        return
                except Exception as e:  # noqa: BLE001 - network flakiness, retry
                    err = e
                await asyncio.sleep(0.5 if "NoAudio" in repr(err) else min(8, 1.5 * (attempt + 1)))
            refused.append((name, text, repr(err)))

    await asyncio.gather(*(one(*j) for j in todo))
    if refused and not made:
        print("Not one sound could be made. If the internet works, the service may turn this version of edge-tts away:\n"
              "put the newest one into deck/requirements-sound.txt, install it and build again.")
    return failed + refused


def make_sounds(jobs, no_sound, course):
    """Every sound of a build that isn't in audio/ yet; stops the build if one can't be made. With `no_sound`
    it only counts them, and writes down what they say, for make_one."""
    if no_sound:
        missing = {j[0]: j[1:] for j in jobs if not (AUDIO / j[0]).exists()}
        OUT.mkdir(exist_ok=True)
        (OUT / f"missing-sounds-{course}.json").write_text(json.dumps(missing, ensure_ascii=False))
        print(f"NOT FOR SHIPPING: {len(missing)} sounds of this deck don't exist yet")
        return
    failed = asyncio.run(synth_all(jobs))
    if failed:
        print(f"{len(failed)} audio files failed:")
        for f in failed[:20]:
            print("  ", f)
        sys.exit(1)


KID_RE = re.compile(r"\b(boy|girl|kids?|student|little cousin|your (son|daughter))\b(?!')", re.I)


ELDER_RE = re.compile(r"\b(grand(ma|pa|mother|father)|mother|father|mom|dad|aunt(ie)?|uncle|old (wo)?man)\b(?!')", re.I)


def line_voice(d, ln):
    """Two voices play everybody. Where several people share one, its pitch moves, so the ear can tell who is
    speaking: up for a child, down for anyone else, and most for the oldest. The voice as it is belongs to the
    learner, or without him to the first who has it."""
    voice = VOICES[ln["spk"]]
    if ln.get("you"):
        return voice
    sharing = [l for l in d["lines"] if l["spk"] == ln["spk"]]
    others = list(dict.fromkeys(str(l["who"]) for l in sharing if not l.get("you")))
    kids = [w for w in others if KID_RE.search(w)]
    taken = any(l.get("you") for l in sharing)
    if not taken and len(others) == 1:
        return voice
    who = str(ln["who"])
    if who in kids and (taken or len(kids) < len(others) or who != kids[0]):
        return voice + "@+45Hz"
    adults = sorted((w for w in others if w not in kids), key=lambda w: bool(ELDER_RE.search(w)))
    if who in kids or (not taken and who == adults[0]):
        return voice
    return voice + ("@-25Hz" if who == adults[0 if taken else 1] else "@-45Hz")


def segments_of(text, lex, snips):
    """Note text with {Khmer} spans -> [{t}, {km, r, audio}] for the web app."""
    segs, last = [], 0
    for m in BRACE_RE.finditer(text):
        if m.start() > last:
            segs.append({"t": text[last:m.start()]})
        toks = tokenize(m.group(1))
        segs.append({"km": khmer_of(toks), "r": roman_of(toks, lex), "audio": snips[tts_text(toks)]})
        last = m.end()
    if last < len(text):
        segs.append({"t": text[last:]})
    return segs


AUDIO_NAME_RE = re.compile(r"^(kd|rec)-[0-9a-f]{12}\.mp3$")


def deck_audio(path):
    """Every audio file a built deck JSON refers to."""
    out = set()

    def walk(v):
        if isinstance(v, str):
            if AUDIO_NAME_RE.match(v):
                out.add(v)
        elif isinstance(v, dict):
            for x in v.values():
                walk(x)
        elif isinstance(v, list):
            for x in v:
                walk(x)

    walk(json.loads(path.read_text()))
    return out


def sync_audio(files):
    """Hardlink `files` from the cache into app/content/audio/ and remove what no course's
    deck (app/content/deck*.json, this one already written) refers to any more. Where the audio
    folder is a link (a git worktree) it belongs to another checkout: nothing is added or removed."""
    adir = WEB / "audio"
    if adir.is_symlink():
        print("app/content/audio is a link to another checkout's folder: left as it is")
        return 0
    adir.mkdir(parents=True, exist_ok=True)
    for f in files:
        dst = adir / f
        if not dst.exists():
            try:
                dst.hardlink_to(AUDIO / f)
            except OSError:
                shutil.copy(AUDIO / f, dst)
    keep = set(files)
    for d in WEB.glob("deck*.json"):
        keep |= deck_audio(d)
    stale = [f for f in adir.iterdir() if f.name not in keep]
    for f in stale:
        f.unlink()
    return len(stale)


def make_one(name):
    """One sound of the decks as they were last built without sounds. Returns what went wrong, or None."""
    job = None
    for path in OUT.glob("missing-sounds-*.json"):
        job = json.loads(path.read_text()).get(name) or job
    if not job:
        return f"No sound: no phrase of the decks built here plays {name}"
    text = f'No sound yet for "{job[1]}"'
    if not importlib.util.find_spec("edge_tts"):
        return (f"{text}: it's made when the change is merged. To hear it now, once: "
                "deck/.venv/bin/python -m pip install -r deck/requirements-sound.txt")
    try:
        with contextlib.redirect_stdout(None):
            failed = asyncio.run(asyncio.wait_for(synth_all([(name, *job)]), 30))
    except asyncio.TimeoutError:
        failed = [(name, job[1], "the service took too long")]
    return f"{text}: {failed[0][2]}" if failed else None


if __name__ == "__main__":
    if wrong := make_one(sys.argv[1]):
        print(wrong)
        sys.exit(1)
