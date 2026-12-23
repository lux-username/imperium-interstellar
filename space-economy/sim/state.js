// States: ports, colonies, tribute, fleets and war. And fortune: plagues, blights, strikes, booms and quakes.
// A state has only its treasury. Whatever it wants it buys in its own market like anyone else, or pays someone to do.
import { G, NS, SECT, gi, si, TPY, DT, RHO, SCALE_EXP, PART, OWN_SHARE, STATE_SPEND, WORK_CAP, BUILD, NEED, COMFORT, PAYLOAD, REACH, FUEL_PER_JUMP, CREW_PER_TON, SHIP_LIFE, LIGHTER, BERTH,
  COLONY_MIN, COLONY_MAX, COLONY_HOLD, COLONY_POP, SUBSIDY_YEARS, SUBSIDY_HULL, TRIBUTE, DEFENCE, DEFENCE_WAR, ARM_PER_TON, WAR_CHANCE, BATTLE_LOSS, SIEGE_YEARS, TRUCE_YEARS, REVOLT, EVENT_RATE } from "./data.js";
import { openWorld, popOf, offerFree, moneyOf } from "./econ.js";
import { newHouse, linkWorlds, routeTo } from "./trade.js";

const FOOD = gi.FOOD, LS = gi.LS, BAS = gi.BAS, MAC = gi.MAC, HVY = gi.HVY, ARM = gi.ARM, HUL = gi.HUL, FUL = gi.FUL, PRT = gi.PRT;
const PORT = si.PORT, CREW = si.CREW;
const STAPLES = [["RARE", "rare"], ["RADM", "rad"], ["CRYM", "cry"], ["SPIC", "spice"], ["PETR", "pet"], ["MINE", "ore"], ["FIBR", "fibre"]];
const POL_NAMES = ["Crown", "League", "Compact", "Dominion", "Concord", "Hegemony"];

// everything a world needs beyond its economy once people live on it
export function settle(g, w) {
  openWorld(w); w.mer = newHouse(); w.f[CREW].acct = w.mer;
  w.links = []; w.block = -1; w.portFrac = LIGHTER; w.portWant = 0; w.fleetEx = 0; w.fleetInv = 0; w.navyCrew = 0; w.exit = 0; w.went = 0; w.came = 0;
  w.fx = []; w.col = null; w.colWait = 0; w.st.store = new Float64Array(G); w.st.rate = new Float64Array(G); w.st.sell = new Float64Array(G);
  w.st.xb = new Float64Array(G); w.founded = g.t; if (w.mother === undefined) w.mother = -1;
  g.open.push(w.i);
}
export function newPolity(g, cap) {
  const p = { i: g.pols.length, name: "", cap: cap.i, navy: 0, arm: 0, war: null, truce: 0, alive: true, abid: 0, hbid: 0, ready: 1, wars: 0 };
  p.name = cap.name + " " + POL_NAMES[p.i % POL_NAMES.length]; g.pols.push(p); cap.pol = p.i; return p;
}
const say = (g, kind, w, text) => g.events.push({ t: g.t, kind, w, text });
const rivals = (g, p) => g.pols.some(q => q.alive && q !== p);

// ---------- before bids: the port, and what share of spending is spoken for ----------
export function statePlan(g) {
  const W = g.worlds;
  for (const a of g.open) {
    const w = W[a], st = w.st, f = w.f[PORT], B0 = st.cash * STATE_SPEND;
    // the port is the state's own works: it tops up its working money and enlarges it while it pays
    const re = f.K > 0 ? Math.min(f.r, f.rr) : f.r;
    const top = f.Ld > f.L && f.avp > f.wage ? Math.max(0, (f.wage + f.y * f.cin) * f.Ld * (WORK_CAP - 1) - f.cash) : 0;
    const grow = re > RHO && w.dem[PRT] > 0 ? Math.min(1, (re - RHO) / RHO) * BUILD * DT * Math.max(f.bv, w.dem[PRT] * TPY) : 0;
    const pay = Math.min(top + grow, 0.3 * B0);
    if (pay > 0) { const t = Math.min(top, pay), b = pay - t; st.cash -= pay; f.cash += t + 0.2 * b; f.inv += 0.8 * b; }
    const p = g.pols[w.pol];
    st.def = p.cap === a && rivals(g, p) ? (p.war ? DEFENCE_WAR : DEFENCE) : 0;
    st.hold = Math.min(0.9, (w.col ? COLONY_HOLD : 0) + st.def);
  }
}

