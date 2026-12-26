// One world's economy for one fortnight: work, wages, bids, the market, production, payouts, people.
// Money only ever moves between holders; nothing is created or destroyed here.
//
// How a deal is made. Every party to a sale wants the same thing: the seller the most money it can get, the buyer the goods for as little as it can pay,
// and both the deal itself whenever some price leaves each better off than walking away. So each names its walk-away point, reckoned from its own books:
// a seller, what a ton is worth to it kept (what it reckons the market will give for it later, less the wait); a buyer, the most the thing is worth to it
// (and never more than it would cost to have it made here another way). The market finds the price at which the goods offered just meet the goods wanted.
// Where a customer can go next door that price stands. Where the trade could not be done without one seller, or one buyer, that one takes part of the gap
// between the market price and the other side's walk-away point: all of it if it stands alone, none if the others could fill its place.
import { SHELF, G, gi, SECT, NS, si, TPY, DT, SCALE_EXP, DEPREC, PART, NEED, COMFORT, LUXURY, SPEND, OWN_SHARE, SAVE, RHO, WAGE_STEP, SUBS_LAND, TAX,
  STATE_SPEND, GROW_MAX, LEAVE_NEED, LEAVE_COMF, DIE_BASE, QUIT, WAGE_ADJ, LAYOFF, HIRE, EXPECT, PANTRY, WORK_CAP, STOCK_TICKS, PLANT_SPREAD, BUILD, BIRTH_COMF, SHIFT, SMALL,
  KEEP, LEARN, SALES_AVG, DEAR } from "./data.js";

const FOOD = gi.FOOD, WAT = gi.WAT, LS = gi.LS, MAC = gi.MAC, HVY = gi.HVY, SVC = gi.SVC, PRT = gi.PRT, BAS = gi.BAS;
const CREW = si.CREW, PORT = si.PORT, YARD = si.YARD, FARM = si.FARM;
// the port and the shipyard are the empire's own works: no owner on the world puts money into them or draws any out
const IMPERIAL = s => s === PORT || s === YARD;
const LUXV = new Float64Array(G); for (const k in LUXURY) LUXV[gi[k]] = LUXURY[k];
const newFlow = () => ({ wage: 0, div: 0, tax: 0, build: 0, top: 0, repl: 0, sales: 0 });
const ids = () => new Int32Array(G).fill(-1), arr = () => new Float64Array(G);
const clamp01 = x => (x > 0 ? (x < 1 ? x : 1) : 0);

export const newHH = () => ({ m: 0, n: 1, c: 1, pp: arr(), px: arr(), nq: arr(), cq: arr(), dc: arr(), dl: arr(), got: arr(), i0: ids(), i1: ids(), i2: ids(), Bl: 0, LN: 0, Dl: 0, act: 0, kind: 0, N: 0 });
export const newFirm = () => ({ big: 0, sold0: 0, shelf: SHELF, laid: 0, rb: -1, rz: 0, net: 0, cash: 0, K: 0, L: 0, wage: 0, out: 0, inp: arr(), ib: ids(), inv: 0, bv: 0, kit: [0, 0], kb: [0, 0], kid: [-1, -1], need: arr(), klim: [0, 0], blim: arr(), pc: arr(),
  hh: newHH(), sal: 0, sa: 0, pr: 0, pg: 0, rsv: 0, v: 0, mp: 0, nf: 1, oid: -1, rr: 0, spent: 0, paid: 0, Ld: 0, avp: 0, V: 0, r: -1, y: 0, va: 0, q: 0, acct: null });

// Make a world able to hold an economy (no people yet).
export function openWorld(w) {
  w.on = true;
  w.pe = arr().fill(1); w.pl = arr().fill(1); w.p = arr(); w.bid = arr(); w.off = arr();
  w.sup = arr(); w.tr = new Uint8Array(G); w.vol = arr(); w.pc = arr(); w.ob = arr(); w.obw = arr(); w.uv = arr(); w.ask = arr().fill(Infinity); w.alt = arr().fill(Infinity); w.pow = arr();
  w.want = arr(); w.imp = arr(); w.exp = arr();
  w.B = Array.from({ length: G }, () => ({ n: 0, q: [], m: [], l: [], k: [], x: [], pay: [] }));   // what buyers want of each good
  w.O = Array.from({ length: G }, () => ({ n: 0, q: [], r: [], k: [], s: [], rev: [] }));          // what sellers put on sale
  w.f = SECT.map(() => newFirm()); w.f.forEach(f => (f.acct = f));
  w.sea = null;
  w.pool = { N: 0, hh: newHH() }; w.own = { N: 0, hh: newHH() };
  w.st = { cash: 0, ib: ids(), take: 0, hold: 0 };
  w.needQ = arr(); w.comfQ = arr();
  for (const k in NEED) w.needQ[gi[k]] = NEED[k] * DT;
  w.needQ[LS] = w.lsNeed * DT;
  for (const k in COMFORT) w.comfQ[gi[k]] = COMFORT[k] * DT;
  w.fl = newFlow(); w.dem = arr(); w.seen = arr(); w.wbar = 1; w.w0 = 1; w.plotVal = 0; w.living = 0; w.leave = { N: 0, m: 0 }; w.plotShare = 0; w.qol = 1; w.pop = 0; w.dead = 0; w.born = 0; w.shock = {};
}
export function popOf(w) { let L = 0; for (let s = 0; s < NS; s++) L += w.f[s].L; return L / PART + w.pool.N + w.own.N; }

function moveWorkers(fromHH, fromL, toHH, dL) { // money goes with the people
  if (dL <= 0 || fromL <= 0) return; const m = fromHH.m * Math.min(1, dL / fromL); fromHH.m -= m; toHH.m += m;
}

// Plants differ in efficiency, so the share of a line's workplaces worth running rises smoothly with what a hand brings in over the wage.
const share = a => Math.max(0, Math.min(1, 0.5 + (a - 1) / (2 * PLANT_SPREAD)));
// A plant can be worked past its places, by extra shifts: each hand beyond them makes SHIFT of what a regular hand makes, and there is room for as many again.
const extra = a => Math.max(0, Math.min(1, (SHIFT * a - 1) / PLANT_SPREAD));
const handsOf = f => Math.min(f.L, f.K) + SHIFT * Math.max(0, Math.min(f.L - f.K, f.K));

// ---------- what a seller knows ----------
// A seller keeps two figures from its own books: what it reckons the market will give for its goods (pr), and how fast its stock has been moving (sa).
// A ton kept is worth what it will bring when its turn comes, and its turn comes after the stock ahead of it has sold: every fortnight of
// waiting costs the return the money would have earned and the keeping of the goods. That worth is the least the seller takes today. Stock that stands
// unsold lengthens the wait, so a seller with a full warehouse takes less: the price gives first.
// The wait is reckoned from the shelf a works means to keep: a ton sold off a normal shelf is simply made again, so it waits for nothing; goods beyond the shelf are
// marked down for their wait, whatever they cost; and a shelf run thin is marked up, since the buyers will shortly be bidding for what is left.
const KD = 1 - (RHO + KEEP) * DT;
export function keepWorth(pr, stock, sa, shelf = 0) {
  if (!(pr > 0)) return 0;
  const T = sa > 0 ? Math.min(260, stock / sa) : stock > 0 ? 260 : 0;
  return pr * Math.pow(KD, T - shelf);
}

// After a market the seller has learned something: the price the market made, if there was one, or else what buyers who went without had on the table.
// (Not the extra a seller standing alone was able to take that day: that is no guide to what waiting would bring. But where a buyer standing alone beat it down below that
// price, what it was really paid is all that waiting for the same buyer will bring.) It moves its reckoning part of the way, since one day's price
// is not the market. But a seller left with goods has been shown plainly that it asked too much: one that sold nothing while others sold knows the price at once,
// and one that sold only part at its own asking, among n like sellers, is undersold by its neighbours next time unless it comes down.
export function learn(x, w, g, sold, offered, n = 1, got = 0) {
  const t = got > 0 && got < w.ob[g] ? got : w.ob[g];
  if (t > 0) { const left = offered > 0 && sold < 0.999 * offered, k = left && t < x.pr ? (sold > 0 ? Math.max(LEARN, 1 - 1 / n) : 1) : LEARN * w.obw[g]; x.pr = x.pr > 0 ? x.pr + k * (t - x.pr) : t; }
  x.sa += SALES_AVG * (sold - x.sa);
}

