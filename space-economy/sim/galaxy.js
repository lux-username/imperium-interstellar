// The whole quadrant: scenario, one fortnight's step, and the yearly record the page plays back.
import { G, NS, GOODS, SECT, gi, si, TPY, DT, PART, SHIP_LIFE, FUEL_PER_JUMP, PAYLOAD, WARSHIP , WORLD} from "./data.js";
import { rng } from "./rng.js";
import { makeMap, yields, climate } from "./map.js";
import { LS_NEED } from "./data.js";
import { plan, labour, bids, clear, produce, people, moneyOf, seedEconomy, popOf } from "./econ.js";
import { tradeBids, tradeSettle, migrate, linkWorlds, fleetMoney } from "./trade.js";
import { settle, newPolity, statePlan, stateBids, stateSettle, affairs, firstDaughter, commission } from "./state.js";

const PORT = si.PORT;

// Scenarios differ only in where things start. The rules are the same in all of them.
export const SCENARIOS = [
  { id: "throne", name: "The crowded throne", blurb: "One old garden world, half again as crowded as its land can feed, alone in an empty quadrant.",
    cores: [{ at: [0.5, 0.5], crowd: 1.5, hull: 2e5 }] },
  { id: "crowns", name: "Three crowns", blurb: "Three rival home worlds, each with its own flag and fleet, and empty stars between them.",
    cores: [{ at: [0.22, 0.25], crowd: 1.3, hull: 2e5 }, { at: [0.78, 0.35], crowd: 1.2, hull: 2e5 }, { at: [0.45, 0.82], crowd: 1.4, hull: 2e5 }] },
  { id: "twins", name: "Twin worlds", blurb: "Two garden worlds a short jump apart, both nearly full, under one flag for as long as the flag can hold them.",
    cores: [{ at: [0.42, 0.5], crowd: 1.0, hull: 2e5 }, { at: [0.58, 0.5], crowd: 0.9, hull: 1e5, same: 0, size: 6 }] },
  { id: "rim", name: "Rim and hub", blurb: "A rich hub in one corner and a poorer rival across the quadrant, with everything worth having in between.",
    cores: [{ at: [0.15, 0.15], crowd: 1.5, hull: 2e5 }, { at: [0.85, 0.85], crowd: 0.8, hull: 1e5, size: 7 }] },
  { id: "marches", name: "The marches", blurb: "Two crowded rival crowns a few jumps apart in the middle of the quadrant. Every colony either plants is on the other's doorstep.",
    cores: [{ at: [0.36, 0.42], crowd: 1.4, hull: 2e5 }, { at: [0.64, 0.58], crowd: 1.4, hull: 2e5 }] },
];
export const MONEY_PER_HEAD = 2000;    // the size of a Credit: money in the starting worlds per person
export const FEED = 0.5;               // tons of farm produce a person takes a year, needs and table together, when counting what land feeds

