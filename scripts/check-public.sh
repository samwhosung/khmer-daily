#!/bin/bash
# Nothing personal in the public tree. Runs on every tracked file, here and in CI.
#   check-public.sh [tree] [file with more patterns, one a line, seen from the tree: words of your own that git ignores]
# 1 = found something, 2 = couldn't look
set -u
cd "${1:-.}" || exit 2
more="${2:-}"; bad=0
[ -z "$more" ] || [ -r "$more" ] || { echo "can't read $more" >&2; exit 2; }
look() { # name, pattern (Perl), files to leave out or an option for git grep
  local out code opt= not=
  case "${3:-}" in -*) opt=$3 ;; *) not=${3:-} ;; esac
  out=$(git grep -nIP $opt -e "$2" -- . ':!*package-lock.json' ':!*check-public.sh' $not); code=$?
  [ $code -le 1 ] || { echo "git grep can't look for this ($1): $2" >&2; exit 2; } # a git without Perl patterns, a typo in one
  [ -z "$out" ] || { echo "== $1"; cut -c1-160 <<<"$out"; bad=1; }
}
look "a path on somebody's computer" '/(Users|home)/[a-z][a-z0-9_-]+/'
look "a private key or a token"      '-----BEGIN [A-Z ]*PRIVATE KEY|\b(ghp|gho|github_pat)_[A-Za-z0-9_]{20,}|\bsk-[A-Za-z0-9_-]{20,}|\bAKIA[0-9A-Z]{16}\b'
look "a login on a server"           '\b[a-z][a-z0-9]*@(?!203\.0\.113\.)\d{1,3}(\.\d{1,3}){3}\b'
look "an address that isn't an example" '[A-Za-z0-9._+-]+@(?!example\.|[a-z0-9.-]*example\.(com|org|net)|\d)[A-Za-z0-9-]+\.(com|net|org|gg|me|io|kh)\b(?!/)' ':!*package.json'
files=$(git -c core.quotePath=false ls-files)
tracked=$(grep -E '(^|/)(private/|recorded(-staging)?/|backups/|CLAUDE\.local\.md$|settings\.local\.json$|never-public\.txt$|server\.env$|\.env$)|\.(sqlite[^/]*|db|pem|key)$' <<<"$files")
[ -z "$tracked" ] || { echo "== files that must not be tracked"; echo "$tracked"; bad=1; }
# The computer voices aren't ours to pass on, and recordings belong to the people who made them.
sounds=$(grep -iE '\.(mp3|m4a|aac|wav|ogg|opus|webm|flac)$' <<<"$files" | grep -v '^app/tests/fixtures/')
[ -z "$sounds" ] || { echo "== sounds don't belong in the repository"; echo "$sounds"; bad=1; }
if [ -n "$more" ]; then
  while IFS= read -r p || [ -n "$p" ]; do
    case "$p" in '' | '#'*) ;; *) look "private: $p" "$p" -i ;; esac # big and small letters alike
  done <"$more"
fi
[ $bad = 0 ] && echo "nothing personal found"
exit $bad