// ---------- plans: what a ton is worth to each line, what a hand adds, and how many hands it wants ----------
export function plan(w) {
  const pe = w.pe, F = w.f; let ws = 0, ls = 0; w.fl = newFlow();
  for (let s = 0; s < NS; s++) { const f = F[s]; if (f.L > 0) { ws += f.wage * f.L; ls += f.L; } }
  if (ls > 0) w.wbar = ws / ls;
  let living = 0; for (let g = 0; g < G; g++) living += 2 * w.needQ[g] * pe[g];
  w.living = living; w.plotVal = 2 * (w.needQ[FOOD] * pe[FOOD] + w.needQ[WAT] * pe[WAT]);   // what a hand and one dependant need to live, and what a plot yields them, at what things sell for
  // The least a works with no hands could offer and hope to fill its places: what the unemployed need to live, where there are any; what a plot is worth and a little over,
  // where there are only peasants to draw; and the going wage where everyone has a place already.
  const idle = w.pool.N * PART * (1 - w.plotShare), peas = w.pool.N * PART * w.plotShare, going = ls > 0 && w.wbar > 0 ? w.wbar : Infinity;
  w.w0 = idle > 1e-9 ? Math.min(going, living) : peas > 1e-9 ? Math.min(going, 1.05 * w.plotVal) : going < Infinity ? going : living;
  w.alt.fill(Infinity);
  for (let s = 0; s < NS; s++) {
    if (s === CREW) continue;
    const sec = SECT[s], f = F[s], o = sec.o; let cin = 0, c0 = 0;
    // materials are reckoned at what the firm paid for those it holds, and at what was last paid on the world for what it must still buy
    for (const [g, a] of sec.ins) { cin += a * (f.inp[g] > 0 && f.pc[g] > 0 ? f.pc[g] : pe[g]); c0 += a * pe[g]; }
    const eff = sec.scale ? Math.min(1, (Math.max(f.L, SMALL) / sec.scale) ** SCALE_EXP) : 1;
    const y = sec.prod * eff * DT, kitP = sec.kit[0] * pe[MAC] + sec.kit[1] * pe[HVY], wref = f.wage > 0 ? f.wage : w.w0;
    // What it would cost a newcomer to make the good here, starting small: materials, the going wage, and the charge on the plant. Nobody on this world pays more than that
    // to a seller with no rival, since for more than that a rival would set up.
    if (!IMPERIAL(s) && (!sec.nat || w.nat[sec.nat] > 0)) {
      const y0 = sec.prod * (sec.scale ? Math.min(1, (SMALL / sec.scale) ** SCALE_EXP) : 1) * DT, c = c0 + ((going < Infinity ? going : w.w0) + kitP * (DEPREC + RHO) * DT) / y0;
      if (c < w.alt[o]) w.alt[o] = c;
    }
    // A works with no books yet starts from what its founders went by: the price last paid for the good on its world, or what the expedition was told. After that it goes by its own sales.
    if (!(f.pr > 0)) f.pr = pe[o]; if (!(f.pg > 0)) f.pg = f.pr;
    if (!(f.sa > 0) && f.out > 0) f.sa = f.out;
    const keeps = o !== SVC && o !== PRT;   // hours of work cannot be kept
    f.y = y; f.cin = cin; f.nf = Math.max(1, f.L / sec.firm);
    const cap = sec.nat ? w.nat[sec.nat] * DT * (w.shock[sec.id] || 1) : 0, Le = handsOf(f), last = sec.nat ? (cap > 0 ? Math.exp(-y * Le / cap) : 0) : 1;   // the last ton gets dearer as the land or deposit fills
    // What a ton more costs to make and go on making: its materials, the pay of the hand who makes it, and the keep of the plant that hand works at the going return.
    f.c = last > 0 ? cin + (wref / last + kitP * (DEPREC + RHO) * DT) / y : Infinity;
    // The shelf a works means to keep is a couple of fortnights' sales where it sells every fortnight, and more where its buyer comes seldom and takes much at once:
    // by its own books, enough to fill the biggest order it is used to.
    // A works that has never yet sold has no reckoning of its own to hold out for: it takes what it is offered for its first goods, and learns.
    const shelf = f.shelf = SHELF - 1 + (f.sa > 0 && f.big > f.sa ? Math.min(26, f.big / f.sa) : 1);
    // A seller among many holds for the market's price, since the market will take its ton later whatever it does. A seller with the market to itself gains nothing by
    // holding goods back: a ton it keeps is only a ton it need not make next fortnight, so the least it takes is what that making would cost in materials and pay.
    // What its buyers pay above that is settled by their having nowhere else to go, not by its holding out.
    const cv = last > 0 ? cin + wref / (y * last) : Infinity, own = f.out > 0 ? Math.min(1, f.out / f.nf / Math.max(w.off[o], f.out)) : 0;
    const least = () => { const kw = keepWorth(f.pr, f.out, f.sa, shelf); return own * Math.min(kw, cv) + (1 - own) * kw; };
    f.rsv = keeps && f.sold0 ? least() : 0;         // the least it takes for a ton today
    f.v = keeps ? keepWorth(f.pg, f.out, f.sa, shelf) : f.pg;        // what one more ton made is worth to it: what its goods will bring, after the wait behind the stock it already has
    const va = f.v - cin; let mp; f.va = va;
    if (sec.nat) {
      if (cap <= 0 || va <= 0) { f.Ld = 0; f.avp = 0; mp = 0; }
      else { f.avp = f.L > 0 ? va * cap * (1 - Math.exp(-y * Le / cap)) / f.L : va * y; mp = va * y * last; f.Ld = f.K * (share(mp / wref) + extra(mp / wref)); }
    } else { mp = Math.max(0, va * y); f.avp = mp * (f.L > 0 ? handsOf(f) / f.L : 1); f.Ld = f.K * (share(mp / wref) + extra(mp / wref)); }
    // A works makes what it expects to sell. One that sells all it brings to market has only the price to tell it how many hands pay. One that carries goods home
    // knows its sales from its own books: it makes those, and less by what it must work off its shelf (or more, to fill its shelf).
    // And a works that could make more than it can sell wants the trade of the works next door: a sale won is a ton more to make, worth winning at anything that pays
    // for the making of it, plant and all (c). So among rivals each shaves its price toward that cost, fortnight by fortnight, the faster the emptier its plant stands.
    // None goes below it to win trade, since that is eating the plant and its neighbours cannot keep it up either; and a works alone has nobody to shave against.
    // (A works that has never yet sold has no sales to go by: it works on what its founders were told until its first sale, or until its money is gone.)
    if (keeps && !IMPERIAL(s) && f.out > 0 && f.Ld > 0 && f.sold0) {
      const es = Math.max(f.sa, f.sal), left = f.out - es;
      if (left > 0) {
        const qs = Math.max(0, es + ((shelf - 1) * es - left) / shelf);
        const Lq = sec.nat ? (qs < cap ? -cap / y * Math.log(1 - qs / cap) : Infinity) : qs / y;
        if (Lq < f.Ld) {
          if (f.c < f.pr) { f.pr -= LEARN * (1 - Lq / f.Ld) * (1 - 1 / f.nf) * (f.pr - f.c); f.rsv = least(); }
          f.Ld = Lq;
        }
      }
    }
    f.mp = mp;                                               // what the last hand adds: the most the works will pay one
    f.r = kitP > 0 ? (mp - wref) * TPY / kitP - DEPREC : -1;
  }
}

