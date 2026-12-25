#!/usr/bin/env bash
# Prepare an Ubuntu or Debian server for the app. Idempotent: safe to re-run. It runs on the server as root;
# deploy/deploy.sh --provision sends it there with DOMAIN, ADDRESSES, MOVED_FROM and KEEP_ACTIVE from server.env.
#
# Installs: 1 GB swapfile, Node 24 (/opt/node), Caddy (official apt repo; restarts after a crash), sqlite3, rsync,
# the `khmer` system user, /opt/khmer-daily/{app,content,data}, /etc/khmer-daily.env,
# khmer-daily.service and a Caddy site for the addresses (+ a redirect from www).
#
# Gets along with whatever else the server does: it only *adds* ufw rules for 80/tcp and 443/tcp, never
# runs apt upgrade, and suspends needrestart so no other service gets restarted. It ends by checking
# that the services named in KEEP_ACTIVE are still running.
set -euo pipefail

: "${DOMAIN:?use deploy/deploy.sh --provision}" "${ADDRESSES:?}" "${MOVED_FROM=}" "${KEEP_ACTIVE=}"
RP_NAME="Say Khmer"
NODE_MAJOR=24
ROOT=/opt/khmer-daily
ENV_FILE=/etc/khmer-daily.env
UNIT=/etc/systemd/system/khmer-daily.service
SITES=/etc/caddy/sites.d
IMPORT_LINE="import $SITES/*.caddy"

export DEBIAN_FRONTEND=noninteractive NEEDRESTART_SUSPEND=1
step() { printf '\n==> %s\n' "$*"; }
# </dev/null: this script itself comes in on stdin, and a package that reads from there would swallow the rest of it.
apt_get() { apt-get -o DPkg::Lock::Timeout=300 -y -q "$@" </dev/null; }

[ "$(id -u)" -eq 0 ] || { echo "provision: run as root" >&2; exit 1; }

step "Swap"
active_swap=$(swapon --show=NAME --noheadings)
if [[ $'\n'"$active_swap"$'\n' == *$'\n/swapfile\n'* ]]; then
  echo "/swapfile already active"
elif [ -n "$active_swap" ]; then
  echo "another swap device is active; leaving it alone"
else
  [ -f /swapfile ] || { fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null; }
  swapon /swapfile
  echo "created and enabled 1 GB /swapfile"
fi
if [ -f /swapfile ] && ! grep -q '^/swapfile ' /etc/fstab; then echo '/swapfile none swap sw 0 0' >>/etc/fstab; fi
echo 'vm.swappiness = 10' >/etc/sysctl.d/90-khmer-daily.conf
sysctl -q -w vm.swappiness=10

step "Base packages"
apt_get update
apt_get install --no-install-recommends ca-certificates curl gnupg openssl rsync sqlite3 xz-utils

step "Node.js $NODE_MAJOR"
if [[ "$(/opt/node/bin/node --version 2>/dev/null || true)" == "v$NODE_MAJOR."* ]]; then
  echo "keeping $(/opt/node/bin/node --version) (to upgrade within $NODE_MAJOR.x: rm /opt/node and re-run)"
else
  case "$(uname -m)" in
    x86_64) arch=x64 ;;
    aarch64) arch=arm64 ;;
    *) echo "provision: unsupported CPU $(uname -m)" >&2; exit 1 ;;
  esac
  base="https://nodejs.org/dist/latest-v$NODE_MAJOR.x"
  tmp=$(mktemp -d)
  curl -fsSL -o "$tmp/SHASUMS256.txt" "$base/SHASUMS256.txt"
  tarball=$(grep -oE "node-v[0-9.]+-linux-$arch\.tar\.xz$" "$tmp/SHASUMS256.txt")
  curl -fsSL -o "$tmp/$tarball" "$base/$tarball"
  (cd "$tmp" && grep " $tarball\$" SHASUMS256.txt | sha256sum -c --quiet -)
  tar -xJf "$tmp/$tarball" -C /opt
  ln -sfn "/opt/${tarball%.tar.xz}" /opt/node
  rm -rf "$tmp"
  echo "installed $(/opt/node/bin/node --version)"
fi
ln -sf /opt/node/bin/node /usr/local/bin/node

step "Caddy"
if ! command -v caddy >/dev/null; then
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key |
    gpg --batch --yes --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt >/etc/apt/sources.list.d/caddy-stable.list
  chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
  apt_get update
  apt_get install caddy
fi
caddy version
# The package's service stays down once it crashes or runs out of memory, and every site here with it.
# This is the override from Caddy's documentation (exit code 1 = a broken config: trying again won't help).
install -d -m 755 /etc/systemd/system/caddy.service.d
cat >/etc/systemd/system/caddy.service.d/restart.conf <<'EOF'
# Managed by Say Khmer's deploy/provision.sh.
[Service]
RestartPreventExitStatus=1
Restart=on-failure
RestartSec=5s
EOF
systemctl daemon-reload

