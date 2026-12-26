// Empires and world governments. And fortune: plagues, blights, strikes, booms and quakes.
// A world's government owns the ground: it taxes its own people and keeps its court, and that is all.
// An empire owns the stars: the ports, the merchant marine, the navy, the colony expeditions and the supply runs of every world under its flag.
// Its chest is its own, filled by tolls and by what its merchant marine and its ports clear, and by nothing else: it lays no tax on the ground.
// Whatever it wants it buys at market like anyone else, or pays someone to do. What it has no use for it hands to the court of its capital.
import { G, NS, SECT, gi, si, TPY, DT, RHO, DEPREC, SHIFT, SCALE_EXP, PART, OWN_SHARE, STATE_SPEND, WORK_CAP, BUILD, NEED, COMFORT, PAYLOAD, REACH, FUEL_PER_JUMP, CREW_PER_TON, SHIP_LIFE, LIGHTER, BERTH,
  COLONY_MIN, COLONY_MAX, SITE_SHY, OUTFIT_WAIT, COLONY_HOLD, SUBSIDY_YEARS, SUBSIDY_HULL, DUTY, DEFENCE, DEFENCE_WAR, DEFENCE_PEACE, WARSHIP, WARSHIP_CREW, WARSHIP_ARMS, CORVETTE, LINE, STATION, SHIP_NAMES, SHIP, WORLD, HUNGER_YEARS, HUNGER_WAR, YARD_FIRST, BATTLE_LOSS, SIEGE_RATE, TRUCE_YEARS, REVOLT, AUTARKY, EVENT_RATE , SMALL} from "./data.js";
import { openWorld, popOf, moneyOf, want, offer, gotQ, gotPay, soldQ, soldRev, keepWorth, learn } from "./econ.js";
import { newHouse, linkWorlds, routeTo, wayOn, purse, addShips, whole } from "./trade.js";

const FOOD = gi.FOOD, LS = gi.LS, BAS = gi.BAS, MAC = gi.MAC, HVY = gi.HVY, ARM = gi.ARM, HUL = gi.HUL, FUL = gi.FUL, PRT = gi.PRT;
const PORT = si.PORT, CREW = si.CREW, YARD = si.YARD;
const STAPLES = [["RARE", "rare"], ["RADM", "rad"], ["CRYM", "cry"], ["SPIC", "spice"], ["PETR", "pet"], ["MINE", "ore"], ["FIBR", "fibre"]];
const POL_NAMES = ["Crown", "League", "Compact", "Dominion", "Concord", "Hegemony"];

// everything a world needs beyond its economy once people live on it
export function settle(g, w) {
  openWorld(w); w.f[CREW].acct = g.pols[w.pol].mer; w.due = 0;
  w.links = []; w.block = -1; w.portFrac = LIGHTER; w.portWant = 0; w.pwantS = 0; w.pcall = 0; w.pcallS = 0; w.pworth = 0; w.pworthS = 0; w.ph = 0; w.navyCrew = 0;
  w.book = { m: 0, n: 0 }; w.ydm = 0; w.ydn = 0; w.hcost = 0;   // the shipyard's order book: money paid ahead for merchant ships and for warships
  w.exit = 0; w.went = 0; w.came = 0;
  w.fx = []; w.col = null; w.colWait = 0; w.st.store = new Float64Array(G); w.st.rate = new Float64Array(G); w.st.sell = new Float64Array(G);
  w.st.xb = new Float64Array(G); w.st.xi = new Int32Array(G).fill(-1); w.st.si = new Int32Array(G).fill(-1); w.st.sb = Array.from({ length: G }, () => ({ pr: 0, sa: 0 })); w.founded = g.t; if (w.mother === undefined) w.mother = -1;
  g.open.push(w.i);
}
export function newPolity(g, cap) {
  const p = { i: g.pols.length, name: "", cap: cap.i, navy: 0, ships: [], corv: [], slip: 0, named: {}, manned: 0, mv: 0, arm: 0, war: null, truce: 0, alive: true, abid: 0, hbid: 0, ready: 1, wars: 0, mood: 0, still: 0, lastCol: 0, prey: -1, work: [], fright: -1e9, eyed: -1e9, shy: {}, mer: newHouse(), chest: { cash: 0 }, def: DEFENCE, toll: DUTY, fleetEx: 0 };
  p.name = cap.name + " " + POL_NAMES[p.i % POL_NAMES.length]; g.pols.push(p); cap.pol = p.i; return p;
}
const say = (g, kind, w, text) => g.events.push({ t: g.t, kind, w, text });
const rivals = (g, p) => g.pols.some(q => q.alive && q !== p);

