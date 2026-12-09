#!/usr/bin/env bash
set -euo pipefail

# Verify the canonical public URLs on each attempt. The legacy Korean path
# must be percent-encoded in the HTTP request.
base="${PAGES_BASE_URL:-https://ball7847.github.io/poketree/}"
base="${base%/}/"
sha="${EXPECTED_SHA:?EXPECTED_SHA is required}"
paths=("" "game/" "game/index.html" "game/style.css" "game/data.js" "game/game.js" "%EA%B2%8C%EC%9E%84/index.html")
revision_file="$(mktemp)"
trap 'rm -f "$revision_file"' EXIT

fetch_status() {
  curl -L -sS -H 'Cache-Control: no-cache' -o "$2" --max-time 15 -w '%{http_code}' "$1"
}

for i in $(seq 1 12); do
  ok=true
  for p in "${paths[@]}"; do
    url="${base}${p}"
    if ! code="$(fetch_status "$url" /dev/null)"; then code=unavailable; fi
    if [[ "$code" != "200" ]]; then
      echo "Attempt ${i}: ${url} HTTP ${code:-unavailable}"
      ok=false
    fi
  done

  url="${base}deploy-revision.txt"
  : > "$revision_file"
  if ! code="$(fetch_status "$url" "$revision_file")"; then code=unavailable; fi
  if [[ "$code" != "200" ]]; then
    echo "Attempt ${i}: ${url} HTTP ${code:-unavailable}"
    ok=false
  else
    revision="$(tr -d '\r' < "$revision_file")"
    if [[ "$revision" != "$sha" ]]; then
      printf 'Attempt %s: published revision %q != expected %s\n' "$i" "${revision:0:100}" "$sha"
      ok=false
    fi
  fi

  if [[ "$ok" == true ]]; then
    printf 'HTTP 200 %s\n' "${paths[@]/#/$base}" "$url"
    echo "Live Pages URLs and deployed revision verified: ${sha}"
    exit 0
  fi
  if [[ "$i" -lt 12 ]]; then sleep 10; fi
done
echo "Public URL verification failed after 12 attempts" >&2
exit 1
