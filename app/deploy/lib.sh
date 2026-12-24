# What the scripts in this folder know about your server. They source it; it does nothing by itself.
#
# The values come from server.env beside it (server.env.example says what they mean). There is no built-in
# host or domain on purpose: a script never aims at a server you didn't name.
#
# A script that also works on the staging copy sets staging=true before this.
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
die() { echo "$(basename "$0" .sh): $*" >&2 && exit 1; }

[ -f "$here/server.env" ] ||
  die "app/deploy/server.env is missing. Copy server.env.example there and fill it in (docs/self-hosting.md)."
DEPLOY_HOST='' DOMAIN='' COURSES='' MOVED_FROM='' STAGING_DOMAIN='' KEEP_ACTIVE='' KHMER_SOUNDS=''
. "$here/server.env"
[ -n "$DEPLOY_HOST" ] || die "DEPLOY_HOST is empty in app/deploy/server.env"
[ -n "$DOMAIN" ] || die "DOMAIN is empty in app/deploy/server.env"

HOST=$DEPLOY_HOST
ROOT=/opt/khmer-daily
SERVICE=khmer-daily
PORT=8787
if ${staging:-false}; then
  [ -n "$STAGING_DOMAIN" ] || die "there is no staging copy: STAGING_DOMAIN is empty in app/deploy/server.env"
  DOMAIN=$STAGING_DOMAIN ROOT=/opt/khmer-daily-staging SERVICE=khmer-daily-staging PORT=8788
fi
[[ $DOMAIN =~ ^[a-z0-9-]+(\.[a-z0-9-]+)+$ && $DOMAIN != en.* && $DOMAIN != www.* ]] ||
  die "'$DOMAIN' in app/deploy/server.env: write only the name, like khmer.example.com (no https://, en. or www.)"

[[ -z $MOVED_FROM || ($MOVED_FROM =~ ^[a-z0-9-]+(\.[a-z0-9-]+)+$ && $MOVED_FROM != "$DOMAIN" && $MOVED_FROM != en.* && $MOVED_FROM != www.*) ]] ||
  die "MOVED_FROM in app/deploy/server.env is the old address: only the name, and not the same as DOMAIN"

# The addresses: Khmer Daily's, and English Daily's at en. in front (decisions/0007). The first is the main one.
case " ${COURSES:=khmer english} " in
  " khmer english " | " english khmer ") ADDRESSES=("$DOMAIN" "en.$DOMAIN") ;;
  " khmer ") ADDRESSES=("$DOMAIN") ;;
  " english ") ADDRESSES=("en.$DOMAIN") ;;
  *) die "COURSES in app/deploy/server.env must be \"khmer english\", \"khmer\" or \"english\"" ;;
esac

# Copies of the database on this computer: gone after three weeks. The app promises that a deleted account is out of
# every backup within 30 days. Only the .sqlite.gz ones that backup.sh made; .sqlite files are yours to delete.
drop_old_backups() { # folder
  [ ! -d "$1" ] || find "$1" -maxdepth 1 -type f -name 'khmer-daily-*.sqlite.gz' -mtime +20 -delete
}

[[ $KHMER_SOUNDS = on || -z $KHMER_SOUNDS ]] || die "KHMER_SOUNDS in app/deploy/server.env must be on, or empty"