// ---------- the empire's own works ----------
// The shipyard builds to the empire's orders and makes no profit. The money ordered lies in its order book. The yard draws on it for wages, materials and slips,
// takes on as many hands as the orders pay for, and offers more than the going wage when it cannot fill its places. A ship costs what it cost to build.
function yardPlan(w, navyFirst) {
  const f = w.f[YARD], sec = SECT[YARD], bk = w.book, tot = bk.m + bk.n, pl = w.pl;
  const wref = f.L > 0 ? f.wage : w.wbar, unit = wref + f.y * f.cin, kitP = sec.kit[0] * pl[MAC] + sec.kit[1] * pl[HVY];
  // the hands the orders would keep busy, laid out over half a year, and what of the order book the yard takes this fortnight to pay them
  const Lwant = unit > 0 ? 2 * DT * tot / unit : 0, cap = 2 * f.K;
  let take = Math.min(tot, Math.max(0, WORK_CAP * unit * Math.min(Lwant, cap) - f.cash)), grow = 0;
  // where the orders want more slips than there are, part of the order money builds them: by a fifth a year of what is there or of what is wanted
  if (Lwant > f.K && tot > take) grow = Math.min(tot - take, 0.5 * 2 * DT * tot, BUILD * DT * kitP * Math.max(f.K, Math.min(Lwant, 1e3 * WORLD + 5 * f.K)));
  const out = take + grow;
  // Whose ships are built first is the empire's choice: warships when it feels threatened, is at war or means to take a neighbour's ports; merchant ships while it is growing at home.
  // The favoured side has three quarters of the yard's work while both have orders in.
  if (out > 0) { const first = navyFirst ? bk.n : bk.m, other = tot - first, of = Math.min(first, Math.max(YARD_FIRST * out, out - other)), sm = (navyFirst ? out - of : of) / out; bk.m -= out * sm; bk.n -= out * (1 - sm); f.cash += take; f.inv += grow; w.ydm += out * sm; w.ydn += out * (1 - sm); }
  f.Ld = unit > 0 ? Math.min(f.cash / (WORK_CAP * unit), cap) : 0;
  f.avp = f.Ld > 0 ? Math.max(0, f.cash / (WORK_CAP * Math.max(f.L, 0.25 * f.Ld, 1)) - f.y * f.cin) : 0;
  // what a ton of ship costs to build here: materials, pay, and the wear and keep of the slips
  // (quoted at the size of the yard there is, or of the one the orders want, not at however few hands happen to be on the slips today)
  const yq = sec.prod * DT * (sec.scale ? Math.min(1, (Math.max(f.L, f.K, Lwant, SMALL) / sec.scale) ** SCALE_EXP) : 1);
  w.hcost = f.cin + (wref + kitP * (DEPREC + RHO) * DT) / yq; if (f.y > 0) w.pe[HUL] = w.pl[HUL] = f.cin + Math.max(wref, f.avp) / f.y;
  w.seen[HUL] = f.K > 0 ? 1 : 0;
}
// Ships come off the slips to whoever ordered them, in proportion to what each has lately paid in. A merchant ship joins the fleet when she is finished.
// A warship is commissioned whole, when the work in her is done. The navy builds corvettes until it has the stations it wants, and capital ships after that.
function yardDeliver(g, w) {
  const f = w.f[YARD], q = f.out; if (!(q > 0)) return;
  const p = g.pols[w.pol], sm = w.ydm + w.ydn > 0 ? w.ydm / (w.ydm + w.ydn) : 1; f.out = 0; f.sal = q; f.rev = 0;
  addShips(p.mer, q * sm, w.hcost); p.slip += q * (1 - sm); w.ydm *= 0.9; w.ydn *= 0.9;
  for (;;) {
    if (p.corv.length < corvWant(g, p)) { if (p.slip < WARSHIP / CORVETTE) break; p.slip -= WARSHIP / CORVETTE; p.corv.push(g.t); }
    else { if (p.slip < WARSHIP) break; p.slip -= WARSHIP; launch(g, p); }
  }
}
function launch(g, p) {
  const base = SHIP_NAMES[Math.floor(g.rng() * SHIP_NAMES.length)], k = p.named[base] = (p.named[base] || 0) + 1;
  p.ships.push({ name: k > 1 ? base + " " + ROMAN[Math.min(k, ROMAN.length) - 1] : base, born: g.t }); p.navy = p.ships.length;
  if (g.t > 0) say(g, "launch", p.cap, `The ${p.name} commissions the capital ship ${p.ships[p.ships.length - 1].name}`);
}
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
export const commission = (g, p, n, nv = 0) => { for (let i = 0; i < n; i++) launch(g, p); for (let i = 0; i < nv; i++) p.corv.push(g.t); p.manned = p.ships.length; p.mv = p.corv.length; };
// Corvettes are the navy's stations: they close ports and keep an empire's own worlds from seizing the ships that lie in them. An empire wants as many as the
// merchantmen a rebel world could arm (half the fleet in port, half of those armed, a corvette's work in tonnage a match for a corvette), and enough to close a port
// if it has a neighbour at all.
function corvWant(g, p) {
  let want = p.nw > 1 ? Math.ceil(0.25 * p.mer.H / (WARSHIP / CORVETTE)) : 0;
  if (want < STATION) for (const q of g.pols) if (q !== p && q.alive && q.nw > 0) { want = STATION; break; }
  return want;
}
// The port works the cargo of every ship that calls and charges what the work costs it. It takes on hands for the tonnage that wants handling,
// and can pay them no more than the handling is worth to the ships, which is what their own boats would cost them instead. The empire's chest finds its working money and its plant.
function portPlan(w, st) {
  const f = w.f[PORT], sec = SECT[PORT], pl = w.pl, wref = f.L > 0 ? f.wage : w.wbar;
  // the charge is quoted at the size of port the cargo calling would keep busy, so that a port not yet built can be seen to be worth building
  const Lcall = w.pcallS / (sec.prod * DT), eff = sec.scale ? Math.min(1, (Math.max(f.L, Lcall, SMALL) / sec.scale) ** SCALE_EXP) : 1, yq = sec.prod * eff * DT;
  w.pe[PRT] = w.pl[PRT] = f.cin + wref / yq; w.seen[PRT] = 1;
  const y = f.y > 0 ? f.y : yq, Lneed = w.pwantS / y, unit = wref + y * f.cin, kitP = sec.kit[0] * pl[MAC] + sec.kit[1] * pl[HVY];
  f.avp = Math.max(0, (w.pworth - f.cin) * y);
  f.Ld = f.avp >= wref ? Math.min(Lneed, f.K) + (Lneed > f.K ? Math.min(f.K, (Lneed - f.K) / SHIFT) : 0) : 0;
  const lim = 0.3 * st.cash * STATE_SPEND, top = Math.min(lim, Math.max(0, WORK_CAP * unit * f.Ld - f.cash));
  const grow = Lneed > f.K && f.avp >= wref ? Math.min(lim - top, BUILD * DT * kitP * Math.max(f.K, Math.min(Lneed, 100 + 5 * f.K))) : 0;
  if (top + grow > 0) { st.cash -= top + grow; f.cash += top; f.inv += grow; }
}

// ---------- before bids: the ports, the merchant marine's money, and what share of the empire's spending is spoken for ----------
export function statePlan(g) {
  const W = g.worlds;
  for (const p of g.pols) p.cols = p.nw = p.owed = 0;
  for (const a of g.open) g.pols[g.worlds[a].pol].nw++;
  for (const a of g.open) {
    const w = W[a], p = g.pols[w.pol], st = p.chest;
    w.f[CREW].acct = p.mer; if (a !== p.cap) w.f[CREW].Ld = 0;
    if (w.due > 0) { st.cash += w.due; w.due = 0; }   // what a port clears goes to the empire
    yardPlan(w, !!p.war || p.mood > 0); portPlan(w, st);
    if (w.col && !w.col.sail) p.cols++;
  }
  for (const p of g.pols) {
    if (!p.alive) continue;
    const st = p.chest, m = p.mer, B0 = st.cash * STATE_SPEND;
    // more of the chest goes into merchant ships while they pay: first to the marine's working purse, then to hulls
    const inv = Math.min(p.fleetEx, 0.3 * B0);
    if (inv > 0) { const wk = Math.max(0, Math.min(inv, purse(m) - m.cash)); st.cash -= inv; m.cash += wk; m.fund += inv - wk; }
    // where the chest cannot find that money, the treasury of the capital puts it up (no more than three hundredths of what it holds in a fortnight): the marine's earnings come home to it through the court
    { const ct = W[p.cap].st, back = Math.min(p.fleetEx - inv, 0.03 * ct.cash); if (back > 0) { const wk = Math.max(0, Math.min(back, purse(m) - m.cash)); ct.cash -= back; m.cash += wk; m.fund += back - wk; } }
    // An empire orders ships for its marine, as it orders warships, when its own business wants them whether or not the marine's trade would pay for them: when it has people to send
    // and a world to plant but too few ships to carry the smallest expedition, when the ships it has promised its colonies take more than half the fleet, or when it has
    // ports beyond its capital and no merchant ship at all. It orders a ship a year, out of the chest, and where the chest cannot find the money, out of the treasury of its capital.
    let ord = 0;
    { const cw = W[p.cap], noShips = m.H < SHIP && p.nw > 1, short = g.t - (p.shipShort === undefined ? -1e9 : p.shipShort) < 5 * TPY && p.mood === 0;
      let owed = 0; for (const leg of m.legs) if (leg.sub > 0 && g.t < leg.subUntil) owed += leg.sub / SHIP;
      if ((short || noShips || m.H < 2 * owed * SHIP) && cw.book && cw.block < 0) {
        const want = SHIP * (cw.hcost > 0 ? cw.hcost : cw.pe[HUL]) * DT; ord = Math.min(want, Math.max(0, 0.3 * B0 - inv));
        const more = Math.min(want - ord, 0.03 * cw.st.cash); if (more > 0) { cw.st.cash -= more; cw.book.m += more; }
        st.cash -= ord; cw.book.m += ord; } }
    // an empire keeps warships against its neighbours and against its own worlds; one world alone under the stars needs none
    p.defNow = rivals(g, p) || p.nw > 1 ? (p.war ? DEFENCE_WAR : p.def) : 0;
    // what is not put by for the navy or for expeditions, nor laid out on merchant ships, goes to the court of the capital, which spends it at home
    const court = Math.max(0, B0 * (1 - p.defNow - (p.cols > 0 ? COLONY_HOLD : 0)) - inv - ord);
    st.cash -= court; W[p.cap].st.cash += court;
  }
}

