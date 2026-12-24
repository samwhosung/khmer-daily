#!/usr/bin/env bash
# Pull the native speakers' recordings (record mode) from the server to this computer.
#
#   deploy/recordings.sh             # production → ../deck/recorded/
#   deploy/recordings.sh --staging   # staging    → ../deck/recorded-staging/  (for testing)
#
# People lent us their voice; they didn't publish it. So recordings never go into git (both folders are
# ignored) and are passed on to nobody. They live on the server, in its host's backups if it makes any, and
# here. To keep them somewhere else, make deck/recorded a link to that folder.
#
# Nothing here is lost when the server loses something: files that are gone there stay, and the lists are
# merged (recordings-merge.py). One thing deletes: "Take this voice out" in /admin. Then that person's
# recordings go here too, and the next build is back to the computer voice for them.
#
# Then build the deck (for staging's: RECORDED_DIR=recorded-staging) and deploy --content-only.
# Env: RECORDED_DIR, another folder (a full path) for this one pull.
set -euo pipefail
. "$(dirname "$0")/lib.sh"
SRC=/opt/khmer-daily/data/recordings
DEST="${RECORDED_DIR:-recorded}"
case "${1:-}" in
  "") ;;
  --staging) SRC=/opt/khmer-daily-staging/data/recordings DEST=recorded-staging ;;
  *) echo "usage: deploy/recordings.sh [--staging]" >&2; exit 1 ;;
esac
cd "$(dirname "$0")/../../deck" # a RECORDED_DIR that isn't a full path is in here, as for the build
SSH="ssh -o ConnectTimeout=10 -o BatchMode=yes"

there=$($SSH "$HOST" "if test -f $SRC/manifest.json; then echo yes; else echo no; fi")
if [ "$there" != yes ]; then
  echo "No recordings on the server ($HOST:$SRC). What's in $DEST/ stays as it is."
  exit 0
fi
mkdir -p "$DEST"
# The manifest first, then the audio: every clip it lists was written before it, so it's there
# (a clip replaced in between has moved to <recorder>/old/, which the build also looks in).
tmp="$DEST/.manifest.json.part"
rsync -t -e "$SSH" "$HOST:$SRC/manifest.json" "$tmp"
rsync -rt --ignore-existing --exclude 'manifest.json' --exclude 'taken-out.json' --exclude '*.tmp' -e "$SSH" "$HOST:$SRC/" "$DEST/"
python3 ../app/deploy/recordings-merge.py "$DEST" "$tmp" audio