// ---------- after household and firm bids: the state's own buying ----------
export function stateBids(g) {
  const W = g.worlds;
  for (const a of g.open) {
    const w = W[a], st = w.st, B0 = st.cash * STATE_SPEND, xb = st.xb; xb.fill(0);
    if (w.col) {
      const c = w.col; let need = 0;
      for (let k = 0; k < G; k++) { const miss = c.need[k] - c.have[k]; if (miss > 0) { xb[k] = miss * w.pe[k]; need += xb[k]; } }
      const kk = need > B0 * COLONY_HOLD ? B0 * COLONY_HOLD / need : 1;
      for (let k = 0; k < G; k++) if (xb[k] > 0) { xb[k] *= kk; w.bid[k] += xb[k]; w.want[k] += xb[k] / w.pe[k]; }
    }
    const p = g.pols[w.pol];
    if (p.cap === a) p.abid = p.hbid = 0;
    if (st.def > 0) {
      const Bd = B0 * st.def, use = p.navy * ARM_PER_TON * DT * (p.war ? 10 : 1), crewCost = w.navyCrew * (w.f[CREW].wage || w.wbar);
      p.abid = Math.min(0.5 * Bd, Math.max(0, 26 * use - p.arm) * w.pe[ARM]);
      p.hbid = Math.max(0, Bd - p.abid - crewCost);
      if (p.abid > 0) { w.bid[ARM] += p.abid; w.want[ARM] += p.abid / w.pe[ARM]; }
      if (p.hbid > 0) { w.bid[HUL] += p.hbid; }
    }
    // stores landed with a colony are sold off through its first year
    for (let k = 0; k < G; k++) { const q = Math.min(st.store[k], st.rate[k]); st.sell[k] = q; if (q > 0) offerFree(w, k, q, 0); }
  }
}

export function stateSettle(g) {
  const W = g.worlds;
  for (const a of g.open) {
    const w = W[a], st = w.st, xb = st.xb;
    if (w.col) for (let k = 0; k < G; k++) if (xb[k] > 0 && w.tr[k]) { const pay = xb[k]; w.col.have[k] += pay / w.p[k]; st.cash -= pay; }
    for (let k = 0; k < G; k++) if (st.sell[k] > 0 && w.tr[k]) { st.cash += st.sell[k] * w.p[k]; st.store[k] -= st.sell[k]; }
    const p = g.pols[w.pol];
    if (p.cap === a) {
      if (p.abid > 0 && w.tr[ARM]) { const pay = p.abid; p.arm += pay / w.p[ARM]; st.cash -= pay; }
      if (p.hbid > 0 && w.tr[HUL]) { const pay = p.hbid; p.navy += pay / w.p[HUL]; st.cash -= pay; }
      const use = p.navy * ARM_PER_TON * DT * (p.war ? 10 : 1), got = Math.min(p.arm, use); p.arm -= got;
      p.ready += 0.2 * ((use > 0 ? got / use : 1) - p.ready);
      p.navy *= 1 - DT / SHIP_LIFE; if (p.navy < 1) p.navy = 0;
      // the state pays the navy's share of the crews hired at the capital
      const crew = w.f[CREW];
      if (w.navyCrew > 0 && crew.Ld > 0) { const pay = Math.min(st.cash, (crew.paid || 0) * w.navyCrew / crew.Ld); st.cash -= pay; w.mer.cash += pay; }
      w.navyCrew = p.navy * CREW_PER_TON;
    }
    if (st.cash < 0) { g.neg -= st.cash; st.cash = 0; }   // counted, and checked by the tests: it should never be more than rounding
  }
}

