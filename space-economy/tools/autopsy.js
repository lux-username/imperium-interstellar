// Autopsy: for every colony on a world where air must be made, the first thing that went wrong and what was wrong when it died.
// Run histories:  node tools/autopsy.js 300 1,2 [throne,crowns,...] > file.jsonl     (years, seeds, scenarios)
// Tabulate:       node tools/autopsy.js table file.jsonl [more files]
import { readFileSync } from "node:fs";
import { newGalaxy, step } from "../sim/galaxy.js";
import { TPY, SECT, gi, si } from "../sim/data.js";

// A trouble counts once it has lasted a quarter of a year without a break.
const LAST = 6;
export const TROUBLES = [
  ["noShip", "No ship called for a year"],
  ["noParts", "Staple works stopped: a material ran out"],
  ["unsold", "Staple works stopped: output piling up unsold"],
  ["noHands", "Staple works stopped: other (no hands taken on)"],
  ["airNone", "Not enough air on sale"],
  ["airDear", "Air on sale, but less than half bought"],
  ["foodNone", "Not enough food on sale"],
  ["foodDear", "Food on sale, but less than half bought"],
  ["jobless", "More than half the people without a wage"],
];
const STAPLE_IDS = ["RARE", "RADM", "CRYM", "SPIC", "PETR", "MINE", "FIBR"], SCARCE = ["rare", "rad", "cry", "spice"];

if (process.argv[2] === "table") table(process.argv.slice(3)); else run();

function run() {
  const years = +(process.argv[2] || 300), seeds = (process.argv[3] || "1").split(",").map(Number), scns = (process.argv[4] || "throne,crowns,twins,rim,marches").split(",");
  const LS = gi.LS, FOOD = gi.FOOD;
  for (const scn of scns) for (const seed of seeds) {
    const g = newGalaxy(scn, seed), W = g.worlds, live = new Map();
    const close = (i, c, how) => { c.end = how; c.age = (g.t - c.t0) / TPY; c.atEnd = TROUBLES.map(([k]) => k).filter(k => c.run[k] >= LAST); delete c.run; delete c.calls; console.log(JSON.stringify(c)); live.delete(i); };
    for (let t = 0; t < years * TPY; t++) {
      step(g);
      for (const a of g.open) { const w = W[a]; if (w.core || live.has(a) || !(w.lsNeed > 0)) continue;
        let st = -1, k = 0; for (const id of STAPLE_IDS) { const f = w.f[si[id]]; if (f.K > k) { k = f.K; st = si[id]; } }
        live.set(a, { scn, seed, name: w.name, kind: w.cl === 2 ? "airless" : "thin air", deposit: SCARCE.some(n => w.nat[n] > 0), staple: st < 0 ? "none" : SECT[st].id, st, t0: g.t, n0: Math.round(w.pop), peak: w.pop, first: null, firstAge: null, ever: [], run: {}, calls: [], n5: 0, in5: {} });
      }
      const callsAt = new Map(); for (const p of g.pols) for (const l of p.mer.legs) if (l.ships > 0) { callsAt.set(l.a, (callsAt.get(l.a) || 0) + l.ships); callsAt.set(l.b, (callsAt.get(l.b) || 0) + l.ships); }
      for (const [i, c] of live) { const w = W[i];
        if (!w.on) { close(i, c, "abandoned"); continue; }
        c.peak = Math.max(c.peak, w.pop); c.calls.push(callsAt.get(i) || 0); if (c.calls.length > TPY) c.calls.shift();
        const age = g.t - c.t0, pop = w.pop, needAir = pop * w.needQ[LS], needFood = pop * w.needQ[FOOD] * (1 - (w.plotShare || 0) * w.pool.N / Math.max(pop, 1e-9));
        const now = {};
        now.noShip = age >= TPY && c.calls.reduce((a, b) => a + b, 0) === 0;
        if (c.st >= 0) { const f = w.f[c.st], sec = SECT[c.st];
          if (f.K > 0 && f.L < 0.2 * f.K) {
            if (sec.ins.some(([k]) => !(f.inp[k] > 1e-9))) now.noParts = true;
            else if (f.out > 6 * Math.max(f.sal, 1e-12) && f.out > 0) now.unsold = true;
            else now.noHands = true; } }
        if (needAir > 0) { if (w.off[LS] < 0.5 * needAir) now.airNone = true; else if (w.vol[LS] < 0.5 * needAir) now.airDear = true; }
        if (needFood > 0) { if (w.off[FOOD] < 0.5 * needFood) now.foodNone = true; else if (w.vol[FOOD] < 0.5 * needFood) now.foodDear = true; }
        now.jobless = (w.plotShare || 0) < 0.5 && w.pool.N > 0.5 * pop;
        if (age < 5 * TPY) { c.n5++; for (const [k] of TROUBLES) if (now[k]) c.in5[k] = (c.in5[k] || 0) + 1; }   // how much of its first five years it spent in each trouble
        for (const [k] of TROUBLES) { c.run[k] = now[k] ? (c.run[k] || 0) + 1 : 0;
          if (c.run[k] === LAST) { if (!c.ever.includes(k)) c.ever.push(k); if (!c.first) { c.first = k; c.firstAge = (age - LAST + 1) / TPY; } } }
      }
    }
    for (const [i, c] of [...live]) close(i, c, "standing");
  }
}

