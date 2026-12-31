// Wave function collapse: lays out the streets of east Manchester.
// Every cell starts as "could be any tile". The least certain cell is settled, its
// neighbours lose the options that no longer fit, and that repeats until all are settled.
// Two rules decide what fits: a road must continue into the next cell, and works yards
// never back directly on to a park.

// road bits: 1 north (-z), 2 east (+x), 4 south (+z), 8 west (-x)
const WEIGHT = [2.2, .25, .25, 1.2, .25, 9, 1.2, 1.5, .25, 1.2, 9, 1.5, 1.2, 1.5, 1.5, 1];
export const TILES = [];
for (let m = 0; m < 16; m++) TILES.push({ road: m, kind: 'homes', w: WEIGHT[m] });
for (const m of [0, 3, 5, 6, 9, 10, 12]) TILES.push({ road: m, kind: 'works', w: m ? 0.55 : 0.5 });
TILES.push({ road: 0, kind: 'park', w: 1.5 });
for (const m of [0, 5, 10]) TILES.push({ road: m, kind: 'flats', w: 0.35 });

const DIRS = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]]; // dx, dz, my bit, their bit
const ALL = 2 ** TILES.length - 1;
const FITS = TILES.map((a) => DIRS.map(([, , mine, theirs]) => TILES.reduce((s, b, i) =>
  (!!(a.road & mine) === !!(b.road & theirs) && !(a.kind === 'works' && b.kind === 'park') && !(a.kind === 'park' && b.kind === 'works') ? s | (1 << i) : s), 0)));

export function seeded(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// open(i, j) says which cells belong to the town. Returns a tile index per cell, -1 elsewhere.
export function collapse(N, open, rnd) {
  const wave = new Int32Array(N * N), out = new Int16Array(N * N).fill(-1), left = new Int8Array(N * N), buckets = [];
  const count = (v) => { let c = 0; while (v) { v &= v - 1; c++; } return c; };
  const push = (c) => (buckets[left[c]] ||= []).push(c);
  for (let c = 0; c < N * N; c++) { wave[c] = open(c % N, (c / N) | 0) ? ALL : 0; left[c] = count(wave[c]); if (wave[c]) push(c); }
  const spread = (from) => {
    const stack = [from];
    while (stack.length) {
      const c = stack.pop(), x = c % N, z = (c / N) | 0;
      for (let d = 0; d < 4; d++) {
        const nx = x + DIRS[d][0], nz = z + DIRS[d][1]; if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
        const n = nz * N + nx; if (!wave[n] || out[n] >= 0) continue;
        let ok = 0; for (let v = wave[c]; v; v &= v - 1) ok |= FITS[31 - Math.clz32(v & -v)][d];
        const next = wave[n] & ok; if (next === wave[n] || !next) continue;
        wave[n] = next; left[n] = count(next); push(n); stack.push(n);
      }
    }
  };
  const pick = () => { // a cell with the fewest options left; stale entries are skipped
    for (let k = 1; k < buckets.length; k++) { const b = buckets[k]; while (b?.length) { const i = (rnd() * b.length) | 0, c = b[i]; b[i] = b[b.length - 1]; b.pop(); if (out[c] < 0 && left[c] === k) return c; } }
    return -1;
  };
  for (let c = pick(); c >= 0; c = pick()) {
    let sum = 0; for (let v = wave[c]; v; v &= v - 1) sum += TILES[31 - Math.clz32(v & -v)].w;
    let r = rnd() * sum, t = 0;
    for (let v = wave[c]; v; v &= v - 1) { t = 31 - Math.clz32(v & -v); r -= TILES[t].w; if (r <= 0) break; }
    out[c] = t; wave[c] = 1 << t; left[c] = 1; spread(c);
  }
  return out;
}
