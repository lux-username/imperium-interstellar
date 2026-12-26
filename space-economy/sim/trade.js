// The merchant marines, their ships, and the people who take passage on them.
// Every empire has one merchant marine and no world has ships of its own. A marine trades for profit: it buys at one end of a run and sells at the other,
// scales each cargo up while the cargo pays and down while it does not, and knows only the prices at the two ends of a run.
// It works runs between the empire's own ports and out to the ports of empires it is not at war with, where it pays the foreigner's toll.
import { G, GOODS, gi, si, SHELF, TPY, DT, RHO, FOREIGN_DUTY, PAYLOAD, REACH, JUMPS, YARD_LEAN, FUEL_PER_JUMP, CREW_PER_TON, SHIP_LIFE, SHIP, FLOW_ADJ, LIGHTER,
  BERTH, HOUSE_SEED, BUILD, LAND_PULL, TRICKLE, LEARN, SALES_AVG } from "./data.js";
import { want, offer, gotQ, gotPay, soldQ, soldRev, keepWorth } from "./econ.js";

const CARGO = GOODS.map((g, i) => (g.cargo ? i : -1)).filter(i => i >= 0);
const FUL = gi.FUL, HUL = gi.HUL, PRT = gi.PRT, CREW = si.CREW, YARD = si.YARD, PORT = si.PORT;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const arr = () => new Float64Array(G), ids = () => new Int32Array(G).fill(-1);

export const newHouse = () => ({ cash: 0, fund: 0, H: 0, bv: 0, slip: 0, slipv: 0, wear: 0, ships: 0, idle: 0, cps: 0, dep: {}, legs: [], rr: 0, util: 0, out: 0, prof: 0, hb: [], charter: 0, tons: 0 });

function newLeg(a, b, rt) {
  return { a, b, d: rt.d, pay: rt.pay, j: rt.j, way: [Array.from({ length: Math.max(JUMPS, rt.j) - 1 }, arr), Array.from({ length: Math.max(JUMPS, rt.j) - 1 }, arr)], f: [arr(), arr()], cargo: [arr(), arr()], hold: [arr(), arr()], bid: [arr(), arr()], sell: [arr(), arr()], pr: [arr(), arr()], sa: [arr(), arr()], pc: [arr(), arr()], ps: [arr(), arr()], pg: [arr(), arr()], kf: [arr().fill(1), arr().fill(1)], ret: [arr(), arr()], oi: [ids(), ids()], bi: [ids(), ids()], fid: -1, n: [arr(), arr()], w: [0, 0], px: [0, 0], pw: [0, 0],
    hull: 0, lot: 0, subAcc: 0, flim: 0, mgv: [arr(), arr()], fbid: 0, fat: a, pb: [0, 0], pn: [0, 0], pu: [1, 1], oh: 0, ohd: [0, 0], wl: [0, 0], hf: 1, wt: 0, ask: 0, ships: 0, sub: 0, subBy: -1, subUntil: 0, vol: 0, pax: 0 };
}

// A run between ports more than one jump apart goes by way of the ports between, refuelling at each. Every jump takes a fortnight, so a hull on a run of j jumps
// carries a jth as much in the year: a route is reckoned by its hold per fortnight (pay) and the parsecs it burns per fortnight (d).
const mkRoute = (j, P, hop) => ({ j, P, hop, d: P / j, pay: PAYLOAD[hop] / j });
function findRoutes(g) {
  const W = g.worlds, n = W.length, D = g.map.D, R = new Map(); g.routes = R; g.rtc = new Map();
  for (const a of g.open) {
    let front = [];
    for (const b of g.open) { const d = D[a * n + b]; if (b !== a && d >= 1 && d <= REACH) { R.set(a * n + b, mkRoute(1, d, d)); front.push(b); } }
    for (let j = 2; j <= JUMPS; j++) { const next = new Map();
      for (const u of front) { const ru = R.get(a * n + u);
        for (const v of g.open) { const d = D[u * n + v]; if (v === a || d < 1 || d > REACH || R.has(a * n + v)) continue; const c = next.get(v); if (!c || ru.P + d < c.P) next.set(v, mkRoute(j, ru.P + d, Math.max(ru.hop, d))); } }
      front = []; for (const [v, rt] of next) { R.set(a * n + v, rt); front.push(v); } }
  }
  // Every port of an empire has a line home. A marine runs one between its capital and each world under its flag however far off, by way of the ports between: a long run
  // ties a ship up for as many fortnights as it has jumps, and is reckoned so.
  for (const p of g.pols) { const a = p.cap; if (!p.alive || !W[a] || !W[a].on) continue;
    let front = []; const seen = new Map(); for (const b of g.open) { const r = R.get(a * n + b); if (r && r.j === JUMPS) front.push(b); }
    for (let j = JUMPS + 1; front.length && j <= 4 * JUMPS; j++) { const next = new Map();
      for (const u of front) { const ru = seen.get(u) || R.get(a * n + u);
        for (const v of g.open) { const d = D[u * n + v]; if (v === a || d < 1 || d > REACH || R.has(a * n + v) || seen.has(v)) continue; const c = next.get(v); if (!c || ru.P + d < c.P) next.set(v, mkRoute(j, ru.P + d, Math.max(ru.hop, d))); } }
      front = []; for (const [v, rt] of next) { seen.set(v, rt); front.push(v); if (W[v].pol === p.i) { R.set(a * n + v, rt); R.set(v * n + a, rt); } } }
  }
  return R;
}
// the way a cargo from a new world would go to a market further off than the world it was settled from: to that world, and on by the line it has to the market
export function wayOn(g, mk, mw, rt) { const r = g.routes.get(mk.i * g.worlds.length + mw.i); return r ? mkRoute(r.j + rt.j, r.P + rt.P, Math.max(r.hop, rt.hop)) : null; }
// the way from a settled world to an empty one: straight there if it is within a jump, else by way of a port under the same flag
export function routeTo(g, w, c) {
  const n = g.worlds.length, D = g.map.D, key = w.i * n + c.i; if (g.rtc.has(key)) return g.rtc.get(key);
  let best = null; const d0 = D[key];
  if (d0 >= 1 && d0 <= REACH) best = mkRoute(1, d0, d0);
  else for (const s of g.open) { const ws = g.worlds[s], rs = g.routes.get(w.i * n + s), d = D[s * n + c.i]; if (!rs || rs.j >= JUMPS || ws.pol !== w.pol || d < 1 || d > REACH) continue;
    if (!best || rs.j + 1 < best.j || (rs.j + 1 === best.j && rs.P + d < best.P)) best = mkRoute(rs.j + 1, rs.P + d, Math.max(rs.hop, d)); }
  g.rtc.set(key, best); return best;
}
// A run belongs to the empire of its first port. Between two ports of one empire there is one run; between ports of two empires each empire works its own.
export function linkWorlds(g) {
  const W = g.worlds, n = W.length, R = findRoutes(g), old = new Map();
  for (const w of W) if (w.on) w.links = [];
  for (const p of g.pols) { for (const leg of p.mer.legs) old.set(leg.a * n + leg.b, leg); p.mer.legs = []; }
  for (const a of g.open) {
    const wa = W[a], m = g.pols[wa.pol].mer;
    for (const b of g.open) {
      const wb = W[b]; if (b === a || (wb.pol === wa.pol && b < a)) continue; const rt = R.get(a * n + b); if (!rt) continue;
      let leg = old.get(a * n + b);
      if (!leg) leg = newLeg(a, b, rt);
      else { for (let dir = 0; dir < 2; dir++) for (let st = rt.j - 1; st < leg.j - 1; st++) { const x = leg.way[dir][st]; for (let c = 0; c < G; c++) { leg.cargo[dir][c] += x[c]; x[c] = 0; } }
        for (let dir = 0; dir < 2; dir++) while (leg.way[dir].length < rt.j - 1) leg.way[dir].push(arr());
        leg.d = rt.d; leg.pay = rt.pay; leg.j = rt.j; }   // a new port between may shorten the run
      leg.own = wa.pol; m.legs.push(leg); wa.links.push({ leg, dir: 0 }); wb.links.push({ leg, dir: 1 });
    }
  }
}

