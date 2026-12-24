#!/usr/bin/env bash
# Pull a consistent snapshot of the live database to your computer (which needs sqlite3). Safe while the app runs.
#
#   deploy/backup.sh [dest-dir]      (default: app/backups, which git ignores)
#
# Copies older than 21 days are deleted from dest-dir, here and with every release (drop_old_backups in lib.sh): the
# app promises that a deleted account is out of every backup within 30 days. So a copy made with another dest-dir,
# and the .sqlite files from before, are yours to delete in time.
#
# Putting one back: docs/self-hosting.md, "Backups".
set -euo pipefail

. "$(dirname "$0")/lib.sh"
DEST="${1:-$(cd "$(dirname "$0")/.." && pwd)/backups}"
DATA=/opt/khmer-daily/data
stamp=$(date +%Y%m%d-%H%M%S)
remote="$DATA/backup-$stamp.sqlite"
local_file="$DEST/khmer-daily-$stamp.sqlite.gz"
SSH=(ssh -o ConnectTimeout=10 -o BatchMode=yes)

mkdir -p "$DEST"
check=$(mktemp)
trap 'rm -f "$check"; "${SSH[@]}" "$HOST" "rm -f $remote $remote.gz" || true' EXIT
# Runs as the service user so SQLite never leaves root-owned -wal/-shm files behind. The SELECT holds on to this
# moment: otherwise the copy starts again whenever somebody's answers come in.
"${SSH[@]}" "$HOST" "runuser -u khmer -- sqlite3 $DATA/khmer-daily.sqlite 'BEGIN; SELECT 1 FROM sqlite_master LIMIT 1;' \".backup $remote\" >/dev/null && gzip $remote"
scp -q -o ConnectTimeout=10 -o BatchMode=yes "$HOST:$remote.gz" "$local_file"

gunzip -c "$local_file" >"$check"
[ "$(sqlite3 "$check" 'PRAGMA integrity_check')" = ok ] || { echo "backup: integrity check failed" >&2 && exit 1; }
echo "saved $local_file ($(du -h "$local_file" | cut -f1), $(sqlite3 "$check" 'SELECT COUNT(*) FROM events') events)"
drop_old_backups "$DEST"
