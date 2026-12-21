# SysPet — Simba the lion

An operating-systems pet for Ubuntu on WSL.
Four bash services and a small web face. **No Docker. No Python.**

## Install (once)

In WSL Ubuntu:

```bash
bash /mnt/c/Users/hp/Downloads/syspet-setup.sh
```

It installs `busybox-static` (tiny web server) and extracts the
project to `~/syspet`.

## Run

```bash
bash ~/syspet/scripts/start.sh    # start Simba
# open http://localhost:8080 in your browser
bash ~/syspet/scripts/stop.sh     # stop Simba
bash ~/syspet/scripts/status.sh   # check what is running
```

## The four parts

| Part | File | What it does |
|---|---|---|
| Senses (collector) | `collector/collect.sh` | reads `/proc`, `/sys`, `df` every 5 s and writes `web/data/state.json` |
| Face (web) | `web/index.html`, `app.js`, `style.css` | shows Simba's current mood and the readings |
| Brain | `brain/brain.sh` | fits a line to the last 120 samples and asks "will cpu or disk cross a threshold in the next 30 min?" |
| Guard dog | `guard/guard.sh` | watches auth log, listening ports, unknown CPU hogs and a watched file |

The three bash scripts write JSON into `web/data/`.
Busybox `httpd` serves `~/syspet/web/` on port 8080, so the page
and the data come from the same place.

## The seven moods

| Mood | Face | When |
|---|---|---|
| happy | `( ^.^ )` | nothing to worry about |
| tired | `(-_-)z` | CPU > 70 % or load > 2 |
| hungry | `(o_o)~` | disk free < 15 % |
| feverish | `(>_<)` | temperature > 75 °C or > 3 zombies |
| scared | `(O_O)!` | guard dog raised an alert in the last 60 s |
| worried | `(._.)?` | brain predicts trouble ahead |
| sleeping | `(u_u)zZ` | CPU under 5 % for five minutes |

Priority, highest first: scared, feverish, hungry, tired, worried, sleeping, happy.

## How to test a mood

| Mood | Try |
|---|---|
| scared | `echo change >> ~/syspet/guard/watched/secret.conf` |
| tired | `for i in $(seq $(nproc)); do yes > /dev/null & done` then `pkill yes` |
| hungry | lower `HUNGRY_DISK` in `config/thresholds.env` |
| feverish | `echo 90 > ~/syspet/config/fake_temp` then `rm` it |
| happy | wait a minute after `pkill yes` and `rm guard.flag` |
| sleeping | leave the machine idle for 5 min |
| worried | run a loop, wait ~2 min for the brain to extrapolate |

## Team

| Role | Member |
|---|---|
| Senses | Ziad Mizzar |
| Face | Ahmed Samy |
| Brain | Ammar Helmy |
| Guard dog | shared |

## Tuning

All thresholds live in `config/thresholds.env`.
Edit a number and the change takes effect on the next loop.
