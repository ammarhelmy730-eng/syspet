#!/bin/bash
cd ~/syspet 2>/dev/null || { echo "~/syspet not found"; exit 1; }
for s in collector brain guard web; do
  if [ -f logs/$s.pid ] && kill -0 "$(cat logs/$s.pid)" 2>/dev/null; then
    echo "$s   running (pid $(cat logs/$s.pid))"
  else
    echo "$s   not running"
  fi
done
echo
[ -f web/data/state.json ] && echo "state.json: $(cat web/data/state.json | tr -d '\n' | cut -c1-140)..."