// every port takes its empire's toll on what is landed there: the empire's own ships pay it too, and a foreigner's pay it several times over
export const tollAt = (g, dst, p) => Math.min(0.95, g.pols[dst.pol].toll * (dst.pol !== p.i ? FOREIGN_DUTY : 1));
export const atWar = (g, p, q) => p.war !== null && p.war.foe === q;
// a blockaded world takes only the blockader's ships, and no port takes the ships of an empire its own is at war with
const shut = (g, w, p) => (w.block >= 0 && w.block !== p.i) || atWar(g, p, w.pol);

// ---------- before the markets clear: land cargo, decide loads, put money down ----------
// a marine keeps a working purse: a quarter-year of what it lays out, or the money to load every ship it has twice over (one cargo bought while the last is still unsold), and never less than a fiftieth of what its ships cost
export const purse = m => Math.max(6 * m.out, 0.02 * m.bv, 2 * (m.cps || 0) * (m.ships || 0));
const ROOM = new Float64Array(G), ORDER = CARGO.slice();
// Port hands are worth to a ship what its own boats would cost it instead: worked by its own boats it turns round LIGHTER of a cargo, so each ton costs it 1/LIGHTER of the run.
const BOATS = 1 / LIGHTER - 1;
const WAIT = 13;   // fortnights a cargo will wait for a ship before the business is lost
const ports0 = (run, wa, wb) => Math.min(run * BOATS, wa.seen[PRT] > 0.5 ? wa.pe[PRT] : 0) + Math.min(run * BOATS, wb.seen[PRT] > 0.5 ? wb.pe[PRT] : 0);
export function tradeBids(g) {
  const W = g.worlds;
  for (const a of g.open) { const w = W[a]; w.imp.fill(0); w.exp.fill(0); w.pwant = 0; }
  for (const p of g.pols) {
    if (!p.alive) continue;
    const m = p.mer, hw = W[p.cap], crew = hw.f[CREW]; m.spent = 0; m.got = 0;
    // A ship is reckoned at what she cost or at what a yard of the empire would build her for now, whichever is less: money sunk in dear ships is no reason to lay them up.
    let hq = Infinity; for (const i of g.open) { const w = W[i]; if (w.pol === p.i && w.hcost > 0 && (i === p.cap || w.f[YARD].K > 0) && w.hcost < hq) hq = w.hcost; }
    if (!isFinite(hq)) hq = hw.pe[HUL];
    const pH = m.H > 0 && m.bv > 0 ? Math.min(m.bv / m.H, hq) : hq, cw = CREW_PER_TON * (crew.wage || hw.wbar), capc = (1 / SHIP_LIFE + RHO) * DT * pH; m.pH = pH;
    // The fleet is whole ships. Those not taken for an expedition are handed out, fortnight by fortnight, to the runs that pay best: a ship works one run at a time.
    const N = Math.floor(m.H / SHIP + 1e-9), Nfree = Math.max(0, N - Math.ceil(m.charter / SHIP - 1e-9)), Hfree = Nfree * SHIP; let best = 0; const slots = [];
    for (const leg of m.legs) {
      const wa = W[leg.a], wb = W[leg.b];
      const closed = shut(g, wb, p) || shut(g, wa, p);
      const pf = wa.seen[FUL] > 0.5 ? (wb.seen[FUL] > 0.5 ? Math.min(wa.pe[FUL], wb.pe[FUL]) : wa.pe[FUL]) : wb.seen[FUL] > 0.5 ? wb.pe[FUL] : wa.pe[FUL];
      leg.fat = wa.seen[FUL] > 0.5 ? (wb.seen[FUL] > 0.5 && wb.pe[FUL] < wa.pe[FUL] ? leg.b : leg.a) : wb.seen[FUL] > 0.5 ? leg.b : wa.pop >= wb.pop ? leg.a : leg.b;   // fuel is taken on where it is known to be sold, at the cheaper end; where it is not, it is asked for at the bigger port
      const run = (cw + capc) / leg.pay, oh = run + FUEL_PER_JUMP * leg.d * Math.min(pf, (cw + capc) / (FUEL_PER_JUMP * leg.d)) / leg.pay + Math.min(run * BOATS, wa.seen[PRT] > 0.5 ? wa.pe[PRT] : 0) + Math.min(run * BOATS, wb.seen[PRT] > 0.5 ? wb.pe[PRT] : 0);
      leg.oh = oh; leg.run = run; const hf = leg.hf = Math.min(leg.pu[0] ? wa.portFrac : LIGHTER, leg.pu[1] ? wb.portFrac : LIGHTER);   // what the ports at the two ends can turn round of a cargo
      // what a ship costs the marine for a fortnight on this run (her keep, her crew, her fuel), and what the run's cargo clears toward that before the ship is paid for
      const ports = ports0(run, wa, wb), shipc = oh - ports, C = SHIP * shipc * leg.pay; let gain = 0;
      // A ship goes out and comes back. Where more goes one way than the other, the heavy way bears the voyage: a ton there costs up to the whole round trip, and a ton the light way next to nothing.
      { const a0 = leg.wl[0], a1 = leg.wl[1], mx = Math.max(a0, a1), sq = a0 * a0 + a1 * a1;
        for (let dir = 0; dir < 2; dir++) leg.ohd[dir] = ports + shipc * (sq > 0 ? clamp(2 * mx * leg.wl[dir] / sq, 0.1, 2) : 1); }
      for (let dir = 0; dir < 2; dir++) {
        const src = dir ? wb : wa, dst = dir ? wa : wb, duty = tollAt(g, dst, p), f = leg.f[dir], hold = leg.hold[dir], ohd = leg.ohd[dir]; let sum = 0, lines = 0;
        for (const k of CARGO) {
          // the marine reckons what a cargo will fetch by what its own cargoes of it have been fetching at the far end (or, for a new line, by the price last paid there), and never above the money it has seen spent on that good there shared over what it means to land
          // It keeps in mind the size of each line it runs, and scales that with the margin. A line that pays is enlarged by three tenths of itself, or of the gap
          // to what the money seen at the far end would buy at cost, whichever is more: a marine brings what it can see will sell, and a new line starts the same way. What it orders this fortnight is that, less half of whatever
          // of its own still stands unsold at the far end: a full warehouse puts off an order, it does not end the line.
          let v = leg.n[dir][k];
          // What a ton will cost it at the near end it knows from what it has paid there on this line. For a line not yet run it goes by the price lately paid there, if the good is
          // traded there; and where it is not, by what the sellers ask and what it could itself afford to give: it reckons on meeting them half way.
          const pd = Math.min(leg.pg[dir][k] > 0 ? leg.pg[dir][k] : leg.pr[dir][k] > 0 ? leg.pr[dir][k] : dst.seen[k] > 0.5 ? dst.pe[k] : Infinity, dst.dem[k] / (v + 1e-9));
          let ps = leg.pc[dir][k];
          if (!(ps > 0)) { const top = pd * (1 - duty) - ohd, ask = src.ask[k]; ps = src.seen[k] > 0.5 ? src.pe[k] : ask < Infinity && top > ask && top < Infinity ? 0.5 * (ask + top) : src.pe[k]; }
          leg.ps[dir][k] = ps; const ok = !closed && src.off[k] > 0 && ps > 0;
          const mg = ok ? (pd * (1 - duty) - ps - ohd) / ps : -1; leg.mgv[dir][k] = ok ? pd * (1 - duty) - ps : -Infinity; leg.ret[dir][k] = mg;   // (and what a ton of it clears, for choosing what to load when ships are short)
          // never more than half again what is on sale at the near end (as much of it as the ports can load), or what the money seen at the far end would buy at cost
          const vmax = ok ? 1.5 * Math.min(src.off[k] / hf, dst.dem[k] / (ps + ohd)) : 0;
          if (v > 0) { v += FLOW_ADJ * clamp(mg, -1, 1) * (mg > 0 ? Math.max(v, vmax / 1.5 - v) : v); if (!ok || v < TRICKLE) v = 0; }
          else if (mg > 0.1 && Hfree > 0 && hold[k] <= 0) v = FLOW_ADJ * Math.min(1, mg) * vmax / 1.5;
          if (v > vmax) v = vmax;
          const line = v; leg.n[dir][k] = v; lines += v * hf;
          // What it orders this fortnight. It orders like any works that plans its output: what its books say sells, and
          // enough besides to keep the pipeline full (the fortnights a cargo is on the way, and a shelf at the far end), counting everything it already has landed, afloat or
          // bought and waiting for a ship. The line's size is the most it would bring; a full pipeline puts off an order, it does not end the line.
          // (A marine that sold all it landed has only the margin to tell it how much would sell: it reckons on the line's size. One with cargo still standing unsold knows.)
          { const es = hold[k] > 0 ? Math.min(v, leg.sa[dir][k]) : v, T = leg.j + SHELF; let pipe = hold[k] + leg.cargo[dir][k]; for (let st = 0; st < leg.j - 1; st++) pipe += leg.way[dir][st][k];
            v = Math.min(v, Math.max(0, es + (T * es - pipe) / T)); }
          if (mg > best) best = mg;
          ROOM[k] = mg > 0.1 && hold[k] <= 2 * line ? Math.max(0, vmax - line) : 0;
          f[k] = v; sum += v * hf;   // hull is wanted for what the ports can really load
          if (v > 0 && ok) gain += v * hf * (pd * (1 - duty) - ps - ports);
        }
        leg.px[dir] = closed ? 0 : leg.pw[dir] * BERTH;
        // ships that sail whether full or not (the state pays for them) are filled with whatever pays, as far as there is room and cargo
        if (leg.sub > 0 && g.t < leg.subUntil && !closed) {
          const space = leg.sub * leg.pay / 2 - sum - leg.px[dir]; let room = 0; for (const k of CARGO) room += ROOM[k] * hf;
          if (space > 0 && room > 0) { const sh = Math.min(1, space / room); for (const k of CARGO) if (ROOM[k] > 0) { f[k] += ROOM[k] * sh; sum += ROOM[k] * sh * hf; } }
        }
        leg.wl[dir] += 0.2 * (lines - leg.wl[dir]);
        leg.w[dir] = sum;
      }
      // Cargo waits for a ship. A run too thin to fill a ship every fortnight is called at when enough is waiting to pay for the call: the lines of a fortnight, for as many fortnights
      // as the last ship is gone (half a year at most: after that the business is lost). A ship is asked for each shipload waiting, as far as what is waiting clears a ship's cost.
      // On a colony run the empire's subsidy counts toward the cost, so a ship calls there every few fortnights whether the cargo pays or not.
      const subbed = leg.sub > 0 && g.t < leg.subUntil && !closed, w1 = Math.max(leg.w[0], leg.w[1]), pxm = Math.max(leg.px[0], leg.px[1]);
      if (closed || !(w1 > 0 || pxm > 0 || subbed)) { leg.wt = 0; leg.ask = 0; leg.load = 0; continue; }
      leg.wt = Math.min(WAIT, leg.wt + 1);
      const load = 2 * (leg.wt * w1 + pxm) / leg.pay, full = Math.floor(load / SHIP + 1e-9), part = load / SHIP - full;
      const worth = leg.wt * gain + (leg.px[0] + leg.px[1]) * shipc, subs = subbed ? leg.subAcc : 0;   // (the subsidy is what the chest has really paid toward the next call)
      { let lot = 0; for (let dir = 0; dir < 2; dir++) { const src = dir ? wb : wa, f = leg.f[dir]; for (const k of CARGO) lot += f[k] * leg.ps[dir][k] * hf; } leg.lot = leg.wt * lot; leg.wv = worth; leg.C = C; leg.subbed = subbed; }
      // every full shipload waiting wants a ship (each ton in it has been reckoned to pay its freight); what is left over wants one when it clears her cost by itself, with the subsidy if there is one
      const odd = (part > 1e-9 || (subbed && full < 1)) && C > 0 && (load > 0 ? worth * part * SHIP / load : 0) + subs >= C ? 1 : 0;
      leg.load = load; leg.ask = full + odd;
      // each ship is ranked by what she herself would lift: a full ship by a shipload's worth, the odd one by the part load she would find (and the subsidy, if the chest pays one)
      // A marine will not pay more for fuel than the rest of the run costs it: it is the only buyer of ship fuel in its ports, and bidding all a voyage earns would only hand its profit to the fuel plants.
      leg.flim = run * leg.pay / (FUEL_PER_JUMP * leg.d);
      // On a colony run the chest pays toward each call at a fixed rate, whatever fuel costs where the ship must take it on. Where it is dear the money simply takes longer to collect:
      // the marine will pay for her fuel whatever the chest has so far put up beyond her keep and crew, and she sails when that buys it.
      if (subbed && subs > SHIP * run * leg.pay) leg.flim = Math.max(leg.flim, (subs - SHIP * run * leg.pay) / (FUEL_PER_JUMP * leg.d * SHIP));
      if (full > 0) slots.push({ leg, n: full, share: SHIP / load, r: worth * SHIP / (C * load) });
      // A ship the chest has already paid for sails before any other business: the subsidy on a colony run buys a fifth of a ship each fortnight, and when a whole ship's fortnight is paid the colony is owed her call.
      if (odd) slots.push({ leg, n: 1, share: load > 0 ? part * SHIP / load : 0, r: subs >= C ? Infinity : ((load > 0 ? worth * part * SHIP / load : 0) + subs) / C });
    }
    // the ships go where a ship earns most, and no further than the fuel in the run's tanks will take them
    slots.sort((x, y) => y.r - x.r); let asked = 0;
    // No ship is sent that the purse cannot load: half the marine's money is for cargo, and a ship sails part full only if what she lifts still clears her cost (or the chest pays for her).
    // Fuel is kept at the port where the ships take it on, for whichever run they sail: the ships are planned first as if every port had fuel, fuel is laid in for that plan,
    // and a ship that finds none in her port this fortnight goes to the next best run.
    const give = (fuel, key) => {
      let free = Nfree, money = 0.5 * m.cash; const left = {};
      for (const leg of m.legs) leg[key] = 0;
      for (const sl of slots) {
        const leg = sl.leg, fw = leg.fat, burn = FUEL_PER_JUMP * leg.d * SHIP; let cap = Math.min(sl.n, free);
        if (left[fw] === undefined) left[fw] = m.dep[fw] || 0;
        // (no ship is planned for a run whose port asks more for fuel than the run can bear, beyond what fuel the marine already has there)
        if (fuel || W[fw].pe[FUL] > leg.flim) cap = Math.min(cap, Math.floor(left[fw] / burn + 1e-9));
        const cost = sl.share * leg.lot; let n = 0;
        while (n < cap) {
          if (cost <= money) { money -= cost; n++; continue; }
          if (leg.subbed || money / cost * sl.share * leg.wv >= leg.C) { money = 0; n++; }
          break;
        }
        leg[key] += n; free -= n; left[fw] = Math.max(0, left[fw] - n * burn);
      }
      return free;
    };
    for (const sl of slots) asked += sl.n;
    give(false, "plan"); const free = give(true, "ships");
    m.util += 0.2 * ((N > 0 ? (N - free) / N : 0) - m.util); m.wait = asked; m.best = best; m.ships = N; m.idle = free;   // how much of the fleet is at work
    // money for cargo: no more than half the marine's purse in one fortnight
    let need = 0;
    for (const leg of m.legs) {
      // the ships given to the run lift what is waiting, as far as they have room; what they leave waits on, and lines that have waited half a year for a ship wither
      { const got = leg.ships * SHIP, k = leg.load > 0 ? Math.min(1, got / leg.load) : 0, kc = leg.wt * k, lost = leg.wt >= WAIT && k < 1, short = leg.ask > leg.ships ? Math.max(0.8, (leg.ships + 1) / (leg.ask + 1)) : 1;
        leg.hull = got; leg.wt0 = leg.wt; leg.wt *= 1 - k; if (got > 0) leg.subAcc = 0;
        // With room for everything, everything is lifted. Where the ships are too few, each way is loaded with what clears most a ton first: a marine short of ships does not fill them with its thinnest lines.
        for (let dir = 0; dir < 2; dir++) {
          const f = leg.f[dir], n = leg.n[dir]; leg.px[dir] *= k;
          let room = got * leg.pay / 2 - leg.px[dir];
          if (leg.wt0 * leg.w[dir] <= room) { for (const c of CARGO) f[c] *= leg.wt0; leg.w[dir] *= leg.wt0; }
          else { const mg = leg.mgv[dir], hf = leg.hf; let w = 0; ORDER.sort((x, y) => mg[y] - mg[x]);
            for (const c of ORDER) { const take = Math.max(0, Math.min(f[c] * leg.wt0 * hf, room)); room -= take; w += take; f[c] = hf > 0 ? take / hf : 0; } leg.w[dir] = w; }
          for (const c of CARGO) { if (lost) n[c] *= 0.9; else if (short < 1) n[c] *= short; }   // and a marine cannot run lines bigger than its ships carry
        } }
      leg.ff = leg.hull > 0 ? 1 : 0;
      const wa = W[leg.a], wb = W[leg.b];
      for (let dir = 0; dir < 2; dir++) { const src = dir ? wb : wa, f = leg.f[dir]; for (const c of CARGO) need += f[c] * leg.ps[dir][c] * leg.ff * leg.hf; }
    }
    { let sent = 0; for (const leg of m.legs) sent += leg.ships; if (sent > 0) m.cps += 0.1 * (need / sent - m.cps); }   // what it takes to load a ship, one with another
    // Where the purse will not buy every cargo it means to load, the marine lays its money out first where a coin laid out comes back biggest: it does not thin its best
    // line to keep its worst one going. Where the purse covers everything, what is over stands behind its bids.
    const purse = 0.5 * m.cash, stretch = need > purse || !(need > 0) ? 1 : purse / need; let side = 0;
    if (need > purse) {
      const E = []; for (const leg of m.legs) if (leg.ff > 0) for (let dir = 0; dir < 2; dir++) { const f = leg.f[dir], ps = leg.ps[dir], kf = leg.kf[dir]; for (const c of CARGO) { kf[c] = 0; if (f[c] > 0) E.push({ kf, c, cost: f[c] * ps[c] * leg.hf, r: leg.ret[dir][c] }); } }
      E.sort((x, y) => y.r - x.r); let left = purse;
      for (const e of E) { if (!(left > 0)) break; const t = Math.min(e.cost, left); e.kf[e.c] = e.cost > 0 ? t / e.cost : 0; left -= t; }
    } else for (const leg of m.legs) { leg.kf[0].fill(1); leg.kf[1].fill(1); }
    const fuelT = {}; for (const leg of m.legs) { const fs = Math.max(leg.ships, leg.plan); if (fs > 0) fuelT[leg.fat] = (fuelT[leg.fat] || 0) + FUEL_PER_JUMP * leg.d * SHIP * fs; }   // fuel for the next two fortnights of jumping, port by port
    for (const leg of m.legs) {
      const wa = W[leg.a], wb = W[leg.b];
      const pf = Math.min(leg.pu[0] ? wa.portFrac : LIGHTER, leg.pu[1] ? wb.portFrac : LIGHTER) * leg.ff;
      for (let dir = 0; dir < 2; dir++) {
        const src = dir ? wb : wa, dst = dir ? wa : wb, duty = tollAt(g, dst, p), f = leg.f[dir], b = leg.bid[dir], cargo = leg.cargo[dir], hold = leg.hold[dir], sell = leg.sell[dir];
        for (const c of CARGO) {
          // a cargo is a fortnight on the way for every jump of the run
          let come = cargo[c]; for (let s = 0; s < leg.j - 1; s++) { const x = leg.way[dir][s][c]; leg.way[dir][s][c] = come; come = x; }
          const q = come + hold[c]; sell[c] = q; cargo[c] = 0;
          // A landed cargo is sold like any seller's goods: for no less than the marine reckons it will fetch here later, by its own sales on this line, less the wait behind what already stands unsold.
          // (A first cargo goes by the price last paid here; where the good has never sold, the marine takes what it is offered and learns.)
          const pr = leg.pr[dir], sa = leg.sa[dir]; leg.oi[dir][c] = -1;
          // Where the marine is one seller among many it holds for that price. Where it has the market to itself, a ton held back is only a ton it need not bring by the next ship:
          // the least it takes is what that would cost it to buy and carry, and what the buyers pay above that is settled by their having nowhere else to go.
          if (q > 0) { if (!(pr[c] > 0)) pr[c] = dst.seen[c] > 0.5 ? dst.pe[c] : 0; if (!(sa[c] > 0)) sa[c] = q;
            const kw = keepWorth(pr[c], q, sa[c]), own = q / (dst.off[c] + q), again = leg.pc[dir][c] > 0 ? (leg.pc[dir][c] + leg.ohd[dir]) / (1 - duty) : Infinity;
            leg.oi[dir][c] = offer(dst, c, q, own * Math.min(kw, again) + (1 - own) * kw, 1); }
          else if (!(leg.n[dir][c] > 0)) pr[c] = sa[c] = leg.pg[dir][c] = 0;   // a line given up is forgotten
          if (!(leg.n[dir][c] > 0) && !(q > 0)) leg.pc[dir][c] = 0;
          // Cargo is bought at the market. A ton is worth to the marine what it reckons it will fetch at the far end, less the toll there and the carrying: it pays no more than that,
          // and brings money by what the load cost last time, as far as its purse stretches.
          const tons = f[c] * pf * leg.kf[dir][c], far = pr[c] > 0 ? pr[c] : dst.seen[c] > 0.5 ? dst.pe[c] : 0, lim = far > 0 ? far * (1 - duty) - leg.ohd[dir] : Infinity;
          b[c] = tons * Math.min(lim, leg.ps[dir][c] * stretch); leg.bi[dir][c] = tons > 0 ? want(src, c, tons, b[c], lim, 1) : -1;
        }
      }
      // fuel, and port hands at both ends; a marine will not pay more for fuel than the run can bear, nor more to have a ton handled than to carry it
      { const fn = FUEL_PER_JUMP * leg.d * SHIP * Math.max(leg.ships, leg.plan), fw = W[leg.fat], T = fuelT[leg.fat] || 0;
        leg.fq = T > 0 ? Math.max(0, 2 * T - (m.dep[leg.fat] || 0)) * (fn / T) : 0; leg.fbid = leg.fq * Math.min(fw.pe[FUL], leg.flim); side += leg.fbid; }
      const tons = leg.w[0] + leg.w[1] + leg.px[0] + leg.px[1];
      // The port charges every ship what the handling costs it. A line takes it only where that is less than working the cargo with its own boats would cost.
      for (let e = 0; e < 2; e++) { const pw = e ? wb : wa, use = tons > 0 && pw.pe[PRT] <= leg.run * BOATS; leg.pn[e] = tons; leg.pu[e] = use ? 1 : 0; pw.pcall += tons;
        leg.pb[e] = use ? tons * pw.pe[PRT] : 0; side += leg.pb[e]; if (use) { pw.portWant += tons; pw.pworthS += tons * leg.run * BOATS; } }
    }
    // fuel and port hands together take no more than the other half of the purse
    const ks = side > 0.5 * m.cash ? 0.5 * m.cash / side : 1;
    for (const leg of m.legs) {
      const wa = W[leg.a], wb = W[leg.b];
      const fw = W[leg.fat]; leg.fbid *= ks; leg.fid = leg.fbid > 0 ? want(fw, FUL, leg.fq, leg.fbid, leg.flim, 1) : -1;
      for (let e = 0; e < 2; e++) leg.pb[e] *= ks;
    }
    // new ships are ordered at the empire's own yards and paid for ahead: the money goes into the yard's order book, and the ships come as they are built, at what they cost to build
    if (m.fund > 0) {
      const ys = [], qs = []; let qm = Infinity;
      for (const i of g.open) { const w = W[i]; if (w.pol === p.i && w.block < 0 && (i === p.cap || w.f[YARD].K > 0)) { const q = w.hcost > 0 ? w.hcost : w.pe[HUL]; ys.push(i); qs.push(q); if (q < qm) qm = q; } }
      // a marine orders no ship that costs more to build than a ship is worth to it by what its ships have been earning; money that finds no ship worth building goes back to the purse
      const re0 = Math.max(m.rr, m.best > 0.3 && m.util > 0.8 ? 2 * RHO : -1);   // judged by what the ships have earned, or by fat margins quoted with the holds full
      const vH = m.H > 0 ? m.pH * Math.max(0, re0 + 1 / SHIP_LIFE) / (RHO + 1 / SHIP_LIFE) : Infinity;
      if (!ys.length || qm > vH) { m.cash += m.fund; m.fund = 0; }
      else {
        const tot = Math.min(m.fund, Math.max(2 * DT * m.fund, 1e-6 * m.bv));   // a ship fund is laid out over half a year, as a plant fund is
        let sw = 0; for (let i = 0; i < ys.length; i++) { qs[i] = Math.pow(qm / qs[i], YARD_LEAN); sw += qs[i]; }   // the order is spread over the yards, leaning to the one that builds cheaper
        for (let i = 0; i < ys.length; i++) W[ys[i]].book.m += tot * qs[i] / sw;
        m.fund -= tot;
      }
    }
    // crews, of the merchant ships and the warships both, are hired at the capital. Merchant ships lying idle are laid up without crews.
    m.crew = CREW_PER_TON * m.H * m.util; crew.Ld = m.crew + (hw.navyCrew || 0); crew.avp = 4 * hw.wbar;
  }
}

