// Splits stops into closed walking loops with the least total distance, in two steps.
// 1. Route first, cut second (Beasley 1983; Prins 2004): one good tour of everything, then the best places to
//    cut it into loops, found exactly by dynamic programming.
// 2. Slack Induction by String Removals (Christiaens & Vanden Berghe, 2020): rip out short strings of
// neighbouring stops, greedily put them back, accept by simulated annealing. Adapted to loops without a
// depot: a walk can start anywhere on its loop, so a loop's length is just its closed tour.

export type Matrix = { n: number; d: Uint16Array }; // metres; FAR = not connected
export const FAR = 65535;

/** Small seeded generator, so the same question gives the same plan. */
export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const loopLength = (m: Matrix, loop: number[]) =>
  loop.reduce((s, a, i) => s + m.d[a * m.n + loop[(i + 1) % loop.length]], 0);

/** What one more outing costs beyond its distance, in metres: a trip by car, and more so for a token walk. */
export const outing = (len: number) => 1000 + 0.6 * Math.max(0, 6000 - len);

/** What it costs when today's walk does less than it could. */
export const shortfall = (f: NonNullable<Options["first"]>, len: number, stops: number) =>
  f.stops ? 100 * Math.max(0, f.stops - stops) : 4 * Math.max(0, f.min - len);

export type Options = {
  cap: number; // longest loop, metres
  first?: { cap: number; min: number; stops?: number }; // loop 0 gets its own limits (today's walk); aims for `stops` stops if given, else `min` metres
  iters: number;
  ms: number; // safety stop
  seed?: number;
  start?: number[][]; // loops to improve; stops not listed are inserted
  stops?: number[]; // subset to cover (default: all)
  pin?: number; // a stop that never leaves loop 0 (where the car is); needs `first`, and `start` with it in loop 0
};

/** Nearest stops of each active stop, closest first. */
function neighbours(m: Matrix, active: number[], k: number): Int32Array[] {
  const { n, d } = m, near: Int32Array[] = new Array(n), K = Math.min(k, active.length - 1);
  const key = new Float64Array(active.length);
  for (const s of active) { // distance and stop packed in one number, so the sort is a plain numeric one
    active.forEach((t, i) => { key[i] = t === s ? Infinity : d[s * n + t] * 65536 + t; });
    const sorted = key.slice().sort();
    near[s] = Int32Array.from({ length: K }, (_, i) => sorted[i] % 65536).filter((t) => d[s * n + t] < FAR);
  }
  return near;
}

