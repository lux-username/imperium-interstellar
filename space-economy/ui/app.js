// The page: runs a history a few fortnights per frame, keeps the yearly record, and draws whichever year is asked for.
// It reads only the record (g.hist frames, g.events) and the map; it never reaches into the running economy.
import { newGalaxy, step, SCENARIOS, FRAME_FIELDS, portClass, FEED } from "../sim/galaxy.js";
import { GOODS, SECT, TPY, PART, SHIP } from "../sim/data.js";

const $ = id => document.getElementById(id), NF = FRAME_FIELDS.length, G = GOODS.length, NS = SECT.length;
const FI = Object.fromEntries(FRAME_FIELDS.map((k, i) => [k, i]));
const POL = ["#e0a33a", "#5fb3c9", "#d9654f", "#9a8fd8", "#7fbf6a", "#d98fb7"];
const CLIMATE = ["breathable", "thin or tainted air", "no air to breathe"], CLIM_COL = ["#6fbfa6", "#b7a56a", "#6b7385"];
const GROUPS = [
  { name: "Farms and estates", col: "#7fbf6a", ids: ["FARM", "HYD", "FIBR", "SPIC"] },
  { name: "Mines and wells", col: "#c9a15a", ids: ["MINE", "RARE", "RADM", "CRYM", "PETR", "WATR"] },
  { name: "Industry", col: "#5f9fd6", ids: ["HEAV", "MACH", "ELEC", "BASM", "MEDI", "LIFE", "ARMS", "FUEL", "YARD"] },
  { name: "Services", col: "#9a8fd8", ids: ["SERV"] },
  { name: "Port and ships", col: "#5fc9c0", ids: ["PORT", "CREW"] },
];
const PLOTS = { name: "Peasants on their own plots", col: "#7d8a6b" };
const GROUP_OF = SECT.map(s => GROUPS.findIndex(gr => gr.ids.includes(s.id)));
const EV_COL = { colony: "#e0a33a", outfit: "#e0a33a", abandon: "#6b7385", war: "#d9654f", blockade: "#d9654f", conquest: "#d9654f", revolt: "#d9654f", relief: "#6fbfa6", peace: "#6fbfa6", plague: "#c77fd0", blight: "#b7a56a", quake: "#b7a56a", boom: "#7fbf6a", strike: "#5fb3c9" };
const MODES = [
  { id: "flags", name: "Flags" }, { id: "people", name: "People" }, { id: "living", name: "Living standard" }, { id: "wages", name: "Wages" },
  { id: "trade", name: "Trade" }, { id: "moves", name: "Migration" }, { id: "work", name: "Livelihood" }, { id: "price", name: "Prices" }, { id: "planet", name: "Planets" },
];

const fmt = x => { if (!isFinite(x)) return "–"; const a = Math.abs(x); return a >= 1e12 ? (x / 1e12).toFixed(2) + " tn" : a >= 1e9 ? (x / 1e9).toFixed(2) + " bn" : a >= 1e6 ? (x / 1e6).toFixed(1) + " M" : a >= 1e4 ? Math.round(x / 1e3) + " k" : a >= 100 ? Math.round(x).toLocaleString("en") : a >= 10 ? x.toFixed(0) : x.toFixed(1); };
const pct = x => Math.round(100 * x) + "%";
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const RAMP = [[28, 44, 84], [38, 112, 142], [86, 176, 150], [224, 200, 96], [244, 236, 200]];
function ramp(t) { t = clamp(t, 0, 1) * (RAMP.length - 1); const i = Math.min(RAMP.length - 2, Math.floor(t)), f = t - i, a = RAMP[i], b = RAMP[i + 1]; return `rgb(${Math.round(lerp(a[0], b[0], f))},${Math.round(lerp(a[1], b[1], f))},${Math.round(lerp(a[2], b[2], f))})`; }
function diverge(t) { t = clamp(t, -1, 1); const c = t < 0 ? [217, 101, 79] : [95, 191, 166], k = Math.abs(t); return `rgb(${Math.round(lerp(70, c[0], k))},${Math.round(lerp(78, c[1], k))},${Math.round(lerp(94, c[2], k))})`; }
const rampCss = `linear-gradient(90deg, ${[0, .25, .5, .75, 1].map(ramp).join(",")})`, divCss = `linear-gradient(90deg, ${[-1, -.5, 0, .5, 1].map(diverge).join(",")})`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- state ----------
const S = { scn: "crowns", seed: 1, span: 300, mode: "flags", good: 0, year: 0, sel: -1, follow: true, playing: false };
let g = null, dirty = true, geo = null, hover = -1;

