// SysPet frontend — polls the JSONs, drives the lion, draws the CPU
// sparkline with the brain's regression trend, and runs simulation mode.

const SAY = {
  happy:    "Everything is fine. Simba is roaring softly.",
  tired:    "Simba is tired from carrying all these processes.",
  hungry:   "Simba's cave is almost full. Clear some disk.",
  feverish: "Simba is burning up. Something is overheating.",
  scared:   "Simba heard something. The guard dog spotted it.",
  worried:  "Simba thinks trouble is coming soon.",
  sleeping: "Simba is napping. The system has been quiet."
};
const RULES = {
  happy:    "nothing to worry about",
  tired:    "CPU above 70 % or load above 2",
  hungry:   "disk free below 15 %",
  feverish: "temperature above 75 °C or more than 3 zombies",
  scared:   "the guard dog raised an alert in the last 60 s",
  worried:  "the brain predicts trouble in the next 30 min",
  sleeping: "CPU below 5 % for 5 min"
};
const ORDER = ["happy","tired","hungry","feverish","scared","worried","sleeping"];
const MEM_THIRSTY = 60;
const MOOD_GLOW = {
  happy: "#74c969", tired: "#a89480", hungry: "#ffa746", feverish: "#ff5252",
  scared: "#ff5c92", worried: "#a054d0", sleeping: "#56a0d4"
};

// Spoofed readings for simulation mode, matched to each rule.
const SPOOFS = {
  happy:    { cpu: 15, load1: "0.40", mem: 25, disk_free: 60, temp: "55.0", zombies: 0, conns: 20, reason: "" },
  tired:    { cpu: 85, load1: "3.20", mem: 60, disk_free: 40, temp: "68.0", zombies: 0, conns: 25, reason: "cpu 85%" },
  hungry:   { cpu: 20, load1: "0.60", mem: 35, disk_free:  8, temp: "55.0", zombies: 0, conns: 20, reason: "only 8% disk free" },
  feverish: { cpu: 45, load1: "1.50", mem: 40, disk_free: 50, temp: "82.0", zombies: 2, conns: 20, reason: "temperature 82.0C" },
  scared:   { cpu: 30, load1: "0.80", mem: 35, disk_free: 50, temp: "60.0", zombies: 0, conns: 25, reason: "file_changed: watched/secret.conf" },
  worried:  { cpu: 55, load1: "2.00", mem: 50, disk_free: 40, temp: "65.0", zombies: 0, conns: 22, reason: "cpu trending to 78% in 30 min" },
  sleeping: { cpu:  2, load1: "0.10", mem: 15, disk_free: 70, temp: "50.0", zombies: 0, conns: 10, reason: "idle for a while" }
};
const SPOOF_PRED  = { worried: { trouble: "yes", reason: "cpu trending to 78% in 30 min", horizon_min: 30 } };
const SPOOF_GUARD = { scared:  { type: "file_changed", detail: "watched/secret.conf" } };

const $ = id => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";
const j = async path => (await fetch(path + "?" + Date.now())).json();

let demoMood = null;        // null = live; else forced mood
let prevMood = null;

// ---------- count-up numbers ----------
function setNum(id, value, suffix) {
  const el = $(id); if (!el) return;
  const from = parseFloat(el.dataset.v || "0");
  const to = Number(value) || 0;
  el.dataset.v = to;
  if (from === to) { el.textContent = to + suffix; return; }
  const start = performance.now(), dur = 450;
  (function step(now) {
    const t = Math.min(1, (now - start) / dur);
    const e = 1 - Math.pow(1 - t, 3);
    el.textContent = Math.round(from + (to - from) * e) + suffix;
    if (t < 1) requestAnimationFrame(step);
  })(performance.now());
}

// ---------- bars ----------
function updateBar(barId, value, warnHigh) {
  const bar = $(barId); if (!bar) return;
  bar.style.width = Math.max(0, Math.min(100, value)) + "%";
  bar.classList.remove("mid", "high");
  if (value > warnHigh)            bar.classList.add("high");
  else if (value > warnHigh * 0.7) bar.classList.add("mid");
}

