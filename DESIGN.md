# Design notes

## Why a lion
Lions sleep most of the day, roar when startled, and get grumpy
when hungry — a decent match for a system that is mostly idle,
panics on security events, and complains when disk runs low.

## Why bash + busybox (no Docker, no Python)
The project reads the operating system. Bash can read `/proc`
directly, pipe it through `awk`, and write JSON for the web face.
`busybox httpd` serves static files and the JSON on port 8080
with no configuration. Nothing else is needed to meet the spec.

## Why these thresholds
- `TIRED_CPU=70` — sustained CPU above 70 % means real work, not
  just a tool opening.
- `TIRED_LOAD=2.0` — load 2 means at least one task is always
  waiting for a CPU.
- `HUNGRY_DISK=15` — package managers and logs need headroom;
  below 15 % the system starts to feel the pinch.
- `FEVER_TEMP=75` — safe operating range for most laptops is under
  80 °C; 75 °C leaves a small margin.
- `ZOMBIE_MAX=3` — a healthy system has none; a few is suspicious.
- `SLEEP_CPU=5`, `SLEEP_SECS=300` — five minutes of near-zero CPU
  is a safe sign the user walked away.
- `SCARED_SECS=60` — security alerts fade after a minute if nothing
  else happens.

## Habit
When memory usage goes above 60 %, Simba adds "he's thirsty too" to
his message. Edit `MEM_THIRSTY` in `web/app.js` to change it.

## Priority
Highest first: scared, feverish, hungry, tired, worried, sleeping,
happy. Security beats everything else, then safety (temperature,
zombies), then resource shortages, then prediction, then idle.