function start(saved) {
  Object.assign(S, saved && saved.scn ? saved : {});
  $("scn").innerHTML = SCENARIOS.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join("");
  $("good").innerHTML = GOODS.map((gd, i) => `<option value="${i}">Price of ${esc(gd.name.toLowerCase())}</option>`).join("");
  $("modes").innerHTML = MODES.map(m => `<button type="button" data-m="${m.id}" aria-pressed="false">${m.name}</button>`).join("");
  $("scn").value = S.scn; $("seed").value = S.seed; $("span").value = S.span; $("good").value = S.good;
  $("modes").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { S.mode = b.dataset.m; dirty = true; } });
  $("good").addEventListener("change", e => { S.good = +e.target.value; dirty = true; });
  $("run").addEventListener("click", () => { S.scn = $("scn").value; S.seed = clamp(+$("seed").value || 1, 1, 99999); S.span = +$("span").value; S.year = 0; S.sel = -1; S.follow = true; begin(); });
  $("scn").addEventListener("change", () => { $("blurb").textContent = SCENARIOS.find(s => s.id === $("scn").value).blurb; });
  $("scrub").addEventListener("input", e => { S.year = +e.target.value; S.follow = false; S.playing = false; dirty = true; });
  $("play").addEventListener("click", () => { S.playing = !S.playing; S.follow = false; if (S.playing && S.year >= last()) S.year = 0; dirty = true; });
  $("trend").addEventListener("click", e => { const r = e.currentTarget.getBoundingClientRect(); S.year = Math.round(clamp((e.clientX - r.left - 8) / (r.width - 16), 0, 1) * S.span); S.year = Math.min(S.year, last()); S.follow = false; S.playing = false; dirty = true; });
  $("log").addEventListener("click", e => { const li = e.target.closest("li"); if (!li) return; S.year = Math.min(last(), +li.dataset.y); if (+li.dataset.w >= 0) S.sel = +li.dataset.w; S.follow = false; S.playing = false; dirty = true; });
  const map = $("map");
  map.addEventListener("click", e => { const a = pick(e); if (a >= 0) { S.sel = a; dirty = true; } });
  map.addEventListener("mousemove", e => { const a = pick(e); if (a !== hover) { hover = a; tip(e); } else if (a >= 0) tip(e); });
  map.addEventListener("mouseleave", () => { hover = -1; $("tip").style.display = "none"; });
  addEventListener("resize", () => { geo = null; dirty = true; });
  addEventListener("keydown", e => { if (e.target.matches("input,select")) return; if (e.key === "ArrowLeft" || e.key === "ArrowRight") { S.year = clamp(S.year + (e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 10 : 1), 0, last()); S.follow = false; S.playing = false; dirty = true; e.preventDefault(); } });
  window.claude?.hot?.snapshot?.(() => ({ ...S, playing: false }));
  const wantYear = S.year, wasFollowing = S.follow; begin(); if (!wasFollowing) { S.follow = false; S.year = wantYear; }
  requestAnimationFrame(loop);
}
function begin() { g = newGalaxy(S.scn, S.seed); geo = null; dirty = true; $("blurb").textContent = g.scn.blurb; if (S.sel < 0) S.sel = g.open[0]; }
const last = () => g.hist.length - 1;