step "User and directories"
id khmer >/dev/null 2>&1 || useradd --system --home-dir "$ROOT" --no-create-home --shell /usr/sbin/nologin khmer
install -d -m 755 -o root -g root "$ROOT" "$ROOT/app" "$ROOT/content"
install -d -m 700 -o khmer -g khmer "$ROOT/data"

step "Environment ($ENV_FILE)"
if [ -f "$ENV_FILE" ]; then
  echo "keeping existing $ENV_FILE"
  grep -qxF "RP_ID=$DOMAIN" "$ENV_FILE" ||
    echo "WARNING: $ENV_FILE has $(grep '^RP_ID=' "$ENV_FILE" || echo 'no RP_ID'), but DOMAIN=$DOMAIN. Edit RP_ID and ORIGIN there." >&2
  max=$(sed -n 's/^MAX_USERS=//p' "$ENV_FILE" | tail -n 1)
  [ "${max:-10000}" -ge 10000 ] ||
    echo "WARNING: $ENV_FILE has MAX_USERS=$max; the default is now 10000. Edit it and run: systemctl restart khmer-daily" >&2
else
  (
    umask 077
    cat >"$ENV_FILE" <<EOF
# Say Khmer server settings, read by khmer-daily.service.
# Passkeys are bound to RP_ID: it must be the domain users open (no scheme or port).
RP_ID=$DOMAIN
ORIGIN=https://$DOMAIN
RP_NAME=$RP_NAME
# Accounts are optional and open. The real limit is the disk (src/server/disk.ts); this is a safety net.
MAX_USERS=10000
# Accounts that can open /admin: comma-separated user ids (sqlite3 data/khmer-daily.sqlite 'SELECT id, name FROM users').
ADMIN_USER_IDS=
NODE_ENV=production
HOST=127.0.0.1
PORT=8787
DATA_DIR=$ROOT/data
CONTENT_DIR=$ROOT/content
WEB_DIR=$ROOT/app/web
EOF
  )
  echo "wrote $ENV_FILE"
fi

step "systemd unit"
cat >"$UNIT.tmp" <<EOF
[Unit]
Description=Say Khmer
After=network-online.target
Wants=network-online.target
# Skipped (not crash-looping) until the first deploy has uploaded the server.
ConditionPathExists=$ROOT/app/server/index.mjs

[Service]
Type=simple
User=khmer
Group=khmer
EnvironmentFile=$ENV_FILE
WorkingDirectory=$ROOT/app
# A heap cap below MemoryMax makes V8 collect garbage before the cgroup OOM-kills it.
ExecStart=/opt/node/bin/node --experimental-sqlite --max-old-space-size=128 $ROOT/app/server/index.mjs
Restart=always
RestartSec=2
MemoryMax=220M
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=$ROOT/data
ProtectHome=true
PrivateTmp=true
PrivateDevices=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictSUIDSGID=true
LockPersonality=true

[Install]
WantedBy=multi-user.target
EOF
if cmp -s "$UNIT.tmp" "$UNIT"; then
  rm "$UNIT.tmp"
  echo "unchanged"
else
  mv "$UNIT.tmp" "$UNIT"
  systemctl daemon-reload
  echo "installed $UNIT"
  if [ -f "$ROOT/app/server/index.mjs" ]; then systemctl restart khmer-daily && echo "restarted khmer-daily"; fi
fi
systemctl enable --quiet khmer-daily