// ---------- colonies ----------
function kitFor(g, cw, mw, n) {
  // workplaces by line for n settlers, and the goods that makes
  const workers = n * PART, lines = [];
  let staple = null, bestV = 0;
  for (const [id, nat] of STAPLES) { const s = SECT[si[id]], v = worth(g, mw, cw, s, nat); if (v > bestV) { bestV = v; staple = id; } }
  // plant for about a third of the hands; the rest begin on plots where there is land, and find work as the colony builds
  // where the air is free and there is land, plant for about a third of the hands: the rest begin on plots and find work as the colony builds.
  // where air must be bought, every hand needs a wage from the first day.
  // the waterworks is sized to what the settlers drink and their hydroponics take, with a fifth to spare, as far as the world's water allows
  const ws = SECT[si.WATR], wcap = cw.nat.water, wq = 1.2 * n * (NEED.WAT + (cw.nat.land > 0 ? 0 : (SECT[si.HYD].ins.find(([k]) => k === gi.WAT) || [0, 0])[1] * (NEED.FOOD + COMFORT.FOOD)));
  const wsh = wcap > 0 ? -wcap / ws.prod * Math.log(1 - Math.min(0.9, wq / wcap)) / workers : 0;
  if (cw.lsNeed <= 0) lines.push(["FARM", 0.1], ["WATR", wsh], ["BASM", 0.03], ["SERV", 0.05], ["PORT", 0.005]);
  else {
    // the life-support works are sized to make all the air the settlers breathe, at what a works of that size really turns out, with a fifth to spare
    const ls = SECT[si.LIFE]; let h = n * cw.lsNeed / ls.prod; for (let i = 0; i < 20; i++) h = n * cw.lsNeed / (ls.prod * Math.min(1, (Math.max(h, 100) / ls.scale) ** SCALE_EXP));
    const lsShare = Math.min(0.5, 1.2 * h / workers);
    lines.push([cw.nat.land > 0 ? "FARM" : "HYD", 0.08], ["LIFE", lsShare], ["WATR", wsh], ["BASM", 0.05], ["SERV", 0.15], ["PORT", 0.005]);
    if (staple) lines.push([staple, Math.max(0.1, 0.69 - lsShare)]);
  }
  // no state digs more than it can sell: the staple's works are planned for at most a quarter of what the mother world buys of it in a year.
  // Where the air is free the rest of the settlers start on plots; where it is not, the whole expedition is cut to the size of its market.
  let nMax = wcap > 0 ? 0.9 * wcap / (wq / n) : 0;   // no more settlers than the world's water will serve
  if (staple) {
    const sec = SECT[si[staple]], capH = 0.25 * (mw.dem[sec.o] / Math.max(mw.pe[sec.o], 1e-9)) / (sec.prod * DT);
    if (cw.lsNeed <= 0) lines.push([staple, Math.min(0.1, capH / workers)]);
    else nMax = capH / (lines[lines.length - 1][1] * PART);
  }
  const need = new Float64Array(G);
  for (const [id, sh] of lines) { const s = SECT[si[id]]; need[MAC] += s.kit[0] * sh * workers; need[HVY] += s.kit[1] * sh * workers; }
  need[FOOD] = n * (NEED.FOOD + COMFORT.FOOD); need[BAS] = n * (NEED.BAS + COMFORT.BAS); // where air must be made, the life-support works go out with a year of their materials
  const lsIn = new Float64Array(G);
  if (cw.lsNeed > 0) for (const [k, a] of SECT[si.LIFE].ins) { lsIn[k] = a * n * cw.lsNeed; need[k] += lsIn[k]; }
  // every other line goes out with half a year of its materials, as it does with half a year of its wages (water it must find where it lands)
  const mat = [];
  for (const [id, sh] of lines) { if (id === "LIFE") continue; const s = SECT[si[id]], L = sh * workers, q = s.prod * DT * (s.scale ? Math.min(1, (Math.max(L, 100) / s.scale) ** SCALE_EXP) : 1) * L * 13;
    for (const [k, a] of s.ins) if (k !== gi.WAT) { mat.push([id, k, a * q]); need[k] += a * q; } }
  return { lines, need, staple, lsIn, mat, nMax };
}
// what a deposit or a stretch of land is worth to the mother world: what it could yield at home prices, but no more than a fifth of what home spends on that good in a year
function worth(g, mw, cw, s, nat) {
  const cap = cw.nat[nat] || 0; if (cap <= 0) return 0;
  const rt = routeTo(g, mw, cw), m = mw.mer; if (!rt) return 0;
  // what it costs the home house to carry a ton that far
  const haul = (CREW_PER_TON * (mw.f[CREW].wage || mw.wbar) + (1 / SHIP_LIFE + RHO) * DT * (m.H > 0 ? m.bv / m.H : mw.pe[HUL]) + FUEL_PER_JUMP * rt.d * mw.pe[FUL]) / rt.pay;
  // worth nothing unless the good is dear enough at home to pay for making it there and carrying it back
  const net = mw.pe[s.o] - 2 * haul; return net > 0 ? Math.min(cap * net, 0.2 * mw.dem[s.o] * TPY * net / mw.pe[s.o]) : 0;
}
// the hull an expedition of n settlers needs for its kit and its people over d parsecs, per settler
function hullPerHead(kit, n, rt) { let tons = 0; for (let k = 0; k < G; k++) tons += kit.need[k]; return (tons + n * BERTH) / rt.pay / n; }
function pickTarget(g, w) {
  const W = g.worlds, n = W.length, D = g.map.D; let best = null, bs = 0;
  for (const c of W) {
    if (c.on || c.claimed) continue; const rt = routeTo(g, w, c); if (!rt) continue; const d = rt.P;
    if (0.9 * c.nat.water < 1.2 * COLONY_MIN * NEED.WAT) continue;   // nobody plants a settlement where there is not the water for the smallest one
    let v = worth(g, w, c, SECT[si.FARM], "land");
    for (const [id, nat] of STAPLES) v += worth(g, w, c, SECT[si[id]], nat);
    v *= (0.5 + g.rng()) / (d * (1 + 10 * c.lsNeed) * (1 + 3 * (c.failed || 0)));   // a world where air must be made is worth less, and so is one where settlements have already died
    // and no expedition is planned that the ships there are could not carry
    if (v > bs) { const k0 = kitFor(g, c, w, COLONY_MAX); if (Math.min(k0.nMax, 0.8 * w.mer.H / hullPerHead(k0, COLONY_MAX, rt)) >= COLONY_MIN) { bs = v; best = c; } }
  }
  return best;
}
function plantColony(g, mw, cw, n, kit, scale) {
  const p0 = popOf(mw), perHead = (mw.pool.hh.m + mw.own.hh.m + mw.f.reduce((s, f) => s + f.hh.m, 0)) / p0;
  cw.mother = mw.i; cw.pol = mw.pol; cw.claimed = false; settle(g, cw);
  cw.pe.set(mw.pe); cw.pl.set(mw.pl); cw.p.set(mw.p); cw.wbar = mw.wbar;
  const workers = n * PART;
  for (const [id, sh] of kit.lines) { const f = cw.f[si[id]], s = SECT[si[id]]; f.K = sh * workers; f.bv = f.K * (s.kit[0] * mw.pe[MAC] + s.kit[1] * mw.pe[HVY]); f.wage = mw.wbar; f.rr = RHO; }
  // the settlers and their purses leave the mother's workless; the state sends money with them for the first owners and the colony's chest
  const pm = mw.pool.hh.m * n / mw.pool.N; mw.pool.N -= n; mw.pool.hh.m -= pm;
  cw.pool.N = n * (1 - OWN_SHARE); cw.own.N = n * OWN_SHARE; cw.pool.hh.m = pm * (1 - OWN_SHARE); cw.own.hh.m = pm * OWN_SHARE;
  // the state sends money with them: about two years of the colony's wages, half of it for the lines' first season, the rest for the first owners and the colony's chest
  let grant = Math.min(0.2 * mw.st.cash, Math.max(n * perHead * 2, n * PART * mw.wbar * TPY * 2)); mw.st.cash -= grant;
  // the settlers land as the hands of the lines they came to work, and each line starts with half a year's wages out of the state's grant (no more than half of it)
  let bill = 0; for (const [id] of kit.lines) bill += cw.f[si[id]].K * mw.wbar * 13;
  const kw = bill > 0 ? Math.min(1, 0.5 * grant / bill) : 0;
  for (const [id] of kit.lines) {
    const f = cw.f[si[id]], sec = SECT[si[id]], L = Math.min(f.K, cw.pool.N * PART), mv = cw.pool.hh.m * (L / PART) / cw.pool.N;
    cw.pool.hh.m -= mv; f.hh.m += mv; cw.pool.N -= L / PART; f.L = L; f.Ld = L;
    f.cash += f.K * mw.wbar * 13 * kw; grant -= f.K * mw.wbar * 13 * kw;
    const q = sec.prod * DT * (sec.scale ? Math.min(1, (Math.max(L, 100) / sec.scale) ** SCALE_EXP) : 1) * L; f.sal = q; f.q = q;   // and reckons on selling what it makes until the market says otherwise
  }
  for (const [id, k, tons] of kit.mat) { const f = cw.f[si[id]]; f.inp[k] += tons * scale; f.pc[k] = mw.pe[k]; }
  cw.own.hh.m += 0.5 * grant; cw.st.cash += 0.5 * grant;
  for (const k of [FOOD, BAS]) { cw.st.store[k] = kit.need[k] * scale; cw.st.rate[k] = cw.st.store[k] / TPY; }
  if (cw.lsNeed > 0) {
    // air is sold from the first day at what it costs to make there
    const ls = SECT[si.LIFE], lf = cw.f[si.LIFE]; let cin = 0;
    for (const [k, a] of ls.ins) { lf.inp[k] = kit.lsIn[k] * scale; lf.pc[k] = mw.pe[k]; cin += a * cw.pe[k]; }
    const eff = Math.min(1, (Math.max(lf.L, 100) / ls.scale) ** SCALE_EXP), p = 1.3 * (cin + mw.wbar / (ls.prod * eff * DT)); cw.pe[LS] = p; cw.pl[LS] = p; cw.p[LS] = p;
    // the works is run in on the voyage: it lands with two months of air in its tanks, made from its own stores
    let q0 = 4 * lf.q; for (const [k, a] of ls.ins) q0 = Math.min(q0, lf.inp[k] / a);
    if (q0 > 0) { for (const [k, a] of ls.ins) lf.inp[k] -= a * q0; lf.out += q0; }
  }
  cw.pop = n; cw.qol = 0.5;
  linkWorlds(g);
  const leg = mw.mer.legs.find(l => l.b === cw.i); if (leg) { leg.sub = SUBSIDY_HULL; leg.subBy = mw.i; leg.subUntil = g.t + SUBSIDY_YEARS * TPY; }
  say(g, "colony", cw.i, `${mw.name} plants a colony of ${Math.round(n / 1000)} thousand on ${cw.name}` + (kit.staple ? ` (${SECT[si[kit.staple]].name.toLowerCase()})` : ""));
}
// a daughter colony already standing when the story opens
export function firstDaughter(g, mw, n) {
  const c = pickTarget(g, mw); if (!c) return null;
  plantColony(g, mw, c, n, kitFor(g, c, mw, n), 1); return c;
}
function colonise(g, w) {
  const st = w.st, m = w.mer;
  if (!w.col) {
    if (g.t < w.colWait || m.H <= 0) return;
    const c = pickTarget(g, w); if (!c) { w.colWait = g.t + 5 * TPY; return; }
    // the expedition is planned for as many settlers as the ships can carry with their kit
    const k0 = kitFor(g, c, w, COLONY_MAX), n0 = Math.min(COLONY_MAX, k0.nMax, 0.8 * m.H / hullPerHead(k0, COLONY_MAX, routeTo(g, w, c)));
    const kit = kitFor(g, c, w, n0); c.claimed = true;
    w.col = { target: c.i, kit, need: kit.need, have: new Float64Array(G), since: g.t, n: n0 };
    return;
  }
  const c = w.col, cw = g.worlds[c.target], rt = routeTo(g, w, cw);
  // the ships are a fortnight on the way for every jump: the colony is planted when they land
  if (c.sail) { if (g.t < c.sail.at) return; const n = Math.min(c.sail.n, 0.5 * w.pool.N); if (n > 0) plantColony(g, w, cw, n, c.kit, c.sail.scale * n / c.sail.n); else cw.claimed = false; w.col = null; w.colWait = g.t + 3 * TPY; return; }
  let fill = 1, tons = 0; for (let k = 0; k < G; k++) if (c.need[k] > 0) { fill = Math.min(fill, c.have[k] / c.need[k]); tons += c.need[k]; }
  // an expedition that has not sailed in fifteen years is given up, and its stores sold off
  if (g.t - c.since > 15 * TPY || !rt) {   // or whose way there has been lost
  for (let k = 0; k < G; k++) if (c.have[k] > 0) { st.store[k] += c.have[k]; st.rate[k] = st.store[k] / TPY; } cw.claimed = false; w.col = null; w.colWait = g.t + 5 * TPY; return; }
  if (fill < 0.1) return;
  // sail with what is ready once it would make at least the smallest expedition, or once all is ready; the ships are chartered from the home house
  const hullAll = (tons + c.n * BERTH) / rt.pay, avail = 0.8 * m.H, scale = Math.min(fill, avail / hullAll, 0.5 * w.pool.N / c.n);
  const n = c.n * scale; if (n < COLONY_MIN || (fill < 0.98 && g.t - c.since < 10 * TPY)) return;
  const hull = hullAll * scale, crew = w.f[CREW], per = CREW_PER_TON * (crew.wage || w.wbar) + (1 / SHIP_LIFE + RHO) * DT * (m.H > 0 ? m.bv / m.H : w.pe[HUL]) + FUEL_PER_JUMP * rt.d * w.pe[FUL];
  const fee = Math.min(st.cash * 0.5, hull * per * 2 * 1.5); st.cash -= fee; m.cash += fee; m.subs = (m.subs || 0) + fee; m.charter = hull;
  for (let k = 0; k < G; k++) c.have[k] = Math.max(0, c.have[k] - c.need[k] * scale);
  // what was bought and not sent is sold back through the state's stores
  for (let k = 0; k < G; k++) if (c.have[k] > 0) { st.store[k] += c.have[k]; st.rate[k] = st.store[k] / TPY; c.have[k] = 0; }
  if (rt.j > 1) { c.sail = { at: g.t + rt.j - 1, n, scale }; c.need = new Float64Array(G); return; }
  plantColony(g, w, cw, n, c.kit, scale); w.col = null; w.colWait = g.t + 3 * TPY;
}

