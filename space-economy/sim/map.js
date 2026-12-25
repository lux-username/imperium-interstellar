// The map: worlds rolled with the book's dice (size, atmosphere, water), and what each planet can yield.
import { LS_NEED, WORLD, RICH } from "./data.js";

const SYL_A = ["a", "e", "i", "o", "u", "ae", "ia", "ou", "y"], SYL_C = ["b", "c", "d", "f", "g", "h", "k", "l", "m", "n", "p", "r", "s", "t", "v", "z", "th", "sh", "dr", "kr", "st", "nd", "ll", "rn", "x"];
function name(r) {
  let s = ""; const n = 2 + r.int(2);
  for (let i = 0; i < n; i++) s += (i || r() < 0.7 ? r.pick(SYL_C) : "") + r.pick(SYL_A);
  if (r() < 0.5) s += r.pick(["n", "s", "r", "l", "x", "th", "m"]);
  return s[0].toUpperCase() + s.slice(1);
}
// offset hex columns: distance in parsecs
export function dist(a, b) {
  const ax = a.x, az = a.y - ((a.x - (a.x & 1)) >> 1), bx = b.x, bz = b.y - ((b.x - (b.x & 1)) >> 1);
  const dx = ax - bx, dz = az - bz;
  return Math.max(Math.abs(dx), Math.abs(dz), Math.abs(dx + dz));
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function climate(atm) { return atm === 5 || atm === 6 || atm === 8 ? 0 : atm === 4 || atm === 7 || atm === 9 || atm === 2 || atm === 3 ? 1 : 2; }

// What the planet can yield per year at most (tons). Farmland and water come from size and surface only.
export function yields(w, r) {
  const k = (w.size / 8) ** 2, cl = climate(w.atm), h = w.hyd;
  const fert = (1 - h / 10) * Math.min(1, h / 5) / 0.3;                 // dry land that is watered; 1 for a size 8, water 7 world
  const bio = cl === 0 ? 1 : cl === 1 ? 0.25 : 0;
  const nat = {
    land: 5e9 * k * fert * bio,                                          // feeds 10 billion on a size 8, water 7 garden, before WORLD shrinks it
    water: 4e12 * k * (h + (w.size > 0 ? 0.02 : 0.005)) / 7,
    ore: w.size > 0 ? 5e11 * k * r.logu(0.2, 3) : 4e9 * r.logu(0.2, 3),
    // rare metals, radioactives and crystals lie in a few places only, and richly there: about one world in eight or ten has each
    rare: r() < RICH.rare ? r.logu(1e7, 1e8) : 0,
    rad: r() < RICH.rad ? r.logu(1e5, 2e6) : 0,
    cry: r() < RICH.cry ? r.logu(3e5, 1e7) : 0,
    pet: 2e10 * k * fert * bio * r.logu(0.3, 2) + (w.atm >= 10 ? r.logu(2e8, 3e9) : 0) + (r() < 0.25 ? r.logu(1e7, 1e9) : 0),
    spice: bio > 0 && r() < RICH.spice ? r.logu(1e7, 1e8) * bio : 0,   // and the plants worth shipping grow on few living worlds
  };
  nat.fibre = nat.land * 0.6;
  for (const k in nat) nat[k] *= WORLD;   // (the figures above are for worlds of the size the rules were first written for)
  return nat;
}

export function makeMap(opts, r) {
  const cols = opts.cols || 16, rows = opts.rows || 20, density = opts.density || 0.25, worlds = [], used = new Set();
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    if (r() >= density) continue;
    const size = clamp(r.d2() - 2, 0, 10);
    const atm = size === 0 ? 0 : clamp(r.d2() - 7 + size, 0, 12);
    let hyd = size <= 1 ? 0 : clamp(r.d2() - 7 + atm - (atm <= 1 || atm >= 10 ? 4 : 0), 0, 10);
    let nm; do nm = name(r); while (used.has(nm)); used.add(nm);
    const w = { i: worlds.length, x, y, name: nm, size, atm, hyd, gas: r.d2() <= 9 };
    w.nat = yields(w, r); w.cl = climate(atm); w.lsNeed = LS_NEED[w.cl];
    worlds.push(w);
  }
  const n = worlds.length, D = new Uint8Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) D[i * n + j] = Math.min(255, dist(worlds[i], worlds[j]));
  return { cols, rows, worlds, n, D };
}