// ---------- work: lay-offs, hiring, moves between lines, posted pay, wages paid ----------
// A hand takes the best living on offer: another works' pay, a plot where there is land, or nothing. A works wants a hand for as long as he adds more than he is paid.
// So a works whose places stand empty offers more, up to what the last hand adds, while there is anyone the offer could bring; one with more wanting work than it has places offers less;
// and one paying more than a hand adds offers less. Pay moves a step at a time.
export function labour(w) {
  const F = w.f, pool = w.pool, plotVal = w.plotVal;
  // free land for plots
  const land = w.nat.land, farmOut = F[FARM].q * TPY, freeLand = Math.max(0, land - farmOut);
  const plots = freeLand / (SUBS_LAND * NEED.FOOD);
  w.plotShare = pool.N > 0 ? Math.min(1, plots / pool.N) : (plots > 0 ? 1 : 0);
  let sumV = 0, sumVW = 0;
  for (let s = 0; s < NS; s++) {
    const f = F[s]; f.w0 = f.wage > 0 ? f.wage : 0;
    if (f.L <= 0 && f.Ld <= 0) { f.V = 0; f.wage = 0; continue; }   // a works with no hands that wants none posts nothing, and starts afresh when it opens again
    if (f.L > 0 && f.L < 1e-6) { moveWorkers(f.hh, f.L, pool.hh, f.L); pool.N += f.L / PART; f.L = 0; }
    if (f.wage <= 0) f.wage = w.w0;
    const per = f.wage + (s === CREW ? f.wage : f.y * f.cin), aff = f.acct.cash / per;
    let target = Math.min(f.Ld, aff);
    if (f.L > target) {
      const cut = Math.max(f.L - aff, (f.L - target) * LAYOFF), dL = Math.max(0, Math.min(f.L, cut));
      moveWorkers(f.hh, f.L, pool.hh, dL); f.L -= dL; pool.N += dL / PART; f.laid += dL;
    }
    f.V = Math.max(0, target - f.L) * HIRE;
    // A works that wants hands first calls back those it lately let go, as many as are still without a wage: they know the work and need no training.
    // (Its memory of them fades over a year, as they drift into other trades, onto the land, or away.)
    f.laid *= 1 - SALES_AVG;
    if (f.V > 0 && f.laid > 0) { const h = Math.min(f.V, f.laid, pool.N * PART); if (h > 1e-12) { moveWorkers(pool.hh, pool.N * PART, f.hh, h); pool.N -= h / PART; f.L += h; f.V -= h; f.laid -= h; } }
    sumV += f.V; sumVW += f.V * f.wage;
  }
  { let tot = 0; for (let s = 0; s < NS; s++) tot += F[s].laid; const have = pool.N * PART; if (tot > have) { const k = tot > 0 ? have / tot : 0; for (let s = 0; s < NS; s++) F[s].laid *= k; } }
  // hiring from the unemployed and the peasants: no more of them can train into a job in a fortnight than of those who change jobs
  const seekers = pool.N * PART * QUIT;
  if (seekers > 0 && sumVW > 0) for (let s = 0; s < NS; s++) {
    const f = F[s]; if (f.V <= 0) continue;
    const elig = seekers * (f.wage >= plotVal ? 1 : 1 - w.plotShare), h = Math.min(f.V, elig * f.V * f.wage / sumVW);
    if (h > 0) { const was = pool.N * PART, k = was > 0 ? Math.max(0, 1 - h / was) : 0; moveWorkers(pool.hh, was, f.hh, h); pool.N -= h / PART; f.L += h; f.V -= h; for (let x = 0; x < NS; x++) F[x].laid *= k; }
  }
  // Moves between lines toward better pay. Each fortnight a share of a line's hands look at the places posted elsewhere, the more of them the bigger the rise on offer,
  // and the best-paying places fill first.
  const ord = []; for (let s = 0; s < NS; s++) { const f = F[s]; f.L0 = f.L; f.moved = 0; f.net = 0; if (f.V > 0) ord.push(s); }
  ord.sort((a, b) => F[b].wage - F[a].wage);
  for (const j of ord) { const fj = F[j]; let tot = 0;
    for (let s = 0; s < NS; s++) { const f = F[s]; f.av = s !== j && f.L0 > 0 && f.wage < fj.wage ? Math.max(0, QUIT * f.L0 * (1 - f.wage / fj.wage) - f.moved) : 0; tot += f.av; }
    if (tot <= 0) continue; const k = Math.min(1, fj.V / tot);
    for (let s = 0; s < NS; s++) { const f = F[s], d = Math.min(f.L, f.av * k); if (d <= 0) continue; moveWorkers(f.hh, f.L, fj.hh, d); f.L -= d; f.moved += d; f.net -= d; fj.L += d; fj.net += d; fj.V -= d; }
  }
  // Where there is land for everyone, hands paid less than a plot is worth go back to the land. So do hands whose pay, whatever it is, does not get them their food
  // and water because there is none to be bought: a hungry household beside free land judges its place by what it eats, not by what it is paid.
  if (w.plotShare >= 1) for (let s = 0; s < NS; s++) { const f = F[s]; if (f.L <= 0) continue; const short = Math.max(f.wage < plotVal ? 1 - f.wage / plotVal : 0, 1 - f.hh.n);
    if (short > 1e-9) { const d = QUIT * f.L * short; moveWorkers(f.hh, f.L, pool.hh, d); f.L -= d; pool.N += d / PART; } }
  // posted pay
  let Ltot = 0; for (let s = 0; s < NS; s++) Ltot += F[s].L;
  const idle = Math.max(0, pool.N * PART * (1 - w.plotShare)), u = idle / (Ltot + idle + 1e-9);
  const queue = Math.max(0, pool.N * PART * w.plotShare);   // peasants on plots, who would take a place that pays more than the plot
  for (let s = 0; s < NS; s++) {
    const f = F[s]; if (f.L <= 0 && f.Ld <= 0) continue;
    f.short = f.V > 1e-9 * (f.Ld + 1);
    const top = Math.max(0, s === CREW || IMPERIAL(s) ? f.avp : f.mp);   // (the empire's works and the crews are reckoned by their own rules)
    if (f.wage > top) f.wage -= WAGE_ADJ * (f.wage - top);   // a works does not go on paying a hand more than he adds
    else if (f.short) {
      // Places stand empty. The works offers more, by up to a tenth of the gap to what the last hand adds, if there is anyone the offer could bring: someone without a wage who would take it,
      // hands at another works, or the works next door in its own line. A works that already has everyone there is to have does not bid against itself.
      const anyone = Ltot - f.L > 1e-9 || f.nf >= 2 || idle > 1e-9 || (queue > 1e-9 && top > plotVal);
      // And a rise is paid to every hand it has, so it is worth making only if the hands it brings are worth more than it costs. What a rise brings from other trades the works
      // knows from what its own rises have brought (before it has tried, it supposes hands will come as freely as hands ever move; and what it learned fades in a year).
      // One works among several in its trade also draws from the others; a works that is its whole trade does not. It reckons a year ahead.
      const guess = QUIT * (Ltot - f.L); if (f.rb < 0) f.rb = guess;
      if (f.rz > 0) f.rb += LEARN * (Math.max(0, f.net) / f.rz - f.rb);
      f.rb += SALES_AVG * (guess - f.rb);
      const brings = TPY * (f.rb + QUIT * f.L * (f.nf - 1)) + (queue > 1e-9 && f.wage < 1.05 * plotVal ? Infinity : 0);
      if (anyone && f.wage < top && brings * (top - f.wage) > f.L * f.wage) f.wage = Math.min(top, f.wage * Math.pow(top / f.wage, WAGE_ADJ * Math.min(1, f.V / HIRE / Math.max(f.Ld, 1e-9))));
    }
    else if (u > 0 || (queue > 0 && f.wage > 1.05 * plotVal)) {
      // Every place filled and more wanting work than there were places: the line posts less. The unemployed push pay down wherever they are; peasants with a plot
      // push it down only as far as a plot is worth, since for less they stay on the land.
      const uq = f.wage > 1.05 * plotVal ? (idle + queue) / (Ltot + idle + queue + 1e-9) : u, was = f.wage;
      f.wage *= 1 - WAGE_ADJ * Math.min(1, uq);
      if (u <= 0 && f.wage < 1.05 * plotVal) f.wage = Math.min(was, 1.05 * plotVal);
    }
    // Pay moves in small steps: a works posts no more than a step above or below what it posted last fortnight.
    if (f.w0 > 0) f.wage = Math.min(f.w0 * (1 + WAGE_STEP), Math.max(f.w0 * (1 - WAGE_STEP), f.wage));
    // The step is how fast a works leads pay or cuts it. One that cannot fill its places and pays under the going wage of its world is not leading anything: everyone knows
    // what the going wage is, and it posts that at once, if a hand adds as much. (Without this a works that fell behind a richer neighbour, each raising by the same step, never caught up.)
    if (f.short && f.L > 0 && w.wbar > f.wage && top > f.wage) f.wage = Math.min(top, w.wbar);
    f.rz = f.w0 > 0 && f.wage > f.w0 ? f.wage / f.w0 - 1 : 0;
    // wages
    const pay = Math.min(f.acct.cash, f.wage * f.L), tax = pay * TAX;
    f.acct.cash -= pay; f.hh.m += pay - tax; w.st.cash += tax; f.paid = pay; w.fl.wage += pay; w.fl.tax += tax;
  }
  w.u = u;
}