// ---------- war ----------
const strength = p => p.navy * (0.3 + 0.7 * p.ready);
function border(g, p, q) {   // q's world nearest to any of p's, by preference not its capital
  const W = g.worlds, n = W.length, D = g.map.D; let best = null, bd = 99;
  for (const a of g.open) if (W[a].pol === p.i) for (const b of g.open) if (W[b].pol === q.i) { const d = D[a * n + b] + (b === q.cap ? 0.5 : 0); if (d < bd) { bd = d; best = W[b]; } }
  return { w: best, d: bd };
}
// how many of q's worlds lie within two jumps of one of p's: each is a quarrel waiting to happen
function contacts(g, p, q) {
  const W = g.worlds, n = W.length, D = g.map.D; let c = 0;
  for (const b of g.open) if (W[b].pol === q.i) { for (const a of g.open) if (W[a].pol === p.i && D[a * n + b] <= 2 * REACH) { c++; break; } }
  return c;
}
function endWar(g, p, q, text) {
  const W = g.worlds; for (const a of g.open) if (W[a].block === p.i || W[a].block === q.i) W[a].block = -1;
  p.war = q.war = null; p.truce = q.truce = g.t + TRUCE_YEARS * TPY; say(g, "peace", p.cap, text);
}
function takeWorld(g, p, q, w) {
  const W = g.worlds; w.block = -1;
  const all = w.i === q.cap ? g.open.filter(a => W[a].pol === q.i) : [w.i];
  for (const a of all) { const x = W[a]; x.pol = p.i; x.mother = p.cap; x.block = -1; if (x.col) { W[x.col.target].claimed = false; x.col = null; } }
  for (const f of w.f) { f.K *= 0.9; f.bv *= 0.9; } w.sick = Math.max(w.sick || 0, 0.02 * DT); w.fx.push({ until: g.t + TPY, kind: "sack" });
  if (w.i === q.cap) {
    p.navy += 0.5 * q.navy; q.navy = 0; q.alive = false; W[q.cap].navyCrew = 0;
    say(g, "conquest", w.i, `${w.name} falls: the ${q.name} is no more, and its ${all.length} world${all.length > 1 ? "s" : ""} pay tribute to the ${p.name}`);
    endWar(g, p, q, `The war ends with the fall of ${w.name}`);
  } else say(g, "conquest", w.i, `${w.name} yields to the ${p.name} after a blockade`);
}
function wars(g) {
  const P = g.pols, W = g.worlds;
  for (const p of P) {
    if (!p.alive || !p.war || p.war.lead !== true) continue;
    const q = P[p.war.foe], war = p.war, sp = strength(p), sq = strength(q), tw = W[war.target];
    // the fleets meet off the target world every fortnight
    const lp = Math.min(p.navy, BATTLE_LOSS * sq), lq = Math.min(q.navy, BATTLE_LOSS * sp); p.navy -= lp; q.navy -= lq; war.lost += lp; war.sunk += lq;
    if (strength(p) > 1.5 * strength(q) && p.navy > 0) {
      if (tw.block !== p.i) { tw.block = p.i; war.siege = g.t; say(g, "blockade", tw.i, `The ${p.name} blockades ${tw.name}`); }
      else if (g.t - war.siege >= SIEGE_YEARS * TPY) {
        takeWorld(g, p, q, tw);
        if (p.war) { const nb = border(g, p, q); if (nb.w) { war.target = nb.w.i; war.siege = 0; } else endWar(g, p, q, "Peace"); }
      }
    } else if (tw.block === p.i) { tw.block = -1; say(g, "relief", tw.i, `The blockade of ${tw.name} is broken`); }
    if (!p.war) continue;
    const age = (g.t - war.since) / TPY;
    if (p.navy <= 0 || strength(q) > 3 * strength(p) || (age > 3 && g.rng() < 0.3 * DT)) {
      // the attacker is spent: peace, each keeping what it holds; a beaten attacker pays
      if (strength(q) > 2 * strength(p)) { const pay = 0.2 * W[p.cap].st.cash; W[p.cap].st.cash -= pay; W[q.cap].st.cash += pay; endWar(g, p, q, `The ${p.name} sues for peace and pays the ${q.name} an indemnity`); }
      else endWar(g, p, q, `The ${p.name} and the ${q.name} make peace`);
    }
  }
  if (g.t % TPY !== 0) return;
  for (const p of P) {
    if (!p.alive || p.war || g.t < p.truce || p.navy <= 0) continue;
    for (const q of P) {
      if (q === p || !q.alive || q.war || g.t < q.truce) continue;
      const b = border(g, p, q); if (!b.w || b.d > 2 * REACH) continue;
      const ratio = Math.max(0.25, Math.min(4, strength(p) / (strength(q) + 1)));
      if (g.rng() < WAR_CHANCE * ratio * contacts(g, p, q)) {
        p.war = { foe: q.i, lead: true, target: b.w.i, since: g.t, siege: 0, lost: 0, sunk: 0 }; q.war = { foe: p.i, lead: false, since: g.t }; p.wars++; q.wars++;
        say(g, "war", b.w.i, `The ${p.name} goes to war with the ${q.name} over ${b.w.name}`); break;
      }
    }
  }
  // A daughter world grown large enough to stand alone may throw off the tribute: the likelier, the nearer it has come to its mother's size.
  // Its own daughters go with it, and so do the squadrons its people man. What follows between the two states is ordinary rivalry.
  for (const a of g.open.slice()) {
    const w = W[a], p = P[w.pol]; if (!p || !p.alive || p.cap === a || w.mother < 0 || !(w.tribute > 0) || w.pop < COLONY_POP || w.block >= 0) continue;
    const cap = W[p.cap]; if (g.rng() >= REVOLT * Math.min(1, w.pop / cap.pop)) continue;
    let all = 0; for (const b of g.open) if (W[b].pol === p.i) all += W[b].pop;
    const q = newPolity(g, w), kin = [a]; for (let i = 0; i < kin.length; i++) for (const b of g.open) if (W[b].mother === kin[i] && W[b].pol === p.i && b !== p.cap && !kin.includes(b)) kin.push(b);
    let mine = 0; for (const b of kin) { const x = W[b]; x.pol = q.i; mine += x.pop; } w.mother = -1; w.tribute = 0;
    const ships = p.navy * mine / all; p.navy -= ships; q.navy += ships; q.truce = p.truce = Math.max(p.truce, g.t + TPY);
    say(g, "revolt", a, `${w.name} throws off the tribute to the ${p.name}${kin.length > 1 ? ` and takes ${kin.length - 1} daughter world${kin.length > 2 ? "s" : ""} with it` : ""}: the ${q.name} is proclaimed`);
  }
}

