// Autopsy: for every colony on a world where air must be made, the first thing that went wrong and what was wrong when it died.
// Run histories:  node tools/autopsy.js 300 1,2 [throne,crowns,...] > file.jsonl     (years, seeds, scenarios)
// Tabulate:       node tools/autopsy.js table file.jsonl [more files]
import { readFileSync } from "node:fs";
import { newGalaxy, step } from "../sim/galaxy.js";
import { TPY, SECT, GOODS, PART, gi, si } from "../sim/data.js";

// A trouble counts once it has lasted a quarter of a year without a break.
const LAST = 6;
export const TROUBLES = [
  ["noShip", "No ship called for a year"],
  ["noPartsShip", "Staple idle for want of a material, ships calling"],
  ["noPartsAlone", "Staple idle for want of a material, no ship"],
  ["unsoldShip", "Staple idle, output unsold, ships calling"],
  ["unsoldAlone", "Staple idle, output unsold, no ship that quarter"],
  ["noHands", "Staple idle: other (no hands taken on)"],
  ["airNone", "Not enough air on sale"],
  ["airPoor", "Air on sale and unbought: people have not the money"],
  ["airHeld", "Air on sale and unbought: they have, it is not spent"],
  ["foodNone", "Not enough food on sale"],
  ["foodPoor", "Food on sale and unbought: people have not the money"],
  ["foodHeld", "Food on sale and unbought: they have, it is not spent"],
  ["jobless", "More than half the people without a wage"],
  ["joblessNew", "The same, within a year of landing"],
];
const STAPLE_IDS = ["RARE", "RADM", "CRYM", "SPIC", "PETR", "MINE", "FIBR"], SCARCE = ["rare", "rad", "cry", "spice"];

if (process.argv[2] === "table") table(process.argv.slice(3)); else run();

function note(c, k, v) { if (!Number.isFinite(v)) return; const a = c.notes[k] || (c.notes[k] = [0, 0]); a[0] += v; a[1]++; }

