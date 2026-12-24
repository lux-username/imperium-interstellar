// find the first number that stops being a number
import { newGalaxy, step } from "../sim/galaxy.js";
import { GOODS, SECT } from "../sim/data.js";
const [scn, seed, years] = process.argv.slice(2); const g = newGalaxy(scn, +seed);
const bad = x => x !== undefined && !Number.isFinite(x);
for (let t = 0; t < +years * 26; t++) {
  step(g); const out = [];
  for (const a of g.open) { const w = g.worlds[a], n = w.name;
    for (let k = 0; k < GOODS.length; k++) { if (bad(w.pe[k]) || w.pe[k] > 1e15) out.push(`${n} pe ${GOODS[k].id} ${w.pe[k]}`); if (bad(w.p[k])) out.push(`${n} p ${GOODS[k].id}`); if (bad(w.bid[k])) out.push(`${n} bid ${GOODS[k].id}`); if (bad(w.off[k])) out.push(`${n} off ${GOODS[k].id}`); if (bad(w.dem[k])) out.push(`${n} dem ${GOODS[k].id}`); }
    w.f.forEach((f, s) => { if (s === 21) return; for (const key of ["L", "K", "Ld", "wage", "cash", "inv", "out", "q", "bv", "c", "avp", "sal", "rr"]) if (bad(f[key])) out.push(`${n} ${SECT[s].id}.${key} ${f[key]}`); if (bad(f.hh.m)) out.push(`${n} ${SECT[s].id}.hh.m`); });
    for (const key of ["pop", "wbar", "qol"]) if (bad(w[key])) out.push(`${n} ${key}`);
    if (bad(w.st.cash)) out.push(`${n} st.cash`); if (bad(w.pool.N) || bad(w.pool.hh.m)) out.push(`${n} pool`); if (bad(w.own.hh.m)) out.push(`${n} own`);
    const m = g.pols[w.pol].mer; for (const key of ["cash", "fund", "H", "bv", "rr", "out"]) if (bad(m[key])) out.push(`${n} mer.${key} ${m[key]}`);
    for (const l of m.legs) { if (bad(l.oh) || bad(l.hull) || bad(l.tank)) out.push(`${n} leg oh ${l.oh} hull ${l.hull} tank ${l.tank}`); for (let d = 0; d < 2; d++) for (let k = 0; k < GOODS.length; k++) if (bad(l.f[d][k]) || bad(l.hold[d][k]) || bad(l.bid[d][k])) out.push(`${n} leg->${g.worlds[l.b].name} ${GOODS[k].id} f ${l.f[d][k]} hold ${l.hold[d][k]} bid ${l.bid[d][k]}`); }
  }
  if (out.length) { console.log(`t${t} (y${(t / 26).toFixed(1)})`); console.log(out.slice(0, 25).join("\n")); break; }
}