step "Daily backups (khmer-daily-backup.timer)"
install -d -m 700 -o khmer -g khmer "$ROOT/backups"
cat >/usr/local/sbin/khmer-daily-backup <<'EOS'
#!/bin/sh
# Consistent SQLite snapshot (works while the app runs), integrity-checked, gzipped.
# Nothing older than 14 days stays in the backup folders, whatever it is called, deploy.sh's snapshots and the
# staging copy's included: the app promises that a deleted account is out of every backup within 30 days
# (these, plus what the server's host keeps). So keep nothing else in there. Old ones only go after a new
# one is safe, unless the disk is getting full: then the oldest go first, down to three.
set -eu
DATA=/opt/khmer-daily/data
DIR=/opt/khmer-daily/backups
STAGING=/opt/khmer-daily-staging/backups
DB="$DATA/khmer-daily.sqlite"
OUT="$DIR/khmer-daily-$(date +%Y%m%d).sqlite.gz"
TMP="$DIR/daily.part"
[ -f "$DB" ] || { echo "no database yet"; exit 0; }
clean() { rm -f "$TMP" "$TMP-wal" "$TMP-shm" "$TMP.gz"; }
trap clean EXIT
clean
free_mb() { df -Pm "$DIR" | awk 'NR == 2 { print $4 }'; }
# Until so many MB are free, the oldest nightly copies go, but never the newest three.
make_room() {
  find "$DIR" -maxdepth 1 -type f -name 'khmer-daily-*.sqlite*' | sort -r | tail -n +4 | sort | while read -r old; do
    [ "$(free_mb)" -lt "$1" ] || break
    rm -- "$old"
    echo "deleted $old: the disk is getting full"
  done
}
# The copy, its packed one, and something left for the answers that come in meanwhile.
need=$(($(du -cm "$DB"* | tail -1 | cut -f1) * 3 / 2 + 200))
make_room "$need"
if [ "$(free_mb)" -lt "$need" ]; then echo "no room for a copy: it takes $need MB, $(free_mb) are free" >&2; exit 1; fi
# The SELECT holds on to this moment: otherwise the copy starts again whenever somebody's answers come in.
sqlite3 "$DB" 'BEGIN; SELECT 1 FROM sqlite_master LIMIT 1;' ".backup '$TMP'" >/dev/null
check=$(sqlite3 "$TMP" 'PRAGMA integrity_check;')
if [ "$check" != ok ]; then echo "integrity check failed: $check" >&2; exit 1; fi
gzip "$TMP"
gzip -t "$TMP.gz"
mv "$TMP.gz" "$OUT"
find "$DIR" -type f -mtime +13 -delete
[ ! -d "$STAGING" ] || find "$STAGING" -type f -mtime +13 -delete
make_room 1100 # below 1024 /api/health complains, below 500 the app takes no new accounts (src/server/disk.ts)
# What deploy/backup.sh leaves behind when its connection breaks.
find "$DATA" -maxdepth 1 -type f -name 'backup-*.sqlite*' -mtime +1 -delete
echo "backed up to $OUT (integrity ok)"
EOS
chmod 755 /usr/local/sbin/khmer-daily-backup
cat >/etc/systemd/system/khmer-daily-backup.service <<UNITEOF
[Unit]
Description=Say Khmer database backup
ConditionPathExists=$ROOT/data/khmer-daily.sqlite

[Service]
Type=oneshot
User=khmer
Group=khmer
ExecStart=/usr/local/sbin/khmer-daily-backup
# Stuck: ends as a failure, and the next night tries again.
TimeoutStartSec=30min
# It runs when Cambodia wakes up: the app comes first.
Nice=10
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=$ROOT/data $ROOT/backups -$ROOT-staging/backups
ProtectHome=true
PrivateTmp=true
UNITEOF
cat >/etc/systemd/system/khmer-daily-backup.timer <<UNITEOF
[Unit]
Description=Daily Say Khmer database backup

[Timer]
OnCalendar=daily
RandomizedDelaySec=1h
Persistent=true

[Install]
WantedBy=timers.target
UNITEOF
systemctl daemon-reload
systemctl enable --now --quiet khmer-daily-backup.timer
echo "backups: $ROOT/backups (daily, gzipped, 14 days kept)"

step "Caddy site for $ADDRESSES"
install -d -m 755 "$SITES"
www=
[ "${ADDRESSES%% *}" != "$DOMAIN" ] || www="www.$DOMAIN {
	redir https://$DOMAIN{uri} permanent
}
"
# The address from before a move: every page leads to the same one at the new address. A phone that has the app on its Home
# Screen shows it from its own memory and would never ask: this sw.js takes the place of the app's, clears itself away and
# loads the page anew. What such a phone holds stays there. 302, so that there's a way back.
moved=
if [ -n "$MOVED_FROM" ]; then
  install -d -m 755 "$ROOT/moved"
  cat >"$ROOT/moved/sw.js" <<'EOJS'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) =>
  e.waitUntil(
    self.registration
      .unregister()
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then((pages) => Promise.all(pages.map((page) => page.navigate(page.url)))),
  ),
)
EOJS
  for from in "$MOVED_FROM" "www.$MOVED_FROM" "en.$MOVED_FROM"; do
    to=$DOMAIN
    [[ $from != en.* ]] || to=en.$DOMAIN
    [[ " $ADDRESSES " == *" $to "* ]] || to=${ADDRESSES%% *}
    moved+="$from {
	handle /sw.js {
		root * $ROOT/moved
		header Cache-Control no-cache
		file_server
	}
	handle {
		redir https://$to{uri}
	}
}
"
  done
