// How the home worlds fare: node tools/homes.js <years> <seeds> — people, living standard, comforts met, wage against the start.
import { newGalaxy, step, SCENARIOS } from "../sim/galaxy.js";
import { TPY } from "../sim/data.js";
const [years = 300, seeds = "1,2"] = process.argv.slice(2);
for (const scn of SCENARIOS.map(s => s.id)) for (const seed of seeds.split(",")) {
  const g = newGalaxy(scn, +seed); const homes = g.open.filter(i => g.worlds[i].core).map(i => g.worlds[i]); const w0 = homes.map(w => [w.pop, w.wbar]);
  for (let t = 0; t < +years * TPY; t++) step(g);
  console.log(`${scn.padEnd(7)} seed ${seed}: ` + homes.map((w, k) => { const c = w.pool.N + w.own.N > 0 ? w.f.reduce((s, f) => s + f.hh.c * f.L, 0) / Math.max(1, w.f.reduce((s, f) => s + f.L, 0)) : 0;
    return `${w.name} ${(w.pop / 1e9).toFixed(1)}bn (x${(w.pop / w0[k][0]).toFixed(1)}) life ${w.qol.toFixed(2)} comforts ${c.toFixed(2)} idle ${(w.u || 0).toFixed(2)} wage x${(w.wbar / w0[k][1]).toFixed(2)}`; }).join(" | "));
}
