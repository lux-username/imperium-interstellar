import { rng } from "../sim/rng.js"; import * as E from "../sim/econ.js"; import { SECT, NS, G, GOODS, TPY, gi, si } from "../sim/data.js";
import { yields } from "../sim/map.js";
for (const k of (process.env.X || "").split(",")) if (k) globalThis[k] = 1;
const r = rng(1), w = { i: 0, x: 0, y: 0, name: "Core", size: 8, atm: 6, hyd: 7 };
w.nat = yields(w, r); w.cl = 0; w.lsNeed = 0; w.nat.rare = 1e8; w.nat.rad = 1e6; w.nat.cry = 5e6; w.nat.spice = 5e7;
E.openWorld(w); E.seedEconomy(w, +process.argv[4] || 8e9, 2000);
const every = +process.argv[3] || 26, f = id => w.f[si[id]], P = id => w.pe[gi[id]].toFixed(0);
for (let t = 0; t <= (+process.argv[2] || 12) * 26; t++) {
  E.plan(w); E.labour(w); E.bids(w); E.clear(w); E.produce(w); E.people(w);
  if (t % every === 0) { let K = 0, L = 0, inv = 0; for (const x of w.f) { K += x.K; L += x.L; inv += x.inv; }
    console.log(`y${(t / 26).toFixed(1)} pop ${(w.pop / 1e9).toFixed(2)} qol ${w.qol.toFixed(2)} w ${w.wbar.toFixed(0)} u ${w.u.toFixed(2)} pool ${(w.pool.N / 1e9).toFixed(2)} n/c serv ${f("SERV").hh.n.toFixed(2)}/${f("SERV").hh.c.toFixed(2)} pool ${w.pool.hh.n.toFixed(2)} | FOOD ${P("FOOD")} WAT ${P("WAT")} HVY ${P("HVY")} MAC ${P("MAC")} ELE ${P("ELE")} BAS ${P("BAS")} SVC ${P("SVC")} | K/L ${(K / L).toFixed(2)} machL ${(f("MACH").L / 1e6).toFixed(0)} heavL ${(f("HEAV").L / 1e6).toFixed(0)} servL ${(f("SERV").L / 1e6).toFixed(0)} farmL ${(f("FARM").L / 1e6).toFixed(0)} hydL ${(f("HYD").L / 1e6).toFixed(0)} own ${(w.own.hh.m / 1e12).toFixed(1)} | wage ${(w.fl.wage/1e9).toFixed(0)} div ${(w.fl.div/1e9).toFixed(0)} build ${(w.fl.build/1e9).toFixed(0)} top ${(w.fl.top/1e9).toFixed(0)} repl ${(w.fl.repl/1e9).toFixed(0)}`); }
}
