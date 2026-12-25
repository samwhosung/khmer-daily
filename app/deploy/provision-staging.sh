#!/usr/bin/env bash
# Add a staging copy of the app next to production on the same server. Idempotent. It runs on the server as
# root; deploy/deploy.sh --provision --staging sends it there with DOMAIN (the staging one), ADDRESSES and
# KEEP_ACTIVE from server.env.
#
# Staging has its own app, content, database, users and passkeys (RP_ID is the staging domain), on port 8788
# as khmer-daily-staging.service. It only ADDS files (/opt/khmer-daily-staging, /etc/khmer-daily-staging.env,
# the staging unit and its Caddy site); production's files, unit and data are never touched. Needs
# deploy/provision.sh to have run first (Node, Caddy, the khmer user).
set -euo pipefail

: "${DOMAIN:?use deploy/deploy.sh --provision --staging}" "${ADDRESSES:?}" "${KEEP_ACTIVE=}"
ROOT=/opt/khmer-daily-staging
SERVICE=khmer-daily-staging
PORT=8788
ENV_FILE=/etc/$SERVICE.env
UNIT=/etc/systemd/system/$SERVICE.service
SITE=/etc/caddy/sites.d/$SERVICE.caddy

NO_BACKUP='# There is no nightly backup here, so /api/health and /admin do not miss one.
NIGHTLY_BACKUP=off'

step() { printf '\n==> %s\n' "$*"; }
[ "$(id -u)" -eq 0 ] || { echo "provision-staging: run as root" >&2; exit 1; }
command -v caddy >/dev/null && [ -x /opt/node/bin/node ] && id khmer >/dev/null 2>&1 ||
  { echo "provision-staging: run deploy/deploy.sh --provision first" >&2; exit 1; }

step "Directories"
install -d -m 755 -o root -g root "$ROOT" "$ROOT/app" "$ROOT/content"
install -d -m 700 -o khmer -g khmer "$ROOT/data" "$ROOT/backups"

step "Environment ($ENV_FILE)"
new_setting=false
if [ -f "$ENV_FILE" ]; then
  echo "keeping existing $ENV_FILE"
  if ! grep -q '^NIGHTLY_BACKUP=' "$ENV_FILE"; then
    printf '\n%s\n' "$NO_BACKUP" >>"$ENV_FILE" # the empty line first: the file may not end with one
    new_setting=true
    echo "added NIGHTLY_BACKUP=off"
  fi
else
  (
    umask 077
    cat >"$ENV_FILE" <<EOF
# Say Khmer STAGING. Separate users and passkeys from production (RP_ID differs).
RP_ID=$DOMAIN
ORIGIN=https://$DOMAIN
RP_NAME=Say Khmer (staging)
MAX_USERS=10
# Staging accounts are separate: make one on ${ADDRESSES%% *}, then put its id here.
ADMIN_USER_IDS=
NODE_ENV=production
HOST=127.0.0.1
PORT=$PORT
DATA_DIR=$ROOT/data
CONTENT_DIR=$ROOT/content
WEB_DIR=$ROOT/app/web
$NO_BACKUP
EOF
  )
  echo "wrote $ENV_FILE"
fi

step "systemd unit"
cat >"$UNIT.tmp" <<EOF
[Unit]
Description=Say Khmer (staging)
After=network-online.target
Wants=network-online.target
ConditionPathExists=$ROOT/app/server/index.mjs

[Service]
Type=simple
User=khmer
Group=khmer
EnvironmentFile=$ENV_FILE
WorkingDirectory=$ROOT/app
ExecStart=/opt/node/bin/node --experimental-sqlite --max-old-space-size=96 $ROOT/app/server/index.mjs
Restart=always
RestartSec=2
# Smaller than production's 220M: staging must never starve the live app on a small server.
MemoryMax=160M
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
  rm "$UNIT.tmp" && echo "unchanged"
  if $new_setting && [ -f "$ROOT/app/server/index.mjs" ]; then systemctl restart "$SERVICE"; fi
else
  mv "$UNIT.tmp" "$UNIT" && systemctl daemon-reload && echo "installed $UNIT"
  if [ -f "$ROOT/app/server/index.mjs" ]; then systemctl restart "$SERVICE"; fi
fi
systemctl enable --quiet "$SERVICE"

step "Caddy site for $ADDRESSES"
cat >"$SITE.tmp" <<EOF
# Say Khmer STAGING, and Say English at en. (decisions/0007). Managed by deploy/provision-staging.sh.
${ADDRESSES// /, } {
	encode zstd gzip
	header {
		defer
		X-Robots-Tag "noindex, nofollow"
		X-Content-Type-Options nosniff
		Referrer-Policy same-origin
		-Server
	}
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
		reverse_proxy 127.0.0.1:$PORT {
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
if cmp -s "$SITE.tmp" "$SITE"; then
  rm "$SITE.tmp" && echo "unchanged"
else
  [ -f "$SITE" ] && cp -a "$SITE" "$SITE.bak"
  mv "$SITE.tmp" "$SITE"
  if caddy validate --config /etc/caddy/Caddyfile >/dev/null 2>&1; then
    systemctl reload caddy && echo "installed $SITE and reloaded Caddy"
  else
    caddy validate --config /etc/caddy/Caddyfile || true
    if [ -f "$SITE.bak" ]; then mv "$SITE.bak" "$SITE"; else rm -f "$SITE"; fi
    echo "provision-staging: Caddy config invalid; staging site removed, production untouched" >&2
    exit 1
  fi
fi

step "Checks"
systemctl is-active --quiet caddy && echo "caddy active"
systemctl is-active --quiet khmer-daily && echo "production khmer-daily active"
for unit in $KEEP_ACTIVE; do
  systemctl is-active --quiet "$unit" || { echo "provision-staging: $unit is NOT running any more. Look at: systemctl status $unit" >&2; exit 1; }
  echo "$unit is still running"
done
echo "staging ready; deploy with: deploy/deploy.sh --staging"