/** One closed tour of all stops: nearest neighbour, then 2-opt and or-opt with small random kicks. */
function grandTour(m: Matrix, active: number[], near: Int32Array[], ms: number, rand: () => number): number[] {
  const { n, d } = m, N = active.length, D = (a: number, b: number) => d[a * n + b];
  const left = new Set(active); let at = active[0]; const t = [at]; left.delete(at);
  while (left.size) {
    let nx = -1; for (const v of near[at]) if (left.has(v)) { nx = v; break; }
    if (nx < 0) { let b = Infinity; for (const v of left) if (D(at, v) < b) { b = D(at, v); nx = v; } }
    if (nx < 0) nx = left.values().next().value!;
    t.push(nx); left.delete(nx); at = nx;
  }
  if (N < 5) return t;
  const pos = new Int32Array(n); t.forEach((s, i) => { pos[s] = i; });
  const flip = (i: number, j: number) => { // reverse t[i..j] (cyclic), the shorter way round
    let k = (j - i + N) % N + 1;
    if (2 * k > N) { [i, j] = [(j + 1) % N, (i - 1 + N) % N]; k = N - k; }
    for (k >>= 1; k > 0; k--) { const a = t[i], b = t[j]; t[i] = b; pos[b] = i; t[j] = a; pos[a] = j; i = (i + 1) % N; j = (j - 1 + N) % N; }
  };
  const log: [number, number][] = [], move = (i: number, j: number) => { flip(i, j); log.push([i, j]); };
  const improve = (todo: number[]) => {
    let gain = 0;
    while (todo.length) {
      const a = todo.pop()!;
      search: for (const dir of [1, -1]) {
        const b = t[(pos[a] + dir + N) % N], ab = D(a, b);
        for (const c of near[a]) {
          const ac = D(a, c);
          if (ac >= ab) break;
          const e = t[(pos[c] + dir + N) % N], g = ab + D(c, e) - ac - D(b, e);
          if (g > 0 && c !== b && e !== a) { // 2-opt
            if (dir > 0) move(pos[b], pos[c]); else move(pos[c], pos[b]);
            gain += g; todo.push(a, b, c, e); break search;
          }
          // or-opt: move a run of 1-3 stops starting at a (away from b) next to c
          for (let L = 1, tail = a; L <= 3 && N > 8; L++) {
            if (L > 1) tail = t[(pos[tail] - dir + N) % N];
            if (tail === c || tail === b) break;
            const out = t[(pos[tail] - dir + N) % N];
            if (out === b) break;
            for (const f of [t[(pos[c] + 1) % N], t[(pos[c] - 1 + N) % N]]) {
              const off = (x: number) => ((pos[a] - pos[x]) * dir + N) % N; // place behind a, 0..L-1 = inside the run
              if (off(c) < L || off(f) < L) continue;
              const h = ab + D(tail, out) + D(c, f) - ac - D(tail, f) - D(b, out);
              if (h <= 0) continue;
              // a move of a run is up to three reversals; rebuild that stretch directly
              const run: number[] = []; for (let x = a, i = 0; i < L; i++) { run.push(x); x = t[(pos[x] - dir + N) % N]; }
              const inRun = new Set(run), rest = t.filter((x) => !inRun.has(x)), pc = rest.indexOf(c), after = rest[(pc + 1) % rest.length] === f;
              rest.splice(after ? pc + 1 : pc, 0, ...(after ? run : run.reverse()));
              for (let i = 0; i < N; i++) { t[i] = rest[i]; pos[rest[i]] = i; }
              log.length = 0; log.push([-1, -1]);
              gain += h; todo.push(a, tail, b, out, c, f); break search;
            }
          }
        }
      }
    }
    return gain;
  };
  improve([...active]);
  for (const t0 = Date.now(); Date.now() - t0 < ms;) {
    // kick: swap two neighbouring short stretches, repair locally, undo if it didn't help
    const i = Math.floor(rand() * N), l1 = 1 + Math.floor(rand() * 40), l2 = 1 + Math.floor(rand() * 40);
    if (l1 + l2 + 2 > N) continue;
    const save = t.slice(), p = (k: number) => t[(i + k) % N], A = p(0), B = p(1), C = p(l1), E = p(l1 + 1), F = p(l1 + l2), G = p(l1 + l2 + 1);
    const cost = D(A, E) + D(F, B) + D(C, G) - D(A, B) - D(C, E) - D(F, G);
    const a1 = Array.from({ length: l1 }, (_, k) => p(k + 1)), a2 = Array.from({ length: l2 }, (_, k) => p(l1 + 1 + k));
    [...a2, ...a1].forEach((s, k) => { const q = (i + 1 + k) % N; t[q] = s; pos[s] = q; });
    if (improve([A, B, C, E, F, G]) - cost < 0) for (let k = 0; k < N; k++) { t[k] = save[k]; pos[save[k]] = k; }
  }
  return t;
}

/** Best way to cut a tour into loops no longer than `cap`, keeping its order. */
function cut(m: Matrix, tour: number[], cap: number): number[][] {
  const { n, d } = m, N = tour.length;
  let best = Infinity, res: number[][] = [];
  const offsets = Math.min(N, 120);
  for (let o = 0; o < offsets; o += 8) {
    const t = [...tour.slice(o), ...tour.slice(0, o)], c = new Float64Array(N + 1).fill(Infinity), from = new Int32Array(N + 1);
    c[0] = 0;
    for (let i = 0; i < N; i++) {
      let run = 0;
      for (let j = i; j < N; j++) {
        if (j > i) run += d[t[j - 1] * n + t[j]];
        if (run > cap) break;
        const len = run + d[t[j] * n + t[i]];
        if (len > cap) continue;
        const x = c[i] + len + outing(len);
        if (x < c[j + 1]) { c[j + 1] = x; from[j + 1] = i; }
      }
    }
    if (c[N] < best) { best = c[N]; res = []; for (let j = N; j > 0; j = from[j]) res.push(t.slice(from[j], j)); }
  }
  return res;
}

