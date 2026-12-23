import { rng } from "../sim/rng.js"; import * as E from "../sim/econ.js"; import { SECT, NS, G, GOODS, TPY, gi, si } from "../sim/data.js";
import { yields } from "../sim/map.js";
const r = rng(1), w = { i: 0, x: 0, y: 0, name: "Core", size: 8, atm: 6, hyd: 7 };
w.nat = yields(w, r); w.cl = 0; w.lsNeed = 0; w.nat.rare = 1e8; w.nat.rad = 1e6; w.nat.cry = 5e6; w.nat.spice = 5e7;
E.openWorld(w); E.seedEconomy(w, 8e9, 2000);
const show = (process.argv[3] || "FARM,SERV,MACH,HEAV").split(",");
for (let t = 0; t < (+process.argv[2] || 12); t++) {
  E.plan(w); E.labour(w); E.bids(w); E.clear(w); E.produce(w); E.people(w);
  let fc = 0, hm = 0; for (const f of w.f) { fc += f.cash + f.inv; hm += f.hh.m; }
  console.log(`t${t} wbar ${w.wbar.toFixed(0)} u ${w.u.toFixed(3)} pool ${(w.pool.N / 1e9).toFixed(2)} qol ${w.qol.toFixed(2)} firm$ ${(fc / 1e12).toFixed(2)} hh$ ${(hm / 1e12).toFixed(2)} own$ ${(w.own.hh.m / 1e12).toFixed(2)} st$ ${(w.st.cash / 1e12).toFixed(2)} pool$ ${(w.pool.hh.m / 1e12).toFixed(2)}`);
  for (const id of show) { const f = w.f[si[id]], s = SECT[si[id]]; console.log(`   ${id} L ${(f.L / 1e6).toFixed(1)} Ld ${(f.Ld / 1e6).toFixed(1)} K ${(f.K / 1e6).toFixed(1)} w ${f.wage.toFixed(0)} avp ${f.avp.toFixed(0)} cash ${(f.cash / 1e9).toFixed(1)} rev ${(f.rev / 1e9).toFixed(1)} q ${f.q.toExponential(2)} p ${w.p[s.o].toFixed(0)} pe ${w.pe[s.o].toFixed(0)} r ${f.r.toFixed(2)}`); }
}
