// One closed world: does it settle?
import { rng } from "../sim/rng.js"; import { makeMap } from "../sim/map.js"; import * as E from "../sim/econ.js"; import { SECT, NS, G, GOODS, TPY, gi } from "../sim/data.js";
const r = rng(1), w = { i: 0, x: 0, y: 0, name: "Core", size: 8, atm: 6, hyd: 7 };
import { yields, climate } from "../sim/map.js"; w.nat = yields(w, r); w.cl = 0; w.lsNeed = 0; w.nat.rare = 1e8; w.nat.rad = 1e6; w.nat.cry = 5e6; w.nat.spice = 5e7;
E.openWorld(w); const pop = +process.argv[2] || 8e9; E.seedEconomy(w, pop, 2000);
const M0 = E.moneyOf(w), years = +process.argv[3] || 40;
for (let t = 0; t <= years * TPY; t++) {
  if (t % (TPY * 5) === 0) {
    const emp = SECT.map((s, i) => w.f[i].L).reduce((a, b) => a + b, 0);
    console.log(`y${t / TPY} pop ${(E.popOf(w) / 1e9).toFixed(2)}bn qol ${w.qol.toFixed(2)} wbar ${w.wbar.toFixed(1)} u ${(w.u || 0).toFixed(3)} pool ${(w.pool.N / 1e9).toFixed(2)} food ${w.pe[gi.FOOD].toFixed(0)} svc ${w.pe[gi.SVC].toFixed(0)} mac ${w.pe[gi.MAC].toFixed(0)} drift ${((E.moneyOf(w) - M0) / M0).toExponential(1)} own$ ${(w.own.hh.m / M0).toFixed(2)} st$ ${(w.st.cash / M0).toFixed(2)}`);
  }
  E.plan(w); E.labour(w); E.bids(w); E.clear(w); E.produce(w); E.people(w);
}
console.log("line        L(M)   K/L  wage   r     q/yr");
SECT.forEach((s, i) => { const f = w.f[i]; if (f.L > 0 || f.K > 0) console.log(s.id.padEnd(6), (f.L / 1e6).toFixed(1).padStart(9), (f.K / (f.L || 1)).toFixed(2).padStart(5), f.wage.toFixed(0).padStart(6), f.r.toFixed(2).padStart(6), (f.q * TPY).toExponential(2), "n", f.hh.n.toFixed(2), "c", f.hh.c.toFixed(2)); });
console.log("prices", GOODS.map((g, i) => g.id + ":" + w.pe[i].toFixed(0)).join(" "));
