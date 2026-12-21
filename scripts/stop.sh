#!/bin/bash
# Stop only the four services this project started, by their PIDs.
cd ~/syspet 2>/dev/null || { echo "~/syspet not found"; exit 1; }
for s in collector brain guard web; do
  if [ -f logs/$s.pid ]; then
    pid=$(cat logs/$s.pid)
    if kill "$pid" 2>/dev/null; then echo "stopped $s (pid $pid)"
    else echo "$s was not running"; fi
    rm -f logs/$s.pid
  fi
done