// ---------- after household and firm bids: the state's own buying ----------
export function stateBids(g) {
  const W = g.worlds;
  for (const a of g.open) {
    const w = W[a], p = g.pols[w.pol], st = p.chest, B0 = st.cash * STATE_SPEND, xb = w.st.xb, xi = w.st.xi; xb.fill(0); xi.fill(-1);
    if (w.col && !w.col.sail) {
      // an expedition's outfit is bought by the empire in the market of the world it will sail from; expeditions fitting out together share what is put by for them
      const c = w.col, Bc = B0 * COLONY_HOLD / Math.max(1, p.cols); let need = 0;
      for (let k = 0; k < G; k++) { const miss = c.need[k] - c.have[k]; if (miss > 0) { xb[k] = miss * w.pe[k]; need += xb[k]; } }
      const kk = need > Bc ? Bc / need : 1;
      for (let k = 0; k < G; k++) if (xb[k] > 0) { xb[k] *= kk; xi[k] = want(w, k, c.need[k] - c.have[k], xb[k], Infinity, 1); p.owed += xb[k]; }
    }
    if (p.cap === a) { p.abid = p.hbid = p.bd = 0; p.aid = -1; }
    if (p.cap === a && p.defNow > 0) {
      const Bd = B0 * p.defNow; p.bd = Bd; const use = (p.ships.length + p.corv.length / CORVETTE) * WARSHIP_ARMS * DT * (p.war ? 10 : 1), crewCost = w.navyCrew * (w.f[CREW].wage || w.wbar);
      p.abid = Math.min(0.5 * Bd, Math.max(0, 26 * use - p.arm) * w.pe[ARM]);
      p.hbid = Math.max(0, Bd - p.abid - crewCost);
      p.aid = want(w, ARM, Math.max(0, 26 * use - p.arm), p.abid, Infinity, 1);
      // what is left of the navy money after arms and crews is paid into the yard's order book for the next warship
      if (p.hbid > 0) { st.cash -= p.hbid; w.book.n += p.hbid; }
    }
    // stores landed with a colony are sold off through its first year
    // The commissary sells to all comers, like any seller: for no less than it reckons the goods will fetch, starting from what they fetched where they were bought.
    for (let k = 0; k < G; k++) { const q = Math.min(w.st.store[k], w.st.rate[k]), sb = w.st.sb[k]; w.st.sell[k] = q; w.st.si[k] = -1;
      if (q > 0) { if (!(sb.pr > 0)) sb.pr = w.pe[k]; if (!(sb.sa > 0)) sb.sa = w.st.rate[k]; w.st.si[k] = offer(w, k, q, keepWorth(sb.pr, w.st.store[k], sb.sa), 1e9); } }
  }
}

export function stateSettle(g) {
  const W = g.worlds;
  for (const a of g.open) {
    const w = W[a], p = g.pols[w.pol], st = p.chest, xb = w.st.xb;
    yardDeliver(g, w);
    if (w.col) for (let k = 0; k < G; k++) if (xb[k] > 0) { p.owed -= xb[k]; const i = w.st.xi[k]; if (i >= 0) { w.col.have[k] += gotQ(w, k, i); st.cash -= gotPay(w, k, i); } }
    for (let k = 0; k < G; k++) if (w.st.sell[k] > 0) { const j = w.st.si[k], sold = soldQ(w, k, j); w.st.cash += soldRev(w, k, j); w.st.store[k] = w.st.store[k] - sold > 1e-9 * w.st.store[k] ? w.st.store[k] - sold : 0; learn(w.st.sb[k], w, k, sold, w.st.sell[k]); if (!(w.st.store[k] > 0)) w.st.sb[k].pr = w.st.sb[k].sa = 0; }
    if (p.cap === a) {
      if (p.aid >= 0) { p.arm += gotQ(w, ARM, p.aid); st.cash -= gotPay(w, ARM, p.aid); }
      const use = (p.ships.length + p.corv.length / CORVETTE) * WARSHIP_ARMS * DT * (p.war ? 10 : 1), got = Math.min(p.arm, use); p.arm -= got;
      p.ready += 0.2 * ((use > 0 ? got / use : 1) - p.ready);
      // a capital ship is broken up when she is worn out
      while (p.ships.length && g.t - p.ships[0].born > SHIP_LIFE * TPY) p.ships.shift();
      while (p.corv.length && g.t - p.corv[0] > SHIP_LIFE * TPY) p.corv.shift();
      p.navy = p.ships.length;
      // the state pays the navy's share of the crews hired at the capital
      const crew = w.f[CREW];
      if (w.navyCrew > 0 && crew.Ld > 0) { const pay = Math.min(Math.max(0, st.cash - p.owed) /* less what it has bid elsewhere this fortnight */, (crew.paid || 0) * w.navyCrew / crew.Ld); st.cash -= pay; p.mer.cash += pay; }
      // it keeps in commission only the ships whose crews its navy money can pay; the rest are laid up, and do not fight
      // (the corvettes first: they are the cheaper to keep and the last an empire can do without)
      { const cw = Math.max(1e-9, crew.wage || w.wbar), vc = WARSHIP_CREW / CORVETTE; p.mv = Math.min(p.corv.length, Math.floor((p.bd || 0) / (vc * cw))); p.manned = Math.min(p.ships.length, Math.floor(Math.max(0, (p.bd || 0) - p.mv * vc * cw) / (WARSHIP_CREW * cw))); w.navyCrew = p.manned * WARSHIP_CREW + p.mv * vc; }
    }
    if (st.cash < 0) { g.neg -= st.cash; st.cash = 0; } if (w.st.cash < 0) { g.neg -= w.st.cash; w.st.cash = 0; }   // counted, and checked by the tests: it should never be more than rounding
  }
}

