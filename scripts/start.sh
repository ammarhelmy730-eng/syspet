#!/bin/bash
# Start Simba's four services in the background.
set -e
cd ~/syspet
mkdir -p logs web/data
started=""
for s in collector brain guard web; do
  if [ -f logs/$s.pid ] && kill -0 "$(cat logs/$s.pid)" 2>/dev/null; then
    echo "$s already running (pid $(cat logs/$s.pid))"
    continue
  fi
  case $s in
    collector) nohup bash collector/collect.sh >> logs/collector.log 2>&1 & ;;
    brain)     nohup bash brain/brain.sh       >> logs/brain.log     2>&1 & ;;
    guard)     nohup bash guard/guard.sh       >> logs/guard.log     2>&1 & ;;
    web)       nohup busybox httpd -f -p 8080 -h web >> logs/web.log 2>&1 & ;;
  esac
  pid=$!
  echo $pid > logs/$s.pid
  echo "started $s (pid $pid)"
  started="$started $s"
done
echo
echo "Open http://localhost:8080"
echo "Stop with: bash ~/syspet/scripts/stop.sh"
