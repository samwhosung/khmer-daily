#!/usr/bin/env bash
# Print the admin link (decisions/0007): opening it once sets a year-long cookie in that
# browser, and /admin works there without an account.
#
#   deploy/admin-link.sh             for the app on your domain
#   deploy/admin-link.sh --staging   for its staging copy
#   deploy/admin-link.sh --rotate    new token: every browser is signed out (restarts the service)
#
# The first run on a server creates ADMIN_TOKEN in its env file and restarts the service. The
# token lives only there: it's a secret, never in the repo.
set -euo pipefail

staging=false
rotate=false
for arg in "$@"; do
  case "$arg" in
    --staging) staging=true ;;
    --rotate) rotate=true ;;
    -h | --help) sed -n '2,11p' "$0" && exit 0 ;;
    *) echo "admin-link: unknown option $arg (try --help)" >&2 && exit 2 ;;
  esac
done
. "$(dirname "$0")/lib.sh"

token=$(ssh -o ConnectTimeout=10 -o BatchMode=yes "$HOST" "ENV=/etc/$SERVICE.env SERVICE=$SERVICE ROTATE=$rotate bash -s" <<'REMOTE'
set -euo pipefail
test -f "$ENV" || { echo "no $ENV" >&2; exit 1; }
current=$(sed -n 's/^ADMIN_TOKEN=//p' "$ENV" | tail -1)
if [ -z "$current" ] || [ "$ROTATE" = true ]; then
  cp -a "$ENV" "$ENV.bak.$(date +%Y%m%d%H%M%S)"
  current=$(head -c 32 /dev/urandom | base64 | tr '+/' '-_' | tr -d '=\n')
  grep -v '^ADMIN_TOKEN=' "$ENV" >"$ENV.new" || true
  printf 'ADMIN_TOKEN=%s\n' "$current" >>"$ENV.new"
  chmod --reference="$ENV" "$ENV.new" && chown --reference="$ENV" "$ENV.new" && mv "$ENV.new" "$ENV"
  systemctl restart "$SERVICE"
  echo "new ADMIN_TOKEN written to $ENV; $SERVICE restarted" >&2
fi
printf '%s' "$current"
REMOTE
)
echo "https://${ADDRESSES[0]}/api/admin-link/$token"
