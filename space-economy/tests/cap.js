import { rng } from "../sim/rng.js"; import * as E from "../sim/econ.js"; import { SECT, NS, G, GOODS, TPY, gi, si } from "../sim/data.js";
import { yields } from "../sim/map.js";
const r = rng(1), w = { i: 0, x: 0, y: 0, name: "Core", size: 8, atm: 6, hyd: 7 };
w.nat = yields(w, r); w.cl = 0; w.lsNeed = 0; w.nat.rare = 1e8; w.nat.rad = 1e6; w.nat.cry = 5e6; w.nat.spice = 5e7;
E.openWorld(w); E.seedEconomy(w, 8e9, 2000);
const T = (+process.argv[2] || 60) * 26, show = () => { console.log(`--- y${(w.t / 26).toFixed(0)} wbar ${w.wbar.toFixed(0)}`);
  SECT.forEach((s, i) => { const f = w.f[i]; if (!s.out || f.K <= 0) return; const kp = s.kit[0] * w.pl[gi.MAC] + s.kit[1] * w.pl[gi.HVY];
    console.log(s.id.padEnd(5), "L", (f.L / 1e6).toFixed(1).padStart(7), "K", (f.K / 1e6).toFixed(1).padStart(7), "Ld", (f.Ld / 1e6).toFixed(1).padStart(7), "w", f.wage.toFixed(0).padStart(4), "avp", f.avp.toFixed(0).padStart(6), "r", f.r.toFixed(2).padStart(6), "bv", (f.bv / 1e12).toFixed(2).padStart(6), "K*kitP", (f.K * kp / 1e12).toFixed(2).padStart(6), "inv", (f.inv / 1e9).toFixed(0).padStart(4), "aff/L", (f.cash / ((f.wage + f.y * f.cin) * f.L + 1)).toFixed(2), "stock/sal", ((s.o === gi.SVC ? f.q : f.out * 0.25) / (f.sal + 1)).toFixed(2), "p/c", (w.p[s.o] / f.c).toFixed(2), "V", (f.V / 1e6).toFixed(1), "use", s.nat ? (f.q * 26 / w.nat[s.nat]).toFixed(2) : ""); }); };
for (let t = 0; t <= T; t++) { w.t = t; E.plan(w); E.labour(w); E.bids(w); E.clear(w); E.produce(w); E.people(w); if (t === 0 || t === T) show(); }
