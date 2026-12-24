// node tests/col.js <scenario> <seed> <worldOrder> <year,year,...>   : one settled world in detail (worldOrder = order of settlement, 0 = first core)
import { newGalaxy, step } from "../sim/galaxy.js";
import { TPY, SECT, GOODS, G, gi } from "../sim/data.js";
const [scn, seed, k, ys] = process.argv.slice(2); const g = newGalaxy(scn, +seed), years = ys.split(",").map(Number);
const f3 = x => !isFinite(x) ? "inf" : Math.abs(x) >= 1e12 ? (x / 1e12).toFixed(1) + "T" : Math.abs(x) >= 1e9 ? (x / 1e9).toFixed(1) + "G" : Math.abs(x) >= 1e6 ? (x / 1e6).toFixed(1) + "M" : Math.abs(x) >= 1e3 ? (x / 1e3).toFixed(1) + "k" : x.toFixed(1);
for (let y = 0; y <= years[years.length - 1]; y++) {
  if (years.includes(y) && g.open[+k] !== undefined) {
    const w = g.worlds[g.open[+k]];
    console.log(`--- y${y} ${w.name} ${w.size}${w.atm.toString(16)}${w.hyd.toString(16)} pop ${f3(w.pop)} qol ${w.qol.toFixed(2)} wbar ${f3(w.wbar)} u ${(w.u || 0).toFixed(2)} plot ${w.plotShare.toFixed(2)} pool ${f3(w.pool.N)} $${f3(w.pool.hh.m)} n ${w.pool.hh.n.toFixed(2)} own $${f3(w.own.hh.m)} st $${f3(w.st.cash)} pf ${w.portFrac.toFixed(2)} house H ${f3(w.mer.H)} $${f3(g.pols[w.pol].mer.cash)} came ${f3(w.cameY || 0)} land ${f3(w.nat.land)}`);
    SECT.forEach((s, i) => { const f = w.f[i]; if (f.K > 0 || f.L > 0) console.log(`  ${s.id.padEnd(5)} L ${f3(f.L).padStart(7)} K ${f3(f.K).padStart(7)} Ld ${f3(f.Ld).padStart(7)} w ${f3(f.wage).padStart(7)} avp ${f3(f.avp).padStart(7)} r ${f.r.toFixed(2).padStart(6)} rr ${f.rr.toFixed(2).padStart(6)} cash ${f3(f.cash).padStart(7)} inv ${f3(f.inv).padStart(7)} out ${f3(f.out).padStart(7)} q ${f3(f.q).padStart(7)} sal ${f3(f.sal).padStart(7)} n ${f.hh.n.toFixed(2)} c ${f.hh.c.toFixed(2)}`); });
    console.log("  " + GOODS.map((gd, i) => `${gd.id} ${f3(w.pe[i])}${w.seen[i] > 0.5 ? "" : "?"} d${f3(w.dem[i])} i${f3(w.imp[i])} x${f3(w.exp[i])}`).join(" | "));
  }
  for (let i = 0; i < TPY; i++) step(g);
}