// ---------- the market's books ----------
// A buyer wants up to q tons, has m to spend on them, and pays no more than l a ton; k is how many like buyers it stands for.
export function want(w, g, q, m, l, k) {
  if (!(q > 0) || !(m > 0) || !(l > 0)) return -1;
  const b = w.B[g], i = b.n++; b.q[i] = q; b.m[i] = m; b.l[i] = l; b.k[i] = k > 1 ? k : 1; b.x[i] = 0; b.pay[i] = 0;
  w.bid[g] += q < Infinity && w.seen[g] > 0.5 ? Math.min(m, q * w.pe[g]) : m; w.want[g] += q < Infinity ? q : m / w.pe[g];
  return i;
}
// A seller puts q tons on sale and takes no less than r a ton; k is how many like sellers it stands for.
export function offer(w, g, q, r, k) {
  if (!(q > 1e-12)) return -1;   // (dust left by rounding is not a lot anyone brings to market)
  const o = w.O[g], j = o.n++; o.q[j] = q; o.r[j] = r > 0 ? r : 0; o.k[j] = k > 1 ? k : 1; o.s[j] = 0; o.rev[j] = 0; w.off[g] += q; w.sup[g] += q;
  return j;
}
export const gotQ = (w, g, i) => (i >= 0 ? w.B[g].x[i] : 0), gotPay = (w, g, i) => (i >= 0 ? w.B[g].pay[i] : 0);
export const soldQ = (w, g, j) => (j >= 0 ? w.O[g].s[j] : 0), soldRev = (w, g, j) => (j >= 0 ? w.O[g].rev[j] : 0);

// ---------- households ----------
// A household lays out a quarter of its money in a fortnight, or whatever its needs cost if that is more. It plans at what it paid last time: needs first, then comforts,
// then (owners) new plant, then luxuries.
const NEED_ORDER = [LS, WAT, FOOD, ...Object.keys(NEED).map(k => gi[k]).filter(g => g !== FOOD && g !== WAT)];
const ORDERG = NEED_ORDER.concat(Array.from({ length: G }, (_, g) => g).filter(g => !NEED_ORDER.includes(g)));   // the markets for needs are held first
function hhPlan(w, h, N, kind, invest) {
  h.kind = kind; h.N = N; h.act = 0; h.got.fill(0); if (N <= 0 || h.m <= 0) return 0;
  h.act = 1; let cn = 0, cc = 0;
  for (let g = 0; g < G; g++) {
    const p = h.pp[g] > 0 ? h.pp[g] : w.pe[g]; h.px[g] = p;
    h.nq[g] = w.needQ[g] * N * (g === FOOD || g === WAT ? 1 - kind : 1); h.cq[g] = w.comfQ[g] * N; cn += h.nq[g] * p; cc += h.cq[g] * p;
  }
  const B0 = Math.max(SPEND * h.m, Math.min(h.m, cn)); let D = Math.max(0, B0 - cn), inv = 0;
  const k = cc > 0 ? Math.min(1, D / cc) : 0; D -= cc * k;
  if (invest && D > 0) { inv = Math.min(D, SAVE * B0); D -= inv; }
  for (let g = 0; g < G; g++) { h.dc[g] = h.cq[g] * h.px[g] * k; h.dl[g] = D * LUXV[g]; }
  h.Bl = B0 - inv; h.LN = cn; h.Dl = cc * k + D;
  return inv;
}
// At each market the household knows what it has left for the fortnight and what its other needs will cost it. For a need it will give up to all the rest:
// every comfort and luxury it has not yet bought. If it cannot pay for all its needs, it pays for air first, then water, then food.
function hhBid(w, h, g) {
  h.i0[g] = h.i1[g] = h.i2[g] = -1; if (!h.act) return;
  const nq = h.nq[g], pnc = nq * h.px[g], LNa = Math.max(0, h.LN - pnc), dg = h.dc[g] + h.dl[g], Dall = h.Dl, spare = h.Bl - LNa - pnc;
  h.LN = LNa; h.Dl = Math.max(0, Dall - dg);
  const own = dg > 0 ? dg * (spare >= Dall ? 1 : Math.max(0, spare) / Dall) : 0;
  if (nq > 0) {
    // What it will give for a need is all the rest; but a household lives from its larder meanwhile, and one whose larder is full can wait a fortnight for a better price,
    // just as a works with materials in store can. So the most it pays a ton runs from the price it is used to (what the good usually costs, or what it paid last time,
    // whichever is more), while its needs have lately been met in full, up to everything it has as the larder empties.
    const money = spare >= 0 ? pnc + spare - own : Math.min(h.Bl, pnc), all = money / nq, usual = Math.max(w.pl[g], h.pp[g]);
    const lim = all > usual && usual > 0 && w.seen[g] > 0.5 ? usual * Math.pow(all / usual, clamp01(1 - h.n)) : Infinity;
    h.i0[g] = want(w, g, nq, money, lim, h.N);
  }
  // A comfort or a luxury can always wait. A household goes without one rather than pay far above what the thing usually costs on its world, and keeps the money; and
  // what it usually costs is what people there have got used to paying, which follows the market over a year or so.
  if (own > 0) { const c = own * h.dc[g] / dg, top = w.seen[g] > 0.5 && w.pl[g] > 0 ? DEAR * w.pl[g] : Infinity; h.i1[g] = want(w, g, h.cq[g], c, top, h.N); h.i2[g] = want(w, g, Infinity, own - c, top, h.N); }
}
function hhTake(w, h, g) {
  if (!h.act) return;
  const b = w.B[g], i0 = h.i0[g], i1 = h.i1[g], i2 = h.i2[g];
  const pay = (i0 >= 0 ? b.pay[i0] : 0) + (i1 >= 0 ? b.pay[i1] : 0) + (i2 >= 0 ? b.pay[i2] : 0), got = (i0 >= 0 ? b.x[i0] : 0) + (i1 >= 0 ? b.x[i1] : 0) + (i2 >= 0 ? b.x[i2] : 0);
  h.Bl = Math.max(0, h.Bl - pay); h.m -= pay; h.got[g] = got;
  if (got > 0) h.pp[g] = pay / got; else if (w.tr[g]) h.pp[g] = 0;   // what this household paid a ton; one that bought none goes by what others paid
}
function hhEnd(w, h, N) {
  let n = 1, c = 0, cq = 0;
  if (h.m < 0) h.m = 0;
  if (N <= 0) { h.n = 1; h.c = 1; return; }
  for (let g = 0; g < G; g++) {
    const got = h.got[g], nq = w.needQ[g] * N, cqg = w.comfQ[g] * N;
    if (nq > 0 && (g === FOOD || g === WAT || g === LS)) n = Math.min(n, (g === LS ? 0 : h.kind) + got / nq);
    if (cqg > 0) { c += Math.min(1, Math.max(0, got - nq * (g === FOOD ? 1 - h.kind : 1)) / cqg); cq++; }
  }
  h.n += PANTRY * (Math.max(0, Math.min(1, n)) - h.n); h.c += PANTRY * ((cq ? c / cq : 1) - h.c);
}