// ---------- fortune ----------
function fortune(g, w) {
  const r = g.rng, R = EVENT_RATE;
  for (let i = w.fx.length - 1; i >= 0; i--) { const e = w.fx[i]; if (g.t >= e.until) { if (e.kind === "plague" || e.kind === "sack") w.sick = 0; else if (e.kind === "blight") delete w.shock[e.line]; else if (e.kind === "boom") w.fert = 1; w.fx.splice(i, 1); } }
  if (w.pop < 1000) return;
  const x = r();
  if (x < R.plague * DT) {
    if (w.sick > 0) return; const kill = 0.1 + 0.5 * r() * r(), yrs = 1 + r.int(3);
    w.sick = 1 - (1 - kill) ** (1 / (yrs * TPY)); w.fx.push({ until: g.t + yrs * TPY, kind: "plague" });
    say(g, "plague", w.i, `Plague on ${w.name}: about ${Math.round(kill * 100)}% will die over ${yrs} year${yrs > 1 ? "s" : ""}`);
  } else if (x < (R.plague + R.blight) * DT) {
    const line = w.f[si.FARM].L > 0 ? "FARM" : "HYD"; if (w.shock[line]) return; const cut = 0.3 + 0.4 * r(), yrs = 1 + r.int(3);
    w.shock[line] = cut; w.fx.push({ until: g.t + yrs * TPY, kind: "blight", line });
    say(g, "blight", w.i, `Blight on ${w.name}: ${line === "FARM" ? "harvests" : "the hydroponics halls"} yield ${Math.round(cut * 100)}% for ${yrs} year${yrs > 1 ? "s" : ""}`);
  } else if (x < (R.plague + R.blight + R.strike) * DT) {
    const [id, nat] = r.pick(STAPLES.slice(0, 5)), add = id === "PETR" ? r.logu(1e8, 5e9) : id === "SPIC" ? (w.cl < 2 ? r.logu(3e6, 5e7) : 0) : r.logu(1e6, 5e7);
    if (add <= 0) return; w.nat[nat] = (w.nat[nat] || 0) + add;
    say(g, "strike", w.i, `A strike on ${w.name}: new ${SECT[si[id]].name.toLowerCase()} are opened`);
  } else if (x < (R.plague + R.blight + R.strike + R.boom) * DT) {
    if (w.fert > 1) return; w.fert = 2; w.fx.push({ until: g.t + 15 * TPY, kind: "boom" });
    say(g, "boom", w.i, `A generation of large families begins on ${w.name}`);
  } else if (x < (R.plague + R.blight + R.strike + R.boom + R.quake) * DT) {
    if (w.sick > 0) return; const hit = 0.1 + 0.4 * r() * r(), kill = hit / 2; for (const f of w.f) { f.K *= 1 - hit; f.bv *= 1 - hit; }
    w.sick = 1 - (1 - kill) ** (1 / TPY); w.fx.push({ until: g.t + TPY, kind: "sack" });
    say(g, "quake", w.i, `Catastrophe on ${w.name}: ${Math.round(hit * 100)}% of its works are destroyed and about ${Math.round(kill * 100)}% of its people die within the year`);
  }
}

