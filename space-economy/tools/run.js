// node tests/run.js <scenario> <seed> <years> [everyYears]
import { newGalaxy, step, money, portClass } from "../sim/galaxy.js";
import { TPY, gi, si, SECT, GOODS } from "../sim/data.js";
const [scn = "throne", seed = "1", years = "100", every = "10"] = process.argv.slice(2);
const g = newGalaxy(scn, +seed), t0 = Date.now();
const fmt = x => x >= 1e9 ? (x / 1e9).toFixed(2) + "bn" : x >= 1e6 ? (x / 1e6).toFixed(1) + "M" : x >= 1e3 ? (x / 1e3).toFixed(0) + "k" : x.toFixed(0);
function show() {
  const m = money(g), W = g.worlds;
  let bad = 0; for (const a of g.open) { const w = W[a]; for (const k in w.pe) if (!isFinite(w.pe[k])) bad++; if (!isFinite(w.pop)) bad++; }
  console.log(`== y${g.t / TPY} worlds ${g.open.length} money drift ${((m - g.money0) / g.money0).toExponential(1)} neg ${g.neg} nan ${bad} events ${g.events.length} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  for (const a of g.open) {
    const w = W[a], h = g.pols[w.pol].mer, f = g.hist[g.hist.length - 1], tons = f.v[a * 13 + 4];
    console.log(`  ${w.name.padEnd(10)} ${w.size}${w.atm.toString(16)}${w.hyd.toString(16)} pol${w.pol} pop ${fmt(w.pop).padStart(8)} qol ${w.qol.toFixed(2)} w ${w.wbar.toFixed(0).padStart(5)} u ${(w.u || 0).toFixed(2)} port ${portClass(tons)} ${fmt(tons).padStart(7)}t/y hull ${fmt(h.H).padStart(7)} util ${h.util.toFixed(2)} rr ${h.rr.toFixed(2)} hcash ${fmt(h.cash)} fund ${fmt(h.fund)} st ${fmt(w.st.cash)} FOOD ${w.pe[gi.FOOD].toFixed(0)} MAC ${w.pe[gi.MAC].toFixed(0)} FUL ${w.pe[gi.FUL].toFixed(0)}${w.seen[gi.FUL] > .5 ? "" : "?"} HUL ${w.pe[gi.HUL].toFixed(0)}${w.seen[gi.HUL] > .5 ? "" : "?"} yardL ${fmt(w.f[si.YARD].L)} portL ${fmt(w.f[si.PORT].L)} pf ${w.portFrac.toFixed(2)}`);
  }
  for (const p of g.pols) console.log(`  [${p.name}] navy ${fmt(p.navy)} arm ${fmt(p.arm)} ready ${p.ready.toFixed(2)} war ${p.war ? p.war.foe : "-"} alive ${p.alive}`);
}
show();
for (let y = 1; y <= +years; y++) { for (let i = 0; i < TPY; i++) step(g); if (y % +every === 0) show(); }
console.log(g.events.slice(-40).map(e => `y${(e.t / TPY).toFixed(1)} ${e.text}`).join("\n"));