let playClock = 0;
function loop(now) {
  // the history runs on while the page is watched: as many fortnights as fit in a few milliseconds
  if (g.t < S.span * TPY) { const t0 = performance.now(), before = g.hist.length; while (performance.now() - t0 < 12 && g.t < S.span * TPY) step(g); if (g.hist.length !== before) { if (S.follow) S.year = last(); dirty = true; } }
  if (S.playing && now - playClock > 90) { playClock = now; if (S.year < last()) { S.year++; dirty = true; } else if (g.t >= S.span * TPY) { S.playing = false; dirty = true; } }
  if (dirty) { dirty = false; S.year = clamp(S.year, 0, last()); draw(); }
  requestAnimationFrame(loop);
}

// ---------- the chart ----------
function layout() {
  const c = $("map"), m = g.map, wCss = c.clientWidth || 520, R = wCss / (1.5 * (m.cols - 1) + 2.4), hCss = Math.sqrt(3) * R * (m.rows + 0.9), dpr = Math.min(2, devicePixelRatio || 1);
  c.style.height = hCss + "px"; c.width = Math.round(wCss * dpr); c.height = Math.round(hCss * dpr);
  const pos = g.worlds.map(w => [R * 1.2 + 1.5 * R * w.x, Math.sqrt(3) * R * (w.y + 0.7 + (w.x & 1 ? 0.5 : 0))]);
  geo = { R, dpr, pos, w: wCss, h: hCss };
}
function pick(e) { if (!geo) return -1; const r = $("map").getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = -1, bd = geo.R * geo.R * 0.9; geo.pos.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < bd) { bd = d; best = i; } }); return best; }
const val = (f, a, k) => f.v[a * NF + FI[k]];
const on = (f, a) => f.pol[a] >= 0;
function livelihood(f, a) {
  const sums = GROUPS.map(() => 0); let tot = 0; for (let s = 0; s < NS; s++) { const L = f.L[a * NS + s]; if (GROUP_OF[s] >= 0) sums[GROUP_OF[s]] += L; tot += L; }
  if (tot < 0.3 * val(f, a, "pop") * PART) return PLOTS; let b = 0; sums.forEach((v, i) => { if (v > sums[b]) b = i; }); return GROUPS[b];
}
function modeColour(f, a, ctxv) {
  switch (S.mode) {
    case "flags": return POL[f.pol[a] % POL.length];
    case "people": return ramp((Math.log10(Math.max(100, val(f, a, "pop"))) - 2) / 5.5);
    case "living": return ramp(val(f, a, "qol"));
    case "wages": return ramp(Math.log(Math.max(1e-9, val(f, a, "wage")) / ctxv.wlo) / Math.log(ctxv.whi / ctxv.wlo + 1e-9));
    case "trade": return ramp((Math.log10(Math.max(1e3, val(f, a, "tons"))) - 3) / 4.5);
    case "moves": { const net = val(f, a, "came") - val(f, a, "went"), p = Math.max(1, val(f, a, "pop")); return diverge(clamp(net / p / 0.02, -1, 1)); }
    case "work": return livelihood(f, a).col;
    case "price": { const p = f.p[a * G + S.good]; return p > 0 && ctxv.pmed > 0 ? diverge(-clamp(Math.log(p / ctxv.pmed) / Math.log(4), -1, 1)) : null; }
    case "planet": return CLIM_COL[g.worlds[a].cl];
  }
}
function context(f) {
  const ws = [], ps = []; for (let a = 0; a < g.worlds.length; a++) if (on(f, a)) { if (val(f, a, "pop") > 1e4) ws.push(val(f, a, "wage")); const p = f.p[a * G + S.good]; if (p > 0) ps.push(p); }
  ws.sort((x, y) => x - y); ps.sort((x, y) => x - y);
  return { wlo: Math.max(1e-6, ws[0] || 1), whi: Math.max(ws[ws.length - 1] || 2, (ws[0] || 1) * 1.5), pmed: ps.length ? ps[ps.length >> 1] : 0 };
}
function drawMap(f) {
  if (!geo) layout(); const c = $("map"), x = c.getContext("2d"), { R, dpr, pos } = geo, m = g.map, cv = context(f);
  x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, geo.w, geo.h);
  // hex grid
  x.strokeStyle = "#1c2534"; x.lineWidth = 1; x.beginPath();
  for (let cx = 0; cx < m.cols; cx++) for (let cy = 0; cy < m.rows; cy++) { const px = R * 1.2 + 1.5 * R * cx, py = Math.sqrt(3) * R * (cy + 0.7 + (cx & 1 ? 0.5 : 0)); for (let k = 0; k < 6; k++) { const an = Math.PI / 3 * k, qx = px + R * Math.cos(an), qy = py + R * Math.sin(an); k ? x.lineTo(qx, qy) : x.moveTo(qx, qy); } x.closePath(); }
  x.stroke();
  // lanes: who trades with whom, by tons a year; passengers in a paler line
  x.lineCap = "round";
  for (const [a, b, tons, pax] of f.routes) { if (tons < 1e3 && pax < 100) continue; const wd = tons >= 1e3 ? clamp((Math.log10(tons) - 3) * 1.4, 0.6, 7) : 0.6; x.strokeStyle = S.mode === "moves" ? `rgba(159,220,200,${pax > 100 ? 0.55 : 0.08})` : `rgba(224,163,58,${S.mode === "trade" ? 0.6 : 0.28})`; x.lineWidth = S.mode === "moves" ? clamp(Math.log10(Math.max(10, pax)) - 1.5, 0.5, 6) : wd; x.beginPath(); x.moveTo(...pos[a]); x.lineTo(...pos[b]); x.stroke(); }
  // mother-and-daughter ties under one flag
  if (S.mode === "flags") { x.setLineDash([2, 4]); x.lineWidth = 1; for (let a = 0; a < g.worlds.length; a++) if (on(f, a) && f.mother[a] >= 0 && on(f, f.mother[a])) { x.strokeStyle = POL[f.pol[a] % POL.length] + "88"; x.beginPath(); x.moveTo(...pos[a]); x.lineTo(...pos[f.mother[a]]); x.stroke(); } x.setLineDash([]); }
  x.textAlign = "center"; x.textBaseline = "top";
  for (let a = 0; a < g.worlds.length; a++) {
    const w = g.worlds[a], [px, py] = pos[a];
    if (!on(f, a)) {
      x.beginPath(); x.arc(px, py, S.mode === "planet" ? 2 + w.size * 0.45 : 2.2, 0, 7); x.strokeStyle = S.mode === "planet" ? CLIM_COL[w.cl] : "#4a556b"; x.lineWidth = 1.2; x.stroke();
      if (S.mode === "planet" && w.nat.land > 1e9) { x.fillStyle = CLIM_COL[0] + "55"; x.fill(); }
    } else {
      const pop = val(f, a, "pop"), r = clamp(2.5 + 2 * (Math.log10(Math.max(100, pop)) - 2), 2.5, R * 0.62), col = modeColour(f, a, cv);
      x.beginPath(); x.arc(px, py, r, 0, 7); if (col) { x.fillStyle = col; x.fill(); } else { x.strokeStyle = "#6b7385"; x.lineWidth = 1.2; x.stroke(); }
      if (S.mode !== "flags") { x.strokeStyle = POL[f.pol[a] % POL.length]; x.lineWidth = 1.5; x.beginPath(); x.arc(px, py, r + 2, 0, 7); x.stroke(); }
      const fl = f.flag[a];
      if (fl & 1) { x.strokeStyle = "#d9654f"; x.lineWidth = 2; x.setLineDash([3, 3]); x.beginPath(); x.arc(px, py, r + 5, 0, 7); x.stroke(); x.setLineDash([]); }
      if (fl & 2) { x.fillStyle = "#c77fd0"; x.beginPath(); x.arc(px + r + 3, py - r - 1, 2.5, 0, 7); x.fill(); }
      if (fl & 4) { x.fillStyle = "#b7a56a"; x.beginPath(); x.arc(px - r - 3, py - r - 1, 2.5, 0, 7); x.fill(); }
      if (pop > 2e5 || a === S.sel || a === hover) { x.font = `${pop > 1e9 ? 600 : 400} ${pop > 1e9 ? 12 : 10.5}px "IBM Plex Sans", sans-serif`; x.fillStyle = pop > 1e7 ? "#e8e2d2" : "#909aad"; x.fillText(w.name, px, py + r + 3); }
    }
    if (a === S.sel) { x.strokeStyle = "#e8e2d2"; x.lineWidth = 1.5; x.beginPath(); for (let k = 0; k < 6; k++) { const an = Math.PI / 3 * k, qx = px + (R - 1.5) * Math.cos(an), qy = py + (R - 1.5) * Math.sin(an); k ? x.lineTo(qx, qy) : x.moveTo(qx, qy); } x.closePath(); x.stroke(); }
  }
  legend(f, cv);
}
function legend(f, cv) {
  const dot = (c, t) => `<span><i style="background:${c}"></i>${esc(t)}</span>`, bar = (css, lo, hi) => `<span>${esc(lo)}<span class="ramp" style="background:${css}"></span>${esc(hi)}</span>`;
  let h = "";
  if (S.mode === "flags") h = g.pols.map((p, i) => f.pols[i] && f.pols[i].worlds > 0 ? dot(POL[i % POL.length], p.name) : "").join("") + `<span>Dotted line: mother world. Brass line: trade.</span>`;
  else if (S.mode === "people") h = bar(rampCss, "a hundred", "30 million");
  else if (S.mode === "living") h = bar(rampCss, "needs unmet", "every comfort");
  else if (S.mode === "wages") h = bar(rampCss, fmt(cv.wlo) + " a fortnight", fmt(cv.whi));
  else if (S.mode === "trade") h = bar(rampCss, "1 k tons a year", "30 M") + `<span>Lane width: tons carried</span>`;
  else if (S.mode === "moves") h = bar(divCss, "2% leaving a year", "2% arriving") + `<span>Pale lanes: passengers</span>`;
  else if (S.mode === "work") h = [...GROUPS, PLOTS].map(gr => dot(gr.col, gr.name)).join("");
  else if (S.mode === "price") h = bar(divCss, "4× dearer than the middle world", "4× cheaper") + `<span>Middle price ${fmt(cv.pmed)} a ton. Hollow: not traded there.</span>`;
  else h = CLIMATE.map((n, i) => dot(CLIM_COL[i], n)).join("") + `<span>Filled ring: open farmland. Ring size: planet size.</span>`;
  h += `<span><i style="background:#c77fd0"></i>plague</span><span><i style="background:#b7a56a"></i>failed harvest</span><span><i style="border:2px dashed #d9654f;background:none"></i>blockade</span>`;
  $("legend").innerHTML = h;
}
function tip(e) {
  const t = $("tip"); if (hover < 0) { t.style.display = "none"; return; } const f = g.hist[S.year], w = g.worlds[hover], r = $("mapbox").getBoundingClientRect();
  t.textContent = on(f, hover) ? `${w.name}: ${fmt(val(f, hover, "pop"))} people, port ${portClass(val(f, hover, "tons"))}` : `${w.name}: unsettled, ${CLIMATE[w.cl]}`;
  t.style.display = "block"; t.style.left = clamp(e.clientX - r.left + 12, 0, r.width - 200) + "px"; t.style.top = (e.clientY - r.top + 12) + "px";
}

