export function rng(seed) {
  let a = (seed >>> 0) || 1;
  const f = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.d6 = () => 1 + Math.floor(f() * 6);
  f.d2 = () => f.d6() + f.d6();
  f.int = n => Math.floor(f() * n);
  f.pick = a => a[Math.floor(f() * a.length)];
  f.logu = (lo, hi) => Math.exp(Math.log(lo) + f() * (Math.log(hi) - Math.log(lo)));
  f.state = () => a; f.set = s => { a = s; };
  return f;
}