function run() {
  const years = +(process.argv[2] || 300), seeds = (process.argv[3] || "1").split(",").map(Number), scns = (process.argv[4] || "throne,crowns,twins,rim,marches").split(",");
  const LS = gi.LS, FOOD = gi.FOOD;
  for (const scn of scns) for (const seed of seeds) {
    const g = newGalaxy(scn, seed), W = g.worlds, live = new Map();
    const close = (i, c, how) => { c.end = how; c.age = (g.t - c.t0) / TPY; c.atEnd = TROUBLES.map(([k]) => k).filter(k => c.run[k] >= LAST); delete c.run; delete c.calls; for (const k in c.notes) c.notes[k] = c.notes[k][0] / c.notes[k][1]; console.log(JSON.stringify(c)); live.delete(i); };
    for (let t = 0; t < years * TPY; t++) {
      step(g);
      for (const a of g.open) { const w = W[a]; if (w.core || live.has(a) || !(w.lsNeed > 0)) continue;
        let st = -1, k = 0; for (const id of STAPLE_IDS) { const f = w.f[si[id]]; if (f.K > k) { k = f.K; st = si[id]; } }
        live.set(a, { scn, seed, name: w.name, kind: w.cl === 2 ? "airless" : "thin air", deposit: SCARCE.some(n => w.nat[n] > 0), staple: st < 0 ? "none" : SECT[st].id, st, t0: g.t, n0: Math.round(w.pop), peak: w.pop, first: null, firstAge: null, ever: [], run: {}, calls: [], n5: 0, in5: {}, notes: {}, partOf: {} });
      }
      const callsAt = new Map(); for (const p of g.pols) for (const l of p.mer.legs) if (l.ships > 0) { callsAt.set(l.a, (callsAt.get(l.a) || 0) + l.ships); callsAt.set(l.b, (callsAt.get(l.b) || 0) + l.ships); }
      for (const [i, c] of live) { const w = W[i];
        if (!w.on) { close(i, c, "abandoned"); continue; }
        c.peak = Math.max(c.peak, w.pop); c.calls.push(callsAt.get(i) || 0); if (c.calls.length > TPY) c.calls.shift();
        const age = g.t - c.t0, pop = w.pop, needAir = pop * w.needQ[LS], needFood = pop * w.needQ[FOOD] * (1 - (w.plotShare || 0) * w.pool.N / Math.max(pop, 1e-9));
        const now = {}, ships = c.calls.slice(-LAST).some(x => x > 0);
        now.noShip = age >= TPY && c.calls.reduce((a, b) => a + b, 0) === 0;
        if (c.st >= 0) { const f = w.f[c.st], sec = SECT[c.st];
          if (f.K > 0 && f.L < 0.2 * f.K) {
            if (sec.ins.some(([k]) => !(f.inp[k] > 1e-9))) { now[ships ? "noPartsShip" : "noPartsAlone"] = true; if (ships) { note(c, "partsCash", f.cash > 13 * f.wage * Math.max(f.L, 1) ? 1 : 0);
                // the material it lacks: is any on sale here, is any on sale at the capital, what it is talked of at here against there, and how big the merchants' lines in are against what the works would use with its places filled
                const hw = W[g.pols[w.pol].cap];
                for (const [k, a] of sec.ins) if (!(f.inp[k] > 1e-9)) { const use = f.K * sec.prod / TPY * a; let line = 0, held = 0;
                  for (const l of g.pols[w.pol].mer.legs) { if (l.a === i) { line += l.n[1][k]; held += l.hold[1][k]; } else if (l.b === i) { line += l.n[0][k]; held += l.hold[0][k]; } }
                  note(c, "partHere", w.off[k] > 0.5 * use ? 1 : 0); note(c, "partAtCapital", hw.on && hw.off[k] > use ? 1 : 0); note(c, "partPrice", hw.on && hw.pe[k] > 0 ? w.pe[k] / hw.pe[k] : NaN);
                  note(c, "partLine", line / use); note(c, "partLanded", held / use); note(c, "partBid", f.blim[k] / w.pe[k]); c.partOf[GOODS[k].id] = (c.partOf[GOODS[k].id] || 0) + 1; } } }
            else if (f.out > 6 * Math.max(f.sal, 1e-12) && f.out > 0) { now[ships ? "unsoldShip" : "unsoldAlone"] = true;
              if (ships) { // what the works asks against what the good fetches at the capital, and how big the merchants' lines out are against what it could dig with its places filled
                const o = sec.o, hw = W[g.pols[w.pol].cap]; let line = 0; for (const l of g.pols[w.pol].mer.legs) { if (l.a === i) line += l.n[0][o]; else if (l.b === i) line += l.n[1][o]; }
                note(c, "askOverCapital", hw.on && hw.pe[o] > 0 ? f.rsv / hw.pe[o] : NaN); note(c, "askOverHere", w.pe[o] > 0 ? f.rsv / w.pe[o] : NaN); note(c, "lineOverStock", line / f.out); note(c, "stockFortnights", f.out / Math.max(f.K * sec.prod / TPY, 1e-12)); } }
            else now.noHands = true; } }
        let hm = w.pool.hh.m + w.own.hh.m; for (const f of w.f) hm += f.hh.m;   // what the households hold between them
        if (needAir > 0) { if (w.off[LS] < 0.5 * needAir) now.airNone = true; else if (w.vol[LS] < 0.5 * needAir) { now[hm < needAir * w.pe[LS] ? "airPoor" : "airHeld"] = true;
          // whose money it is: what each kind of household holds a head, against what a fortnight's air costs a head
          const cost = w.needQ[LS] * w.pe[LS]; let wm = 0, wn = 0; for (const f of w.f) { wm += f.hh.m; wn += f.L; }
          note(c, "airOwners", w.own.N > 0 ? w.own.hh.m / w.own.N / cost : NaN); note(c, "airWaged", wn > 0 ? wm / (wn / PART) / cost : NaN); note(c, "airUnwaged", w.pool.N > 0 ? w.pool.hh.m / w.pool.N / cost : NaN);
          note(c, "airUnwagedShare", w.pool.N / pop); note(c, "airAsk", w.f[si.LIFE].rsv / w.pe[LS]); note(c, "airPrice", w.pe[LS] / W[g.pols[w.pol].cap].pe[LS] ); note(c, "airWageShare", cost / Math.max(w.wbar * PART, 1e-12)); } }
        if (needFood > 0) { if (w.off[FOOD] < 0.5 * needFood) now.foodNone = true; else if (w.vol[FOOD] < 0.5 * needFood) now[hm < needFood * w.pe[FOOD] + needAir * w.pe[LS] ? "foodPoor" : "foodHeld"] = true; }
        now.jobless = (w.plotShare || 0) < 0.5 && w.pool.N > 0.5 * pop; now.joblessNew = now.jobless && age < TPY;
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
    console.log(`   ${"trouble".padEnd(56)} first to go wrong   ever, of the dead   at death   ever, of the living`);
    for (const [k] of TROUBLES) console.log(`   ${label[k].padEnd(56)} ${pct(dead.filter(r => r.first === k).length, dead.length).padStart(8)} ${pct(dead.filter(r => r.ever.includes(k)).length, dead.length).padStart(18)} ${pct(dead.filter(r => r.atEnd.includes(k)).length, dead.length).padStart(14)} ${pct(alive.filter(r => r.ever.includes(k)).length, alive.length).padStart(16)}`);
    console.log(`   ${"(none of these)".padEnd(56)} ${pct(dead.filter(r => !r.first).length, dead.length).padStart(8)}`);
    const sh = (rs, k) => { const v = rs.filter(r => r.n5 > 0).map(r => (r.in5[k] || 0) / r.n5); return v.length ? Math.round(100 * v.reduce((a, b) => a + b, 0) / v.length) + "%" : "-"; };
    console.log(`   ${"share of the first five years spent in it".padEnd(56)} ${"the dead".padStart(8)} ${"the living".padStart(18)}`);
    for (const [k] of TROUBLES) console.log(`   ${label[k].padEnd(56)} ${sh(dead, k).padStart(8)} ${sh(alive, k).padStart(18)}`);
    const nm = k => { const v = all.map(r => r.notes && r.notes[k]).filter(Number.isFinite); return v.length ? `${med(v).toPrecision(2)} (median of ${v.length} colonies)` : "-"; };
    console.log(`   while the staple sat unsold with ships calling: the least the works would take was ${nm("askOverCapital")} of the capital's price and ${nm("askOverHere")} of the price last paid on its own world;`);
    console.log(`     the merchants' lines out were ${nm("lineOverStock")} of the stock a fortnight; the stock was ${nm("stockFortnights")} fortnights of full output`);
    console.log(`   while it stood idle for want of a material with ships calling: share of that time it had half a year's wages in hand ${nm("partsCash")}`);
    console.log(`     the material was on sale on the colony ${nm("partHere")} of that time and at the capital ${nm("partAtCapital")}; it last sold here at ${nm("partPrice")} times the capital's price, and the works would have paid up to ${nm("partBid")} times that;`);
    console.log(`     the merchants' lines in carried ${nm("partLine")} of what the works would use, and ${nm("partLanded")} fortnights' use lay landed and unsold`);
    const po = {}; for (const r of all) for (const k in r.partOf || {}) po[k] = (po[k] || 0) + r.partOf[k]; console.log(`     which material: ${Object.entries(po).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + " " + v).join(", ") || "-"} (fortnights)`);
    console.log(`   while air was on sale and unbought: a fortnight's air cost ${nm("airWageShare")} of a hand's pay for himself and one dependant; money held a head, in fortnights of air: owners ${nm("airOwners")}, the waged ${nm("airWaged")}, the unwaged ${nm("airUnwaged")};`);
    console.log(`     the unwaged were ${nm("airUnwagedShare")} of the people; the least the air works would take was ${nm("airAsk")} of the price last paid; air last sold at ${nm("airPrice")} times the capital's price`);
    const fa = dead.filter(r => r.first).map(r => r.firstAge); console.log(`   the first trouble came ${med(fa).toFixed(1)} years after landing (median)\n`);
  }
}