// ---------- after the markets clear ----------
export function tradeSettle(g) {
  const W = g.worlds;
  for (const a of g.open) {
    // the port's hands work what they can of the cargo that wants them; where they are too few every ship gets the same share, and its own boats do the rest
    const w = W[a], f = w.f[PORT]; w.ph = w.portWant > 0 ? Math.min(1, f.out / w.portWant) : 0;
    if (w.portWant > 0) { w.portFrac = LIGHTER + (1 - LIGHTER) * w.ph; w.pworth = w.pworthS / w.portWant; }
    f.sal += 0.2 * (Math.min(f.out, w.portWant) - f.sal); f.out = 0; f.rev = 0;
    w.pwantS += 0.2 * (w.portWant - w.pwantS); w.pcallS += 0.2 * (w.pcall - w.pcallS); w.portWant = 0; w.pcall = 0; w.pworthS = 0;
  }
  for (const p of g.pols) {
    if (!p.alive) continue;
    const m = p.mer, hw = W[p.cap], crew = hw.f[CREW], chest = p.chest; let spent = 0, got = 0, tonsAll = 0;
    for (const leg of m.legs) {
      const wa = W[leg.a], wb = W[leg.b]; let tons = 0;
      for (let dir = 0; dir < 2; dir++) {
        const src = dir ? wb : wa, dst = dir ? wa : wb, duty = tollAt(g, dst, p), b = leg.bid[dir], cargo = leg.cargo[dir], hold = leg.hold[dir], sell = leg.sell[dir];
        for (const c of CARGO) {
          const q = sell[c];
          if (q > 0) {
            const j = leg.oi[dir][c], sq = soldQ(dst, c, j), rev = soldRev(dst, c, j), du = rev * duty, pr = leg.pr[dir], sa = leg.sa[dir];
            got += rev - du; g.pols[dst.pol].chest.cash += du; dst.imp[c] += sq; hold[c] = q - sq > 1e-9 * q ? q - sq : 0; tons += sq;
            // fuel the marine has landed and not sold is its own: it goes into its bunkers at that port, for its ships to burn
            if (c === FUL && hold[c] > 0) { m.dep[dst.i] = (m.dep[dst.i] || 0) + hold[c]; hold[c] = 0; }
            // the marine's books on this line: what the market here showed its goods would fetch, and how fast they move
            if (sq > 0) { const pg = leg.pg[dir]; pg[c] = pg[c] > 0 ? pg[c] + LEARN * Math.min(1, sa[c] > 0 ? sq / sa[c] : 1) * (rev / sq - pg[c]) : rev / sq; }
            const t = sq > 0 && rev / sq < dst.ob[c] ? rev / sq : dst.ob[c]; if (t > 0) pr[c] = pr[c] > 0 ? pr[c] + (sq <= 0 && t < pr[c] ? 1 : LEARN * dst.obw[c]) * (t - pr[c]) : t; sa[c] += SALES_AVG * (sq - sa[c]);
          }
          // a marine with nothing landed on a line it runs still hears what the market there paid, or what buyers who went without had on the table
          if (!(q > 0) && leg.n[dir][c] > 0 && dst.ob[c] > 0) { const k = LEARN * dst.obw[c], pr = leg.pr[dir], pg = leg.pg[dir]; if (pr[c] > 0) pr[c] += k * (dst.ob[c] - pr[c]); if (pg[c] > 0) pg[c] += k * (dst.ob[c] - pg[c]); }
          { const i = leg.bi[dir][c], t = gotQ(src, c, i); if (t > 0) { const pay = gotPay(src, c, i), pc = leg.pc[dir]; spent += pay; cargo[c] = t; src.exp[c] += t; pc[c] = pc[c] > 0 ? pc[c] + LEARN * (pay / t - pc[c]) : pay / t; } }
        }
      }
      const fw = W[leg.fat]; if (leg.fid >= 0) { m.dep[leg.fat] = (m.dep[leg.fat] || 0) + gotQ(fw, FUL, leg.fid); spent += gotPay(fw, FUL, leg.fid); }
      if (leg.hull > 0) m.dep[leg.fat] = Math.max(0, (m.dep[leg.fat] || 0) - FUEL_PER_JUMP * leg.d * leg.hull);
      for (let e = 0; e < 2; e++) { const pw = e ? wb : wa; if (leg.pb[e] > 0 && pw.ph > 0) { const pay = leg.pb[e] * pw.ph, pf = pw.f[PORT]; spent += pay; pf.cash += pay; pf.rev += pay; } }
      leg.vol += 0.1 * (tons - leg.vol); tonsAll += tons;
    }
    m.cash += got - spent; if (m.cash < 0) { g.neg -= m.cash; m.cash = 0; }
    m.tons += 0.1 * (tonsAll - m.tons);
    // the books: what the fleet really earns on what it would cost to replace
    const wages = (crew.paid || 0) * (crew.Ld > 0 ? Math.min(1, (m.crew || 0) / crew.Ld) : 1), val = m.H * (m.pH || 0);   // the merchant crews' share of the pay: the navy's is the chest's to bear
    m.prof = got - spent - wages + (m.fare || 0) + (m.subs || 0); m.fare = 0; m.subs = 0;   // what the ships earned: by trade, by passage, and by what the chest pays for the ships it takes for expeditions and colony runs
    if (val > 0) m.rr += 0.05 * (clamp(m.prof * TPY / val - 1 / SHIP_LIFE, -1, 1) - m.rr);
    m.out += 0.1 * (spent + wages - m.out);
    // ships wear out one at a time
    m.wear += m.H * DT / SHIP_LIFE; while (m.wear >= SHIP && m.H >= SHIP) { m.wear -= SHIP; m.bv -= m.bv * SHIP / m.H; m.H -= SHIP; } if (m.H < SHIP) { m.H = 0; m.bv = 0; }
    m.charter = 0;
    // A fleet that pays is kept up before anything else: what its ships wear out in a fortnight is put by for their replacement (never more than a tenth of the money in hand; ships lying idle are not replaced).
    if (m.H > 0 && m.rr > -RHO) { const put = Math.min(0.1 * m.cash, val * (DT / SHIP_LIFE) * Math.min(1, 1 + m.rr / RHO) * Math.min(1, m.util)); m.fund += put; m.cash -= put; }
    // spare money: toward enlarging a fleet that pays, the rest to the empire's chest. The marine is the empire's own: an empire that feels threatened, or is building a fleet
    // to take a neighbour's ports, has its marine keep up the ships it has and pay the rest into the chest, where the navy has first call on it; freighters wait for quieter years.
    let spare = m.cash - purse(m);
    if (spare > 0) {
      if (!(p.mood > 0) && m.H > 0 && m.util > 0.8 && m.rr > RHO) { const put = Math.min(spare, BUILD * DT * val * Math.min(1, (m.rr - RHO) / RHO)); m.fund += put; m.cash -= put; spare -= put; }
      m.cash -= spare; chest.cash += spare;
    }
    // what the empire sees when it thinks of putting more of its chest into merchant ships
    const re = Math.max(m.H > 0 ? m.rr : 0, m.best > 0.3 ? 2 * RHO : 0);   // what the ships have earned, or the fat margins quoted on the runs
    p.fleetEx = !(p.mood > 0) && re > RHO && (m.H <= 0 || m.util > 0.8 || m.cash < 0.5 * purse(m)) && m.fund < BUILD * val + HOUSE_SEED * chest.cash ? Math.min(1, (re - RHO) / RHO) * BUILD * DT * Math.max(val, HOUSE_SEED * chest.cash) : 0;
  }
}

