#!/usr/bin/env bash
# Build on your computer and ship to your server (which may be too small to build). Run from anywhere:
#
#   deploy/deploy.sh --provision      once: prepare an empty Ubuntu or Debian server (safe to run again)
#   deploy/deploy.sh                  build client + server, upload app + content, restart, check
#   deploy/deploy.sh --content-only   upload content/ only (each course's deck + audio); no restart needed
#   deploy/deploy.sh --rollback       swap back to the app from before the last full deploy, restart
#   deploy/deploy.sh --staging ...    any of these for the staging copy (its own app, data, users)
#
# The server, its domain and the rest come from server.env (docs/self-hosting.md).
#
# A full deploy first snapshots the database (backups/predeploy-*.sqlite.gz; the newest 3 are kept,
# none longer than 14 days). The new app is put together beside the running one and swapped in while
# the server is stopped, about a second (installed apps carry on as if offline). The old one stays as
# app.prev, so --rollback is instant. Content isn't rolled back: card ids only ever grow
# (deck/khmer/ids/shipped.txt), so an older app studies a newer deck fine. It may only show the tile of a game it can't
# open yet (Say English's app from before Christmas 2026 goes back to Today), until it's reloaded. So phrases for
# a new game go out together with the app, not with --content-only before it. Production refuses decks without a
# card that is live now: an old folder can't take away what people are learning.
set -euo pipefail

staging=false
provision=false
content_only=false
rollback=false
for arg in "$@"; do
  case "$arg" in
    --content-only) content_only=true ;;
    --provision) provision=true ;;
    --staging) staging=true ;;
    --rollback) rollback=true ;;
    -h | --help) sed -n '2,19p' "$0" && exit 0 ;;
    *) echo "deploy: unknown option $arg (try --help)" >&2 && exit 2 ;;
  esac
done
. "$(dirname "$0")/lib.sh"

cd "$(dirname "$0")/.."
drop_old_backups backups # what backup.sh put on this computer: it may not have run since
SITE=${ADDRESSES[0]}
step() { printf '\n==> %s\n' "$*"; }
SSH=(ssh -o ConnectTimeout=10 -o BatchMode=yes)
# -t keeps mtimes, so re-runs only send what changed. No -p: macOS openrsync ignores
# --chmod, so permissions are normalised on the server after each upload instead.
upload() { # from, to, then more options for rsync
  local stats
  stats=$(rsync -rlt --delete-after --delay-updates --stats "${@:3}" -e "${SSH[*]}" "$1" "$HOST:$2")
  grep -E '^Number of (regular )?files transferred|^Total transferred file size' <<<"$stats" || true
}

health="for i in \$(seq 30); do curl -fsS -o /dev/null http://127.0.0.1:$PORT/healthz && echo 'healthy on the box' && exit 0; sleep 1; done;
    journalctl -u $SERVICE -n 40 --no-pager; exit 1"

# Renames ($1) on the server while the app is stopped; it starts again even if one fails. Never
# change files under a running server: it keeps the page in memory but reads sw.js from disk, so a
# phone that looks for an update in between stores the OLD page as the new version. It then stays
# on the old app, or goes white when the old scripts are gone (decisions/0003).
swap() {
  "${SSH[@]}" "$HOST" "cd $ROOT || exit 1
    systemctl stop $SERVICE; ($1); moved=\$?
    systemctl start $SERVICE && ($health) && exit \$moved"
}

if $provision; then
  # The scripts run on the server, so they get what they need to know handed over.
  script=deploy/provision.sh
  ! $staging || script=deploy/provision-staging.sh
  "${SSH[@]}" "$HOST" "DOMAIN=$DOMAIN ADDRESSES='${ADDRESSES[*]}' MOVED_FROM='$($staging || echo "$MOVED_FROM")' KEEP_ACTIVE='$KEEP_ACTIVE' bash -s" <$script
  exit
fi

"${SSH[@]}" "$HOST" "test -d $ROOT/app && test -f /etc/$SERVICE.env" ||
  die "can't reach $HOST, or it isn't prepared for $DOMAIN yet (deploy/deploy.sh --provision$($staging && echo ' --staging'))"