const LSG = gi.LS;
// ---------- colonies ----------
function kitFor(g, cw, mw, n) {
  // workplaces by line for n settlers, and the goods that makes
  const workers = n * PART, lines = [];
  let staple = null, bestV = 0;
  for (const [id, nat] of (cw.on ? SCARCE : STAPLES)) { if (cw.on && !unworked(cw, id, nat)) continue; const s = SECT[si[id]], v = worth(g, mw, cw, s, nat); if (v > bestV) { bestV = v; staple = id; } }
  // plant for about a third of the hands; the rest begin on plots where there is land, and find work as the colony builds
  // where the air is free and there is land, plant for about a third of the hands: the rest begin on plots and find work as the colony builds.
  // where air must be bought, every hand needs a wage from the first day.
  // the waterworks is sized to what the settlers drink and their hydroponics take, with a fifth to spare, as far as the world's water allows
  const ws = SECT[si.WATR], wcap = cw.nat.water, wq = 1.2 * n * (NEED.WAT + (cw.nat.land > 0 ? 0 : (SECT[si.HYD].ins.find(([k]) => k === gi.WAT) || [0, 0])[1] * (NEED.FOOD + COMFORT.FOOD)));
  const wsh = wcap > 0 ? -wcap / ws.prod * Math.log(1 - Math.min(0.9, wq / wcap)) / workers : 0;
  if (cw.on) {
    // a working party for a deposit on a world the empire already holds: hands and plant for that one line, and for the air they will breathe
    if (!staple) return { lines, need: new Float64Array(G), staple, lsIn: new Float64Array(G), mat: [], nMax: 0, own: true };
    let lsShare = 0;
    if (cw.lsNeed > 0) { const ls = SECT[si.LIFE]; lsShare = Math.min(0.5, 1.2 * n * cw.lsNeed / (ls.prod * Math.min(1, (Math.max(cw.f[si.LIFE].L, SMALL) / ls.scale) ** SCALE_EXP)) / workers); lines.push(["LIFE", lsShare]); }
    lines.push([staple, 1 - lsShare]);
  }
  else if (cw.lsNeed <= 0) lines.push(["FARM", 0.1], ["WATR", wsh], ["BASM", 0.03], ["SERV", 0.05], ["PORT", 0.005]);
  else {
    // the life-support works are sized to make all the air the settlers breathe, at what a works of that size really turns out, with a fifth to spare
    const ls = SECT[si.LIFE]; let h = n * cw.lsNeed / ls.prod; for (let i = 0; i < 20; i++) h = n * cw.lsNeed / (ls.prod * Math.min(1, (Math.max(h, SMALL) / ls.scale) ** SCALE_EXP));
    const lsShare = Math.min(0.5, 1.2 * h / workers);
    lines.push([cw.nat.land > 0 ? "FARM" : "HYD", 0.08], ["LIFE", lsShare], ["WATR", wsh], ["BASM", 0.05], ["SERV", 0.15], ["PORT", 0.005]);
    if (staple) lines.push([staple, Math.max(0.1, 0.69 - lsShare)]);
  }
  // no state digs more than it can sell: the staple's works are planned for at most a quarter of what the mother world buys of it in a year.
  // Where the air is free the rest of the settlers start on plots; where it is not, the whole expedition is cut to the size of its market.
  let nMax = wcap > 0 ? 0.9 * wcap / (wq / n) : 0;   // no more settlers than the world's water will serve
  if (staple) {
    const sec = SECT[si[staple]], mk = marketFor(g, mw, sec.o), capH = 0.25 * (mk.dem[sec.o] / Math.max(mk.pe[sec.o], 1e-9)) / (sec.prod * DT);
    if (cw.on) nMax = capH / (lines[lines.length - 1][1] * PART);
    else if (cw.lsNeed <= 0) lines.push([staple, Math.min(0.1, capH / workers)]);
    else nMax = capH / (lines[lines.length - 1][1] * PART);
  }
  const need = new Float64Array(G);
  for (const [id, sh] of lines) { const s = SECT[si[id]]; need[MAC] += s.kit[0] * sh * workers; need[HVY] += s.kit[1] * sh * workers; }
  need[FOOD] = n * (NEED.FOOD + COMFORT.FOOD); need[BAS] = n * (NEED.BAS + COMFORT.BAS); // where air must be made, the life-support works go out with a year of their materials
  const lsIn = new Float64Array(G);
  if (cw.lsNeed > 0) for (const [k, a] of SECT[si.LIFE].ins) { lsIn[k] = a * n * cw.lsNeed; need[k] += lsIn[k]; }
  // every other line goes out with half a year of its materials, as it does with half a year of its wages (water it must find where it lands)
  const mat = [];
  for (const [id, sh] of lines) { if (id === "LIFE") continue; const s = SECT[si[id]], L = sh * workers, q = s.prod * DT * (s.scale ? Math.min(1, (Math.max(L, SMALL) / s.scale) ** SCALE_EXP) : 1) * L * 13;
    for (const [k, a] of s.ins) if (k !== gi.WAT) { mat.push([id, k, a * q]); need[k] += a * q; } }
  return { lines, need, staple, lsIn, mat, nMax, own: !!cw.on };
}
// what the marine's ships cost to keep a fortnight, a ton of hull, on a run that burns d parsecs a fortnight
function shipCost(g, p, d, fw) {
  const m = p.mer, hw = g.worlds[p.cap];
  return CREW_PER_TON * (hw.f[CREW].wage || hw.wbar) + (1 / SHIP_LIFE + RHO) * DT * (m.pH > 0 ? m.pH : hw.pe[HUL]) + FUEL_PER_JUMP * d * fw.pe[FUL];
}
// what a deposit or a stretch of land is worth to the empire: what it could yield at the prices of the world the expedition sails from, but no more than a fifth of what that world spends on the good in a year
function worth(g, mw, cw, s, nat, hands = Infinity) {
  const cap = Math.min(cw.nat[nat] || 0, hands * s.prod); if (cap <= 0) return 0;   // (no more than the hands sent could dig)
  const rt = routeTo(g, mw, cw); if (!rt) return 0;
  // what it costs the marine to carry a ton to where it will be sold
  // (by the way it will go: to the world the expedition sails from and on by that world's line to the market, at what a ship can carry over the longest jump of it)
  const mk = marketFor(g, mw, s.o), way = mk === mw ? rt : wayOn(g, mk, mw, rt); if (!way) return 0;
  const haul = shipCost(g, g.pols[mw.pol], way.d, mk) / way.pay;
  // worth nothing unless the good is dear enough there to pay for making it and carrying it back
  const net = mk.pe[s.o] - 2 * haul; TOLD = net; return net > 0 ? Math.min(cap * net, 0.2 * mk.dem[s.o] * TPY * net / mk.pe[s.o]) : 0;
}
// what a ton of air costs on this empire's worlds that must make it, one with another (the capital's price where it has none)
function airPrice(g, pol) {
  const p = g.pols[pol]; if (p.airp && p.airp.t === g.t) return p.airp.v;
  let sum = 0, n = 0; for (const a of g.open) { const w = g.worlds[a]; if (w.pol === pol && w.lsNeed > 0 && w.seen[LSG] > 0.5 && w.pe[LSG] > 0) { sum += w.pe[LSG]; n++; } }
  const hw = g.worlds[p.cap], v = n ? sum / n : hw.pe[LSG] > 0 ? hw.pe[LSG] : 0; p.airp = { t: g.t, v }; return v;
}
// what a ton of the staple was reckoned to bring the works that digs it, at the last site weighed: the expedition sails believing that
let TOLD = 0;
function told(g, mw, cw, id) { const s = SECT[si[id]]; TOLD = 0; if (s.nat) worth(g, mw, cw, s, s.nat); return TOLD > 0 ? TOLD : 0; }
// An empire reckons what a good is worth at its capital, where most of it will be sold, unless the world the expedition sails from buys more of it.
function marketFor(g, mw, o) { const hw = g.worlds[g.pols[mw.pol].cap]; return hw.on && hw.dem[o] > mw.dem[o] ? hw : mw; }
// the scarce goods an empire will send a working party for, and whether a deposit lies unworked
const SCARCE = STAPLES.slice(0, 4), unworked = (cw, id, nat) => cw.nat[nat] > 0 && cw.f[si[id]].L < SMALL;
// the hull an expedition of n settlers needs for its kit and its people over d parsecs, per settler
function hullPerHead(kit, n, rt) { let tons = 0; for (let k = 0; k < G; k++) tons += kit.need[k]; return (tons + n * BERTH) / rt.pay / n; }
function pickTarget(g, w) {
  const W = g.worlds, n = W.length, D = g.map.D; let best = null, bs = 0, short = false;
  for (const c of W) {
    if (c.claimed || c === w) continue;
    // a world of the empire's own with a scarce deposit nobody is working is a place to send a working party (not twice in twenty years)
    const own = c.on && c.pol === w.pol && !c.core; if (c.on && (!own || g.t - (c.outfitAt === undefined ? -1e9 : c.outfitAt) < OUTFIT_WAIT * TPY)) continue;
    if (!own && c.failedAt !== undefined && g.t - c.failedAt < SITE_SHY * TPY) continue;   // nobody goes back to a world where a settlement died within living memory
    const rt = routeTo(g, w, c); if (!rt) continue; const d = rt.P;
    if (!own && 0.9 * c.nat.water < 1.2 * COLONY_MIN * NEED.WAT) continue;   // nobody plants a settlement where there is not the water for the smallest one
    let v = own ? 0 : worth(g, w, c, SECT[si.FARM], "land");
    for (const [id, nat] of (own ? SCARCE : STAPLES)) if (!own || unworked(c, id, nat)) v += worth(g, w, c, SECT[si[id]], nat);
    if (v <= 0) continue;
    // A settlement that must make its air lives by the ship the chest promises it. No empire plants one unless the one staple its people are sent to work would,
    // with the hands a first settlement can spare for it, send home in a year more than that ship costs and those hands' keep: what they would earn at the capital,
    // or what air for a hand and those who live by him would cost on that world, whichever is more. What air costs where it must be made the empire knows from
    // the worlds it has that make it (and where it has none yet, it has only the capital's price to go by).
    if (!own && c.lsNeed > 0) {
      const hw = W[g.pols[w.pol].cap], hands = 0.5 * COLONY_MAX * PART; let top = 0;
      for (const [id, nat] of STAPLES) top = Math.max(top, worth(g, w, c, SECT[si[id]], nat, hands));
      if (top < SUBSIDY_HULL * shipCost(g, g.pols[w.pol], rt.d, hw) * TPY + hands * Math.max(hw.wbar, c.lsNeed / PART * airPrice(g, w.pol)) * TPY) continue;
    }
    v *= (0.5 + g.rng()) / (d * (1 + 3 * (c.failed || 0)));   // a world where settlements have already died is worth less
    // and no expedition is planned that the ships there are could not carry
    if (v > bs) { const k0 = kitFor(g, c, w, COLONY_MAX), emp = g.pols[w.pol];
      if (k0.nMax >= COLONY_MIN && 0.8 * emp.mer.H / hullPerHead(k0, COLONY_MAX, rt) >= COLONY_MIN) { bs = v; best = c; }
      else if (k0.nMax >= COLONY_MIN) short = true; }   // a site worth planting, and not the ships to carry the smallest expedition there
  }
  if (!best && short) g.pols[w.pol].shipShort = g.t;
  return best;
}
function plantColony(g, mw, cw, n, kit, scale) {
  const emp = g.pols[mw.pol], chest = emp.chest, p0 = popOf(mw), perHead = (mw.pool.hh.m + mw.own.hh.m + mw.f.reduce((s, f) => s + f.hh.m, 0)) / p0;
  cw.mother = mw.i; cw.pol = mw.pol; cw.claimed = false; settle(g, cw); emp.lastCol = g.t;
  // the settlers are hired at the going wage of the capital, or of the world they sail from if that is less
  const hw = g.worlds[emp.cap], w0 = hw.on && hw.wbar > 0 ? Math.min(mw.wbar, hw.wbar) : mw.wbar;
  // The settlers bring with them what things cost where they sailed from. For a good that is not regularly sold there they go by the capital, where it is:
  // nobody reckons by a price made once, on a trace of the stuff, in a town that does not deal in it.
  cw.pe.set(mw.pe); cw.pl.set(mw.pl); cw.p.set(mw.p); cw.wbar = w0;
  if (hw.on && hw !== mw) for (let k = 0; k < G; k++) if (mw.seen[k] <= 0.5 && hw.seen[k] > 0.5) { cw.pe[k] = hw.pe[k]; cw.pl[k] = hw.pl[k]; cw.p[k] = hw.p[k]; }
  const workers = n * PART;
  for (const [id, sh] of kit.lines) { const f = cw.f[si[id]], s = SECT[si[id]]; f.K = sh * workers; f.bv = f.K * (s.kit[0] * mw.pe[MAC] + s.kit[1] * mw.pe[HVY]); f.wage = w0; f.rr = RHO; f.pr = f.pg = id === kit.staple ? told(g, mw, cw, id) : 0; f.sa = 0; f.sold0 = 0; f.big = 0; }
  // the settlers and their purses leave the unemployed of the world they sail from; the empire sends money with them for the first owners and the colony's government
  const pm = mw.pool.hh.m * n / mw.pool.N; mw.pool.N -= n; mw.pool.hh.m -= pm;
  cw.pool.N = n * (1 - OWN_SHARE); cw.own.N = n * OWN_SHARE; cw.pool.hh.m = pm * (1 - OWN_SHARE); cw.own.hh.m = pm * OWN_SHARE;
  // about two years of the colony's wages, half of it for the lines' first season, the rest for the first owners and the colony's chest
  let grant = Math.min(0.2 * chest.cash, Math.max(n * perHead * 2, n * PART * w0 * TPY * 2)); chest.cash -= grant;
  // the settlers land as the hands of the lines they came to work, and each line starts with half a year's wages out of the state's grant (no more than half of it)
  let bill = 0; for (const [id] of kit.lines) bill += cw.f[si[id]].K * w0 * 13;
  const kw = bill > 0 ? Math.min(1, 0.5 * grant / bill) : 0;
  for (const [id] of kit.lines) {
    const f = cw.f[si[id]], sec = SECT[si[id]], L = Math.min(f.K, cw.pool.N * PART), mv = cw.pool.hh.m * (L / PART) / cw.pool.N;
    cw.pool.hh.m -= mv; f.hh.m += mv; cw.pool.N -= L / PART; f.L = L; f.Ld = L;
    f.cash += f.K * w0 * 13 * kw; grant -= f.K * w0 * 13 * kw;
    const q = sec.prod * DT * (sec.scale ? Math.min(1, (Math.max(L, SMALL) / sec.scale) ** SCALE_EXP) : 1) * L; f.sal = q; f.q = q;   // and reckons on selling what it makes until the market says otherwise
  }
  for (const [id, k, tons] of kit.mat) { const f = cw.f[si[id]]; f.inp[k] += tons * scale; f.pc[k] = cw.pe[k]; }
  cw.own.hh.m += 0.5 * grant; cw.st.cash += 0.5 * grant;
  for (const k of [FOOD, BAS]) { cw.st.store[k] = kit.need[k] * scale; cw.st.rate[k] = cw.st.store[k] / TPY; }
  if (cw.lsNeed > 0) {
    // air is sold from the first day at what it costs to make there
    const ls = SECT[si.LIFE], lf = cw.f[si.LIFE]; let cin = 0;
    for (const [k, a] of ls.ins) { lf.inp[k] = kit.lsIn[k] * scale; lf.pc[k] = cw.pe[k]; cin += a * cw.pe[k]; }
    const eff = Math.min(1, (Math.max(lf.L, SMALL) / ls.scale) ** SCALE_EXP), p = 1.3 * (cin + w0 / (ls.prod * eff * DT)); cw.pe[LS] = p; cw.pl[LS] = p; cw.p[LS] = p; lf.pr = lf.pg = p;
    // the works is run in on the voyage: it lands with two months of air in its tanks, made from its own stores
    let q0 = 4 * lf.q; for (const [k, a] of ls.ins) q0 = Math.min(q0, lf.inp[k] / a);
    if (q0 > 0) { for (const [k, a] of ls.ins) lf.inp[k] -= a * q0; lf.out += q0; }
  }
  cw.pop = n; cw.qol = 0.5;
  linkWorlds(g);
  // the promised ship runs to the colony from the biggest port of the empire the marine can reach it from: that is where its stores are to be had, whichever world its settlers sailed from
  { let leg = null, big = 0; for (const l of emp.mer.legs) { if (l.a !== cw.i && l.b !== cw.i) continue; const o = g.worlds[l.a === cw.i ? l.b : l.a]; if (o.pol === cw.pol && o.pop > big) { big = o.pop; leg = l; } }
    if (leg) { leg.sub = SUBSIDY_HULL; leg.subUntil = g.t + SUBSIDY_YEARS * TPY; } }
  say(g, "colony", cw.i, `The ${emp.name} plants a colony from ${mw.name} of ${n < 1000 ? Math.round(n / 10) * 10 : Math.round(n / 100) / 10 + " thousand"} on ${cw.name}` + (kit.staple ? ` (${SECT[si[kit.staple]].name.toLowerCase()})` : ""));
}
// A working party lands on a world the empire already holds: the hands, the plant, half a year of wages and of materials for one line of work, and the air works enlarged for them.
function outfit(g, mw, cw, n, kit, scale) {
  const emp = g.pols[mw.pol], chest = emp.chest, workers = n * PART; cw.claimed = false; cw.outfitAt = g.t; emp.lastCol = g.t;
  const pm = mw.pool.hh.m * n / mw.pool.N; mw.pool.N -= n; mw.pool.hh.m -= pm;
  const hw = g.worlds[emp.cap], w0 = hw.on && hw.wbar > 0 ? Math.min(mw.wbar, hw.wbar) : mw.wbar;
  let grant = Math.min(0.2 * chest.cash, workers * w0 * TPY), left = n, lm = pm; chest.cash -= grant;
  for (const [id, sh] of kit.lines) {
    const f = cw.f[si[id]], sec = SECT[si[id]], K = sh * workers, heads = K / PART, mv = pm * heads / n;
    f.K += K; f.bv += K * (sec.kit[0] * mw.pe[MAC] + sec.kit[1] * mw.pe[HVY]); if (!(f.L > 0)) { f.wage = w0; f.out = 0; f.pr = f.pg = id === kit.staple ? told(g, mw, cw, id) : 0; f.sa = 0; f.sold0 = 0; f.big = 0; } if (!(f.rr > RHO)) f.rr = RHO;   // (a works that stood empty starts afresh: old stock nobody bought is written off)
    f.hh.m += mv; lm -= mv; f.L += K; f.Ld = f.L; left -= heads;
    const c = Math.min(grant, K * w0 * 13); f.cash += c; grant -= c;
  }
  cw.pool.N += Math.max(0, left); cw.pool.hh.m += lm; cw.st.cash += grant;
  for (const [id, k, tons] of kit.mat) { const f = cw.f[si[id]]; f.inp[k] += tons * scale; if (!(f.pc[k] > 0)) f.pc[k] = mw.pe[k]; }
  if (cw.lsNeed > 0) { const lf = cw.f[si.LIFE]; for (const [k] of SECT[si.LIFE].ins) { lf.inp[k] += kit.lsIn[k] * scale; if (!(lf.pc[k] > 0)) lf.pc[k] = mw.pe[k]; } }
  for (const k of [FOOD, BAS]) { cw.st.store[k] += kit.need[k] * scale; cw.st.rate[k] = cw.st.store[k] / TPY; }
  cw.pop = popOf(cw);
  say(g, "outfit", cw.i, `The ${emp.name} sends ${n < 1000 ? Math.round(n / 10) * 10 : Math.round(n / 100) / 10 + " thousand"} from ${mw.name} to open ${SECT[si[kit.staple]].name.toLowerCase()} on ${cw.name}`);
}
// a daughter colony already standing when the story opens
export function firstDaughter(g, mw, n) {
  // (a sister home world's daughter, already standing, is not planted a second time: the next best site is taken)
  const skip = []; let c = pickTarget(g, mw); while (c && c.on) { c.claimed = true; skip.push(c); c = pickTarget(g, mw); } for (const x of skip) x.claimed = false;
  if (!c) return null;
  plantColony(g, mw, c, n, kitFor(g, c, mw, n), 1); return c;
}
function colonise(g, w) {
  const p = g.pols[w.pol], st = p.chest, m = p.mer;
  if (!w.col) {
    // an expedition is fitted out where there are people without work to go on it
    if (g.t < w.colWait || m.H <= 0 || w.pool.N < 2 * COLONY_MIN) return;
    const c = pickTarget(g, w); if (!c) { w.colWait = g.t + 5 * TPY; return; }
    // the expedition is planned for as many settlers as the ships can carry with their kit
    const k0 = kitFor(g, c, w, COLONY_MAX), n0 = Math.min(COLONY_MAX, k0.nMax, 0.8 * m.H / hullPerHead(k0, COLONY_MAX, routeTo(g, w, c)));
    const kit = kitFor(g, c, w, n0); c.claimed = true;
    w.col = { target: c.i, kit, need: kit.need, have: new Float64Array(G), since: g.t, n: n0 };
    return;
  }
  const c = w.col, cw = g.worlds[c.target], rt = routeTo(g, w, cw), lost = c.kit.own ? !cw.on || cw.pol !== w.pol : cw.on;   // (the world a working party was meant for is no longer the empire's)
  // the ships are a fortnight on the way for every jump: the colony is planted when they land
  if (c.sail) { if (g.t < c.sail.at) return; const n = Math.min(c.sail.n, 0.5 * w.pool.N); if (n > 0 && !lost) (c.kit.own ? outfit : plantColony)(g, w, cw, n, c.kit, c.sail.scale * n / c.sail.n); else cw.claimed = false; w.col = null; w.colWait = g.t + 3 * TPY; return; }
  let fill = 1, tons = 0; for (let k = 0; k < G; k++) if (c.need[k] > 0) { fill = Math.min(fill, c.have[k] / c.need[k]); tons += c.need[k]; }
  // an expedition that has not sailed in fifteen years is given up, and its stores sold off
  if (g.t - c.since > 15 * TPY || !rt || lost) {   // or whose way there has been lost
  for (let k = 0; k < G; k++) if (c.have[k] > 0) { w.st.store[k] += c.have[k]; w.st.rate[k] = w.st.store[k] / TPY; } cw.claimed = false; w.col = null; w.colWait = g.t + 5 * TPY; return; }
  if (fill < 0.1) return;
  // sail with what is ready once it would make at least the smallest expedition, or once all is ready; the chest pays the marine for the ships
  const hullAll = (tons + c.n * BERTH) / rt.pay, avail = 0.8 * m.H, scale = Math.min(fill, avail / hullAll, 0.5 * w.pool.N / c.n);
  const n = c.n * scale; if (n < COLONY_MIN || (fill < 0.98 && g.t - c.since < 10 * TPY)) return;
  const hull = hullAll * scale, per = shipCost(g, p, rt.d, w);
  const taken = Math.ceil(hull / SHIP - 1e-9) * SHIP /* whole ships are taken */, fee = Math.min(st.cash * 0.5, taken * per * 2 * 1.5); st.cash -= fee; m.cash += fee; m.subs = (m.subs || 0) + fee; m.charter += taken;
  for (let k = 0; k < G; k++) c.have[k] = Math.max(0, c.have[k] - c.need[k] * scale);
  // what was bought and not sent is sold back through the state's stores
  for (let k = 0; k < G; k++) if (c.have[k] > 0) { w.st.store[k] += c.have[k]; w.st.rate[k] = w.st.store[k] / TPY; c.have[k] = 0; }
  if (rt.j > 1) { c.sail = { at: g.t + rt.j - 1, n, scale }; c.need = new Float64Array(G); return; }
  (c.kit.own ? outfit : plantColony)(g, w, cw, n, c.kit, scale); w.col = null; w.colWait = g.t + 3 * TPY;
}