export function solveLoops(m: Matrix, o: Options): number[][] {
  const { n, d } = m, rand = rng(o.seed ?? 1), fresh = outing(0);
  const active = o.stops ?? Array.from({ length: n }, (_, i) => i);
  if (!active.length) return [];
  const isActive = new Uint8Array(n); for (const s of active) isActive[s] = 1;

  // nearest stops of each stop
  const near = neighbours(m, active, 24), began = Date.now();
  const start = o.start ?? cut(m, grandTour(m, active, near, o.ms * 0.35, rand), o.cap);

  const R = active.length + 1; // loop 0 is reserved when o.first is set
  let next = new Int32Array(n).fill(-1), prev = new Int32Array(n).fill(-1), loop = new Int32Array(n).fill(-1);
  let len = new Float64Array(R), cnt = new Int32Array(R);
  const capOf = (r: number) => (r === 0 && o.first ? o.first.cap : o.cap);
  const firstOpen = o.first ? 1 : 0;

  const put = (s: number, after: number, r: number) => {
    if (after < 0) { next[s] = prev[s] = s; len[r] = 0; }
    else {
      const b = next[after];
      len[r] += d[after * n + s] + d[s * n + b] - d[after * n + b];
      next[after] = s; prev[s] = after; next[s] = b; prev[b] = s;
    }
    loop[s] = r; cnt[r]++;
  };
  const take = (s: number) => {
    const r = loop[s], a = prev[s], b = next[s];
    if (cnt[r] === 1) len[r] = 0;
    else { len[r] += d[a * n + b] - d[a * n + s] - d[s * n + b]; next[a] = b; prev[b] = a; }
    cnt[r]--; loop[s] = -1; next[s] = prev[s] = -1;
  };
  const insert = (s: number, blink: number) => {
    let best = Infinity, at = -1;
    for (const v of near[s]) {
      const r = loop[v];
      if (r < 0) continue;
      const dv = d[v * n + s];
      for (let side = 0; side < 2; side++) {
        const a = side ? prev[v] : v, b = side ? v : next[v];
        const x = dv + d[(side ? a : b) * n + s] - d[a * n + b];
        if (x < best && len[r] + x <= capOf(r) && rand() >= blink) { best = x; at = a; }
      }
    }
    if (o.first && !cnt[0]) { put(s, -1, 0); return; } // today's loop is free to open
    if (at >= 0 && best <= fresh) { put(s, at, loop[at]); return; }
    let r = firstOpen; while (cnt[r]) r++;
    put(s, -1, r);
  };
  const cost = () => {
    let c = 0;
    for (let r = 0; r < R; r++) if (cnt[r]) c += len[r] + (r === 0 && o.first ? 1000 : outing(len[r]));
    if (o.first) c += shortfall(o.first, len[0], cnt[0]);
    return c;
  };

  start.forEach((l, r) => { let a = -1; for (const s of l) if (isActive[s]) { put(s, a, r); a = s; } });
  const loose = active.filter((s) => loop[s] < 0);
  for (let i = loose.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [loose[i], loose[j]] = [loose[j], loose[i]]; }
  for (const s of loose) insert(s, 0);

  let cur = cost(), best = cur;
  const save = () => ({ next: next.slice(), prev: prev.slice(), loop: loop.slice(), len: len.slice(), cnt: cnt.slice() });
  const keep = save(); const top = save();
  const copy = (to: ReturnType<typeof save>) => { to.next.set(next); to.prev.set(prev); to.loop.set(loop); to.len.set(len); to.cnt.set(cnt); };
  const T0 = 60, T1 = 1, t0 = began;
  let frac = 0;
  for (let it = 0; it < o.iters; it++) {
    if ((it & 255) === 0) { frac = Math.max(it / o.iters, (Date.now() - t0) / o.ms); if (frac >= 1) break; }
    const T = T0 * Math.pow(T1 / T0, frac);
    // ruin: short strings from loops around a random stop
    const seed = active[Math.floor(rand() * active.length)], out: number[] = [], hit = new Set<number>();
    const strings = 1 + Math.floor(rand() * 4);
    for (let i = -1; i < near[seed].length && hit.size < strings; i++) {
      let s = i < 0 ? seed : near[seed][i];
      const r = loop[s];
      if (r < 0 || hit.has(r)) continue;
      hit.add(r);
      const k = Math.min(cnt[r], 1 + Math.floor(rand() * 12));
      for (let back = Math.floor(rand() * k); back > 0; back--) s = prev[s];
      for (let j = 0; j < k; j++) { const nx = next[s]; if (s !== o.pin) { take(s); out.push(s); } s = nx; }
    }
    // recreate, hardest-to-place first or at random
    if (rand() < 0.4) out.sort((a, b) => d[b * n + (near[b][0] ?? b)] - d[a * n + (near[a][0] ?? a)]);
    else for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    for (const s of out) insert(s, 0.01);
    const c = cost();
    if (c < cur - T * Math.log(rand() || 1e-9)) {
      cur = c; copy(keep);
      if (c < best - 1e-6) { best = c; copy(top); }
    } else { next.set(keep.next); prev.set(keep.prev); loop.set(keep.loop); len.set(keep.len); cnt.set(keep.cnt); }
  }
  ({ next, prev, loop, len, cnt } = top);
  const res: number[][] = Array.from({ length: R }, () => []);
  const seen = new Uint8Array(n);
  for (const s of active) if (!seen[s]) for (let x = s; !seen[x]; x = next[x]) { seen[x] = 1; res[loop[x]].push(x); }
  return o.first ? [res[0], ...res.slice(1).filter((l) => l.length)] : res.filter((l) => l.length);
}