function table(files) {
  const rows = []; for (const f of files) for (const l of readFileSync(f, "utf8").split("\n")) if (l.startsWith("{")) rows.push(JSON.parse(l));
  const label = Object.fromEntries(TROUBLES), pct = (a, b) => b ? Math.round(100 * a / b) + "%" : "-", med = xs => xs.length ? xs.sort((a, b) => a - b)[xs.length >> 1] : NaN;
  const hist = new Set(rows.map(r => r.scn + r.seed)).size;
  console.log(`${rows.length} colonies on worlds where air must be made, in ${hist} histories\n`);
  for (const [name, pick] of [["Airless, with a scarce deposit", r => r.kind === "airless" && r.deposit], ["Airless, no scarce deposit", r => r.kind === "airless" && !r.deposit],
    ["Thin air, with a scarce deposit", r => r.kind === "thin air" && r.deposit], ["Thin air, no scarce deposit", r => r.kind === "thin air" && !r.deposit]]) {
    const all = rows.filter(pick), dead = all.filter(r => r.end === "abandoned"), alive = all.filter(r => r.end === "standing");
    console.log(`## ${name}: ${all.length} planted, ${dead.length} abandoned, ${alive.length} standing`);
    console.log(`   the abandoned lasted ${med(dead.map(r => r.age)).toFixed(0)} years (median) and peaked at ${Math.round(med(dead.map(r => r.peak)))} people; those standing have peaked at ${Math.round(med(alive.map(r => r.peak)))}`);
    console.log(`   ${"trouble".padEnd(50)} first to go wrong   ever, of the dead   at death   ever, of the living`);
    for (const [k] of TROUBLES) console.log(`   ${label[k].padEnd(50)} ${pct(dead.filter(r => r.first === k).length, dead.length).padStart(8)} ${pct(dead.filter(r => r.ever.includes(k)).length, dead.length).padStart(18)} ${pct(dead.filter(r => r.atEnd.includes(k)).length, dead.length).padStart(14)} ${pct(alive.filter(r => r.ever.includes(k)).length, alive.length).padStart(16)}`);
    console.log(`   ${"(none of these)".padEnd(50)} ${pct(dead.filter(r => !r.first).length, dead.length).padStart(8)}`);
    const sh = (rs, k) => { const v = rs.filter(r => r.n5 > 0).map(r => (r.in5[k] || 0) / r.n5); return v.length ? Math.round(100 * v.reduce((a, b) => a + b, 0) / v.length) + "%" : "-"; };
    console.log(`   ${"share of the first five years spent in it".padEnd(50)} ${"the dead".padStart(8)} ${"the living".padStart(18)}`);
    for (const [k] of TROUBLES) console.log(`   ${label[k].padEnd(50)} ${sh(dead, k).padStart(8)} ${sh(alive, k).padStart(18)}`);
    const fa = dead.filter(r => r.first).map(r => r.firstAge); console.log(`   the first trouble came ${med(fa).toFixed(1)} years after landing (median)\n`);
  }
}