if $rollback; then
  step "Roll back $DOMAIN to the previous app"
  "${SSH[@]}" "$HOST" "test -f $ROOT/app.prev/server/index.mjs" || die "no app from before the last deploy to go back to"
  swap "mv app app.rolledback && mv app.prev app && mv app.rolledback app.prev" || die "rollback failed (log above)"
  echo "rolled back; run --rollback again to return to the newer app. The phrases and sounds stay the newer ones"
  exit 0
fi

# Every deck and the drawings, always: rsync --delete would otherwise remove a missing one (and its audio) from the server.
[ ! -L content/audio ] || die "content/audio is a link (this is a git worktree): release from the main checkout"
for name in deck deck-woman deck-en art art-woman art-en; do
  [ -f "content/$name.json" ] || die "content/$name.json is missing: run npm run deck -- --sounds first"
  ! grep -q '"noSound":true' <<<"$(head -c 200 "content/$name.json")" || die "content/$name.json was built without sounds: run npm run deck -- --sounds first"
done
# /help has nothing to ask without it, and the build only says that it left it alone.
[ -f content/questions.json ] || die "content/questions.json is missing: run npm run deck -- --sounds and read what it says about deck/questions.yaml"
# People's progress is keyed on the card ids: production only gets cards that are on the lists of what's live, and
# none of those that are live now may be missing. That comes from the server's disk, so it also works while the app
# is broken; a deck it doesn't have yet is fine, no answer isn't. Staging takes anything.
live=$(mktemp -d)
trap 'rm -rf "$live"' EXIT
if [ "$SERVICE" = khmer-daily ]; then
  for name in deck.json deck-woman.json deck-en.json; do
    "${SSH[@]}" -C "$HOST" "cd $ROOT/content && if [ -f $name ]; then cat $name; fi" >"$live/$name" ||
      die "couldn't fetch the $name that is live, to compare this one with it; nothing was changed on the server"
    [ -s "$live/$name" ] || rm "$live/$name"
  done
  LIVE_DECKS=$live node ../scripts/deck.mjs --release --check || die "nothing was changed on the server (above: what is wrong with these decks)"
  # The lists must outlive this folder: a card nobody listed can be renamed later, and the progress on it is gone.
  # Without git (a downloaded copy) there is nothing to ask.
  [ -z "$(git status --porcelain -- ../deck/khmer/ids/shipped.txt ../deck/khmer/ids/shipped-woman.txt ../deck/english/ids/shipped.txt 2>/dev/null)" ] ||
    die "commit the lists of live cards first: deck/khmer/ids/shipped.txt, deck/khmer/ids/shipped-woman.txt, deck/english/ids/shipped.txt"
  for name in deck deck-woman; do
    ! grep -q '"stagingVoices":true' <<<"$(head -c 200 "content/$name.json")" ||
      die "content/$name.json was built with the staging copy's recordings: run npm run deck -- --sounds, without RECORDED_DIR"
  done
fi

# People's recordings aren't in git (deck/khmer/STYLE.md "Recordings"). So this computer may still have one of somebody
# who took their voice back since: it must not go out again.
recorded=$(cd ../deck && cd "${RECORDED_DIR:-recorded}" 2>/dev/null && pwd) || recorded=''
taken_out=$("${SSH[@]}" "$HOST" "cat $ROOT/data/recordings/taken-out.json 2>/dev/null || true")
for id in $(grep -oE '"[0-9a-f]{12}"' <<<"$taken_out" | tr -d '"'); do
  [ ! -d "$recorded/$id" ] || die "somebody took their voice back: run deploy/recordings.sh, then npm run deck -- --sounds"
done
for file in $(grep -ohE 'rec-[0-9a-f]{12}\.mp3' content/deck.json content/deck-woman.json | sort -u); do
  [ -f "../deck/audio/$file" ] || die "the deck still plays recordings that are no longer here: run npm run deck -- --sounds"
done
# Or it doesn't have them, or no ffmpeg, and built a deck with only computer voices: not over one where people speak.
if [ $SERVICE = khmer-daily ] && ! grep -q '"rec-' content/deck.json &&
  { [ ! -f "$recorded/manifest.json" ] || grep -q '"status": "ok"' "$recorded/manifest.json"; }; then
  ! grep -q '"rec-' "$live/deck.json" 2>/dev/null || die "people's voices are live, but this deck has none: run deploy/recordings.sh, then npm run deck -- --sounds (it needs ffmpeg)"