// ---------- bids and offers ----------
export function bids(w) {
  const F = w.f, pe = w.pe; w.bid.fill(0); w.off.fill(0); w.want.fill(0); w.sup.fill(0);
  for (let g = 0; g < G; g++) { w.B[g].n = 0; w.O[g].n = 0; }
  // households
  for (let s = 0; s < NS; s++) { const f = F[s]; hhPlan(w, f.hh, f.L / PART, 0, false); }
  hhPlan(w, w.pool.hh, w.pool.N, w.plotShare, false);
  // owners: part of their spending founds or enlarges the lines that pay
  // a line is enlarged in step with its size, or with the money already being spent on its product where there is no plant yet
  let rs = 0; for (let s = 0; s < NS; s++) { const f = F[s]; const re = f.K > 0 ? Math.min(f.r, f.rr) : f.r; f.ex = s !== CREW && !IMPERIAL(s) && re > RHO && !(f.K > 0 && f.L < 0.9 * f.K) /* nobody adds places to a works whose places stand empty */ && (!SECT[s].nat || w.nat[SECT[s].nat] > 0) ? Math.min(1, (re - RHO) / RHO) * BUILD * DT * Math.max(f.bv, w.dem[SECT[s].o] * TPY) : 0; rs += f.ex; }
  // (owners find working money for a works that could use more hands and is selling what it makes; they do not pay a works to fill a warehouse)
  const sells = f => f.sal >= 0.9 * f.q || !(f.out > 0);
  let idleK = false; for (let s = 0; s < NS; s++) { const f = F[s]; if (s !== CREW && !IMPERIAL(s) && f.Ld > f.L && f.avp > f.wage && sells(f) && f.cash < (f.wage + f.y * f.cin) * f.Ld * (WORK_CAP - 1)) idleK = true; }
  const inv = hhPlan(w, w.own.hh, w.own.N, 0, rs > 0 || idleK);
  if (inv > 0) {
    w.own.hh.m -= inv; let need = 0, left = inv;
    for (let s = 0; s < NS; s++) { const f = F[s]; f.top = s !== CREW && !IMPERIAL(s) && f.Ld > f.L && f.avp > f.wage && sells(f) ? Math.max(0, (f.wage + f.y * f.cin) * f.Ld * (WORK_CAP - 1) - f.cash) : 0; need += f.top; }   // wages are already paid at this point of the fortnight
    if (need > 0) { const k = Math.min(1, inv / need); for (let s = 0; s < NS; s++) { const f = F[s]; if (f.top > 0) { f.cash += f.top * k; left -= f.top * k; w.fl.top += f.top * k; } } }
    const put = Math.min(left, rs), k = rs > 0 ? put / rs : 0; w.own.hh.m += left - put; w.fl.build += put;
    for (let s = 0; s < NS; s++) { const f = F[s]; if (f.ex > 0) { const m = f.ex * k; f.inv += m * 0.8; f.cash += m * 0.2; } }
  }
  // works: materials for the next fortnight, and plant
  for (let s = 0; s < NS; s++) {
    const f = F[s], sec = SECT[s]; f.ib.fill(-1); f.kid[0] = f.kid[1] = -1; f.kb[0] = f.kb[1] = 0; f.oid = -1; if (s === CREW) continue;
    const q = f.L > 0 ? outputOf(w, s, f) : 0;
    if (q > 0) {
      // A material is worth to a works what a ton of its product is worth to it, less the other materials in that ton: for more than that it would sooner leave its hands idle. (Their pay is already promised for the fortnight; whether to keep them is settled when it plans.)
      // But a works with materials in store can wait, and what waiting offers it is the price the material has usually cost on its world. So the most it pays today lies between the two:
      // the usual price while its store is full, rising to the full worth as the store runs bare.
      // It brings money in proportion to what each material cost it last time, as far as its till goes.
      let mat = 0, cost = 0;
      for (const [g, a] of sec.ins) { const pg = f.pc[g] > 0 ? f.pc[g] : pe[g]; mat += a * pg; const need = 2 * a * q - f.inp[g] / STOCK_TICKS; f.need[g] = need > 0 ? need : 0; cost += f.need[g] * pg; }
      const stretch = cost > 0 ? f.cash / cost : 0;
      for (const [g, a] of sec.ins) { const pg = f.pc[g] > 0 ? f.pc[g] : pe[g], worth = (f.v - (mat - a * pg)) / a, bare = clamp01(1 - f.inp[g] / (STOCK_TICKS * a * q)), usual = w.pl[g];
        const lim = worth > usual && usual > 0 && w.seen[g] > 0.5 ? usual * Math.pow(worth / usual, bare) : worth; f.blim[g] = lim;
        if (f.need[g] > 0 && lim > 0) f.ib[g] = want(w, g, f.need[g], Math.min(f.need[g] * lim, f.need[g] * pg * stretch), lim, f.nf); }
    }
    if (f.inv > 0) {
      // plant money is split by what each part of a workplace costs at the prices last paid
      // and a workplace is worth what it brings in over the wage for as long as it lasts, at the return owners ask: no more is paid for its machines and metal than that leaves
      const k0 = sec.kit[0], k1 = sec.kit[1], c0 = k0 * pe[MAC], c1 = k1 * pe[HVY], wr = f.L > 0 ? f.wage : w.wbar, worth = Math.max(0, f.avp - wr) * TPY / (RHO + DEPREC);
      f.klim[0] = k0 > 0 ? (worth - c1) / k0 : 0; f.klim[1] = k1 > 0 ? (worth - c0) / k1 : 0;
      if (IMPERIAL(s)) f.klim[0] = f.klim[1] = Infinity;   // the empire has decided to build: its works buy their plant at whatever the market asks
      if (f.klim[0] > 0 && f.klim[1] > 0) { const lay = 2 * DT * f.inv,   /* a plant fund is laid out over half a year: works are not built in a fortnight */ b0 = lay * c0 / (c0 + c1), b1 = lay - b0;
        f.kb[0] = b0; f.kb[1] = b1; f.kid[0] = want(w, MAC, Infinity, b0, f.klim[0], f.nf); f.kid[1] = want(w, HVY, Infinity, b1, f.klim[1], f.nf); }
      else { f.cash += f.inv; f.inv = 0; }   // plant money for a workplace that would not earn its cost goes back to the till, and from there to the owners
    }
    // what the works puts on sale: all it has, for no less than a ton is worth to it kept (the empire's works sell nothing at market)
    if (!IMPERIAL(s) && f.out > 0) f.oid = offer(w, sec.o, f.out, f.rsv, f.nf);
  }
  // the world's government spends on its court, works and guard
  const st = w.st, sb = st.ib; sb.fill(-1);
  const B = st.cash * STATE_SPEND;
  if (B > 0) { sb[SVC] = want(w, SVC, Infinity, B * 0.6, Infinity, 1); sb[BAS] = want(w, BAS, Infinity, B * 0.2, Infinity, 1); sb[HVY] = want(w, HVY, Infinity, B * 0.2, Infinity, 1); }
}

