"""A person's recording takes the computer voice's place, and gives it back."""

import importlib.util
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from builder.audio import audio_name
from builder.base import SLOW_RATE, VOICES, Errors
from builder.recordings import load_recordings

spec = importlib.util.spec_from_file_location("merge", Path(__file__).resolve().parents[2] / "app" / "deploy" / "recordings-merge.py")
merge = importlib.util.module_from_spec(spec)
with mock.patch.object(sys, "dont_write_bytecode", True):
    spec.loader.exec_module(merge)

KM, WHO = "បាទ", "0123456789ab"
AUDIO = b"\x1a\x45\xdf\xa3" + bytes(3000)
FILE = f"{WHO}/a.webm"


class Recordings(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name) / "recorded"
        (self.folder / WHO).mkdir(parents=True)
        (self.folder / FILE).write_bytes(AUDIO)
        self.made = Path(tmp.name) / "audio"
        self.made.mkdir()
        env = mock.patch.dict(os.environ, {"RECORDED_DIR": str(self.folder)})
        env.start()
        self.addCleanup(env.stop)
        self.addCleanup(load_recordings, Errors(), False)  # forget them again: runs before the others
        self.pull({})

    def pull(self, taken_out):
        """What deploy/recordings.sh does once the files are here."""
        clip = {"recorderId": WHO, "voice": "f", "key": KM, "km": KM, "file": FILE, "mime": "audio/webm", "ms": 900, "status": "ok", "updatedAt": 1}
        server = {"generatedAt": 0, "takenOut": taken_out, "recorders": [{"id": WHO, "name": "Srey", "voice": "f"}], "clips": [] if taken_out else [clip]}
        part = self.folder / ".part"
        part.write_text(json.dumps(server))
        with mock.patch("builtins.print"):
            merge.main(self.folder, part, self.made)

    def names(self):
        E = Errors()
        load_recordings(E, convert=False)
        self.assertEqual(E.errors, [])
        return [audio_name(VOICES["f"], KM, rate) for rate in ("+0%", SLOW_RATE)]

    def test_used_and_named_as_recordings_merge_expects(self):
        self.assertEqual(self.names(), merge.built_names(AUDIO))

    def test_a_voice_taken_out_is_the_computer_voice_again(self):
        mp3s = [self.made / name for name in self.names()]
        for f in mp3s:
            f.write_bytes(b"mp3")
        self.pull({WHO: 5})
        self.assertFalse((self.folder / WHO).exists())
        self.assertFalse(any(f.exists() for f in mp3s))
        for name in self.names():
            self.assertRegex(name, r"^kd-[0-9a-f]{12}\.mp3$")


if __name__ == "__main__":
    unittest.main()