// ---------- sparkline ----------
function lsqFit(ys) {               // least-squares over index 0..n-1 (same as brain.sh)
  const n = ys.length;
  let sx = 0, sy = 0, sxy = 0, sxx = 0;
  for (let i = 0; i < n; i++) { sx += i; sy += ys[i]; sxy += i * ys[i]; sxx += i * i; }
  const d = n * sxx - sx * sx;
  if (d === 0) return { a: 0, b: ys[n - 1] };
  const a = (n * sxy - sx * sy) / d;
  const b = (sy - a * sx) / n;
  return { a, b };
}
function mk(name, attrs) {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}
function drawSparkline(cpu) {
  const svg = $("spark"); if (!svg) return;
  const W = 300, H = 72, padT = 7, padB = 7, histW = 212;
  svg.innerHTML = "";
  const yAt = v => padT + (1 - Math.max(0, Math.min(100, v)) / 100) * (H - padT - padB);

  // 70% threshold line
  svg.appendChild(mk("line", { x1: 0, y1: yAt(70), x2: W, y2: yAt(70), class: "spark-thr" }));

  if (!cpu || cpu.length < 2) return;
  const n = cpu.length;
  const xAt = k => (k / (n - 1)) * histW;

  // area + actual line
  let d = "";
  for (let i = 0; i < n; i++) d += (i === 0 ? "M" : "L") + xAt(i).toFixed(1) + "," + yAt(cpu[i]).toFixed(1);
  svg.appendChild(mk("path", { d: d + `L${histW},${H - padB} L0,${H - padB} Z`, class: "spark-area" }));
  svg.appendChild(mk("path", { d: d, class: "spark-line" }));

  // regression trend, extended across the whole width (the "future" zone)
  const { a, b } = lsqFit(cpu);
  const kAtW = (W / histW) * (n - 1);
  svg.appendChild(mk("line", {
    x1: 0, y1: yAt(b).toFixed(1), x2: W, y2: yAt(a * kAtW + b).toFixed(1), class: "spark-trend"
  }));

  // current-value dot
  svg.appendChild(mk("circle", { cx: xAt(n - 1).toFixed(1), cy: yAt(cpu[n - 1]).toFixed(1), r: 3.2, class: "spark-dot" }));
}
async function fetchCpuHistory() {
  try {
    const txt = await (await fetch("data/history.csv?" + Date.now())).text();
    const lines = txt.trim().split("\n").filter(Boolean).slice(-60);
    return lines.map(l => parseFloat(l.split("|")[1]) || 0);
  } catch (_) { return []; }
}
function synthSpark(mood) {         // believable CPU curve per mood, for the demo
  const out = [];
  for (let i = 0; i < 60; i++) {
    const t = i / 59; let v;
    switch (mood) {
      case "tired":    v = 42 + t * 44 + Math.sin(i * 0.7) * 4; break;
      case "hungry":   v = 20 + Math.sin(i * 0.4) * 4; break;
      case "feverish": v = 46 + Math.sin(i * 0.9) * 9; break;
      case "scared":   v = 30 + (i % 4 < 2 ? 11 : -7) + Math.sin(i) * 3; break;
      case "worried":  v = 38 + t * 24 + Math.sin(i * 0.6) * 3; break;
      case "sleeping": v = 2 + Math.sin(i * 0.3) * 1.4; break;
      default:         v = 15 + Math.sin(i * 0.5) * 5;      // happy
    }
    out.push(Math.max(0, Math.min(100, v)));
  }
  return out;
}

// ---------- mood visuals ----------
function applyMoodVisuals(m) {
  const hero = $("hero");
  hero.style.setProperty("--glow", MOOD_GLOW[m] || "#b8860b");
  hero.setAttribute("data-mood", m);
  if (prevMood !== null && prevMood !== m) {
    hero.classList.remove("pulse");
    void hero.offsetWidth;          // restart the animation
    hero.classList.add("pulse");
    setTimeout(() => hero.classList.remove("pulse"), 720);
  }
  prevMood = m;
}