// ---------- after the fortnight's work: tribute, subsidies, expeditions, war, fortune ----------
// a settlement that has dwindled to nothing is given up: what money is left there goes to the crown's chest
function abandon(g, w) {
  const W = g.worlds, pol = g.pols[w.pol], home = W[pol && W[pol.cap].on ? pol.cap : w.mother >= 0 && W[w.mother].on ? w.mother : g.open.find(a => a !== w.i)];
  const left = moneyOf(w) + w.mer.cash + w.mer.fund;
  if (w.col) W[w.col.target].claimed = false;
  for (const a of g.open) { const m = W[a].mer; m.legs = m.legs.filter(l => l.b !== w.i); }
  g.open.splice(g.open.indexOf(w.i), 1);
  openWorld(w); w.on = false; w.mer = null; w.failed = (w.failed || 0) + 1; w.pop = 0; w.col = null; w.mother = -1;
  if (home) home.st.cash += left;
  linkWorlds(g);
  say(g, "abandon", w.i, `The settlement on ${w.name} is abandoned`);
}
export function affairs(g) {
  const W = g.worlds;
  for (const a of g.open.slice()) {
    const w = W[a], st = w.st;
    if (w.mother >= 0 && W[w.mother].on && st.take > 0) { const t = Math.min(st.cash, TRIBUTE * st.take); st.cash -= t; W[w.mother].st.cash += t; w.tribute = t; }
    st.take = 0;
    // the promised ship on each colony run
    for (const leg of w.mer.legs) if (leg.sub > 0 && g.t < leg.subUntil) {
      const sw = W[leg.subBy], per = CREW_PER_TON * (w.f[CREW].wage || w.wbar) + (1 / SHIP_LIFE + RHO) * DT * (w.mer.H > 0 ? w.mer.bv / w.mer.H : w.pe[HUL]) + FUEL_PER_JUMP * leg.d * w.pe[FUL];
      const pay = Math.min(0.2 * sw.st.cash, leg.sub * per); sw.st.cash -= pay; w.mer.cash += pay; w.mer.subs = (w.mer.subs || 0) + pay;
    }
    if ((g.t + a) % 13 === 0) colonise(g, w);
    fortune(g, w);
    if (!w.core && w.pop < 20 && g.t - w.founded > TPY) abandon(g, w);
  }
  wars(g);
}