// ---------- war ----------
// an empire's strength in battle is its warships in commission, counted in capital ships, and for less while they are short of arms
const strength = p => (Math.min(p.manned, p.ships.length) + Math.min(p.mv, p.corv.length) / LINE) * (0.3 + 0.7 * p.ready);
const stations = p => Math.min(p.mv, p.corv.length);
// ships lost in a fortnight's fighting: the expected number, with the odd fraction left to chance. The loss falls on capital ships and corvettes by their part in the line.
function sink(g, p, e, war, side) {
  const c = Math.min(p.manned, p.ships.length), v = stations(p) / LINE, tot = c + v; if (tot <= 0 || e <= 0) return;
  const ec = e * c / tot, ev = e * v / tot * LINE;
  let n = Math.floor(ec); if (g.rng() < ec - n) n++; n = Math.min(n, p.ships.length); for (let i = 0; i < n; i++) war[side + "N"].push(p.ships.splice(Math.floor(g.rng() * p.ships.length), 1)[0].name);
  let m = Math.floor(ev); if (g.rng() < ev - m) m++; m = Math.min(m, p.corv.length); p.corv.splice(0, m); war[side + "V"] = (war[side + "V"] || 0) + m;
  p.navy = p.ships.length; p.manned = Math.min(p.manned, p.ships.length); p.mv = Math.min(p.mv, p.corv.length);
}
const plural = (n, w) => n + " " + w + (n > 1 ? "s" : "");
const lossText = (a, v) => [a.length ? plural(a.length, "capital ship") + " (" + a.slice(0, 4).join(", ") + (a.length > 4 ? " and others" : "") + ")" : "", v ? plural(v, "corvette") : ""].filter(Boolean).join(" and ");
function border(g, p, q) {   // q's world nearest to any of p's, by preference not its capital
  const W = g.worlds, n = W.length, D = g.map.D; let best = null, bd = 99;
  for (const a of g.open) if (W[a].pol === p.i) for (const b of g.open) if (W[b].pol === q.i) { const d = D[a * n + b] + (b === q.cap ? 0.5 : 0); if (d < bd) { bd = d; best = W[b]; } }
  return { w: best, d: bd };
}
// how many of q's worlds lie within two jumps of one of p's: each is a quarrel waiting to happen
function endWar(g, p, q, text) {
  const W = g.worlds; for (const a of g.open) if (W[a].block === p.i || W[a].block === q.i) W[a].block = -1;
  const war = p.war && p.war.lead ? p.war : q.war, lead = war === p.war ? p : q, other = lead === p ? q : p, parts = [];
  if (war && war.lostN && (war.lostN.length || war.lostV)) parts.push(`the ${lead.name} lost ${lossText(war.lostN, war.lostV)}`); if (war && war.sunkN && (war.sunkN.length || war.sunkV)) parts.push(`the ${other.name} lost ${lossText(war.sunkN, war.sunkV)}`);
  // an attacker that took nothing has learned something: it leaves that neighbour alone for a good while after the truce
  if (war && war.lead && !war.took) lead.shy[other.i] = g.t + 3 * TRUCE_YEARS * TPY;
  p.war = q.war = null; p.truce = q.truce = g.t + TRUCE_YEARS * TPY; say(g, "peace", p.cap, text + (parts.length ? ". In the fighting " + parts.join(" and ") : ""));
}
// A port is taken one at a time. The world keeps its own government and changes whose ships call. If it was the loser's capital, the loser's court and fleet
// move to the largest world it has left; an empire ends only when it has no world left.
function takeWorld(g, p, q, w) {
  const W = g.worlds; w.block = -1; w.pol = p.i; w.mother = p.cap; if (p.war && p.war.lead) p.war.took = (p.war.took || 0) + 1; if (w.col) { W[w.col.target].claimed = false; w.col = null; }
  for (const f of w.f) { f.K *= 0.9; f.bv *= 0.9; } w.sick = Math.max(w.sick || 0, 0.02 * DT); w.fx.push({ until: g.t + TPY, kind: "sack" });
  if (w.i === q.cap) {
    w.navyCrew = 0; let nc = -1; for (const a of g.open) if (W[a].pol === q.i && (nc < 0 || W[a].pop > W[nc].pop)) nc = a;
    if (nc >= 0) { q.cap = nc; W[nc].mother = -1; say(g, "conquest", w.i, `${w.name}, capital of the ${q.name}, falls to the ${p.name}: its court flees to ${W[nc].name}`); }
    else {
      // nothing is left: the victor takes the chest and the merchant marine's purse, and the half of its ships that are not burnt or fled
      const m = p.mer, qm = q.mer; p.chest.cash += q.chest.cash; q.chest.cash = 0; m.cash += qm.cash; m.fund += qm.fund; { const got = whole(0.5 * qm.H); if (got > 0) { m.bv += qm.bv * got / qm.H; m.H += got; } } qm.cash = qm.fund = qm.H = qm.bv = 0;
      for (const sh of q.ships.splice(0).filter((x, i) => i % 2 === 0)) p.ships.push(sh); p.ships.sort((x, y) => x.born - y.born); for (const b of q.corv.splice(0).filter((x, i) => i % 2 === 0)) p.corv.push(b); p.corv.sort((x, y) => x - y); p.navy = p.ships.length; q.navy = 0; q.alive = false;
      say(g, "conquest", w.i, `${w.name} falls: the ${q.name} is no more`);
      endWar(g, p, q, `The war ends with the fall of ${w.name}`);
    }
  } else say(g, "conquest", w.i, `${w.name} yields to the ${p.name} after a blockade`);
  linkWorlds(g);
}
function wars(g) {
  const P = g.pols, W = g.worlds;
  for (const p of P) {
    if (!p.alive || !p.war || p.war.lead !== true) continue;
    const q = P[p.war.foe], war = p.war, sp = strength(p), sq = strength(q), tw = W[war.target];
    // the fleets meet off the target world every fortnight
    if (!war.lostN) { war.lostN = []; war.sunkN = []; } sink(g, p, BATTLE_LOSS * sq, war, "lost"); sink(g, q, BATTLE_LOSS * sp, war, "sunk");
    // the battle fleet wins the sky; it is the corvettes that close the port
    if (strength(p) > 1.5 * strength(q) && stations(p) > 0) {
      // A blockaded world yields when its people have had enough of going without: the worse they live than when the blockade began, the sooner.
      // A world that needs nothing from the stars loses nothing and never yields.
      if (tw.block !== p.i) { tw.block = p.i; war.siege = g.t; war.qol0 = Math.max(0.05, tw.qol); say(g, "blockade", tw.i, `The ${p.name} blockades ${tw.name}`); }
      else if (g.rng() < SIEGE_RATE * DT * Math.min(1, stations(p) / STATION) * Math.max(0, 1 - tw.qol / war.qol0)) {
        takeWorld(g, p, q, tw);
        if (p.war) { const nb = border(g, p, q); if (nb.w) { war.target = nb.w.i; war.siege = 0; } else endWar(g, p, q, "Peace"); }
      }
    } else if (tw.block === p.i) { tw.block = -1; say(g, "relief", tw.i, `The blockade of ${tw.name} is broken`); }
    if (!p.war) continue;
    const age = (g.t - war.since) / TPY;
    if (strength(p) <= 0 || strength(q) > 3 * strength(p) || (age > 3 && g.rng() < 0.3 * DT)) {
      // the attacker is spent: peace, each keeping what it holds; a beaten attacker pays
      if (strength(q) > 2 * strength(p)) { const pay = 0.2 * p.chest.cash; p.chest.cash -= pay; q.chest.cash += pay; endWar(g, p, q, `The ${p.name} sues for peace and pays the ${q.name} an indemnity`); }
      else endWar(g, p, q, `The ${p.name} and the ${q.name} make peace`);
    }
  }
  if (g.t % TPY !== 0) return;
  // An empire goes to war because it is hungry: its trade has stopped growing, there is no world left worth planting, and a neighbour's ports are within reach.
  // It has picked its neighbour, and moves when it has the fleet to blockade: half again the defender's strength, and corvettes to close a port.
  for (const p of P) {
    if (!p.alive || p.war || p.mood !== 2 || g.t < p.truce || stations(p) <= 0) continue;
    const q = P[p.prey]; if (!q || !q.alive || q.war || g.t < q.truce) continue;
    const b = border(g, p, q); if (!b.w || b.d > 2 * REACH) continue;
    if (strength(p) / (strength(q) + STATION / LINE) <= 1.5 || g.rng() >= HUNGER_WAR) continue;
    p.war = { foe: q.i, lead: true, target: b.w.i, since: g.t, siege: 0, lost: 0, sunk: 0 }; q.war = { foe: p.i, lead: false, since: g.t }; p.wars++; q.wars++;
    say(g, "war", b.w.i, `The ${p.name} goes to war with the ${q.name} over ${b.w.name}`);
  }
  // A world declares itself free only when it can expect to get away with it: when the merchant ships lying in its ports, armed, would be more than the
  // empire's navy can master (half the navy, while it is away at a war), or the world buys so little from the stars that a blockade would cost it nothing.
  // Even then it takes the moment in only some years, the likelier the nearer it has come to the capital's size. Its own daughters go with it while they are
  // still the smaller: a world that has outgrown its mother makes up its own mind, and does not follow a town a fraction of its size out of the empire. It keeps
  // those ships, half of them armed. No empire lets a world go if it can help it: unless it is already at war, or the rebels are the stronger, it sails to
  // blockade the world, and the blockade decides.
  for (const a of g.open.slice()) {
    const w = W[a], p = P[w.pol]; if (!p || !p.alive || p.cap === a || w.block >= 0 || g.t < p.truce) continue;
    const cap = W[p.cap]; if (g.rng() >= REVOLT * Math.min(1, w.pop / cap.pop)) continue;
    const kin = [a]; for (let i = 0; i < kin.length; i++) for (const b of g.open) if (W[b].mother === kin[i] && W[b].pol === p.i && b !== p.cap && W[b].pop <= W[kin[i]].pop && !kin.includes(b)) kin.push(b);
    let inPort = 0; for (const leg of p.mer.legs) { const ea = kin.includes(leg.a), eb = kin.includes(leg.b); if (ea || eb) inPort += leg.hull * (ea && eb ? 1 : 0.5); }
    const pm = p.mer, sh = pm.H > 0 ? Math.min(0.9, inPort / pm.H) : 0, ships = whole(pm.H * sh), val = pm.H > 0 ? pm.bv * ships / pm.H : 0, cash = pm.cash * sh;
    let bought = 0; for (let k = 0; k < G; k++) bought += w.imp[k] * w.p[k];
    const armed = Math.floor(ships / 2 / (WARSHIP / CORVETTE));   // armed merchantmen, counted in squadrons that are a match for a corvette
    // the battle fleet cannot be in every port: what holds a world is the corvettes the empire can put off it (half of them, while there is a war on)
    if (!(armed > stations(p) * (p.war ? 0.5 : 1) || bought < AUTARKY * w.pop * PART * w.wbar)) continue;
    const q = newPolity(g, w); for (const b of kin) W[b].pol = q.i; w.mother = -1;
    pm.H -= ships; pm.bv -= val; pm.cash -= cash; { const kept = whole(Math.max(0, ships - armed * (WARSHIP / CORVETTE))); q.mer.H = kept; q.mer.bv = ships > 0 ? val * kept / ships : 0; } q.mer.cash = cash; commission(g, q, 0, armed); q.toll = p.toll;
    linkWorlds(g);
    const tail = kin.length > 1 ? ` and takes ${kin.length - 1} daughter world${kin.length > 2 ? "s" : ""} with it` : "";
    if (!p.war && strength(p) > strength(q)) {
      p.war = { foe: q.i, lead: true, target: a, since: g.t, siege: 0, lost: 0, sunk: 0 }; q.war = { foe: p.i, lead: false, since: g.t }; p.wars++; q.wars++;
      say(g, "revolt", a, `${w.name} seizes the ships in its port and declares itself free of the ${p.name}${tail}: the ${p.name} sails to take it back`);
    } else {
      q.truce = p.truce = Math.max(p.truce, g.t + TPY);
      say(g, "revolt", a, `${w.name} seizes the ships in its port and declares itself free of the ${p.name}${tail}: the ${p.name} cannot stop it, and the ${q.name} is proclaimed`);
    }
  }
}