// ---------- the trend strip ----------
function drawTrend() {
  const c = $("trend"), dpr = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight; if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  const x = c.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
  const n = g.hist.length, X = y => 8 + (W - 16) * y / S.span, top = 14, bot = H - 14;
  const pops = g.hist.map(f => f.pop), tons = g.hist.map(f => { let t = 0; for (let a = 0; a < g.worlds.length; a++) if (on(f, a)) t += val(f, a, "tons"); return t / 2; });
  const pm = Math.max(...pops, 1), tm = Math.max(...tons, 1);
  x.strokeStyle = "#2a3447"; x.lineWidth = 1; x.beginPath(); for (let y = 0; y <= S.span; y += 50) { x.moveTo(X(y), top); x.lineTo(X(y), bot); } x.stroke();
  x.fillStyle = "#909aad"; x.font = '10.5px "IBM Plex Sans", sans-serif'; x.textAlign = "center"; x.textBaseline = "alphabetic"; for (let y = 0; y <= S.span; y += 50) x.fillText(y, X(y), H - 2);
  const line = (arr, max, col, fill) => { x.beginPath(); arr.forEach((v, i) => { const py = bot - (bot - top) * v / max; i ? x.lineTo(X(i), py) : x.moveTo(X(i), py); }); x.strokeStyle = col; x.lineWidth = 1.6; x.stroke(); if (fill) { x.lineTo(X(n - 1), bot); x.lineTo(X(0), bot); x.closePath(); x.fillStyle = fill; x.fill(); } };
  line(pops, pm, "#e8e2d2", "rgba(232,226,210,.07)"); line(tons, tm, "#e0a33a");
  for (const ev of g.events) { if (!["war", "conquest", "revolt", "colony", "abandon", "peace"].includes(ev.kind)) continue; x.fillStyle = EV_COL[ev.kind]; x.fillRect(X(ev.t / TPY) - 1, bot - (ev.kind === "colony" || ev.kind === "abandon" ? 4 : 9), 2, ev.kind === "colony" || ev.kind === "abandon" ? 4 : 9); }
  x.strokeStyle = "#e0a33a"; x.lineWidth = 1; x.beginPath(); x.moveTo(X(S.year), 2); x.lineTo(X(S.year), bot); x.stroke();
  x.textAlign = "left"; x.textBaseline = "top"; x.fillStyle = "#e8e2d2"; x.fillText(`People ${fmt(pops[Math.min(S.year, n - 1)])}`, 10, 1); x.fillStyle = "#e0a33a"; x.fillText(`Cargo ${fmt(tons[Math.min(S.year, n - 1)])} tons a year`, 130, 1);
  x.fillStyle = "#909aad"; x.textAlign = "right"; x.fillText("ticks: colonies founded and lost (short), wars and treaties (tall)", W - 10, 1);
}