function makeCore(g, c, taken) {
  const m = g.map, W = g.worlds, tx = c.at[0] * (m.cols - 1), ty = c.at[1] * (m.rows - 1);
  let w = null, bd = 1e9; for (const x of W) { if (taken.has(x.i)) continue; const d = (x.x - tx) ** 2 + (x.y - ty) ** 2; if (d < bd) { bd = d; w = x; } }
  taken.add(w.i);
  // the scenario decides what the home world is like; the dice decide the rest of the map
  w.size = c.size || 8; w.atm = 6; w.hyd = 7; w.gas = true; w.cl = climate(w.atm); w.lsNeed = LS_NEED[w.cl];
  w.nat = yields(w, g.rng); const k = (w.size / 8) ** 2;
  // an old home world has veins of everything, enough for the people and the fleet it starts with: it is growth that sends it looking for more
  w.nat.rare = Math.max(w.nat.rare, 1e8 * k * WORLD); w.nat.rad = Math.max(w.nat.rad, 1e6 * k * WORLD); w.nat.cry = Math.max(w.nat.cry, 5e6 * k * WORLD); w.nat.spice = Math.max(w.nat.spice, 5e7 * k * WORLD);
  w.nat.ore = Math.max(w.nat.ore, 5e11 * k * WORLD); w.nat.pet = Math.max(w.nat.pet, 2e10 * k * WORLD);
  w.mother = -1; w.core = true;
  if (c.same !== undefined) w.pol = g.pols[c.same].i; else newPolity(g, w);
  settle(g, w);
  const pop = c.crowd * w.nat.land / FEED;
  // yards, fuel plants and port hands sized for the fleet the scenario gives it, working two-parsec runs
  const extra = new Float64Array(G); extra[gi.HUL] = c.hull * DT / SHIP_LIFE; extra[gi.FUL] = c.hull * FUEL_PER_JUMP * 2; extra[gi.PRT] = c.hull * PAYLOAD[2];
  seedEconomy(w, pop, MONEY_PER_HEAD, extra);
  // the empire's merchant marine starts with a first fleet, its purse taken from the owners of the home world
  const purse = 0.02 * w.own.hh.m, mer = g.pols[w.pol].mer; w.own.hh.m -= purse; mer.cash += purse; mer.H += c.hull; mer.bv += c.hull * w.pe[gi.HUL];   // (a whole number of ships)
  // and the empire's chest starts with part of what the home world's government had
  if (c.toll !== undefined) g.pols[w.pol].toll = c.toll;
  commission(g, g.pols[w.pol], c.ships === undefined ? 1 : c.ships, c.corvettes === undefined ? 4 : c.corvettes);   // and with one capital ship and four corvettes in commission
  const seed = (c.chest === undefined ? 0.5 : c.chest) * w.st.cash; w.st.cash -= seed; g.pols[w.pol].chest.cash += seed;
  w.f[si.CREW].wage = w.wbar;
}

export function newGalaxy(scenarioId, seed, opts = {}) {
  const scn = SCENARIOS.find(s => s.id === scenarioId) || SCENARIOS[0], r = rng(seed);
  const map = makeMap({ cols: opts.cols || 16, rows: opts.rows || 20, density: opts.density || 0.25 }, r);
  const g = { scn, seed, map, worlds: map.worlds, rng: r, t: 0, open: [], pols: [], events: [], hist: [], neg: 0, money0: 0 };
  for (const w of g.worlds) { w.on = false; w.pol = -1; w.mother = -1; w.block = -1; }
  const taken = new Set(); for (const c of scn.cores) makeCore(g, c, taken);
  linkWorlds(g);
  // a quarter-year of ordinary business so the home markets have prices and custom behind them, then each home world's first daughter colony
  for (let i = 0; i < 6; i++) step(g);
  for (const a of g.open.slice()) if (g.worlds[a].core) firstDaughter(g, g.worlds[a], scn.daughter || 2000);
  g.t = 0; g.events.length = 0; g.hist.length = 0; g.money0 = money(g); snapshot(g);
  return g;
}

export function money(g) { let m = fleetMoney(g); for (const a of g.open) m += moneyOf(g.worlds[a]); return m; }

export function step(g) {
  const W = g.worlds, O = g.open, n = O.length;
  for (let i = 0; i < n; i++) plan(W[O[i]]);
  statePlan(g);
  for (let i = 0; i < n; i++) labour(W[O[i]]);
  for (let i = 0; i < n; i++) bids(W[O[i]]);
  stateBids(g); tradeBids(g);
  for (let i = 0; i < n; i++) clear(W[O[i]]);
  tradeSettle(g); stateSettle(g);
  for (let i = 0; i < n; i++) { produce(W[O[i]]); people(W[O[i]]); }
  migrate(g); tally(g); affairs(g);
  g.t++;
  if (g.t % TPY === 0) snapshot(g);
}