// ---------- render ----------
function render(s, p, g) {
  const m = s.mood || "happy";
  $("badge").textContent = m;
  $("badge").className   = "badge " + m;

  let say = SAY[m] + (s.reason ? ` (${s.reason})` : "");
  if (s.mem >= MEM_THIRSTY) say += " He's thirsty too — memory is high.";
  $("say").textContent = say;

  setNum("cpu",  s.cpu,            " %");
  setNum("mem",  s.mem,            " %");
  setNum("disk", 100 - s.disk_free, " %");
  updateBar("cpu-bar",  s.cpu,             70);
  updateBar("mem-bar",  s.mem,             60);
  updateBar("disk-bar", 100 - s.disk_free, 85);
  $("load").textContent    = s.load1;
  $("temp").textContent    = s.temp === "NA" ? "n/a" : s.temp + " °C";
  $("zombies").textContent = s.zombies;
  $("conns").textContent   = s.conns;
  $("ts").textContent      = new Date(s.ts * 1000).toLocaleTimeString();

  if (window.lionSetMood) window.lionSetMood(m);
  applyMoodVisuals(m);

  for (const x of ORDER) {
    const li = $("lg-" + x);
    if (li) li.className = (x === m) ? "on" : "";
  }

  $("pred").textContent = p && p.trouble === "yes"
    ? "⚠️  Trouble ahead: " + p.reason
    : "No trouble predicted in the next " + (p ? p.horizon_min : 30) + " min.";

  $("guard").textContent = g
    ? `${new Date((g.ts || Date.now()/1000) * 1000).toLocaleTimeString()} — ${g.type}: ${g.detail}`
    : "No events yet.";
}

// ---------- polling ----------
async function tick() {
  if (demoMood) {
    const spoof = { ...SPOOFS[demoMood], mood: demoMood, ts: Date.now() / 1000, pet: "Simba" };
    const pred  = SPOOF_PRED[demoMood] || { trouble: "no", reason: "", horizon_min: 30 };
    const guard = SPOOF_GUARD[demoMood];
    render(spoof, pred, guard ? { ...guard, ts: Date.now() / 1000 } : null);
    drawSparkline(synthSpark(demoMood));
    return;
  }
  try {
    const s = await j("data/state.json");
    let p = null, g = null;
    try { p = await j("data/prediction.json"); } catch (_) {}
    try { g = await j("data/guard_last.json"); } catch (_) {}
    render(s, p, g);
    drawSparkline(await fetchCpuHistory());
  } catch (_) {
    $("say").textContent = "Waiting for data…";
  }
}

// ---------- demo mode ----------
function setDemo(mood) {
  demoMood = (mood === "_live" || mood === null) ? null : mood;
  document.querySelectorAll(".mood-btn").forEach(b => {
    const key = b.dataset.m;
    b.classList.toggle("active", demoMood === null ? key === "_live" : key === demoMood);
  });
  const pill = $("mode-pill");
  if (demoMood) {
    pill.classList.add("demo");
    pill.innerHTML = '<span class="dot"></span>DEMO · ' + demoMood;
    $("demo-tag").hidden = false;
    document.body.classList.add("demo-mode");
  } else {
    pill.classList.remove("demo");
    pill.innerHTML = '<span class="dot"></span>LIVE';
    $("demo-tag").hidden = true;
    document.body.classList.remove("demo-mode");
  }
  tick();
}
function bindButtons() {
  document.querySelectorAll(".mood-btn").forEach(b =>
    b.addEventListener("click", () => setDemo(b.dataset.m)));
}
function buildLegend() {
  $("legend").innerHTML = ORDER.map(m =>
    `<li id="lg-${m}" data-m="${m}"><b>${m}</b> — ${RULES[m]}</li>`).join("");
  $("legend").addEventListener("click", e => {
    const li = e.target.closest("li[data-m]");
    if (li) setDemo(li.dataset.m);
  });
}
document.addEventListener("keydown", e => {
  if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
  if (e.key >= "1" && e.key <= "7") setDemo(ORDER[parseInt(e.key, 10) - 1]);
  else if (e.key === "0") setDemo(null);
});

// ---------- clock + uptime ----------
const startedAt = Date.now();
function tickClock() {
  $("clock").textContent = new Date().toLocaleTimeString();
  const s = Math.floor((Date.now() - startedAt) / 1000);
  const mm = Math.floor(s / 60), ss = s % 60;
  $("uptime").textContent = "watching " + (mm > 0 ? mm + "m " : "") + ss + "s";
}

// ---------- theme ----------
function initTheme() {
  let dark = false;
  try { dark = localStorage.getItem("syspet-theme") === "dark"; } catch (_) {}
  document.body.classList.toggle("dark", dark);
  const btn = $("themeToggle");
  const sync = () => btn.textContent = document.body.classList.contains("dark") ? "☀️" : "🌙";
  sync();
  btn.addEventListener("click", () => {
    document.body.classList.toggle("dark");
    try { localStorage.setItem("syspet-theme", document.body.classList.contains("dark") ? "dark" : "light"); } catch (_) {}
    sync();
  });
}

// ---------- boot ----------
initTheme();
bindButtons();
buildLegend();
tickClock();
setInterval(tickClock, 1000);
tick();
setInterval(tick, 3000);
