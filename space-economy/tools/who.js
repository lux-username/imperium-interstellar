import { newGalaxy, step, money } from "../sim/galaxy.js";
import { TPY, SECT, gi } from "../sim/data.js";
const [scn, seed, ys] = process.argv.slice(2); const g = newGalaxy(scn, +seed), years = ys.split(",").map(Number);
const f3 = x => !isFinite(x) ? "inf" : Math.abs(x) >= 1e12 ? (x / 1e12).toFixed(2) + "T" : Math.abs(x) >= 1e9 ? (x / 1e9).toFixed(1) + "G" : Math.abs(x) >= 1e6 ? (x / 1e6).toFixed(1) + "M" : x.toFixed(0);
for (let y = 0; y <= years[years.length - 1]; y++) {
  if (years.includes(y)) for (const a of g.open) { const w = g.worlds[a]; let hh = w.pool.hh.m, fc = 0, fi = 0, top = ""; const arr = [];
    w.f.forEach((f, i) => { hh += f.hh.m; if (i !== 21) fc += f.cash; fi += f.inv; arr.push([SECT[i].id, f.cash + f.inv]); }); arr.sort((x, z) => z[1] - x[1]);
    console.log(`y${y} ${w.name.padEnd(9)} total ${f3(money(g))} | households ${f3(hh)} owners ${f3(w.own.hh.m)} firms cash ${f3(fc)} plantfunds ${f3(fi)} state ${f3(w.st.cash)} house ${f3(g.pols[w.pol].mer.cash + g.pols[w.pol].mer.fund)} | biggest ${arr.slice(0, 4).map(x => x[0] + " " + f3(x[1])).join(", ")} | wbar ${w.wbar.toFixed(0)} u ${(w.u||0).toFixed(2)} FOOD ${f3(w.pe[0])}`); }
  for (let i = 0; i < TPY; i++) step(g);
}
