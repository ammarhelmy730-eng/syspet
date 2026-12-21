#!/bin/bash
# Brain — reads the last 120 rows of history.csv, fits a straight
# line to cpu and to free-disk, and asks: in HORIZON_MIN minutes,
# will the line cross a worry threshold? If yes, write "trouble".
set -u
BASE=$(cd "$(dirname "$0")/.." && pwd)
. "$BASE/config/thresholds.env"
D="$BASE/web/data"
mkdir -p "$D"

while true; do
  if [ -r "$D/history.csv" ]; then
    rows=$(tail -n 120 "$D/history.csv")
    n=$(echo "$rows" | wc -l)
    if [ "$n" -ge 24 ]; then
      out=$(echo "$rows" | awk -F'|' -v H=$HORIZON_MIN -v CPU=$TIRED_CPU -v FREE=$HUNGRY_DISK '
      { n++; x[n]=$1; cpu[n]=$2; free[n]=$5 }
      function fit(y, n,    i,sx,sy,sxy,sxx,d,a,b) {
        sx=0; sy=0; sxy=0; sxx=0
        for (i=1;i<=n;i++) { sx+=x[i]; sy+=y[i]; sxy+=x[i]*y[i]; sxx+=x[i]*x[i] }
        d=n*sxx-sx*sx
        if (d==0) return y[n]
        a=(n*sxy-sx*sy)/d; b=(sy-a*sx)/n
        return a*(x[n]+H*60)+b
      }
      END {
        if (n<2) exit
        fcpu = fit(cpu, n)
        ffree = fit(free, n)
        trouble="no"; reason=""
        if (fcpu>CPU) { trouble="yes"; reason=sprintf("cpu trending to %.0f%% in %d min",fcpu,H) }
        if (ffree<FREE) { trouble="yes"; reason=sprintf("disk free trending to %.0f%% in %d min",ffree,H) }
        printf("PRED_TS=%d\nPRED_TROUBLE=%s\nPRED_REASON=\"%s\"\n",x[n],trouble,reason)
      }')
      echo "$out" > "$D/prediction.env.tmp" && mv "$D/prediction.env.tmp" "$D/prediction.env"
      . "$D/prediction.env" 2>/dev/null || true
      cat > "$D/prediction.json.tmp" <<EOF
{
  "ts": ${PRED_TS:-0},
  "trouble": "${PRED_TROUBLE:-no}",
  "reason": "${PRED_REASON:-}",
  "horizon_min": $HORIZON_MIN
}
EOF
      mv "$D/prediction.json.tmp" "$D/prediction.json"
    fi
  fi
  sleep 30
done
