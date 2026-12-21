#!/bin/bash
# Senses — reads /proc, /sys, df every INTERVAL seconds.
# Decides Simba's current mood and writes it to web/data/state.json
# so the web face can read it. Also appends one line per sample
# to web/data/history.csv for the brain.
set -u
BASE=$(cd "$(dirname "$0")/.." && pwd)
. "$BASE/config/thresholds.env"
D="$BASE/web/data"
mkdir -p "$D"

prev_total=0; prev_idle=0
sleep_start=0

read_cpu() {
  read _ user nice system idle iowait irq softirq steal _ _ < /proc/stat
  local total=$((user+nice+system+idle+iowait+irq+softirq+steal))
  local dt=$((total-prev_total)) di=$((idle-prev_idle))
  if [ $dt -gt 0 ]; then cpu_pct=$(( (dt-di)*100/dt )); else cpu_pct=0; fi
  prev_total=$total; prev_idle=$idle
}

# first read so the next diff is meaningful
read_cpu
sleep 1

while true; do
  ts=$(date +%s)
  read_cpu
  read -r load1 _ _ _ < /proc/loadavg

  mem_total=$(awk '/MemTotal/{print $2}' /proc/meminfo)
  mem_avail=$(awk '/MemAvailable/{print $2}' /proc/meminfo)
  mem_pct=$(( (mem_total-mem_avail)*100/mem_total ))

  used_pct=$(df --output=pcent "$DISK_PATH" | tail -1 | tr -dc '0-9')
  disk_free=$((100-used_pct))

  temp="NA"
  for z in /sys/class/thermal/thermal_zone*/temp; do
    [ -r "$z" ] || continue
    t=$(cat "$z" 2>/dev/null); [ -n "$t" ] || continue
    temp=$(awk -v t=$t 'BEGIN{printf "%.1f",t/1000}'); break
  done
  # test switch: write a number into config/fake_temp to force a reading
  [ -r "$BASE/config/fake_temp" ] && temp=$(awk 'NR==1{printf "%.1f",$1}' "$BASE/config/fake_temp")

  zombies=$(awk '{if($3=="Z") c++} END{print c+0}' /proc/[0-9]*/stat 2>/dev/null)
  conns=$(wc -l < /proc/net/tcp 2>/dev/null); conns=$((conns-1)); [ "$conns" -lt 0 ] && conns=0

  # Mood decision — high priority first.
  mood="happy"; reason=""
  if [ -f "$D/guard.flag" ]; then
    mood="scared"; reason=$(cat "$D/guard.flag")
  elif [ "$temp" != "NA" ] && awk -v t=$temp -v L=$FEVER_TEMP 'BEGIN{exit !(t>=L)}'; then
    mood="feverish"; reason="temperature ${temp}C"
  elif [ "$zombies" -gt "$ZOMBIE_MAX" ]; then
    mood="feverish"; reason="$zombies zombie processes"
  elif [ "$disk_free" -lt "$HUNGRY_DISK" ]; then
    mood="hungry"; reason="only ${disk_free}% disk free"
  elif [ "$cpu_pct" -gt "$TIRED_CPU" ]; then
    mood="tired"; reason="cpu ${cpu_pct}%"
  elif awk -v l=$load1 -v L=$TIRED_LOAD 'BEGIN{exit !(l>=L)}'; then
    mood="tired"; reason="load $load1"
  elif [ -f "$D/prediction.env" ] && [ $(( ts - $(stat -c %Y "$D/prediction.env") )) -lt $PRED_FRESH ]; then
    . "$D/prediction.env"
    [ "${PRED_TROUBLE:-no}" = "yes" ] && mood="worried" && reason="${PRED_REASON:-predicted trouble}"
  fi

  # Sleeping overrides happy only, after SLEEP_SECS of quiet
  if [ "$mood" = "happy" ] && [ "$cpu_pct" -lt "$SLEEP_CPU" ]; then
    [ $sleep_start -eq 0 ] && sleep_start=$ts
    [ $((ts-sleep_start)) -ge $SLEEP_SECS ] && mood="sleeping" && reason="idle for a while"
  else
    sleep_start=0
  fi

  echo "$ts|$cpu_pct|$load1|$mem_pct|$disk_free|$temp|$zombies|$conns|$mood" >> "$D/history.csv"
  tail -n 2000 "$D/history.csv" > "$D/history.csv.tmp" && mv "$D/history.csv.tmp" "$D/history.csv"

  cat > "$D/state.json.tmp" <<EOF
{
  "ts": $ts,
  "pet": "$PET_NAME",
  "mood": "$mood",
  "reason": "$reason",
  "cpu": $cpu_pct,
  "load1": $load1,
  "mem": $mem_pct,
  "disk_free": $disk_free,
  "temp": "$temp",
  "zombies": $zombies,
  "conns": $conns
}
EOF
  mv "$D/state.json.tmp" "$D/state.json"

  sleep "$INTERVAL"
done
