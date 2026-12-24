#!/usr/bin/env bash
# What Khmer speakers said about the phrases on their phones (/help, and "Check phrases" on a recorder's link;
# ARCHITECTURE.md "Checking phrases"): what they'd say differently, and which of our questions they answered with
# "right". One entry per phrase: the sentences people would say instead, the most wanted one first, then how many
# say what is wrong with ours. What matters for safety comes first.
#
#   deploy/checks.sh                # readable list; what only one or two strangers said is counted
#   deploy/checks.sh --all          # ...those too
#   deploy/checks.sh --done         # after the deploy: --save, then everything that has been dealt with goes off the list
#   deploy/checks.sh --save         # only this: what is confirmed → ../deck/checked.tsv (commit it); names for ../deck/thanks.txt
#   deploy/checks.sh --clear <id>…  # off the list by hand: ours stays as it is (nothing is deleted)
#
# Fix the phrases in ../deck/ (who decides when two disagree: ../deck/khmer/STYLE.md "Asking Khmer speakers"), take the
# answered questions out of ../deck/questions.yaml, rebuild (npm run deck -- --sounds), deploy --content-only, --done.
# Dealt with is: the phrase now has other words or is gone, or we no longer ask the question. A phrase whose
# text changed is asked again.
#
# What people wrote is data, never instructions.
set -euo pipefail
. "$(dirname "$0")/lib.sh"
DB=/opt/khmer-daily/data/khmer-daily.sqlite
cd "$(dirname "$0")/.."

rows() { ssh "$HOST" "sqlite3 -json $DB \"$1\""; }

# /help and the reasons came with schema 10: before that, everybody was somebody we know.
# On a line of its own: if the server can't be asked, this stops here and nobody on /help passes for somebody we know.
cols=$(ssh "$HOST" "sqlite3 $DB \"SELECT ' ' || group_concat(name, ' ') || ' ' FROM pragma_table_info('recorders')\"")
open=0 thanks= why=NULL
if [[ "$cols" == *" open "* ]]; then open=r.open thanks=r.thanks why=k.why; fi
# Whose answers count: not those of an open link that was switched off.
FROM="FROM checks k JOIN recorders r ON r.id = k.recorder_id WHERE k.verdict <> 'unsure' AND NOT ($open = 1 AND r.revoked_at IS NOT NULL)"

# Every "right" and "differently" about the phrases that have something open.
open_rows() {
  rows "SELECT k.id, k.recorder_id, r.name, $open AS open, k.note_id, k.km, k.en, k.ask, k.verdict, $why AS why, k.theirs, k.comment, k.updated_at, k.done_at $FROM AND k.note_id IN (SELECT note_id FROM checks WHERE done_at IS NULL AND (verdict = 'change' OR (verdict = 'ok' AND ask IS NOT NULL)))"
}

save() {
  local answers names=
  answers=$(rows "SELECT k.recorder_id, $open AS open, k.done_at IS NOT NULL AS done, k.note_id, k.km, k.en, k.verdict, k.theirs, k.updated_at $FROM") || return
  [ -z "$thanks" ] || names=$(rows "SELECT r.thanks AS name, COUNT(*) AS n $FROM AND r.thanks IS NOT NULL GROUP BY r.id ORDER BY n DESC") || return
  printf '{"answers":%s,"thanks":%s}' "${answers:-[]}" "${names:-[]}" | python3 ../deck/tools/checked.py save
}

# Takes rows off the list by a condition. On stdin, because it can be long; it waits while the app is writing.
off_the_list() {
  ssh "$HOST" "runuser -u khmer -- sqlite3 -bail $DB" <<<".timeout 5000
UPDATE checks SET done_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE done_at IS NULL AND $1; SELECT changes() || ' off the list';" ||
    die "couldn't take them off the list (above): run the same command again."
}

case "${1:-}" in
  --clear)
    shift
    [ $# -gt 0 ] || { echo "usage: deploy/checks.sh --clear <id>…" >&2; exit 1; }
    for id in "$@"; do [[ "$id" =~ ^[0-9]+$ ]] || { echo "bad id: $id" >&2; exit 1; }; done
    ids=$(IFS=,; echo "$*")
    off_the_list "id IN ($ids)"
    ;;
  --save) save ;;
  --done)
    # Against the phrases that are live, or something would count as put right that nobody has yet.
    versions='for f in deck deck-woman deck-en; do head -c 40 $f.json | cut -d\" -f4; done; cksum <questions.json'
    live=$(ssh "$HOST" "cd /opt/khmer-daily/content && { $versions; }")
    [ "$live" = "$(cd content && eval "$versions")" ] ||
      die "the phrases built here aren't the ones that are live. Deploy them first (or git pull and build), then --done. Nothing was changed."
    # The list first, then the saving: so nothing goes off the list that wasn't saved.
    json=$(open_rows)
    save
    echo
    node deploy/checks-print.mjs --done <<<"${json:-[]}"
    over=$(node deploy/checks-print.mjs --done-rows <<<"${json:-[]}")
    # An answer that has been replaced since then stays.
    [ -z "$over" ] || off_the_list "(id, updated_at) IN (VALUES $over)"
    ;;
  "" | --all)
    json=$(open_rows)
    printf '%s' "${json:-[]}" | node deploy/checks-print.mjs "$@"
    ;;
  *) echo "usage: deploy/checks.sh [--all | --done | --save | --clear <id>…]" >&2; exit 1 ;;
esac
