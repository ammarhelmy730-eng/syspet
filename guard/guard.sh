#!/bin/bash
# Guard dog — four security checks every EVERY seconds:
#   1. new failed sign-ins (auth.log, if available)
#   2. a port that was not listening before
#   3. an unknown program using lots of CPU
#   4. a file changed inside guard/watched/
# A hit writes guard.flag, which makes the collector report "scared".
set -u
BASE=$(cd "$(dirname "$0")/.." && pwd)
. "$BASE/config/thresholds.env"
D="$BASE/web/data"
G="$BASE/guard"
AUTH=${AUTH:-/var/log/auth.log}
PROC_CPU=${PROC_CPU:-50}
EVERY=${EVERY:-10}
WATCH="$G/watched"
mkdir -p "$D" "$WATCH"
# allowlist = one process name per line
ALLOW=$(tr '\n' '|' < "$BASE/config/allowed_procs.txt" | sed 's/|$//')

event() {
  local ts=$(date +%s)
  echo "$ts|$1|$2" >> "$D/guard_events.log"
  echo "$1: $2" > "$D/guard.flag"
  touch -d "@$((ts+SCARED_SECS))" "$D/guard.flag.expire"
  printf '{"ts": %d, "type": "%s", "detail": "%s"}\n' "$ts" "$1" "$2" > "$D/guard_last.json"
}

# Baselines
fails_prev=-1
[ -s "$D/hashes.base" ] || find "$WATCH" -type f -exec sha256sum {} + 2>/dev/null | sort > "$D/hashes.base"
ss -ltn 2>/dev/null | awk 'NR>1{split($4,a,":"); print a[length(a)]}' | sort -u > "$D/ports.base"

while true; do
  # 1. failed logins
  if [ -r "$AUTH" ]; then
    f=$(grep -c "Failed password" "$AUTH" 2>/dev/null || echo 0)
    if [ "$fails_prev" -ge 0 ] && [ "$f" -gt "$fails_prev" ]; then
      event failed_login "$((f-fails_prev)) new failed password attempts"
    fi
    fails_prev=$f
  fi

  # 2. new listening ports
  ss -ltn 2>/dev/null | awk 'NR>1{split($4,a,":"); print a[length(a)]}' | sort -u > "$D/ports.now"
  while read -r p; do
    [ -n "$p" ] && event new_port "port $p started listening"
  done < <(comm -13 "$D/ports.base" "$D/ports.now")
  cp "$D/ports.now" "$D/ports.base"

  # 3. unknown high-CPU process
  while read -r pid user pcpu comm; do
    [ -z "${pid:-}" ] && continue
    if ! echo "$comm" | grep -qxE "$ALLOW"; then
      cpu_int=${pcpu%.*}
      if [ "${cpu_int:-0}" -ge "$PROC_CPU" ]; then
        event unknown_cpu_hog "$comm (pid $pid) uses ${pcpu}% cpu"
      fi
    fi
  done < <(ps -eo pid=,user=,pcpu=,comm= --sort=-pcpu | head -n 5)

  # 4. changed files
  if [ -s "$D/hashes.base" ]; then
    find "$WATCH" -type f -exec sha256sum {} + 2>/dev/null | sort > "$D/hashes.now"
    if ! diff -q "$D/hashes.base" "$D/hashes.now" >/dev/null 2>&1; then
      changed=$(diff "$D/hashes.base" "$D/hashes.now" | awk '/^[<>]/{print $NF; exit}')
      event file_changed "$changed"
      cp "$D/hashes.now" "$D/hashes.base"
    fi
  fi

  # expire the scared flag
  if [ -f "$D/guard.flag.expire" ] && [ "$(date +%s)" -gt "$(stat -c %Y "$D/guard.flag.expire")" ]; then
    rm -f "$D/guard.flag" "$D/guard.flag.expire"
  fi

  sleep "$EVERY"
done