// ---------- the selected world ----------
function worldCard(f) {
  const a = S.sel, w = g.worlds[a], hex = String(w.x + 1).padStart(2, "0") + String(w.y + 1).padStart(2, "0");
  const planet = `Hex ${hex} · size ${w.size} · air ${w.atm} · water ${w.hyd} · ${CLIMATE[w.cl]}`;
  let h = "";
  if (!on(f, a)) {
    const n = w.nat, rows = [["Farmland could feed", n.land > 0 ? fmt(n.land / FEED) + " people" : "nobody"], ["Common ores", fmt(n.ore) + " t a year"], ["Petrochemicals", n.pet > 0 ? fmt(n.pet) + " t" : "none"], ["Rare metals", n.rare > 0 ? fmt(n.rare) + " t" : "none"], ["Radioactives", n.rad > 0 ? fmt(n.rad) + " t" : "none"], ["Crystals", n.cry > 0 ? fmt(n.cry) + " t" : "none"], ["Spices", n.spice > 0 ? fmt(n.spice) + " t" : "none"]];
    h = `<h2>${esc(w.name)}</h2><p class="sub">${planet}</p><p class="sub">Unsettled in year ${S.year}. What the planet could yield at most:</p><table>${rows.map(r => `<tr><td>${r[0]}</td><td class="n">${r[1]}</td></tr>`).join("")}</table>`;
  } else {
    const v = k => val(f, a, k), pol = g.pols[f.pol[a]], fl = f.flag[a], col = POL[f.pol[a] % POL.length];
    const pills = `<span class="pill" style="color:${col}">${esc(pol.name)}</span>` + (f.mother[a] >= 0 ? `<span class="pill" style="color:var(--dim)">daughter of ${esc(g.worlds[f.mother[a]].name)}</span>` : (f.pols[f.pol[a]].cap === a ? `<span class="pill" style="color:var(--brass)">capital</span>` : ""))
      + (fl & 1 ? `<span class="pill" style="color:var(--bad)">blockaded</span>` : "") + (fl & 2 ? `<span class="pill" style="color:#c77fd0">plague</span>` : "") + (fl & 4 ? `<span class="pill" style="color:#b7a56a">failed harvest</span>` : "") + (fl & 8 ? `<span class="pill" style="color:var(--good)">large families</span>` : "") + (fl & 16 ? `<span class="pill" style="color:var(--brass)">fitting out a colony</span>` : "");
    const kv = [["People", fmt(v("pop"))], ["Needs met", pct(v("need"))], ["Comforts met", pct(v("comf"))], ["Wage a fortnight", fmt(v("wage"))], ["Unemployed", pct(v("idle"))], ["Port class", portClass(v("tons")) + " · " + fmt(v("tons")) + " t"], [f.pols[f.pol[a]].cap === a ? "Empire's merchant ships" : "Merchant ships based here", fmt(Math.round(v("hull") / SHIP))], ["Arrived this year", fmt(v("came"))], ["Left this year", fmt(v("went"))], ["Money on the world", fmt(v("money"))], ["World government's chest", fmt(v("taxes"))]];
    const lines = SECT.map((s, i) => [s.name, f.L[a * NS + i]]).filter(r => r[1] > 0).sort((p, q) => q[1] - p[1]).slice(0, 7), lmax = lines.length ? lines[0][1] : 1, hands = v("pop") * PART;
    const net = GOODS.map((gd, k) => [gd.name, f.x[a * G + k]]), out = net.filter(r => r[1] > 1).sort((p, q) => q[1] - p[1]).slice(0, 4), inn = net.filter(r => r[1] < -1).sort((p, q) => p[1] - q[1]).slice(0, 4);
    const prices = GOODS.map((gd, k) => [gd.id === "HUL" || gd.id === "PRT" ? gd.name + " (the empire's cost)" : gd.name, f.p[a * G + k]]).filter(r => r[1] > 0);
    h = `<h2>${esc(w.name)}</h2><p class="sub">${planet}</p><p style="margin:8px 0 0">${pills}</p>
      <div class="kv">${kv.map(r => `<div><b>${r[1]}</b><span>${r[0]}</span></div>`).join("")}</div>
      <canvas id="spark" aria-label="People on this world over the years"></canvas>
      <div class="cols"><div><h3>What its hands do</h3><div class="bars">${lines.map(r => `<div class="bar"><span>${esc(r[0])}</span><u style="width:${Math.max(1, 100 * r[1] / lmax)}%"></u><em>${fmt(r[1])}</em></div>`).join("") || '<p class="sub">Nobody works for a wage.</p>'}</div>
      <p class="sub">${pct(clamp(1 - lines.reduce((s, r) => s + r[1], 0) / Math.max(1, hands), 0, 1))} of its hands hold no wage: peasants where there is free land, otherwise unemployed.</p></div>
      <div><h3>Ships out, net</h3><div class="bars">${out.map(r => `<div class="bar"><span>${esc(r[0])}</span><u style="width:${Math.max(1, 100 * r[1] / out[0][1])}%;background:var(--good)"></u><em>${fmt(r[1])} t</em></div>`).join("") || '<p class="sub">Nothing.</p>'}</div>
      <h3 style="margin-top:12px">Ships in, net</h3><div class="bars">${inn.map(r => `<div class="bar"><span>${esc(r[0])}</span><u style="width:${Math.max(1, 100 * r[1] / inn[0][1])}%;background:var(--bad)"></u><em>${fmt(-r[1])} t</em></div>`).join("") || '<p class="sub">Nothing.</p>'}</div></div></div>
      <h3 style="margin-top:14px">Market prices, a ton</h3><div class="scroll"><table><tr>${[0, 1].map(() => "<th>Good</th><th class='n'>Price</th>").join("")}</tr>${prices.reduce((rows, r, i) => { if (i % 2 === 0) rows.push([]); rows[rows.length - 1].push(r); return rows; }, []).map(row => `<tr>${row.map(r => `<td>${esc(r[0])}</td><td class="n">${fmt(r[1])}</td>`).join("")}</tr>`).join("")}</table></div>`;
  }
  $("world").innerHTML = h;
  const sp = $("spark"); if (sp) {
    const dpr = Math.min(2, devicePixelRatio || 1), W = sp.clientWidth, H = sp.clientHeight; sp.width = W * dpr; sp.height = H * dpr; const x = sp.getContext("2d"); x.scale(dpr, dpr);
    const ys = g.hist.map(fr => on(fr, a) ? val(fr, a, "pop") : 0), mx = Math.max(...ys, 1), X = i => 2 + (W - 4) * i / S.span, Y = v => H - 3 - (H - 16) * v / mx;
    x.beginPath(); ys.forEach((v, i) => i ? x.lineTo(X(i), Y(v)) : x.moveTo(X(i), Y(v))); x.strokeStyle = "#e8e2d2"; x.lineWidth = 1.4; x.stroke(); x.lineTo(X(ys.length - 1), H - 3); x.lineTo(X(0), H - 3); x.closePath(); x.fillStyle = "rgba(232,226,210,.08)"; x.fill();
    x.fillStyle = "#e0a33a"; x.beginPath(); x.arc(X(S.year), Y(ys[S.year] || 0), 3, 0, 7); x.fill();
    x.fillStyle = "#909aad"; x.font = '10.5px "IBM Plex Sans", sans-serif'; x.textBaseline = "top"; x.fillText(`People over the years, peak ${fmt(mx)}`, 2, 0);
  }
}
function polTable(f) {
  $("pols").innerHTML = `<tr><th>Empire</th><th>Capital</th><th class="n">Worlds</th><th class="n">People</th><th class="n">Merchant ships</th><th class="n">Navy</th><th class="n">Chest</th><th class="n">Toll</th><th>Mood</th></tr>` + g.pols.map((p, i) => { const q = f.pols[i]; if (!q) return ""; return `<tr><td><span style="color:${POL[i % POL.length]}">●</span> ${esc(p.name)}</td><td>${q.alive && q.cap >= 0 ? esc(g.worlds[q.cap].name) : "–"}</td><td class="n">${q.alive ? q.worlds : "–"}</td><td class="n">${q.alive ? fmt(q.pop) : "fallen"}</td><td class="n">${q.alive ? fmt(Math.floor(q.fleet / SHIP)) + (q.idleShips > 0 ? " (" + fmt(q.idleShips) + " idle)" : "") : "–"}</td><td class="n">${q.alive ? q.navy + " capital" + (q.manned < q.navy ? " (" + (q.navy - q.manned) + " laid up)" : "") + ", " + q.corv + (q.corv === 1 ? " corvette" : " corvettes") : "–"}</td><td class="n">${q.alive ? fmt(q.cash) : "–"}</td><td class="n">${q.alive ? pct(q.toll) : "–"}</td><td>${!q.alive ? "–" : q.war >= 0 ? "at war with " + esc(g.pols[q.war].name) : ["growing", "threatened", "hungry"][q.mood || 0]}</td></tr>`; }).join("");
}
let logKey = "";
function chronicle() {
  const upto = (S.year + 1) * TPY, evs = g.events.filter(e => e.t < upto && e.kind !== "launch"), key = evs.length + ":" + S.year; if (key === logKey) return; logKey = key;
  $("log").innerHTML = evs.slice(-120).reverse().map(e => `<li data-y="${Math.ceil(e.t / TPY)}" data-w="${e.w ?? -1}"><time>y ${Math.floor(e.t / TPY)}</time><i style="background:${EV_COL[e.kind] || "#909aad"}"></i><span>${esc(e.text)}</span></li>`).join("") || `<li style="cursor:default"><time></time><i></i><span class="sub">Nothing of note yet.</span></li>`;
}
function draw() {
  const f = g.hist[S.year];
  for (const b of $("modes").children) b.setAttribute("aria-pressed", b.dataset.m === S.mode);
  $("good").style.display = S.mode === "price" ? "block" : "none";
  $("year").textContent = "Year " + S.year; $("scrub").max = Math.max(1, last()); $("scrub").value = S.year;
  $("play").textContent = S.playing ? "Pause" : "Play"; $("play").setAttribute("aria-pressed", S.playing);
  const done = g.t >= S.span * TPY; $("status").textContent = done ? `${S.span} years on record · ${f.n} settled worlds in year ${S.year}` : `Writing history: year ${last()} of ${S.span}`;
  drawMap(f); drawTrend(); worldCard(f); polTable(f); chronicle();
}

window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
