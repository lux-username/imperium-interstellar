import { rng } from "../sim/rng.js"; import * as E from "../sim/econ.js"; import { SECT, NS, G, GOODS, TPY, gi, si } from "../sim/data.js";
import { yields } from "../sim/map.js";
const r = rng(1), w = { i: 0, x: 0, y: 0, name: "Core", size: 8, atm: 6, hyd: 7 };
w.nat = yields(w, r); w.cl = 0; w.lsNeed = 0; w.nat.rare = 1e8; w.nat.rad = 1e6; w.nat.cry = 5e6; w.nat.spice = 5e7;
E.openWorld(w); E.seedEconomy(w, 8e9, 2000);
const at = process.argv.slice(2).map(Number);
for (let t = 0; t <= Math.max(...at); t++) {
  E.plan(w); E.labour(w); E.bids(w); E.clear(w); E.produce(w); E.people(w);
  if (at.includes(t)) {
    console.log(`--- t${t} wbar ${w.wbar.toFixed(0)} u ${w.u.toFixed(2)} qol ${w.qol.toFixed(2)} own$ ${(w.own.hh.m / 1e12).toFixed(1)}`);
    SECT.forEach((s, i) => { const f = w.f[i]; if (!s.out || f.K <= 0) return; const lab = s.nat ? f.q : f.y * Math.min(f.L, f.K); let lim = "";
      for (const [g, a] of s.ins) if (f.inp[g] < a * lab * 0.5) lim += GOODS[g].id + " ";
      console.log(s.id.padEnd(5), "L", (f.L / 1e6).toFixed(1).padStart(7), "Ld", (f.Ld / 1e6).toFixed(1).padStart(7), "w", f.wage.toFixed(0).padStart(5), "avp", f.avp.toFixed(0).padStart(7), "q/lab", (f.q / (lab || 1)).toFixed(2), "cash", (f.cash / 1e9).toFixed(1).padStart(7), "rev", (f.rev / 1e9).toFixed(1).padStart(7), "stock", (f.out / (f.q || 1)).toFixed(1), "p", w.p[s.o].toFixed(0), "pe", w.pe[s.o].toFixed(0), "r", f.r.toFixed(2), "short:", lim); });
  }
}