// ---------- the market ----------
// One good, one world, one fortnight. Demand at a price is what the buyers still willing at that price would take with the money they have; supply is the stock of the sellers
// who would part with it at that price. The market price is the lowest at which supply meets demand. Then, deal by deal: a seller the trade could not do without takes part of the gap
// up to what the buyer would have paid, and a buyer it could not do without takes part of the gap down to the least the sellers would have taken.
const EP = [], ET = [], EI = [], FL = [], XD = [];
function ev(n, p, t, i) { let k = n - 1; while (k >= 0 && EP[k] > p) { EP[k + 1] = EP[k]; ET[k + 1] = ET[k]; EI[k + 1] = EI[k]; k--; } EP[k + 1] = p; ET[k + 1] = t; EI[k + 1] = i; return n + 1; }
let MQ = 0, MR = 0;
function market(w, g) {
  const b = w.B[g], o = w.O[g], nb = b.n, no = o.n; w.pc[g] = 0; w.ob[g] = 0; w.obw[g] = 0; w.pow[g] = 0; MQ = 0; MR = 0;
  { let ask = Infinity; for (let j = 0; j < no; j++) if (o.q[j] > 0 && o.r[j] < ask) ask = o.r[j]; w.ask[g] = ask; }   // the least any seller here would take: what a stranger asking round the market is told
  if (!nb) return 0;
  // the sweep: events are the prices at which a seller comes in (0), a buyer's money stops covering all it wants (1), and a buyer drops out (2)
  let A = 0, M = 0, S = 0, n = 0, tabM = 0, tabQ = 0;
  for (let i = 0; i < nb; i++) {
    const q = b.q[i], m = b.m[i], l = b.l[i];
    if (q === Infinity) { M += m; FL[i] = 0; if (l < Infinity) n = ev(n, l, 2, i); }
    else { const kk = m / q; A += q; FL[i] = 1; tabQ += q; if (kk < l) { tabM += m; n = ev(n, kk, 1, i); if (l < Infinity) n = ev(n, l, 2, i); } else { tabM += q * l; n = ev(n, l, 2, i); } }
  }
  w.ob[g] = tabQ > 0 ? tabM / tabQ : 0;   // with nothing sold, what a seller could have had is what the buyers had on the table for each ton they wanted
  // A price tells as much as the trade behind it: a ton changing hands where a thousand usually do is an anecdote, not the market.
  const uv = w.uv[g]; w.obw[g] = uv > 0 ? Math.min(1, tabQ / uv) : 1;
  if (!no) return 0;
  for (let j = 0; j < no; j++) { if (o.r[j] > 0) n = ev(n, o.r[j], 0, j); else S += o.q[j]; }
  let p = 0, prev = 0, found = false;
  for (let a = 0; a < n;) {
    const e = EP[a]; let z = a; while (z < n && EP[z] === e) z++;
    if (S > A) { const x = M / (S - A); if (x < e) { p = x > prev ? x : prev > 0 ? prev : 0.1 * e; found = true; break; } }   // (goods nobody has ever priced, and more of them than are wanted: they go for a tenth of the least any buyer names)
    let mark = 0, Dx = 0;
    for (let c = a; c < z; c++) { const i = EI[c]; if (ET[c] === 0) mark += o.q[i]; else if (ET[c] === 2) Dx += FL[i] ? b.q[i] : b.m[i] / e; }
    if (A + M / e - Dx <= S + mark) { p = e; found = true; break; }
    S += mark;
    for (let c = a; c < z; c++) { const i = EI[c]; if (ET[c] === 1) { A -= b.q[i]; M += b.m[i]; FL[i] = 0; } else if (ET[c] === 2) { if (FL[i]) A -= b.q[i]; else M -= b.m[i]; } }
    prev = e; a = z;
  }
  if (!found && S > 0 && M > 0) { const x = M / S; if (x > prev) { p = x; found = true; } }
  if (!found || !(p > 0)) return 0;
  // who trades at that price
  let Dfull = 0, Dmar = 0, Sall = 0, S1 = 0, smax = 0, rhi = 0;
  for (let i = 0; i < nb; i++) { const l = b.l[i]; if (l < p) { XD[i] = 0; continue; } const d = Math.min(b.q[i], b.m[i] / p); XD[i] = d; if (l > p) Dfull += d; else Dmar += d; }
  for (let j = 0; j < no; j++) { const r = o.r[j]; if (r <= p) { Sall += o.q[j]; if (r < p) S1 += o.q[j]; const one = o.q[j] / o.k[j]; if (one > smax) smax = one; } }
  const Q = Math.min(Dfull + Dmar, Sall); if (!(Q > 0)) return 0;
  const bs = Dmar > 0 ? clamp01((Q - Dfull) / Dmar) : 1, bf = Dfull > Q ? Q / Dfull : 1;
  const f1 = S1 > Q ? Q / S1 : 1, f2 = Sall > S1 ? clamp01((Q - S1) / (Sall - S1)) : 0;
  for (let j = 0; j < no; j++) { const r = o.r[j]; if ((r < p || (r === p && f2 > 0)) && r > rhi) rhi = r; }
  // how far the trade hangs on its biggest single seller, and on each buyer
  const lam = clamp01((Q - (Sall - smax)) / Q), Dc = Dfull + Dmar, alt = w.alt[g] > 0 ? w.alt[g] : Infinity; let R = 0, Qs = 0;
  for (let i = 0; i < nb; i++) {
    const d = XD[i], x = d > 0 ? d * (b.l[i] > p ? bf : bs) : 0; if (!(x > 0)) { b.x[i] = 0; b.pay[i] = 0; continue; }
    const mu = clamp01((Q - (Dc - d / b.k[i])) / Q);
    // (A buyer who brought a sum to spend on whatever it buys is at its money a ton already: it pays what the market makes the price, and a seller the trade hangs on
    // gets nothing more out of it by standing firm.)
    let k = Math.min(b.l[i], b.m[i] / x, alt); if (!(k < Infinity) || k < p) k = p;
    const pi = p + lam * (1 - mu / 2) * (k - p) - mu * (1 - lam / 2) * (p - rhi), xi = x;
    b.x[i] = xi; b.pay[i] = xi * pi; R += xi * pi; Qs += xi;
  }
  for (let j = 0; j < no; j++) { const r = o.r[j], sh = (r < p ? o.q[j] * f1 : r === p ? o.q[j] * f2 : 0) / Q; o.s[j] = sh * Qs; o.rev[j] = R * sh; }
  w.pc[g] = p; w.ob[g] = p; w.obw[g] = uv > 0 ? Math.min(1, Qs / uv) : 1; w.pow[g] = lam; MQ = Qs; MR = R;
  return Qs > 0 ? R / Qs : 0;
}

