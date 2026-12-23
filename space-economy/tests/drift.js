import { newGalaxy, money, snapshot } from "../sim/galaxy.js";
import { plan, labour, bids, clear, produce, people } from "../sim/econ.js";
import { tradeBids, tradeSettle, migrate } from "../sim/trade.js";
import { statePlan, stateBids, stateSettle, affairs } from "../sim/state.js";
import { TPY } from "../sim/data.js";
const g = newGalaxy(process.argv[2] || "throne", +(process.argv[3] || 1)), W = g.worlds; let last = money(g), shown = 0;
const chk = name => { const m = money(g); if (Math.abs(m - last) > 1e-9 * last && shown++ < 12) console.log(`t${g.t} y${(g.t / TPY).toFixed(2)} ${name}: ${((m - last) / last).toExponential(2)}`); last = m; };
for (let t = 0; t < 26 * (+process.argv[4] || 25); t++) {
  const O = g.open, each = (fn, nm) => { for (const a of O.slice()) fn(W[a]); chk(nm); };
  each(plan, "plan"); statePlan(g); chk("statePlan"); each(labour, "labour"); each(bids, "bids"); stateBids(g); chk("stateBids"); tradeBids(g); chk("tradeBids");
  for (const a of O.slice()) clear(W[a]); tradeSettle(g); stateSettle(g); chk("settle"); each(produce, "produce"); each(people, "people"); migrate(g); chk("migrate"); affairs(g); chk("affairs"); g.t++;
}