fi

# rsync takes away what isn't here, so an empty content/audio would leave everybody without a sound.
missing=$({ grep -ohE '(kd|rec)-[0-9a-f]+\.mp3' content/deck.json content/deck-woman.json content/deck-en.json || true; } | sort -u |
  comm -23 - <(ls content/audio | sort) | wc -l | tr -d ' ')
[ "$missing" = 0 ] || die "$missing sounds of these decks are missing in content/audio: run npm run deck -- --sounds"

# The web pages (/khmer, /english), again from exactly these decks: older ones would ask for sounds that are gone.
(cd ../deck && PY=.venv/bin/python && { [ -x $PY ] || PY=python3; } && $PY publish/pages.py) || die "couldn't make the web pages"

# No reason to stop: the app shows such a phrase without a picture.
node -e '
  const read = (file) => JSON.parse(require("fs").readFileSync(`content/${file}.json`, "utf8"))
  const decks = { deck: ["art"], "deck-woman": ["art", "art-woman"], "deck-en": ["art-en"] }
  const missing = new Set()
  for (const [deck, files] of Object.entries(decks)) {
    const drawn = Object.assign({}, ...files.map((f) => read(f).svg))
    for (const n of read(deck).notes) if (!drawn[n.id]) missing.add(n.id)
  }
  const some = [...missing].slice(0, 20).join(" ") + (missing.size > 20 ? " …" : "")
  if (missing.size) console.error(`WARNING: ${missing.size} phrases have no drawing: ${some}`)
' || die "couldn't read the decks or the drawings in content/"