export function clear(w) {
  const F = w.f, p = w.p, pe = w.pe, tr = w.tr, pool = w.pool.hh, own = w.own.hh;
  for (const g of ORDERG) {
    for (let s = 0; s < NS; s++) hhBid(w, F[s].hh, g);
    hhBid(w, pool, g); hhBid(w, own, g);
    const pr = market(w, g); tr[g] = MQ > 0 ? 1 : 0;
    // a price is something that was paid: where nothing sold, the price on record does not move
    if (tr[g]) { p[g] = pr; pe[g] += 0.5 * w.obw[g] * (pr - pe[g]); w.vol[g] = MQ; w.fl.sales += MR; } else w.vol[g] = 0;
    w.uv[g] += SALES_AVG * (MQ - w.uv[g]);
    w.pl[g] += EXPECT * (pe[g] - w.pl[g]); w.seen[g] += 0.2 * (tr[g] - w.seen[g]); w.dem[g] += 0.2 * (w.bid[g] - w.dem[g]);
    for (let s = 0; s < NS; s++) hhTake(w, F[s].hh, g);
    hhTake(w, pool, g); hhTake(w, own, g);
  }
  for (let s = 0; s < NS; s++) {
    const f = F[s], sec = SECT[s]; hhEnd(w, f.hh, f.L / PART); if (s === CREW) continue;
    f.spent = 0;
    for (const [g] of sec.ins) { const i = f.ib[g]; if (i < 0) continue; const pay = w.B[g].pay[i], q = w.B[g].x[i]; if (q > 0) { f.pc[g] = ((f.pc[g] > 0 ? f.pc[g] : pay / q) * f.inp[g] + pay) / (f.inp[g] + q); f.inp[g] += q; f.cash -= pay; f.spent += pay; } }
    for (let k = 0; k < 2; k++) { const gk = k ? HVY : MAC; if (f.kb[k] > 0 && tr[gk]) { const pay = gotPay(w, gk, f.kid[k]), un = f.kb[k] - pay; f.inv -= un; f.cash += un; f.kit[k] += gotQ(w, gk, f.kid[k]); f.inv -= pay; f.bv += pay; } }
    if (f.inv < 0) f.inv = 0; if (f.cash < 0) f.cash = 0;
    const dK = Math.min(sec.kit[0] > 0 ? f.kit[0] / sec.kit[0] : 1e30, sec.kit[1] > 0 ? f.kit[1] / sec.kit[1] : 1e30);
    if (dK > 0 && dK < 1e29) { f.K += dK; f.kit[0] -= dK * sec.kit[0]; f.kit[1] -= dK * sec.kit[1]; }
    const o = sec.o; f.rev = 0;
    if (f.oid >= 0) {
      const sold = w.O[o].s[f.oid], rev = w.O[o].rev[f.oid]; f.rev = rev; f.cash += rev; f.out = f.out - sold > 1e-9 * f.out ? f.out - sold : 0; f.sal += 0.2 * (sold - f.sal);
      // its books: the biggest order it is used to filling (a memory that fades over a year)
      if (sold > 0) f.sold0 = 1; f.big = sold > f.big ? sold : f.big + SALES_AVG * (sold - f.big);
      learn(f, w, o, sold, w.O[o].q[f.oid], f.nf, sold > 0 ? rev / sold : 0); if (sold > 0) f.pg += LEARN * Math.min(1, f.sa > 0 ? sold / f.sa : 1) * (rev / sold - f.pg);
      if (o === SVC || o === PRT) f.out = 0;
    }
    // a works with nothing on its shelf still hears what the market paid, or what buyers who went without had on the table
    else if (!IMPERIAL(s) && w.ob[o] > 0) { const k = LEARN * w.obw[o]; f.pr = f.pr > 0 ? f.pr + k * (w.ob[o] - f.pr) : w.ob[o]; f.pg = f.pg > 0 ? f.pg + k * (w.ob[o] - f.pg) : w.ob[o]; }
  }
  hhEnd(w, pool, w.pool.N); hhEnd(w, own, w.own.N);
  const st = w.st; for (let g = 0; g < G; g++) if (st.ib[g] >= 0) st.cash -= w.B[g].pay[st.ib[g]];
  if (st.cash < 0) st.cash = 0;
}

function outputOf(w, s, f) {
  const sec = SECT[s], L = handsOf(f);
  if (sec.nat) { const cap = w.nat[sec.nat] * DT * (w.shock[sec.id] || 1); return cap > 0 ? cap * (1 - Math.exp(-f.y * L / cap)) : 0; }
  return f.y * L;
}

// ---------- production, wear, payouts ----------
export function produce(w) {
  const F = w.f, pe = w.pe;
  for (let s = 0; s < NS; s++) {
    if (s === CREW) continue;
    const f = F[s], sec = SECT[s]; let q = f.L > 0 ? outputOf(w, s, f) : 0;
    for (const [g, a] of sec.ins) if (a * q > f.inp[g]) q = f.inp[g] / a;
    if (q > 0) { for (const [g, a] of sec.ins) f.inp[g] -= a * q; f.out += q; }
    f.q = q;
    // wear, replacement and payout
    const kitP = sec.kit[0] * pe[MAC] + sec.kit[1] * pe[HVY];
    f.K *= 1 - DEPREC * DT; if (f.K < 1e-6) f.K = 0; f.bv *= 1 - DEPREC * DT;
    const Lw = Math.max(f.L, f.Ld, 0.5 * f.K), wc = WORK_CAP * (f.wage * Lw + f.cin * f.y * Lw);
    let spare = s === YARD ? 0 /* a yard's money is its customers', paid ahead for ships */ : f.cash - wc;
    const prof = f.rev - f.paid - f.spent; if (f.bv > 0) f.rr += 0.05 * (Math.max(-1, Math.min(1, prof * TPY / f.bv - DEPREC)) - f.rr);   // what the line has really been earning on what its plant cost
    const re = Math.min(f.r, f.rr);
    if (spare > 0 && re > -RHO && f.K > 0) { const rep = Math.min(spare, DEPREC * DT * f.bv * Math.min(1, 1 + re / RHO) * Math.min(1, f.L / f.K));   /* worn plant is replaced for the places that are manned */ f.cash -= rep; f.inv += rep; spare -= rep; w.fl.repl += rep; }   // the allowance on what the plant cost, set aside while the plant still pays
    if (f.K <= 0 && f.L <= 0 && f.r <= RHO) { spare = f.cash + f.inv; f.inv = 0; f.cash = spare; }   // a dead line returns its money
    if (spare > 0) {
      f.cash -= spare; const tax = spare * TAX; w.fl.div += spare; w.fl.tax += IMPERIAL(s) ? 0 : tax;
      if (IMPERIAL(s)) w.due += spare;   /* what the empire's works clear is owed to the empire's chest */ else { w.own.hh.m += spare - tax; w.st.cash += tax; }
    }
  }
}

// ---------- people: births, deaths, leaving ----------
function grp(w, h, N, born) {
  if (N <= 0) return 0;
  const s = 1 - h.n, q = 0.5 * h.n + 0.5 * h.n * h.c;
  const die = N * Math.min(1, DIE_BASE * s / (1 - s + DIE_BASE) * DT + (w.sick || 0)), go = N * (LEAVE_NEED * s + (s < 0.01 ? LEAVE_COMF * (1 - h.c) : 0)) * DT * (w.exit || 0);
  born.b += N * GROW_MAX * h.n * Math.max(0, (h.c - BIRTH_COMF) / (1 - BIRTH_COMF)) * DT * (w.fert || 1); born.d += die; born.q += q * N; born.n += N;   // families grow as far as their comforts are met
  const m = h.m * go / N; h.m -= m; w.leave.N += go; w.leave.m += m;
  return die + go;
}
export function people(w) {
  const born = { b: 0, d: 0, q: 0, n: 0 };
  for (let s = 0; s < NS; s++) { const f = w.f[s]; if (f.L > 0) { const d = grp(w, f.hh, f.L / PART, born); f.L -= d * PART; if (f.L < 0) f.L = 0; } }
  w.pool.N -= grp(w, w.pool.hh, w.pool.N, born); w.own.N -= grp(w, w.own.hh, w.own.N, born);
  if (w.pool.N < 0) w.pool.N = 0;
  w.own.N += born.b * OWN_SHARE; w.pool.N += born.b * (1 - OWN_SHARE);
  w.qol = born.n > 0 ? born.q / born.n : 0; w.pop = popOf(w); w.dead += born.d; w.born += born.b;
}

export function moneyOf(w) {
  let m = w.pool.hh.m + w.own.hh.m + w.st.cash + (w.due || 0) + w.leave.m + (w.book ? w.book.m + w.book.n : 0);
  if (w.sea) for (const x of w.sea) m += x.m;   // the purses of those still on the ships bound here
  for (let s = 0; s < NS; s++) { const f = w.f[s]; m += f.hh.m + (s === CREW ? 0 : f.cash) + f.inv; }
  return m;
}

