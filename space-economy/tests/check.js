// The checks every change must pass: `npm test`.
// Each scenario is run for a century and a half; the books must balance and the quadrant must stay alive.
import { newGalaxy, step, money, SCENARIOS } from "../sim/galaxy.js";
import { TPY, SECT } from "../sim/data.js";

let failed = 0;
const ok = (cond, what) => { console.log(`${cond ? "  ok  " : "  FAIL"}  ${what}`); if (!cond) failed++; };
const fin = x => x === undefined || Number.isFinite(x), nn = x => x >= -1e-6;   // a millionth of a credit is rounding
function sound(g) {
  // every holder's money and every head count is a real, non-negative number
  for (const a of g.open) {
    const w = g.worlds[a], at = ` at year ${(g.t / TPY).toFixed(1)}`;
    if (!nn(w.pop) || !fin(w.wbar) || !nn(w.st.cash) || !nn(w.pool.hh.m) || !nn(w.own.hh.m)) return w.name + at;
    for (let s = 0; s < SECT.length; s++) { const f = w.f[s]; if (!nn(f.L) || !nn(f.hh.m) || !nn(f.inv) || (SECT[s].id !== "CREW" && !nn(f.cash))) return `${w.name} ${SECT[s].id}` + at; }
  }
  for (const p of g.pols) if (!nn(p.mer.cash) || !nn(p.mer.fund) || !nn(p.mer.H) || !nn(p.navy)) return p.name;
  return "";
}
const YEARS = 150;
for (const { id, name } of SCENARIOS) {
  console.log(`${name} (seed 1, ${YEARS} years)`);
  const g = newGalaxy(id, 1), m0 = money(g), homes = g.open.filter(a => g.worlds[a].core), pop0 = homes.map(a => g.worlds[a].pop); let bad = "", worst = 0;
  for (let t = 0; t < YEARS * TPY; t++) { step(g); if (!bad) bad = sound(g); if (t % 13 === 0) worst = Math.max(worst, Math.abs(money(g) - m0) / m0); }
  const W = g.open.map(a => g.worlds[a]), kinds = {}; for (const e of g.events) kinds[e.kind] = (kinds[e.kind] || 0) + 1;
  const grown = W.filter(w => !w.core && w.pop > 1e4).length;
  ok(worst < 1e-9, `money is neither made nor lost (largest drift ${worst.toExponential(1)} of the stock)`);
  ok(!bad, `no holder goes negative and no number breaks${bad ? " (first: " + bad + ")" : ""}`);
  ok(g.neg < 1e-9 * m0, `nobody spent what they had not got (overdrafts written off: ${g.neg.toExponential(1)} credits of ${m0.toExponential(1)})`);
  ok(homes.every((a, i) => g.worlds[a].on && g.worlds[a].pop > 0.3 * pop0[i] && g.worlds[a].pop < 10 * pop0[i]), "every home world is still a going concern");
  ok(grown >= 1, `at least one colony has grown past ten thousand (${grown} have)`);
  ok(g.pols.reduce((s, p) => s + (p.mer.tons || 0), 0) * TPY > 1e4, "ships are carrying cargo");
  ok(g.hist.length === YEARS + 1, "one frame a year is on record");
  ok(new Set(g.open).size === g.open.length && g.open.every(a => g.worlds[a].on && g.pols[g.worlds[a].pol]), "every settled world is on the list once and has a flag");
  console.log(`      ${W.length} settled worlds; ${Object.entries(kinds).map(([k, v]) => `${v} ${k}`).join(", ")}`);
}
console.log("The same seed gives the same history");
{
  const run = () => { const g = newGalaxy("crowns", 7); for (let t = 0; t < 30 * TPY; t++) step(g); return g.open.map(a => g.worlds[a].pop).join(","); };
  ok(run() === run(), "two runs of Three crowns, seed 7, agree to the last person after 30 years");
}
console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