// ---------- passage: those who have decided to leave go where the ships go and where word says life is better ----------
export function migrate(g) {
  const W = g.worlds;
  for (const a of g.open) for (const l of W[a].links) l.leg.pw[l.dir] *= 0.5;
  // those who sailed on a run of more than one jump land now, a fortnight for every jump after they left
  for (const a of g.open) { const w = W[a]; if (!w.sea) continue; const x = w.sea.shift(); if (x.N > 0) { w.pool.N += x.N; w.pool.hh.m += x.m; w.came = (w.came || 0) + x.N; } x.N = 0; x.m = 0; w.sea.push(x); }
  for (const a of g.open) {
    const wa = W[a], lv = wa.leave; wa.exit = wa.links.length > 0 ? 1 : 0; wa.went = 0;
    if (lv.N <= 0) { wa.pool.hh.m += lv.m; lv.m = 0; lv.N = 0; continue; }
    let tot = 0; const here = wa.qol + LAND_PULL * wa.plotShare;
    for (const l of wa.links) {
      const dst = W[l.dir ? l.leg.a : l.leg.b]; l.wt = 0;
      const lp = g.pols[l.leg.own]; if (!dst.on || shut(g, dst, lp) || shut(g, wa, lp)) continue;
      l.wt = Math.max(0, dst.qol + LAND_PULL * dst.plotShare - here); tot += l.wt;
    }
    let N = lv.N, M = lv.m; const perHead = M / N;
    if (tot > 0) for (const l of wa.links) {
      if (l.wt <= 0) continue;
      const leg = l.leg, want = lv.N * l.wt / tot; leg.pw[l.dir] += 0.5 * want;
      const room = Math.max(0, (leg.hull / 2 * leg.pay * leg.ff - leg.w[l.dir] * leg.ff) / BERTH), n = Math.min(want, room, N);
      if (n <= 0) continue;
      const dst = W[l.dir ? leg.a : leg.b], fare = Math.min(0.5 * perHead, BERTH * leg.oh) * n, hm = g.pols[leg.own].mer;
      hm.cash += fare; hm.fare = (hm.fare || 0) + fare;
      if (leg.j > 1) { if (!dst.sea) dst.sea = Array.from({ length: JUMPS - 1 }, () => ({ N: 0, m: 0 })); while (dst.sea.length < leg.j - 1) dst.sea.push({ N: 0, m: 0 }); const x = dst.sea[leg.j - 2]; x.N += n; x.m += perHead * n - fare; }
      else { dst.pool.N += n; dst.pool.hh.m += perHead * n - fare; dst.came = (dst.came || 0) + n; }
      wa.went += n; leg.pax += 0.1 * (n - leg.pax);
      N -= n; M -= perHead * n;
    }
    wa.pool.N += N; wa.pool.hh.m += M; lv.N = 0; lv.m = 0;
  }
}

export function fleetMoney(g) { let m = 0; for (const p of g.pols) m += p.mer.cash + p.mer.fund + p.chest.cash; return m; }

// a marine takes on ships whole: tonnage off the slips is not a ship until the whole ship is built
export function addShips(m, tons, cost) { m.slip += tons; m.slipv += tons * cost; while (m.slip >= SHIP) { const v = m.slipv * SHIP / m.slip; m.H += SHIP; m.bv += v; m.slip -= SHIP; m.slipv -= v; } }
export const whole = tons => Math.floor(tons / SHIP + 1e-9) * SHIP;
