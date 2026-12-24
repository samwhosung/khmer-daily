"""The second half of deploy/recordings.sh: python3 recordings-merge.py <folder> <the server's manifest> <the build's audio folder>

Merges the server's list into ours, never replaces it: the server writes its list from its database, so
one that was put back or made anew would otherwise make clips we already have vanish from the build. Per
person and text the newest entry wins; an older one with another file goes into "history". A dated copy of
the list before is kept in manifests/. Beside each clip is a <file>.json that says what it is.

Whoever took their voice back ("takenOut") stays out, whatever a server says later: their folder goes, and
the MP3s the build made of it.
"""

import hashlib
import json
import os
import re
import shutil
import sys
import time
from collections import Counter
from pathlib import Path

RATES = ("+0%", "-35%")  # normal and slow, as in deck/builder/base.py (tests/test_recordings.py compares)


def built_names(data):
    """What the build calls the MP3s it makes of a recording (rec_name)."""
    return ["rec-" + hashlib.sha1(data + rate.encode()).hexdigest()[:12] + ".mp3" for rate in RATES]


def merge(old, new):
    out = {**new.get("takenOut", {}), **old.get("takenOut", {})}
    rkey = lambda c: (c["recorderId"], c["key"])  # noqa: E731
    recorders = {r["id"]: r for r in [*old.get("recorders", []), *new.get("recorders", [])]}
    clips = {rkey(c): c for c in old.get("clips", [])}
    history = {(*rkey(c), c.get("file"), c.get("updatedAt")): c for c in old.get("history", [])}

    def retire(c):
        if c.get("file"):
            history[(*rkey(c), c["file"], c.get("updatedAt"))] = c

    for c in new.get("clips", []):
        have = clips.get(rkey(c))
        if have is None or c.get("updatedAt", 0) >= have.get("updatedAt", 0):
            if have is not None and have.get("file") != c.get("file"):
                retire(have)
            clips[rkey(c)] = c
        elif have.get("file") != c.get("file"):
            retire(c)

    def without_voice(c):
        """Of somebody who is out, only why they skipped a phrase is left."""
        if c["recorderId"] not in out:
            return c
        return {**c, "file": None, "mime": None, "ms": None} if c["status"] == "skipped" else None

    order = lambda c: (c["recorderId"], c.get("updatedAt", 0))  # noqa: E731
    return {
        "generatedAt": new.get("generatedAt"),
        "mergedAt": int(time.time() * 1000),
        "takenOut": out,
        "recorders": list(recorders.values()),
        "clips": sorted(filter(None, map(without_voice, clips.values())), key=order),
        "history": sorted((c for c in history.values() if c["recorderId"] not in out), key=order),
    }


def drop_voice(folder, recorder_id, audio):
    """True if there was something to delete."""
    if not re.fullmatch(r"[0-9a-f]{12}", recorder_id):
        sys.exit(f"not a recorder's id: {recorder_id!r}")
    own = folder / recorder_id
    if not own.is_dir():
        return False
    for f in own.rglob("*"):
        if f.is_file() and f.suffix != ".json":
            for name in built_names(f.read_bytes()):
                (audio / name).unlink(missing_ok=True)
    shutil.rmtree(own)
    return True


def main(folder, new_path, audio):
    current = folder / "manifest.json"
    new = json.loads(new_path.read_text())
    old = json.loads(current.read_text()) if current.exists() else {}
    merged = merge(old, new)
    if current.exists():
        (folder / "manifests").mkdir(exist_ok=True)
        shutil.copy2(current, folder / "manifests" / time.strftime("manifest-%Y%m%d-%H%M%S.json"))
    part = folder / "manifest.json.part"
    part.write_text(json.dumps(merged, ensure_ascii=False, indent=1))
    os.replace(part, current)
    new_path.unlink()

    out, names = merged["takenOut"], {r["id"]: r["name"] for r in merged["recorders"]}
    for rid in out:
        if drop_voice(folder, rid, audio):
            print(f"{names.get(rid, rid)} took their voice back: their recordings are deleted here too. Build and deploy, and they're out of the app.")
    back = sorted({c["recorderId"] for c in new.get("clips", []) if c.get("file") and c["recorderId"] in out})
    for rid in back:
        print(f"WARNING: the server has recordings of {names.get(rid, rid)} again, who took their voice back (an old copy was put back?). "
              'Press "Take this voice out" in /admin once more.')

    listed = lambda m: {(c["recorderId"], c["key"]) for c in m.get("clips", []) if c["recorderId"] not in out}  # noqa: E731
    if lost := listed(old) - listed(new):
        print(f"WARNING: the server's list lacks {len(lost)} clips we already had (an old database was put back?); they stay here")
    report(folder, merged)


def report(folder, m):
    here = lambda c: (folder / c["file"]).exists() or (folder / c["recorderId"] / "old" / Path(c["file"]).name).exists()  # noqa: E731
    by = Counter((c["recorderId"], c["status"]) for c in m["clips"])
    print(f"recordings in {folder} (the server's list of {time.strftime('%Y-%m-%d %H:%M', time.localtime((m['generatedAt'] or 0) / 1000))}):")
    for r in m["recorders"]:
        rid = r["id"]
        end = "  (voice taken out)" if rid in m["takenOut"] else "  (revoked)" if r.get("revoked") else ""
        print(f"  {r['name']:<20} voice {r['voice']}  {by[rid, 'ok']:>5} ok  {by[rid, 'skipped']:>4} skipped  {by[rid, 'rejected']:>4} rejected{end}")
    voice = {r["id"]: r["voice"] for r in m["recorders"]}
    ok = Counter(c.get("voice") or voice.get(c["recorderId"]) for c in m["clips"] if c["status"] == "ok")
    print(f"  total ok: {ok['f']} female, {ok['m']} male")
    if missing := [c for c in m["clips"] if c.get("file") and not here(c)]:
        print(f"  WARNING: {len(missing)} clips are listed but their files aren't here; run it again")
    known = {c["file"] for c in [*m["clips"], *m["history"]] if c.get("file")}
    unlisted = [f for f in folder.glob("*/*.json") if f.parent.name != "manifests" and f"{f.parent.name}/{f.stem}" not in known]
    if unlisted:
        print(f"  WARNING: {len(unlisted)} recordings are in no list, so the build doesn't use them (somebody is recording right now, or the server's database was made anew?). The .json beside each says what it is.")


if __name__ == "__main__":
    main(*map(Path, sys.argv[1:4]))
