// One world's economy for one fortnight: work, wages, bids, the market, production, payouts, people.
// Money only ever moves between holders; nothing is created or destroyed here.
import { G, gi, SECT, NS, si, TPY, DT, SCALE_EXP, DEPREC, PART, NEED, COMFORT, LUXURY, SPEND, OWN_SHARE, SAVE, RHO, WAGE_STEP, SUBS_LAND, TAX,
  STATE_SPEND, GROW_MAX, LEAVE_NEED, LEAVE_COMF, DIE_BASE, QUIT, WAGE_ADJ, LAYOFF, HIRE, EXPECT, PANTRY, WORK_CAP, RELEASE, STOCK_TICKS, PLANT_SPREAD, BUILD, BIRTH_COMF, SHIFT , SMALL} from "./data.js";

const FOOD = gi.FOOD, WAT = gi.WAT, LS = gi.LS, MAC = gi.MAC, HVY = gi.HVY, SVC = gi.SVC, PRT = gi.PRT, BAS = gi.BAS, ARM = gi.ARM;
const CREW = si.CREW, PORT = si.PORT, YARD = si.YARD, FARM = si.FARM;
// the port and the shipyard are the empire's own works: no owner on the world puts money into them or draws any out
const IMPERIAL = s => s === PORT || s === YARD;
const LUXV = new Float64Array(G); for (const k in LUXURY) LUXV[gi[k]] = LUXURY[k];
const MAKERS = Array.from({ length: G }, (_, g) => SECT.map((s, i) => (s.o === g ? i : -1)).filter(i => i >= 0));
const newFlow = () => ({ wage: 0, div: 0, tax: 0, build: 0, top: 0, repl: 0, sales: 0 });

export const newHH = () => ({ m: 0, bid: new Float64Array(G), n: 1, c: 1 });
export const newFirm = () => ({ cash: 0, K: 0, L: 0, wage: 0, out: 0, inp: new Float64Array(G), bid: new Float64Array(G), inv: 0, bv: 0, kit: [0, 0], kbid: [0, 0], need: new Float64Array(G), klim: [0, 0], blim: new Float64Array(G), pc: new Float64Array(G),
  hh: newHH(), sal: 0, rr: 0, spent: 0, paid: 0, Ld: 0, avp: 0, V: 0, r: -1, y: 0, va: 0, q: 0, acct: null });

