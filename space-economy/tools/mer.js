import { newGalaxy, step } from "../sim/galaxy.js";
import { TPY, GOODS, gi } from "../sim/data.js";
const [scn, seed, ticks, every, goods = "FOOD,MAC,HVY,PET"] = process.argv.slice(2); const g = newGalaxy(scn, +seed);
const f3 = x => !isFinite(x) ? "inf" : Math.abs(x) >= 1e9 ? (x / 1e9).toFixed(1) + "G" : Math.abs(x) >= 1e6 ? (x / 1e6).toFixed(1) + "M" : Math.abs(x) >= 1e3 ? (x / 1e3).toFixed(1) + "k" : x.toFixed(1);
for (let t = 0; t <= +ticks; t++) {
  step(g);
  if (t % +every === 0) { const w = g.worlds[g.open[0]], m = g.pols[w.pol].mer;
    console.log(`t${t} ships ${m.ships} idle ${m.idle} cash ${f3(m.cash)} fund ${f3(m.fund)} out ${f3(m.out)} rr ${m.rr.toFixed(3)} util ${m.util.toFixed(2)} prof ${f3(m.prof)} crewL ${f3(w.f[21].L)} FULseen ${w.seen[gi.FUL].toFixed(2)} p ${f3(w.pe[gi.FUL])}`);
    for (const l of m.legs) { const b = g.worlds[l.b]; console.log(`   -> ${b.name} d${l.d} ships ${l.ships} ff ${(l.ff || 0).toFixed(2)} fuel in port ${f3(m.dep[l.fat] || 0)} oh ${f3(l.oh)} pf ${w.portFrac.toFixed(2)}/${b.portFrac.toFixed(2)} | ` + goods.split(",").map(id => { const k = gi[id]; return `${id} out f${f3(l.f[0][k])} h${f3(l.hold[0][k])} ps${f3(w.pe[k])} pd${f3(b.pe[k])}${b.seen[k] > .5 ? "" : "?"} back f${f3(l.f[1][k])} h${f3(l.hold[1][k])}`; }).join(" | ")); }
  }
}