// ---------- a settled economy to start from ----------
// Solves for the state in which every line covers its costs and its plant, all income is spent and everyone has work.
// extra: further steady buying, in tons a fortnight by good (hulls for the fleet, fuel, port handling), so the lines that serve ships exist from the first day
export function seedEconomy(w, pop, moneyPerHead, extra) {
  const x = new Float64Array(G), L = new Float64Array(NS), q = new Float64Array(NS), pe = w.pe, kitP = new Float64Array(NS), rent = new Float64Array(G).fill(1);
  const workers = pop * (1 - OWN_SHARE) * PART, ownN = pop * OWN_SHARE, HYD = si.HYD;
  const skip = s => s === CREW || (w.lsNeed <= 0 && s === si.LIFE);
  // z: the margin over the wage at which the plant run just earns its keep, given that only part of the plant runs
  const zOf = k => { const z = PLANT_SPREAD * (-0.5 + Math.sqrt(0.25 + 2 * k / PLANT_SPREAD)); return z >= PLANT_SPREAD ? Math.max(k, PLANT_SPREAD) : z; };
  const kOf = s => 1 / share(1 + zOf((DEPREC + RHO) * DT * kitP[s]));
  pe.fill(1); let lux = workers * 0.3, profit = 0, tax = 0, hydShare = 0;
  for (let s = 0; s < NS; s++) L[s] = s === si.SERV ? workers * 0.5 : skip(s) ? 0 : workers * 0.01;
  const eff = s => (SECT[s].scale ? Math.min(1, (Math.max(L[s], SMALL) / SECT[s].scale) ** SCALE_EXP) : 1);
  for (let it = 0; it < 300; it++) {
    // prices: materials + labour + the charge on plant; on land and deposits, the cost of the last ton
    for (let s = 0; s < NS; s++) {
      if (skip(s) || s === HYD) continue; const sec = SECT[s]; let c = 0; for (const [g, a] of sec.ins) c += a * pe[g];
      kitP[s] = sec.kit[0] * pe[MAC] + sec.kit[1] * pe[HVY];
      const cap = sec.nat ? w.nat[sec.nat] : 0, mpf = sec.nat ? (cap > 0 ? Math.max(0.02, Math.exp(-sec.prod * L[s] / cap)) : 0.02) : 1;
      const target = (c + (1 + zOf((DEPREC + RHO) * DT * kitP[s])) / (sec.prod * eff(s) * DT * mpf)) * rent[sec.o];
      pe[sec.o] = 0.5 * pe[sec.o] + 0.5 * target;
    }
    { const sec = SECT[HYD]; let c = 0; for (const [g, a] of sec.ins) c += a * pe[g]; kitP[HYD] = sec.kit[0] * pe[MAC] + sec.kit[1] * pe[HVY];
      const ph = c + (1 + zOf((DEPREC + RHO) * DT * kitP[HYD])) / (sec.prod * eff(HYD) * DT); hydShare = pe[FOOD] > ph ? 1 : 0; if (hydShare) pe[FOOD] = ph; }
    // demand
    let n0 = 0, cc = 0; for (let g = 0; g < G; g++) { n0 += w.needQ[g] * pe[g]; cc += w.comfQ[g] * pe[g]; }
    const inc = (1 - TAX) * PART, kap = Math.max(0, Math.min(1, (inc - n0) / cc)), wpop = workers / PART;   // how much of the comforts a working household affords
    lux = Math.max(0, wpop * (inc - n0 - cc)) + Math.max(0, profit * (1 - TAX) - ownN * (n0 + cc));
    for (let g = 0; g < G; g++) x[g] = w.needQ[g] * pop + w.comfQ[g] * (wpop * kap + ownN) + LUXV[g] * lux / pe[g];
    x[SVC] += tax * 0.6 / pe[SVC]; x[BAS] += tax * 0.2 / pe[BAS]; x[HVY] += tax * 0.2 / pe[HVY];
    if (extra) for (let g = 0; g < G; g++) x[g] += extra[g];
    for (let s = 0; s < NS; s++) { const sec = SECT[s]; if (skip(s)) continue; for (const [g, a] of sec.ins) x[g] += a * q[s]; const K = L[s] * kOf(s); x[MAC] += K * sec.kit[0] * DEPREC * DT; x[HVY] += K * sec.kit[1] * DEPREC * DT; }
    // output and hands by line
    profit = 0;
    for (let s = 0; s < NS; s++) {
      if (skip(s) || s === HYD) continue; const sec = SECT[s], o = sec.o; let want = x[o], Ls;
      if (sec.nat) {
        const cap = w.nat[sec.nat] * DT, top = 0.9 * cap;
        if (s === FARM && hydShare) { const ql = Math.min(want, top * 0.95); q[HYD] = 0.5 * q[HYD] + 0.5 * (want - ql); want = ql; } else if (s === FARM) q[HYD] *= 0.5;
        if (want > top) { rent[o] = Math.min(100, rent[o] * Math.min(1.5, (want / top) ** 0.5)); want = top; } else if (rent[o] > 1) rent[o] = Math.max(1, rent[o] * (want / top) ** 0.5);
        Ls = cap > 0 ? -(cap / (sec.prod * DT)) * Math.log(1 - want / cap) : 0;
      } else Ls = want / (sec.prod * eff(s) * DT);
      q[s] = want; L[s] = 0.5 * L[s] + 0.5 * Ls;
    }
    L[HYD] = q[HYD] / (SECT[HYD].prod * eff(HYD) * DT);
    let sum = 0; for (let s = 0; s < NS; s++) sum += L[s];
    for (let s = 0; s < NS; s++) { const sec = SECT[s]; if (skip(s)) continue; let c = 0; for (const [g, a] of sec.ins) c += a * pe[g]; profit += q[s] * (pe[sec.o] - c) - L[s] - L[s] * kOf(s) * kitP[s] * DEPREC * DT; }
    profit = Math.max(0, profit) * workers / sum;                       // at full employment
    const k = workers * 0.98 / sum; for (let s = 0; s < NS; s++) { L[s] *= k; q[s] *= k; }
    tax = TAX * (workers + profit);
  }
  let T = 0;
  for (let s = 0; s < NS; s++) {
    const f = w.f[s], sec = SECT[s]; if (skip(s) || L[s] <= 0) continue; let c = 0; for (const [g, a] of sec.ins) c += a * pe[g];
    const y = sec.prod * eff(s) * DT;
    f.L = L[s]; f.K = L[s] * kOf(s); f.wage = 1; f.hh.m = (1 - TAX) * L[s] / SPEND; f.y = y; f.cin = c;
    for (const [g, a] of sec.ins) { f.inp[g] = a * q[s] * STOCK_TICKS; f.pc[g] = pe[g]; }
    f.out = (SECT[s].o === SVC || SECT[s].o === PRT ? 1 : SHELF) * q[s]; f.q = q[s]; f.sal = q[s]; f.sa = q[s]; f.big = q[s]; f.sold0 = 1; f.rr = RHO;
    f.cash = WORK_CAP * (L[s] + c * q[s]); f.bv = f.K * kitP[s]; f.inv = 0.5 * DEPREC * f.bv;   /* the plant fund in its settled state: half a year of replacement, laid out over half a year */ T += f.hh.m + f.cash + f.inv;
  }
  let sum = 0; for (let s = 0; s < NS; s++) sum += L[s];
  w.pool.N = Math.max(0, workers - sum) / PART; w.own.N = ownN; w.own.hh.m = profit * (1 - TAX) / SPEND; w.st.cash = tax / STATE_SPEND; T += w.own.hh.m + w.st.cash;
  const fac = pop * moneyPerHead / T;
  for (let s = 0; s < NS; s++) { const f = w.f[s]; f.wage *= fac; f.hh.m *= fac; f.cash *= fac; f.inv *= fac; f.bv *= fac; }
  for (let s = 0; s < NS; s++) { const f = w.f[s]; if (SECT[s].o >= 0) f.pr = f.pg = pe[SECT[s].o] * fac; }
  w.own.hh.m *= fac; w.st.cash *= fac; for (let g = 0; g < G; g++) pe[g] *= fac; w.p.set(pe); w.pl.set(pe); w.wbar = fac; w.pop = pop;
}
