import { rng } from "../sim/rng.js"; import * as E from "../sim/econ.js"; import { SECT, NS, G, GOODS, TPY, gi, si } from "../sim/data.js";
import { yields } from "../sim/map.js";
const r = rng(1), w = { i: 0, x: 0, y: 0, name: "Core", size: 8, atm: 6, hyd: 7 };
w.nat = yields(w, r); w.cl = 0; w.lsNeed = 0; w.nat.rare = 1e8; w.nat.rad = 1e6; w.nat.cry = 5e6; w.nat.spice = 5e7;
E.openWorld(w); E.seedEconomy(w, 8e9, 2000);
const show = (process.argv[3] || "ORE,HVY,MAC,PET").split(",");
console.log("seed pe", show.map(g => g + " " + w.pe[gi[g]].toFixed(0)).join("  "));
for (let t = 0; t < (+process.argv[2] || 6); t++) {
  E.plan(w); E.labour(w); E.bids(w); const b = Array.from(w.bid), o = Array.from(w.off), want = Array.from(w.want); E.clear(w); E.produce(w); E.people(w);
  console.log(`t${t} ` + show.map(g => { const i = gi[g]; return `${g} bid ${(b[i] / 1e9).toFixed(1)} off ${o[i].toExponential(2)} want ${want[i].toExponential(2)} p ${w.p[i].toFixed(0)} pe ${w.pe[i].toFixed(0)}`; }).join(" | "));
}