fi
site="$SITES/khmer-daily.caddy"
cat >"$site.tmp" <<EOF
# Say Khmer, and Say English at en. (decisions/0007). Managed by deploy/provision.sh: re-running it overwrites this file.
$www
$moved
${ADDRESSES// /, } {
	encode zstd gzip

	# Deferred so these replace (rather than duplicate) the app's own headers.
	header {
		defer
		Strict-Transport-Security "max-age=31536000"
		X-Content-Type-Options nosniff
		Referrer-Policy same-origin
		-Server
	}

	# Big, content-hashed files come straight from disk; Node handles everything else.
	handle_path /content/audio/* {
		root * $ROOT/content/audio
		# Only for what is there: a phone would remember for a year that it isn't.
		@there file
		header @there Cache-Control "public, max-age=31536000, immutable"
		file_server
	}
	handle_path /assets/* {
		root * $ROOT/app/web/assets
		@there file
		header @there Cache-Control "public, max-age=31536000, immutable"
		# Packed by the build (packedCode in app/vite.config.ts): packing it for every new phone is too much for a small server.
		file_server {
			precompressed br gzip
		}
	}
	handle {
		# While a deploy restarts Node, requests wait for it: no blank page.
		reverse_proxy 127.0.0.1:8787 {
			lb_try_duration 15s
		}
	}
	# The app is down. Without an answer of its own, Caddy writes who asked for what into the server's log.
	handle_errors 502 503 504 {
		header Content-Type "text/plain; charset=utf-8"
		respond "Back in a minute. Please try again.
សូមសាកម្តងទៀតបន្តិចទៀត។"
	}
}
EOF
caddyfile=/etc/caddy/Caddyfile
# Somebody closes the page in the middle of a download, and Caddy notes it, with their address. The About page says
# there's no list of visitors, so those parts are left out. It has to be the first thing in the file and counts for every site.
NO_VISITORS='{
	log {
		format filter {
			request>remote_ip delete
			request>remote_port delete
			request>client_ip delete
			request>uri delete
			request>headers delete
		}
	}
}'
stock_md5=$(dpkg-query -W -f='${Conffiles}\n' caddy 2>/dev/null | awk -v f="$caddyfile" '$1 == f { print $2 }')
if [ -n "$stock_md5" ] && [ "$(md5sum <"$caddyfile" | cut -d' ' -f1)" = "$stock_md5" ]; then
  # Untouched package default (just a :80 welcome page): keep a copy, replace with the import.
  cp "$caddyfile" "$caddyfile.dist"
  printf '# Sites live in %s/ (see %s.dist for the package default).\n%s\n\n%s\n' "$SITES" "$caddyfile" "$NO_VISITORS" "$IMPORT_LINE" >"$caddyfile"
  echo "replaced the stock Caddyfile (saved as $caddyfile.dist)"
elif ! grep -qxF "$IMPORT_LINE" "$caddyfile"; then
  cp -a "$caddyfile" "$caddyfile.bak.$(date +%Y%m%d%H%M%S)"
  printf '\n%s\n' "$IMPORT_LINE" >>"$caddyfile"
  echo "appended the import to your existing Caddyfile (backup saved next to it)"
fi
if ! grep -q 'request>remote_ip delete' "$caddyfile"; then
  echo "Your $caddyfile may be shared with other sites, so this is up to you: when a visitor leaves in the middle of a"
  echo "download, Caddy writes their internet address into the server's log. To stop that, for all of them, begin the file with:"
  printf '%s\n' "$NO_VISITORS"
fi
# The old addresses stay on disk until the new ones are known to work: with a broken file Caddy wouldn't
# start again, and every site on this server would be gone with it.
rm -f "$site.bak"
[ ! -f "$site" ] || cp -a "$site" "$site.bak"
mv "$site.tmp" "$site"
if ! caddy validate --config "$caddyfile" --adapter caddyfile >/dev/null; then
  if [ -f "$site.bak" ]; then mv "$site.bak" "$site"; else rm -f "$site"; fi
  echo "provision: Caddy doesn't accept the addresses (above: why), so they are as they were. Look at DOMAIN and COURSES in server.env." >&2
  exit 1
fi
systemctl enable --quiet caddy
if systemctl is-active --quiet caddy; then systemctl reload caddy; else systemctl start caddy; fi
echo "caddy reloaded"

step "Firewall"
if command -v ufw >/dev/null; then
  ufw allow 80/tcp comment 'khmer-daily http'
  ufw allow 443/tcp comment 'khmer-daily https'
else
  echo "no ufw here (Debian comes without it): nothing to open. If another firewall is on, let 80/tcp and 443/tcp in."
fi

for unit in $KEEP_ACTIVE; do
  systemctl is-active --quiet "$unit" || { echo "provision: $unit is NOT running any more. Look at: systemctl status $unit" >&2; exit 1; }
  echo "$unit is still running"
done

step "Done"
echo "Next: deploy/deploy.sh (the DNS records for $ADDRESSES must lead here, or there's no HTTPS certificate)."
