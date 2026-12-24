"""The builds' tests, all of them: python3 -m unittest, in deck/. npm run check and npm run deck -- --check run them too."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "publish"))  # its programs import each other like this