// ---------- fortune ----------
function fortune(g, w) {
  const r = g.rng, R = EVENT_RATE;
  for (let i = w.fx.length - 1; i >= 0; i--) { const e = w.fx[i]; if (g.t >= e.until) { if (e.kind === "plague" || e.kind === "sack") w.sick = 0; else if (e.kind === "blight") delete w.shock[e.line]; else if (e.kind === "boom") w.fert = 1; w.fx.splice(i, 1); } }
  if (w.pop < 1000 * Math.sqrt(WORLD)) return;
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
    // a strike is more of what the world is already known for: new ground beside the old workings (petrochemicals alone turn up anywhere)
    const [id, nat] = r.pick(STAPLES.slice(0, 5)), add = id === "PETR" ? WORLD * r.logu(1e8, 5e9) : (w.nat[nat] || 0) * (0.2 + 0.8 * r());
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

// ---------- after the fortnight's work: supply runs, expeditions, tolls, war, fortune ----------
// a settlement that has dwindled to nothing is given up: what money is left there goes to the empire's chest
function abandon(g, w) {
  const W = g.worlds, p = g.pols[w.pol];
  if (w.col) W[w.col.target].claimed = false;
  g.open.splice(g.open.indexOf(w.i), 1);
  let home = null;
  if (p.cap === w.i) {   // a capital that dies: the largest world left under the flag becomes the capital, or the empire ends
    let nc = -1; for (const a of g.open) if (W[a].pol === p.i && (nc < 0 || W[a].pop > W[nc].pop)) nc = a;
    if (nc >= 0) { p.cap = nc; W[nc].mother = -1; home = p.chest; }
    else { p.alive = false; p.navy = 0; p.ships = []; p.corv = []; if (p.war) { const q = g.pols[p.war.foe]; q.war = null; p.war = null; } const heir = g.pols.find(x => x.alive); if (heir) heir.chest.cash += p.mer.cash + p.mer.fund + p.chest.cash; p.mer.cash = p.mer.fund = p.mer.H = p.mer.bv = 0; p.chest.cash = 0; home = heir ? heir.chest : null; }
  } else home = p.chest;
  const left = moneyOf(w); w.book = { m: 0, n: 0 };
  openWorld(w); w.on = false; w.failed = (w.failed || 0) + 1; w.failedAt = g.t; w.pop = 0; w.col = null; w.mother = -1; w.pol = -1;
  if (home) home.cash += left;
  linkWorlds(g);
  say(g, "abandon", w.i, `The settlement on ${w.name} is abandoned`);
}
export function affairs(g) {
  const W = g.worlds;
  for (const a of g.open.slice()) {
    const w = W[a];
    if ((g.t + a) % 13 === 0) colonise(g, w);
    fortune(g, w);
    if (!w.core && w.pop < 20 && g.t - w.founded > TPY) abandon(g, w);
  }
  for (const p of g.pols) {
    if (!p.alive) continue; const st = p.chest, m = p.mer;
    // the promised ship on each colony run: the chest pays the marine what the ship costs to keep there
    for (const leg of m.legs) if (leg.sub > 0 && g.t < leg.subUntil) { const pay = Math.min(0.2 * st.cash, leg.sub * shipCost(g, p, leg.d, W[p.cap])); leg.subAcc += pay; st.cash -= pay; m.cash += pay; m.subs = (m.subs || 0) + pay; }
    if (g.t % TPY === 0) {
      // Once a year the empire reads its situation, and is in one of three moods.
      // Threatened: at war, or a neighbour within reach has the fleet to blockade it. A blockade takes half again the defender's strength, so an empire feels safe with
      // four fifths of its strongest neighbour's battle fleet; neighbours with no fleet are no threat. Short of that it arms.
      // Growing: not threatened, and there is still profit to be had at home: its merchant ships are nearly all at work and earning more than money costs, or it is
      // planting colonies. It keeps the navy it needs and no more, and its yards build merchant ships.
      // Hungry: not threatened, and for some years nothing left to grow into. It looks at the neighbour that offers most worlds for the fleet it would take to beat, and builds the fleet to take its ports.
      let top = 0, nb = false, prey = -1, weak = Infinity, prize = 0;
      for (const q of g.pols) if (q !== p && q.alive && q.nw > 0 && border(g, p, q).d <= 2 * REACH) { const sq = strength(q); nb = true; top = Math.max(top, sq); const pz = q.nw / (sq + 1); if (pz > prize && !(g.t < (p.shy[q.i] || 0))) { prize = pz; weak = sq; prey = q.i; } }   // the prey is the neighbour with most worlds for the fleet it would take to beat
      const need = nb ? 0.8 * top : 0;   // (neighbours with no fleet are no threat)
      // it counts the ships it has on the slips and paid for as well as those in commission, so as not to order the same fleet twice
      const cw = W[p.cap], coming = (p.slip + (cw.hcost > 0 ? cw.book.n / cw.hcost : 0)) / WARSHIP, wantV = corvWant(g, p), shortV = Math.max(0, wantV - p.corv.length) / CORVETTE;
      const laidUp = p.mv < Math.min(p.corv.length, wantV) || (p.manned < p.ships.length && p.manned < need);
      const have = strength(p) + coming - shortV, threatened = !!p.war || (nb && have < need);
      // (growth is read off what has happened: more of its merchant ships at work than five years ago by a twentieth or more, or a colony planted or fitting out)
      p.work.push(m.util * m.ships); if (p.work.length > HUNGER_YEARS + 1) p.work.shift();
      const growing = p.work.length <= HUNGER_YEARS || p.work[p.work.length - 1] > 1.05 * p.work[0] || p.cols > 0 || (p.lastCol > 0 && g.t - p.lastCol < HUNGER_YEARS * TPY);
      p.still = growing ? 0 : p.still + 1;
      const mood = threatened ? 1 : prey >= 0 && p.still >= 1 ? 2 : 0; p.prey = prey;
      if (mood !== p.mood && g.t > 0) {
        if (mood === 2) { if (g.t - p.eyed > 20 * TPY || p.eyedAt !== prey) { p.eyed = g.t; p.eyedAt = prey; say(g, "mood", p.cap, `The ${p.name}, its trade no longer growing, turns its eyes to the ports of the ${g.pols[prey].name}`); } }
        else if (mood === 1 && !p.war && g.t - p.fright > 20 * TPY && (p.fright = g.t)) say(g, "mood", p.cap, `The ${p.name} takes fright at its neighbours' fleets and arms`);
      }
      p.mood = mood;
      // the fleet it wants: what makes it safe, or in a hungry mood what would close the weaker neighbour's ports with a little to spare
      const want = mood === 2 ? Math.max(need, 1.6 * (weak + STATION / LINE)) : need;
      if (have < want || coming < shortV || laidUp) p.def = Math.min(DEFENCE_PEACE, Math.max(p.def, DEFENCE / 10) * 1.2);
      else if (strength(p) > 1.25 * want && p.hbid > 0.3 * p.bd /* and only while the crews stay paid */) { p.def /= 1.2; if (p.def < DEFENCE / 100) p.def = 0; }
    }
  }
  wars(g);
}
