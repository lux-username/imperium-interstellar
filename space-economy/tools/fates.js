// what became of every colony: where it was planted, what it was meant to live by, how long it lasted
import { newGalaxy, step } from "../sim/galaxy.js";
import { TPY } from "../sim/data.js";
const [scn = "crowns", seed = 1, years = 300] = process.argv.slice(2); const g = newGalaxy(scn, +seed);
const live = new Map(), done = []; let seen = 0;
for (let t = 0; t < +years * TPY; t++) { step(g);
  for (; seen < g.events.length; seen++) { const e = g.events[seen], w = g.worlds[e.w];
    if (e.kind === "colony") live.set(e.w, { name: w.name, air: w.lsNeed, land: w.nat.land, t0: e.t, what: (e.text.match(/\((.*)\)/) || [, "-"])[1], n0: w.pop, peak: w.pop });
    if (e.kind === "abandon" && live.has(e.w)) { const c = live.get(e.w); c.t1 = e.t; done.push(c); live.delete(e.w); } }
  if (t % 26 === 0) for (const [i, c] of live) c.peak = Math.max(c.peak, g.worlds[i].pop);
}
const f = x => x >= 1e9 ? (x / 1e9).toFixed(1) + "bn" : x >= 1e6 ? (x / 1e6).toFixed(1) + "M" : x >= 1e3 ? (x / 1e3).toFixed(0) + "k" : x.toFixed(0);
const tab = (rows, title) => { console.log(title); const by = {}; for (const c of rows) { const k = `air ${c.air} ${c.land > 1e8 ? "land" : "bare"} | ${c.what}`; (by[k] = by[k] || []).push(c); }
  for (const [k, v] of Object.entries(by).sort()) console.log(`  ${k.padEnd(52)} n ${String(v.length).padStart(3)}  years ${(v.reduce((s, c) => s + ((c.t1 || +years * TPY) - c.t0) / TPY, 0) / v.length).toFixed(0).padStart(4)}  start ${f(v.reduce((s, c) => s + c.n0, 0) / v.length).padStart(5)}  peak ${f(v.reduce((s, c) => s + c.peak, 0) / v.length)}`); };
tab(done, "ABANDONED"); tab([...live.entries()].map(([i, c]) => ({ ...c, peak: g.worlds[i].pop })), "ALIVE (peak column = people now)");
