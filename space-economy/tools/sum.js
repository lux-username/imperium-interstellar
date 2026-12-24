// one line per scenario and seed: does the quadrant hold together over the centuries?
import { newGalaxy, step, money, SCENARIOS } from "../sim/galaxy.js";
import { TPY } from "../sim/data.js";
const years = +(process.argv[2] || 300), seeds = (process.argv[3] || "1,2").split(",").map(Number), only = process.argv[4];
const f3 = x => !isFinite(x) ? "inf" : Math.abs(x) >= 1e9 ? (x / 1e9).toFixed(1) + "bn" : Math.abs(x) >= 1e6 ? (x / 1e6).toFixed(1) + "M" : Math.abs(x) >= 1e3 ? (x / 1e3).toFixed(0) + "k" : x.toFixed(0);
for (const { id } of SCENARIOS) { if (only && only !== id) continue; for (const seed of seeds) {
  const g = newGalaxy(id, seed), m0 = money(g); let bad = 0, maxW = 0;
  for (let t = 0; t < years * TPY; t++) { step(g); maxW = Math.max(maxW, g.open.length); if (t % 26 === 0) for (const a of g.open) { const w = g.worlds[a]; if (!isFinite(w.pop) || !isFinite(w.wbar) || w.pop < 0) bad++; } }
  const W = g.open.map(a => g.worlds[a]), kinds = {}; for (const e of g.events) kinds[e.kind] = (kinds[e.kind] || 0) + 1;
  const pops = W.map(w => w.pop).sort((a, b) => b - a), tons = g.pols.reduce((s, p) => s + (p.mer.tons || 0) * TPY, 0);
  console.log(`${id.padEnd(7)} seed ${seed} y${years}: worlds ${W.length} (most ${maxW}) people ${f3(pops.reduce((a, b) => a + b, 0))} [${pops.slice(0, 8).map(f3).join(" ")}${pops.length > 8 ? " …" : ""}] over10k ${pops.filter(p => p > 1e4).length} trade ${f3(tons)}t/y ships ${g.pols.filter(p => p.alive).map(p => Math.round(p.mer.H / 1e5)).sort((a, b) => b - a).slice(0, 4).join("/")} capital ${g.pols.filter(p => p.alive).map(p => p.ships.length).sort((a, b) => b - a).slice(0, 4).join("/")} corvettes ${g.pols.filter(p => p.alive).map(p => p.corv.length).sort((a, b) => b - a).slice(0, 4).join("/")} drift ${((money(g) - m0) / m0).toExponential(1)} bad ${bad} overdrawn ${(g.neg / m0).toExponential(1)} empires ${g.pols.filter(p => p.alive).length}/${g.pols.length} | ${Object.entries(kinds).map(([k, v]) => k + " " + v).join(", ")}`);
} }