if ! $content_only; then
  # Every address needs its DNS record and its certificate before this app ships. Any answer will do:
  # before the first deploy, or while the app is broken, Caddy says 502.
  for address in "${ADDRESSES[@]}"; do
    curl -sS --max-time 30 -o /dev/null "https://$address/healthz" ||
      die "https://$address doesn't answer: its DNS record must lead to the server, and Caddy may need a minute for the certificate (docs/self-hosting.md)"
  done

  step "Build"
  # What the app can't know by itself (src/web/lib/app.ts).
  sounds=on other_app=on
  $staging || [ "$KHMER_SOUNDS" = on ] || sounds=off
  [ ${#ADDRESSES[@]} = 2 ] || other_app=off
  (cd .. && npm ci --prefer-offline --no-audit --no-fund) # exactly what package-lock.json says
  VITE_SOUNDS=$sounds VITE_OTHER_APP=$other_app npm run build
  npm run build:server

  step "Snapshot the database"
  stamp=$(date -u +%Y%m%d-%H%M%S)
  # The SELECT holds on to this moment: otherwise the copy starts again whenever somebody's answers come in.
  "${SSH[@]}" "$HOST" "set -e; cd $ROOT
    if [ -f data/khmer-daily.sqlite ]; then
      install -d -m 700 -o khmer -g khmer backups
      need=\$((\$(du -cm data/khmer-daily.sqlite* | tail -1 | cut -f1) * 3 / 2 + 200))
      free=\$(df -Pm backups | awk 'NR == 2 { print \$4 }')
      if [ \"\$free\" -lt \"\$need\" ]; then echo \"no room for a copy: it takes \$need MB, \$free are free\" >&2; exit 1; fi
      trap 'rm -f backups/predeploy-$stamp.sqlite backups/predeploy-$stamp.sqlite-*' EXIT # half a copy; the packed one stays
      runuser -u khmer -- sqlite3 data/khmer-daily.sqlite 'BEGIN; SELECT 1 FROM sqlite_master LIMIT 1;' \".backup backups/predeploy-$stamp.sqlite\" >/dev/null
      [ \"\$(sqlite3 backups/predeploy-$stamp.sqlite 'PRAGMA integrity_check')\" = ok ]
      gzip backups/predeploy-$stamp.sqlite
      gzip -t backups/predeploy-$stamp.sqlite.gz
      ls -1t backups/predeploy-*.sqlite* | tail -n +4 | xargs -r rm --
      find backups -maxdepth 1 -name 'predeploy-*.sqlite*' -mtime +13 -delete
      echo \"database saved as backups/predeploy-$stamp.sqlite.gz\"
    fi
    rm -rf app.next && cp -al app app.next" || # hard links: only what changed is uploaded, and rsync never writes into a file
    die "pre-deploy snapshot failed; nothing was changed"
fi

step "Upload content"
# Phones go on with the deck that is live now until they have fetched the new one. So the sounds only the old one
# plays stay on the server until the next deploy. Not people's recordings: one that was taken back is gone at once.
{ grep -ohE 'kd-[0-9a-f]+\.mp3' "$live"/*.json 2>/dev/null || true; } | sort -u |
  while read -r file; do [ -f "content/audio/$file" ] || echo "$file"; done >"$live/old-sounds"
upload content/ "$ROOT/content/" --exclude-from="$live/old-sounds"

if ! $content_only; then
  step "Upload app"
  upload dist/web/ "$ROOT/app.next/web/"
  upload dist/server/ "$ROOT/app.next/server/"
fi

if $content_only; then
  # The server re-reads deck.json when its mtime changes and Caddy serves audio from disk.
  step "Permissions"
  "${SSH[@]}" "$HOST" "chmod -R u=rwX,go=rX $ROOT/app $ROOT/content"
else
  step "Permissions, then swap in the new app"
  "${SSH[@]}" "$HOST" "chmod -R u=rwX,go=rX $ROOT/app.next $ROOT/content && rm -rf $ROOT/app.prev" ||
    die "couldn't get the new app ready; the old one is still running"
  swap "mv app app.prev && mv app.next app" ||
    die "the swap failed or the service did not come up (log above). Back out with: deploy/deploy.sh --rollback$( [ $SERVICE = khmer-daily ] || echo ' --staging')"
  echo "the app before this one is kept as app.prev"
fi

step "Public checks (https://$SITE)"
[ "$(curl -fsS --max-time 20 "https://$SITE/healthz")" = ok ] || die "https://$SITE/healthz failed"
echo "healthz ok"
# The server's ETag is the first 20 hex chars of the file's SHA-1. Every deck and all the drawings.
for file in content/deck.json content/deck-woman.json content/deck-en.json content/art.json content/art-woman.json content/art-en.json; do
  name=$(basename "$file")
  local_etag="\"$(shasum -a 1 "$file" | cut -c1-20)\""
  if [[ $name = art*.json || $name = deck-woman.json ]] && $content_only && ! curl -fsS --max-time 20 -o /dev/null "https://$SITE/content/$name" 2>/dev/null; then
    echo "$name is uploaded, but the app on $SITE is too old to serve it: deploy the app too"
    continue
  fi
  live_etag=$(curl -fsS --max-time 20 -o /dev/null -D - "https://$SITE/content/$name" | tr -d '\r' | awk 'tolower($1) == "etag:" { print $2 }')
  [ "$live_etag" = "$local_etag" ] || die "live $name ETag $live_etag != local $local_etag"
  echo "$name is live (ETag $live_etag)"
done
# The books and tables (decisions/0023): teachers have these addresses.
book=files/say-$([[ $SITE = en.* ]] && echo english || echo khmer)-phrasebook.pdf
if [ ! -f "content/$book" ]; then
  echo "no files to download: this content was built without them"
elif grep -qi '^content-type: application/pdf' <<<"$(curl -fsSI --max-time 20 "https://$SITE/$book")"; then
  echo "https://$SITE/$book is there"
elif $content_only; then
  echo "the files to download are uploaded, but the app on $SITE is too old to serve them: deploy the app too"
else
  die "https://$SITE/$book doesn't answer with the book"
fi
# Say English (decisions/0007): the same server at en. in front.
for address in "${ADDRESSES[@]}"; do
  [[ $address = en.* ]] || continue
  en_manifest=$(curl -fsS --max-time 20 "https://$address/manifest.webmanifest") || die "https://$address isn't answering"
  grep -q '"Say English"' <<<"$en_manifest" || die "$address answers but isn't Say English"
  echo "$address is Say English"
done
step "Deployed to https://$SITE"