// port class is a label read off the tonnage a port really works, not a thing rolled
export function portClass(tonsPerYear) { const t = tonsPerYear / WORLD; return t >= 1e8 ? "A" : t >= 1e7 ? "B" : t >= 1e6 ? "C" : t >= 1e5 ? "D" : t >= 1e4 ? "E" : "X"; }

export const FRAME_FIELDS = ["pop", "qol", "wage", "idle", "tons", "money", "came", "went", "hull", "need", "comf", "taxes", "plots"];
export function snapshot(g) {
  const W = g.worlds, n = W.length, NF = FRAME_FIELDS.length;
  const f = { t: g.t, v: new Float32Array(n * NF), pol: new Int8Array(n).fill(-1), mother: new Int16Array(n).fill(-1), flag: new Uint8Array(n), p: new Float32Array(n * G), L: new Float32Array(n * NS),
    x: new Float32Array(n * G), routes: [], pols: g.pols.map(p => ({ navy: p.ships.length, corv: p.corv.length, manned: Math.min(p.manned, p.ships.length), slip: p.slip / WARSHIP, fleet: p.mer.H, idleShips: p.mer.idle || 0, mood: p.mood || 0, toll: p.toll, cap: p.cap, war: p.war ? p.war.foe : -1, alive: p.alive, worlds: 0, pop: 0, cash: p.chest.cash })), ev: g.events.length, money: 0, pop: 0, n: g.open.length };
  for (const a of g.open) {
    const w = W[a], o = a * NF, emp = g.pols[w.pol], cap = emp.cap === a; let m = moneyOf(w) + (cap ? emp.mer.cash + emp.mer.fund + emp.chest.cash : 0), nn = 0, cc = 0, N = 0;
    for (let s = 0; s < NS; s++) { const fm = w.f[s]; f.L[a * NS + s] = fm.L; if (fm.L > 0) { nn += fm.hh.n * fm.L; cc += fm.hh.c * fm.L; N += fm.L; } }
    const pn = w.pool.N * PART; nn += w.pool.hh.n * pn; cc += w.pool.hh.c * pn; N += pn;
    let tons = 0; for (let k = 0; k < G; k++) { f.p[a * G + k] = w.seen[k] > 0.3 ? w.pe[k] : 0; f.x[a * G + k] = (w.expY ? w.expY[k] - w.impY[k] : 0); tons += w.expY ? w.expY[k] + w.impY[k] : 0; }
    f.v.set([w.pop, w.qol, w.wbar, w.u || 0, tons, m, w.cameY || 0, w.wentY || 0, cap ? emp.mer.H : 0, N > 0 ? nn / N : 1, N > 0 ? cc / N : 1, w.st.cash, w.plotShare], o);
    f.pol[a] = w.pol; f.mother[a] = w.mother; f.flag[a] = (w.block >= 0 ? 1 : 0) | (w.sick > 0 ? 2 : 0) | (w.shock.FARM || w.shock.HYD ? 4 : 0) | (w.fert > 1 ? 8 : 0) | (w.col ? 16 : 0);
    if (w.expY) { w.expY.fill(0); w.impY.fill(0); } w.cameY = 0; w.wentY = 0;
    f.money += m; f.pop += w.pop; const fp = f.pols[w.pol]; fp.worlds++; fp.pop += w.pop;
  }
  for (const p of g.pols) for (const leg of p.mer.legs) if (leg.vol > 1 || leg.pax > 0.5) f.routes.push([leg.a, leg.b, leg.vol * TPY, leg.pax * TPY]);
  g.hist.push(f); return f;
}
// yearly sums the record wants; called every fortnight
export function tally(g) {
  for (const a of g.open) { const w = g.worlds[a]; if (!w.expY) { w.expY = new Float64Array(G); w.impY = new Float64Array(G); } for (let k = 0; k < G; k++) { w.expY[k] += w.exp[k]; w.impY[k] += w.imp[k]; } w.cameY = (w.cameY || 0) + (w.came || 0); w.wentY = (w.wentY || 0) + (w.went || 0); w.came = 0; }
}