// Make a world able to hold an economy (no people yet).
export function openWorld(w) {
  w.on = true;
  w.pe = new Float64Array(G).fill(1); w.pl = new Float64Array(G).fill(1); w.p = new Float64Array(G); w.bid = new Float64Array(G); w.off = new Float64Array(G);
  w.sup = new Float64Array(G); w.tr = new Uint8Array(G); w.vol = new Float64Array(G);
  w.want = new Float64Array(G); w.mb = new Float64Array(G); w.mq = new Float64Array(G); w.imp = new Float64Array(G); w.exp = new Float64Array(G);
  w.f = SECT.map(() => newFirm()); w.f.forEach(f => (f.acct = f));
  w.sea = null;
  w.pool = { N: 0, hh: newHH() }; w.own = { N: 0, hh: newHH() };
  w.st = { cash: 0, bid: new Float64Array(G), take: 0, hold: 0 };
  w.needQ = new Float64Array(G); w.comfQ = new Float64Array(G);
  for (const k in NEED) w.needQ[gi[k]] = NEED[k] * DT;
  w.needQ[LS] = w.lsNeed * DT;
  for (const k in COMFORT) w.comfQ[gi[k]] = COMFORT[k] * DT;
  w.fl = newFlow(); w.dem = new Float64Array(G); w.seen = new Float64Array(G); w.fo = Array.from({ length: G }, () => []); w.fill = new Float64Array(G).fill(1); w.bfill = new Float64Array(G).fill(1); w.paid = new Float64Array(G); w.bl = Array.from({ length: G }, () => []); w.sold = new Float64Array(G); w.wbar = 1; w.leave = { N: 0, m: 0 }; w.plotShare = 0; w.qol = 1; w.pop = 0; w.dead = 0; w.born = 0; w.shock = {};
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

// ---------- plans: what each line can pay and how many hands it wants ----------
export function plan(w) {
  const pe = w.pl; let ws = 0, ls = 0; w.fl = newFlow();
  for (let s = 0; s < NS; s++) { const f = w.f[s]; if (f.L > 0) { ws += f.wage * f.L; ls += f.L; } }
  if (ls > 0) w.wbar = ws / ls;
  for (let s = 0; s < NS; s++) {
    if (s === CREW) continue;
    const sec = SECT[s], f = w.f[s]; let cin = 0;
    // materials are reckoned at what the firm paid for those it holds, and at the price it has come to expect for what it must still buy
    for (const [g, a] of sec.ins) cin += a * (f.inp[g] > 0 && f.pc[g] > 0 ? f.pc[g] : pe[g]);
    const va = (w.seen[sec.o] > 0.5 ? Math.min(pe[sec.o], w.pe[sec.o]) : pe[sec.o]) - cin, eff   /* a line plans on the lower of what its good usually fetches and what it fetches now */ = sec.scale ? Math.min(1, (Math.max(f.L, SMALL) / sec.scale) ** SCALE_EXP) : 1;
    const y = sec.prod * eff * DT, kitP = sec.kit[0] * pe[MAC] + sec.kit[1] * pe[HVY], wref = f.wage > 0 ? f.wage : w.wbar;
    f.y = y; f.va = va; f.cin = cin; let mp;
    if (sec.nat) {
      const cap = w.nat[sec.nat] * DT * (w.shock[sec.id] || 1);
      if (cap <= 0 || va <= 0) { f.Ld = 0; f.avp = 0; mp = 0; }
      else {
        const Le = handsOf(f); f.avp = f.L > 0 ? va * cap * (1 - Math.exp(-y * Le / cap)) / f.L : va * y; mp = va * y * Math.exp(-y * Le / cap);
        f.Ld = f.K * (share(mp / wref) + extra(mp / wref));    // the last ton gets dearer as the land or deposit fills
      }
    } else { mp = va * y; f.avp = Math.max(0, mp * (f.L > 0 ? handsOf(f) / f.L : 1)); f.Ld = f.K * (share(mp / wref) + extra(mp / wref)); }
    f.r = kitP > 0 ? (mp - wref) * TPY / kitP - DEPREC : -1;
    f.c = cin + (f.avp > 0 ? wref * va / f.avp : 0);                    // what a ton costs to make, materials and pay: below this the firm holds its stock back
    if (f.out > 0 || f.q > 0) { const on = sec.o === SVC || sec.o === PRT ? f.q : f.out * RELEASE; f.Ld *= Math.max(0, Math.min(1, (3 - on / (f.sal + 1e-9 * on)) / 2)); }   // goods (or hours) standing unsold against what sells slow the line
  }
}

// ---------- work: lay-offs, hiring, moves between lines, posted pay, wages paid ----------
export function labour(w) {
  const F = w.f, pool = w.pool, pe = w.pe;
  const plotVal = 2 * (w.needQ[FOOD] * pe[FOOD] + w.needQ[WAT] * pe[WAT]);   // what a plot yields a worker and one dependant, at what food and water sell for
  // free land for plots
  const land = w.nat.land, farmOut = F[FARM].q * TPY, freeLand = Math.max(0, land - farmOut);
  const plots = freeLand / (SUBS_LAND * NEED.FOOD);
  w.plotShare = pool.N > 0 ? Math.min(1, plots / pool.N) : (plots > 0 ? 1 : 0);
  let sumV = 0, sumVW = 0, living = 0; for (let g = 0; g < G; g++) living += 2 * w.needQ[g] * pe[g];
  const fresh = pool.N * PART >= SMALL || !(w.wbar > 0) ? Math.min(w.wbar > 0 ? w.wbar : Infinity, 1.2 * living) : w.wbar;
  for (let s = 0; s < NS; s++) {
    const f = F[s]; f.w0 = f.L > 0 ? f.wage : 0; if (f.L <= 0 && f.wage > fresh) f.wage = fresh;
    if (f.L <= 0 && f.Ld <= 0) { f.V = 0; continue; }
    if (f.L > 0 && f.L < 1e-6) { moveWorkers(f.hh, f.L, pool.hh, f.L); pool.N += f.L / PART; f.L = 0; }
    // A line with no hands posts afresh. Where there are people without a wage to take the places, it offers what a hand and one dependant need to live and a fifth over,
    // if that is less than the going wage; it finds out soon enough if that will not fill them. (The going wage of a world where hardly anyone holds a job is no guide.)
    if (f.wage <= 0) f.wage = fresh;
    if (f.Ld > f.L && f.wage < w.wbar && f.short) f.wage = Math.min(w.wbar, Math.max(f.wage, f.avp));   // a line that could not fill its places posts no less than the going wage, if it can earn it
    const per = f.wage + (s === CREW ? f.wage : f.y * f.cin), aff = f.acct.cash / per;
    let target = Math.min(f.Ld, aff);
    if (f.L > target) {
      const cut = Math.max(f.L - aff, (f.L - target) * LAYOFF), dL = Math.max(0, Math.min(f.L, cut));
      moveWorkers(f.hh, f.L, pool.hh, dL); f.L -= dL; pool.N += dL / PART;
    }
    f.V = Math.max(0, target - f.L) * HIRE; sumV += f.V; sumVW += f.V * f.wage;
  }
  // hiring from the unemployed and the peasants: no more of them can train into a job in a fortnight than of those who change jobs
  const seekers = pool.N * PART * QUIT; let placed = 0;
  if (seekers > 0 && sumVW > 0) for (let s = 0; s < NS; s++) {
    const f = F[s]; if (f.V <= 0) continue;
    const elig = seekers * (f.wage >= plotVal ? 1 : 1 - w.plotShare), h = Math.min(f.V, elig * f.V * f.wage / sumVW);
    if (h > 0) { moveWorkers(pool.hh, pool.N * PART, f.hh, h); pool.N -= h / PART; f.L += h; f.V -= h; placed += h; }
  }
  // Moves between lines toward better pay. Each fortnight a share of a line's hands look at the places posted elsewhere, the more of them the bigger the rise on offer,
  // and the best-paying places fill first.
  const ord = []; for (let s = 0; s < NS; s++) { const f = F[s]; f.L0 = f.L; f.moved = 0; if (f.V > 0) ord.push(s); }
  ord.sort((a, b) => F[b].wage - F[a].wage);
  for (const j of ord) { const fj = F[j]; let tot = 0;
    for (let s = 0; s < NS; s++) { const f = F[s]; f.av = s !== j && f.L0 > 0 && f.wage < fj.wage ? Math.max(0, QUIT * f.L0 * (1 - f.wage / fj.wage) - f.moved) : 0; tot += f.av; }
    if (tot <= 0) continue; const k = Math.min(1, fj.V / tot);
    for (let s = 0; s < NS; s++) { const f = F[s], d = Math.min(f.L, f.av * k); if (d <= 0) continue; moveWorkers(f.hh, f.L, fj.hh, d); f.L -= d; f.moved += d; fj.L += d; fj.V -= d; }
  }
  if (w.plotShare >= 1) for (let s = 0; s < NS; s++) { const f = F[s]; if (f.L > 0 && f.wage < plotVal) { const d = QUIT * f.L * (1 - f.wage / plotVal); moveWorkers(f.hh, f.L, pool.hh, d); f.L -= d; pool.N += d / PART; } }
  // posted pay: up when places stay empty, down when hands stand idle
  let Ltot = 0; for (let s = 0; s < NS; s++) Ltot += F[s].L;
  const idle = Math.max(0, pool.N * PART * (1 - w.plotShare)), u = idle / (Ltot + idle + 1e-9);
  const queue = Math.max(0, pool.N * PART * w.plotShare);   // peasants on plots, who would take a place that pays more than the plot
  for (let s = 0; s < NS; s++) {
    const f = F[s]; if (f.L <= 0 && f.Ld <= 0) continue;
    f.short = f.V > 1e-9 * (f.Ld + 1);
    if (f.short) {
      if (f.wage < f.avp) f.wage = Math.min(f.avp, f.wage * Math.pow(f.avp / f.wage, WAGE_ADJ * Math.min(1, f.V / HIRE / Math.max(f.Ld, 1e-9))));   // it closes up to a tenth of the gap to what a hand earns, so the work that is worth most bids most
      if (f.wage < plotVal && w.plotShare > 0.5 && f.avp > plotVal) f.wage = Math.min(f.avp, 1.05 * plotVal);   // where most can live off the land, a line that wants hands offers what a plot is worth, if it can earn it
    }
    else if (u > 0 || (queue > 0 && f.wage > 1.05 * plotVal)) {
      // Every place filled and more wanting work than there were places: the line posts less. The unemployed push pay down wherever they are; peasants with a plot
      // push it down only as far as a plot is worth, since for less they stay on the land.
      const uq = f.wage > 1.05 * plotVal ? (idle + queue) / (Ltot + idle + queue + 1e-9) : u, was = f.wage;
      f.wage *= 1 - WAGE_ADJ * Math.min(1, uq);
      if (u <= 0 && f.wage < 1.05 * plotVal) f.wage = Math.min(was, 1.05 * plotVal);
    }
    else if (f.avp < f.wage) f.wage *= 1 - WAGE_ADJ * (1 - Math.max(0, f.avp) / f.wage);   // a line that cannot earn what it posts, posts less
    // Pay moves in small steps: a works that had hands posts no more than a step above or below what it posted last fortnight.
    if (f.w0 > 0) f.wage = Math.min(f.w0 * (1 + WAGE_STEP), Math.max(f.w0 * (1 - WAGE_STEP), f.wage));
    // wages
    const pay = Math.min(f.acct.cash, f.wage * f.L), tax = pay * TAX;
    f.acct.cash -= pay; f.hh.m += pay - tax; w.st.cash += tax; f.paid = pay; w.fl.wage += pay; w.fl.tax += tax;
  }
  w.u = u;
}

// ---------- bids ----------
const NEED_ORDER = [LS, WAT, FOOD, ...Object.keys(NEED).map(k => gi[k]).filter(g => g !== FOOD && g !== WAT)];
function hhBids(w, h, N, kind, invest) {
  const b = h.bid, pe = w.pe; b.fill(0); h.kind = kind; if (N <= 0 || h.m <= 0) return 0;
  let cn = 0, cc = 0;
  for (let g = 0; g < G; g++) { if (w.needQ[g] > 0) cn += w.needQ[g] * N * (g === FOOD || g === WAT ? 1 - kind : 1) * pe[g]; cc += w.comfQ[g] * N * pe[g]; }
  let B = Math.max(SPEND * h.m, Math.min(h.m, cn)); const B0 = B;
  // A household that cannot pay for everything it needs pays for air first, then water, then food, then the rest: nobody goes without breath to bid for a dinner.
  let left = B, k;
  for (const g of NEED_ORDER) if (w.needQ[g] > 0) { const q = w.needQ[g] * N * (g === FOOD || g === WAT ? 1 - kind : 1), pay = Math.min(left, q * pe[g]); b[g] += pay; left -= pay; w.want[g] += q; }
  B = left; k = cc > 0 ? Math.min(1, B / cc) : 0;
  for (let g = 0; g < G; g++) if (w.comfQ[g] > 0) { b[g] += w.comfQ[g] * N * pe[g] * k; w.want[g] += w.comfQ[g] * N; }
  B -= cc * k; let inv = 0;
  if (invest && B > 0) { inv = Math.min(B, SAVE * B0); B -= inv; }
  if (B > 0) for (let g = 0; g < G; g++) if (LUXV[g] > 0) b[g] += B * LUXV[g];
  return inv;
}
function hhSettle(w, h, N) {
  const b = h.bid, p = w.p; let n = 1, c = 0, cq = 0;
  for (let g = 0; g < G; g++) {
    let got = 0; if (b[g] > 0 && w.tr[g]) { const pay = b[g]; got = pay / p[g]; h.m -= pay; }
    if (N <= 0) continue;
    const nq = w.needQ[g] * N, cqg = w.comfQ[g] * N;
    if (nq > 0 && (g === FOOD || g === WAT || g === LS)) n = Math.min(n, (g === LS ? 0 : h.kind) + got / nq);
    if (cqg > 0) { c += Math.min(1, Math.max(0, got - nq * (g === FOOD ? 1 - h.kind : 1)) / cqg); cq++; }
  }
  if (h.m < 0) h.m = 0;
  if (N > 0) { h.n += PANTRY * (Math.max(0, Math.min(1, n)) - h.n); h.c += PANTRY * ((cq ? c / cq : 1) - h.c); } else { h.n = 1; h.c = 1; }
}

export function bids(w) {
  const F = w.f, pe = w.pe, bid = w.bid, off = w.off; bid.fill(0); off.fill(0); w.want.fill(0); w.mb.fill(0); w.mq.fill(0); for (let g = 0; g < G; g++) w.bl[g].length = 0;
  // households
  for (let s = 0; s < NS; s++) { const f = F[s]; hhBids(w, f.hh, f.L / PART, 0, false); for (let g = 0; g < G; g++) bid[g] += f.hh.bid[g]; }
  hhBids(w, w.pool.hh, w.pool.N, w.plotShare, false); for (let g = 0; g < G; g++) bid[g] += w.pool.hh.bid[g];
  // owners: part of their spending founds or enlarges the lines that pay
  // a line is enlarged in step with its size, or with the money already being spent on its product where there is no plant yet
  let rs = 0; for (let s = 0; s < NS; s++) { const f = F[s]; const re = f.K > 0 ? Math.min(f.r, f.rr) : f.r; f.ex = s !== CREW && !IMPERIAL(s) && re > RHO && (!SECT[s].nat || w.nat[SECT[s].nat] > 0) ? Math.min(1, (re - RHO) / RHO) * BUILD * DT * Math.max(f.bv, w.dem[SECT[s].o] * TPY) : 0; rs += f.ex; }
  let idleK = false; for (let s = 0; s < NS; s++) { const f = F[s]; if (s !== CREW && !IMPERIAL(s) && f.Ld > f.L && f.avp > f.wage && f.cash < (f.wage + f.y * f.cin) * f.Ld * (WORK_CAP - 1)) idleK = true; }
  let inv = hhBids(w, w.own.hh, w.own.N, 0, rs > 0 || idleK); for (let g = 0; g < G; g++) bid[g] += w.own.hh.bid[g];
  if (inv > 0) {
    w.own.hh.m -= inv; let need = 0, left = inv;
    for (let s = 0; s < NS; s++) { const f = F[s]; f.top = s !== CREW && !IMPERIAL(s) && f.Ld > f.L && f.avp > f.wage ? Math.max(0, (f.wage + f.y * f.cin) * f.Ld * (WORK_CAP - 1) - f.cash) : 0; need += f.top; }   // wages are already paid at this point of the fortnight
    if (need > 0) { const k = Math.min(1, inv / need); for (let s = 0; s < NS; s++) { const f = F[s]; if (f.top > 0) { f.cash += f.top * k; left -= f.top * k; w.fl.top += f.top * k; } } }
    const put = Math.min(left, rs), k = rs > 0 ? put / rs : 0; w.own.hh.m += left - put; w.fl.build += put;
    for (let s = 0; s < NS; s++) { const f = F[s]; if (f.ex > 0) { const m = f.ex * k; f.inv += m * 0.8; f.cash += m * 0.2; } }
  }
  // firms: materials for the next fortnight, and plant
  for (let s = 0; s < NS; s++) {
    const f = F[s], sec = SECT[s], b = f.bid; b.fill(0); f.kbid[0] = f.kbid[1] = 0; if (s === CREW) continue;
    let tot = 0;
    let cnow = 0; for (const [g, a] of sec.ins) cnow += a * pe[g];
    if (f.L > 0 && cnow < pe[sec.o]) {   // no firm buys materials that cost more than what they make sells for
      const q = outputOf(w, s, f);
      // a material is worth, at most, what the product sells for less the other materials in it
      // A works with materials in store offers the going price. One that cannot run its next fortnight offers more, up to nine tenths of what the material is worth to it when the store is bare.
      for (const [g, a] of sec.ins) { const need = 2 * a * q - f.inp[g] / STOCK_TICKS; f.blim[g] = (pe[sec.o] - cnow) / a + pe[g]; if (need > 0) { const use = a * q, short = use > 0 ? Math.max(0, 1 - f.inp[g] / use) : 0, top = 0.9 * f.blim[g];
        const po = short > 0 && top > pe[g] ? (pe[g] > 0 ? pe[g] * Math.pow(top / pe[g], short) : top * short) : pe[g]; b[g] = need * po; tot += b[g]; w.want[g] += need; f.need[g] = need; } else f.need[g] = 0; }
      const k = tot > f.cash ? f.cash / tot : 1; if (k < 1) for (const [g] of sec.ins) b[g] *= k;
      for (const [g] of sec.ins) { f.blim[g] = bidAt(w, g, b[g], f.blim[g]); if (b[g] > 0) { w.mb[g] += b[g]; w.mq[g] += f.need[g]; } }
    }
    if (f.inv > 0) {
      // plant money is split by what each part of a workplace costs at the prices the firm plans on
      // and a workplace is worth what it brings in over the wage for as long as it lasts, at the return owners ask: no more is paid for its machines and metal than that leaves
      const k0 = sec.kit[0], k1 = sec.kit[1], c0 = k0 * pe[MAC], c1 = k1 * pe[HVY], wr = f.L > 0 ? f.wage : w.wbar, worth = Math.max(0, f.avp - wr) * TPY / (RHO + DEPREC);
      f.klim[0] = k0 > 0 ? (worth - c1) / k0 : 0; f.klim[1] = k1 > 0 ? (worth - c0) / k1 : 0;
      if (IMPERIAL(s)) f.klim[0] = f.klim[1] = 1e300;   // the empire has decided to build: its works buy their plant at whatever the market asks
      if (f.klim[0] > 0 && f.klim[1] > 0) { const lay = 2 * DT * f.inv,   /* a plant fund is laid out over half a year: works are not built in a fortnight */ b0 = lay * c0 / (c0 + c1), b1 = lay - b0; f.kbid[0] = b0; f.kbid[1] = b1; f.klim[0] = bidAt(w, MAC, b0, f.klim[0]); f.klim[1] = bidAt(w, HVY, b1, f.klim[1]); }
      else { f.cash += f.inv; f.inv = 0; }   // plant money for a workplace that would not earn its cost goes back to the till, and from there to the owners
    }
  }
  // the world's government spends on its court, works and guard
  const st = w.st, sb = st.bid; sb.fill(0);
  const B = st.cash * STATE_SPEND;
  if (B > 0) { sb[SVC] = B * 0.6; sb[BAS] = B * 0.2; sb[HVY] = B * 0.2; for (let g = 0; g < G; g++) bid[g] += sb[g]; }
  // what local producers put on sale
  for (let g = 0; g < G; g++) w.fo[g].length = 0;
  for (let s = 0; s < NS; s++) if (s !== CREW) { const f = F[s], o = SECT[s].o; f.offer = IMPERIAL(s) ? 0 /* the empire's works sell nothing at market */ : o === SVC || o === PRT ? f.out : f.out * Math.min(1, RELEASE * Math.max(1, w.seen[o] > 0.5 && w.pl[o] > 0 ? w.pe[o] / w.pl[o] : 1)); off[o] += f.offer; }   // a maker sells out of its warehouse faster the further the price stands above the usual
  for (let g = 0; g < G; g++) w.sup[g] = off[g];
}

// ---------- the market ----------
// Buyers put money down. Each seller puts goods down and will not let them go below what they cost: for a maker, what the last ton cost to make;
// for a merchant, what the next load would cost landed. Services cannot be kept, and stores being cleared have no reserve: those sell for whatever is bid.
// The price is the one at which the money put down just buys what sellers will part with at that price: every price is a market price, and none is set by rule.
// What the sellers part with for a given sum of money: sellers in order of their asking, the price where the money just buys what is on offer at or below it.
function sellSide(w, g, B, n, free) {
  let cum = free; w.fill[g] = 1;
  for (let k = 0; k < n;) {
    const c = PC[k]; let q = 0, j = k; while (j < n && PC[j] === c) q += PO[j++];
    if (B <= c * cum) { if (B / cum >= c) w.fill[g] = 0; break; }         // the cheaper sellers' goods already take all the money at a price no higher than this seller's, who sells nothing
    if (B < c * (cum + q)) { w.fill[g] = (B / c - cum) / q; return c; } // this seller's price holds, and only part of the goods at it are sold
    cum += q; k = j;
  }
  return cum > 0 ? B / cum : 0;
}
// One market, one fortnight. Sellers name the least they will take; buyers put money down, and those who know what the good is worth to them
// name the most they will pay a ton. The price is where the money of the buyers still willing just buys what the sellers still willing part with.
function priceOf(w, g) {
  const B = w.bid[g], F = w.f, mk = MAKERS[g], fo = w.fo[g], bl = w.bl[g]; let n = 0, free = 0;
  const hold = g !== SVC;   // port hands, like makers, name the least they will work for; hours of service are sold for what they fetch
  for (const s of mk) { const f = F[s]; if (f.offer > 0) { if (hold && f.c > 0) { PC[n] = f.c; PO[n] = f.offer; n++; } else free += f.offer; } }
  for (let i = 0; i < fo.length; i += 2) { const q = fo[i], c = fo[i + 1]; if (q <= 0) continue; if (c > 0) { PC[n] = c; PO[n] = q; n++; } else free += q; }
  w.fill[g] = 1; w.bfill[g] = 1; w.paid[g] = 0;
  // nothing on sale: the price talked of is what the works that went without were offering
  if (free + n <= 0) { if (w.mq[g] > 0 && w.mb[g] / w.mq[g] > w.pe[g]) w.pe[g] = w.mb[g] / w.mq[g]; return 0; }
  for (let i = 1; i < n; i++) { const c = PC[i], o = PO[i]; let k = i - 1; while (k >= 0 && PC[k] > c) { PC[k + 1] = PC[k]; PO[k + 1] = PO[k]; k--; } PC[k + 1] = c; PO[k + 1] = o; }
  // goods on sale that draw no bid: the price talked of comes down to the cheapest asking, or drifts down where sellers name none.
  // An asking above the known price that nobody pays is not a price, and moves nothing.
  if (B <= 0) { if (free > 0) w.pe[g] *= 0.97; else if (PC[0] < w.pe[g]) w.pe[g] = PC[0]; return 0; }
  let m = 0; for (let i = 0; i < bl.length; i += 2) m += bl[i];
  let M = Math.max(0, B - m), price = 0;
  if (bl.length) {
    // buyers with a limit, dearest first: each joins if the price with their money in it is still no more than they will pay
    const nb = bl.length >> 1; for (let i = 0; i < nb; i++) { BM[i] = bl[2 * i]; BL[i] = bl[2 * i + 1]; }
    for (let i = 1; i < nb; i++) { const l = BL[i], q = BM[i]; let k = i - 1; while (k >= 0 && BL[k] < l) { BL[k + 1] = BL[k]; BM[k + 1] = BM[k]; k--; } BL[k + 1] = l; BM[k + 1] = q; }
    for (let k = 0; k < nb;) {
      const L = BL[k]; let mL = 0, j = k; while (j < nb && BL[j] === L) mL += BM[j++];
      const pIn = sellSide(w, g, M + mL, n, free);
      if (pIn > 0 && pIn <= L) { M += mL; k = j; continue; }
      const pOut = M > 0 ? sellSide(w, g, M, n, free) : 0;
      if (pOut >= L) { if (pOut === L) w.bfill[g] = 0; break; }             // the price is already past them without their money
      // the price stands at their limit, and only part of their money is taken
      let S = free, below = free, at = 0; for (let q = 0; q < n && PC[q] <= L; q++) { S += PO[q]; if (PC[q] < L) below += PO[q]; else at += PO[q]; }
      const frac = Math.max(0, Math.min(1, (L * S - M) / mL)); w.bfill[g] = frac; M += mL * frac;
      // sellers who asked exactly that price sell what the money still buys once the cheaper sellers are served
      w.fill[g] = at > 0 ? Math.max(0, Math.min(1, (M / L - below) / at)) : 1; w.paid[g] = M; return M > 0 ? L : 0;
    }
  }
  if (M <= 0) return 0;
  price = sellSide(w, g, M, n, free); w.paid[g] = price > 0 ? M : 0;
  return price;
}
// a buyer who names the most it will pay a ton; the others simply add their money to w.bid
function bidAt(w, g, money, limit) { if (!(money > 0)) return limit; w.bid[g] += money; if (limit < 1e300) w.bl[g].push(money, limit); return limit; }
export const gotShare = (w, g, limit) => (!(limit < 1e300) || limit > w.p[g] ? 1 : limit < w.p[g] ? 0 : w.bfill[g]);
const PC = [], PO = [], BM = [], BL = [];
// someone other than a local maker puts q tons on sale that cost them c a ton (0 = no reserve)
export function offerFree(w, g, q, c) { w.fo[g].push(q, c); w.off[g] += q; w.sup[g] += q; }
// the share of a seller's goods sold, given the price the market made
export const soldShare = (w, g, c) => (!(c > 0) || c < w.p[g] ? 1 : c > w.p[g] ? 0 : w.fill[g]);

export function clear(w) {
  const F = w.f, p = w.p, bid = w.bid, off = w.off, pe = w.pe, tr = w.tr;
  for (let g = 0; g < G; g++) {
    const pr = priceOf(w, g); tr[g] = pr > 0 && pr < 1e30 ? 1 : 0;
    if (tr[g]) { p[g] = pr; pe[g] = 0.5 * pe[g] + 0.5 * pr; w.vol[g] = w.paid[g] / pr; w.fl.sales += w.paid[g]; }
    else w.vol[g] = 0;
    w.pl[g] += EXPECT * (pe[g] - w.pl[g]); w.seen[g] += 0.2 * (tr[g] - w.seen[g]); w.dem[g] += 0.2 * (bid[g] - w.dem[g]);
  }
  for (let s = 0; s < NS; s++) {
    const f = F[s], sec = SECT[s]; hhSettle(w, f.hh, f.L / PART); if (s === CREW) continue;
    f.spent = 0; for (const [g] of sec.ins) if (f.bid[g] > 0 && tr[g]) { const pay = f.bid[g] * gotShare(w, g, f.blim[g]), q = pay / p[g]; if (q > 0) f.pc[g] = ((f.pc[g] > 0 ? f.pc[g] : p[g]) * f.inp[g] + pay) / (f.inp[g] + q); f.inp[g] += q; f.cash -= pay; f.spent += pay; }
    if (f.kbid[0] > 0 && tr[MAC]) { const pay = f.kbid[0] * gotShare(w, MAC, f.klim[0]), un = f.kbid[0] - pay; f.inv -= un; f.cash += un; f.kit[0] += pay / p[MAC]; f.inv -= pay; f.bv += pay; }
    if (f.kbid[1] > 0 && tr[HVY]) { const pay = f.kbid[1] * gotShare(w, HVY, f.klim[1]), un = f.kbid[1] - pay; f.inv -= un; f.cash += un; f.kit[1] += pay / p[HVY]; f.inv -= pay; f.bv += pay; }
    if (f.inv < 0) f.inv = 0; if (f.cash < 0) f.cash = 0;
    const dK = Math.min(sec.kit[0] > 0 ? f.kit[0] / sec.kit[0] : 1e30, sec.kit[1] > 0 ? f.kit[1] / sec.kit[1] : 1e30);
    if (dK > 0 && dK < 1e29) { f.K += dK; f.kit[0] -= dK * sec.kit[0]; f.kit[1] -= dK * sec.kit[1]; }
    const o = sec.o; f.rev = 0;
    if (f.offer > 0) { if (tr[o]) { const sold = o === SVC ? f.offer : f.offer * soldShare(w, o, f.c); f.rev = sold * p[o]; f.cash += f.rev; f.out -= sold; f.sal += 0.2 * (sold - f.sal); } else f.sal *= 0.8; if (o === SVC || o === PRT) f.out = 0; }
  }
  hhSettle(w, w.pool.hh, w.pool.N); hhSettle(w, w.own.hh, w.own.N);
  const st = w.st; for (let g = 0; g < G; g++) if (st.bid[g] > 0 && tr[g]) st.cash -= st.bid[g];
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
    if (spare > 0 && re > -RHO && f.K > 0) { const rep = Math.min(spare, DEPREC * DT * f.bv * Math.min(1, 1 + re / RHO)); f.cash -= rep; f.inv += rep; spare -= rep; w.fl.repl += rep; }   // the allowance on what the plant cost, set aside while the plant still pays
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
    f.out = sec.o === SVC || sec.o === PRT ? q[s] : q[s] / RELEASE; f.q = q[s]; f.sal = q[s]; f.rr = RHO;
    f.cash = WORK_CAP * (L[s] + c * q[s]); f.bv = f.K * kitP[s]; f.inv = DEPREC * DT * f.bv; T += f.hh.m + f.cash + f.inv;
  }
  let sum = 0; for (let s = 0; s < NS; s++) sum += L[s];
  w.pool.N = Math.max(0, workers - sum) / PART; w.own.N = ownN; w.own.hh.m = profit * (1 - TAX) / SPEND; w.st.cash = tax / STATE_SPEND; T += w.own.hh.m + w.st.cash;
  const fac = pop * moneyPerHead / T;
  for (let s = 0; s < NS; s++) { const f = w.f[s]; f.wage *= fac; f.hh.m *= fac; f.cash *= fac; f.inv *= fac; f.bv *= fac; }
  w.own.hh.m *= fac; w.st.cash *= fac; for (let g = 0; g < G; g++) pe[g] *= fac; w.p.set(pe); w.pl.set(pe); w.wbar = fac; w.pop = pop;
}
