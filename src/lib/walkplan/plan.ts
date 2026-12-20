// Plans walks in one planning area: today's loop, and every loop needed after it.
import { dist, pathLength, type LatLng } from "../geo.ts";
import { alongTrack, edgeLine, trackDistance, type Graph } from "./graph.ts";
import { FAR, loopLength, outing, shortfall, solveLoops, type Matrix, type Options } from "./solver.ts";

export const MILE = 1609.344;
const MERGE = 12; // m: one stop stands for street nodes this close together
const COVER = 15; // m: a planned route must pass this close to a node, leaving 10 m of CityStrides' 25 for GPS error
const USUAL = 11 * MILE; // later walks are planned up to this long (8-12 miles is the normal outing)
const STATION_SEEN = 75; // m
const ON_ROUTE = 60; // m: a landmark this close can be seen from the route

export type Place = { id: string; name: string; kind: "station" | "yard" | "landmark"; at: LatLng; why: string; source?: string; area?: number };
export type Cue = { m: number; text: string };
export type Loop = {
  miles: number; nodes: number; newMiles: number;
  line: LatLng[]; cues: Cue[];
  park: { at: LatLng; corner: string };
  places: (Place & { mile: number; off: number })[];
};
export type Plan = {
  area: string; loops: Loop[]; // loops[0] is today's
  before: number; after: number; total: number; // street nodes walked in this area
  milesLeft: number; milesLeftWithout: number; // future walking here after today's loop / if today's loop is skipped
  nearby: (Place & { off: number })[]; // unvisited places in the area that today's loop misses
  unreachable: number;
  stops: number[][]; // the same loops as graph nodes
};

type Heap = { d: Float64Array; n: Int32Array; size: number };
function push(h: Heap, d: number, n: number) {
  let i = h.size++;
  while (i) { const p = (i - 1) >> 1; if (h.d[p] <= d) break; h.d[i] = h.d[p]; h.n[i] = h.n[p]; i = p; }
  h.d[i] = d; h.n[i] = n;
}
function pop(h: Heap): [number, number] {
  const d = h.d[0], n = h.n[0], ld = h.d[--h.size], ln = h.n[h.size];
  let i = 0;
  for (;;) {
    let c = 2 * i + 1;
    if (c >= h.size) break;
    if (c + 1 < h.size && h.d[c + 1] < h.d[c]) c++;
    if (h.d[c] >= ld) break;
    h.d[i] = h.d[c]; h.n[i] = h.n[c]; i = c;
  }
  h.d[i] = ld; h.n[i] = ln;
  return [d, n];
}

/** Part of the graph near the area, in compact arrays for fast shortest paths. */
function clip(g: Graph, seeds: number[], reach: number) {
  const best = new Map<number, number>(seeds.map((s) => [s, 0]));
  const h: Heap = { d: new Float64Array(g.edges.length * 2 + seeds.length), n: new Int32Array(g.edges.length * 2 + seeds.length), size: 0 };
  for (const s of seeds) push(h, 0, s);
  while (h.size) {
    const [d, n] = pop(h);
    if (d > best.get(n)!) continue;
    for (const id of g.adj[n]) {
      const e = g.edges[id], to = e.a === n ? e.b : e.a, x = d + e.len;
      if (x <= reach && x < (best.get(to) ?? Infinity)) { best.set(to, x); push(h, x, to); }
    }
  }
  const nodes = [...best.keys()], local = new Map(nodes.map((n, i) => [n, i]));
  const start = new Int32Array(nodes.length + 1), to: number[] = [], w: number[] = [], eid: number[] = [];
  nodes.forEach((n, i) => {
    for (const id of g.adj[n]) {
      const e = g.edges[id], j = local.get(e.a === n ? e.b : e.a);
      if (j !== undefined) { to.push(j); w.push(e.len); eid.push(id); }
    }
    start[i + 1] = to.length;
  });
  const heap: Heap = { d: new Float64Array(to.length + 1), n: new Int32Array(to.length + 1), size: 0 };
  /** Shortest distances from a local node, with the edge used to reach each node. */
  const from = (s: number, until = -1) => {
    const d = new Float64Array(nodes.length).fill(Infinity), by = new Int32Array(nodes.length).fill(-1), pre = new Int32Array(nodes.length).fill(-1);
    d[s] = 0; heap.size = 0; push(heap, 0, s);
    while (heap.size) {
      const [x, n] = pop(heap);
      if (x > d[n]) continue;
      if (n === until) break;
      for (let k = start[n]; k < start[n + 1]; k++) if (x + w[k] < d[to[k]]) { d[to[k]] = x + w[k]; by[to[k]] = eid[k]; pre[to[k]] = n; push(heap, d[to[k]], to[k]); }
    }
    return { d, by, pre };
  };
  return { nodes, local, from };
}

/** A request that can't be planned, with a message for the person asking. */
export class PlanError extends Error {}

/** Stops that stand for the nodes: street ends and corners first, then (given `shortest`) only both ends of each stretch. */
function pickStops(g: Graph, todo: number[], always: number[], shortest?: (a: number, b: number) => number): number[] {
  const deg = (n: number) => g.adj[n].length;
  const order = [...todo].sort((a, b) => Number(deg(a) !== 1) - Number(deg(b) !== 1) || Number(deg(a) === 2) - Number(deg(b) === 2) || a - b);
  const cell = (p: LatLng) => [Math.floor((p[0] * 110574) / MERGE), Math.floor((p[1] * 93570) / MERGE)];
  const grid = new Map<string, number[]>(), kept: number[] = [];
  for (const n of [...always, ...order]) {
    const [x, y] = cell(g.pos[n]);
    let close = false;
    for (let i = -1; i <= 1 && !close; i++) for (let j = -1; j <= 1; j++)
      if ((grid.get(`${x + i},${y + j}`) ?? []).some((k) => dist(g.pos[k], g.pos[n]) <= MERGE)) { close = true; break; }
    if (close) continue;
    kept.push(n); const k = `${x},${y}`; (grid.get(k) ?? grid.set(k, []).get(k)!).push(n);
  }
  if (!shortest) return kept;
  const want = new Set(kept), must = new Set(always), drop = new Set<number>();
  // along a stretch without corners, the first and last stop imply the ones between
  const inner = (n: number) => want.has(n) && !must.has(n) && deg(n) === 2, seen = new Set<number>();
  for (const n of kept) {
    if (!inner(n) || seen.has(n)) continue;
    const run = [n], gone = new Map([[n, 0]]); seen.add(n);
    for (const dir of [0, 1]) {
      let at = n, e = g.adj[n][dir], far = 0;
      for (;;) {
        const to = g.edges[e].a === at ? g.edges[e].b : g.edges[e].a;
        if (seen.has(to) || deg(to) !== 2) break;
        far += g.edges[e].len;
        if (inner(to)) { seen.add(to); gone.set(to, dir ? far : -far); if (dir) run.push(to); else run.unshift(to); }
        e = g.adj[to][0] === e ? g.adj[to][1] : g.adj[to][0]; at = to;
      }
    }
    // ...unless there's a shorter way between the two (a horseshoe street); then keep the middle one too
    if (run.length < 3) continue;
    const a = run[0], b = run[run.length - 1], mid = run[run.length >> 1];
    const around = gone.get(b)! - gone.get(a)! > shortest(a, b) + 1;
    for (const x of run.slice(1, -1)) if (!around || x !== mid) drop.add(x);
  }
  return kept.filter((n) => !drop.has(n));
}

export type PlanInput = {
  graph: Graph; area: number; miles: number; done: Set<number>;
  places: Place[]; seen: Set<string>; // places already visited
  warm?: number[][]; // a good plan for the whole area made earlier (stops per loop), to start from
  seconds?: number;
  park?: LatLng; // where the car is; today's loop starts and ends there
};
const ON_FOOT_ONLY = new Set(["steps", "path", "footway", "track", "cycleway", "pedestrian", "bridleway", "corridor"]);

export function planWalks({ graph: g, area, miles, done, places, seen, warm, seconds = 24, park }: PlanInput): Plan | null {
  const all = g.area.flatMap((a, i) => (a === area ? [i] : [])), left = all.filter((n) => !done.has(n));
  const todo = left.filter((n) => g.adj[n].length); // the rest are behind gates: counted, never routed
  if (!todo.length) return null;
  const sub = clip(g, all, 1200);

  // the street corner nearest the car
  let car = -1;
  if (park) {
    let d = 300;
    for (const n of sub.nodes) { const x = dist(g.pos[n], park); if (x < d && g.adj[n].some((e) => !ON_FOOT_ONLY.has(kindOf(g, e)))) { d = x; car = n; } }
    if (car < 0) throw new PlanError(`That parking spot isn't near a street in or around ${g.areas[area].name}. Pick one closer.`);
  }

  // unvisited fire stations and city work yards in this area (not just near it) are stops like any other, so some loop always passes them
  const hereabouts = places.filter((p) => !seen.has(p.id)).map((p) => {
    let near = -1, d = Infinity;
    for (const n of sub.nodes) { const x = dist(g.pos[n], p.at); if (x < d && g.adj[n].length) { d = x; near = n; } }
    return { p, near, d };
  }).filter((x) => x.d < 250);
  const stationStops = [...new Set(hereabouts.filter((x) => x.p.kind !== "landmark" && (x.p.area ?? area) === area).map((x) => x.near))];

  const shortest = (a: number, b: number) => { const t = sub.local.get(b)!; return sub.from(sub.local.get(a)!, t).d[t]; };
  const open = new Set(todo), old = (warm ?? []).map((l) => l.filter((s) => open.has(s))).filter((l) => l.length);
  // stops the old plan no longer implies turn up as missed streets in solveAll, which adds them
  const stops = old.length ? [...new Set([...old.flat(), ...stationStops])] : pickStops(g, todo, stationStops, shortest), known = new Set(stops);
  let m: Matrix = { n: 0, d: new Uint16Array(0) };
  const extend = () => { // distances for stops added since last time
    const old = m, n = stops.length, d = new Uint16Array(n * n), loc = stops.map((s) => sub.local.get(s)!);
    for (let i = 0; i < old.n; i++) d.set(old.d.subarray(i * old.n, (i + 1) * old.n), i * n);
    for (let i = old.n; i < n; i++) {
      const far = sub.from(loc[i]).d;
      for (let j = 0; j < n; j++) d[i * n + j] = d[j * n + i] = Math.min(FAR, Math.round(far[loc[j]]));
    }
    m = { n, d };
  };
  extend();

  // stitch loops into street paths
  const walkPath = (l: number[]) => {
    const nodes: number[] = [stops[l[0]]], edges: number[] = [];
    l.forEach((s, i) => {
      const a = sub.local.get(stops[s])!, b = sub.local.get(stops[l[(i + 1) % l.length]])!;
      if (a === b) return;
      const r = sub.from(a, b), back: number[] = [];
      for (let x = b; x !== a; x = r.pre[x]) { if (x < 0) return; back.push(r.by[x]); }
      for (const e of back.reverse()) { edges.push(e); const last = nodes[nodes.length - 1]; nodes.push(g.edges[e].a === last ? g.edges[e].b : g.edges[e].a); }
    });
    return { nodes, edges };
  };
  const lineOf = (w: ReturnType<typeof walkPath>) => w.edges.reduce<LatLng[]>((line, e, i) => { for (const p of edgeLine(g, e, w.nodes[i]).slice(1)) line.push(p); return line; }, [g.pos[w.nodes[0]]]);
  const scan = alongTrack(g, todo, COVER);
  /** Solve, then add a stop wherever a street was dipped into from both ends but not walked through, and solve on. */
  const solveAll = (o: Omit<Options, "iters">, rounds: number) => {
    let loops = o.start ?? [];
    for (let i = 0; i < rounds; i++) {
      loops = solveLoops(m, { ...o, start: loops.length ? loops : undefined, iters: 1e9, ms: o.ms / rounds }).filter((l) => l.length);
      const got = new Set<number>(); loops.forEach((l) => scan(lineOf(walkPath(l)), (n) => got.add(n)));
      const more = pickStops(g, todo.filter((n) => !got.has(n)), []).filter((s) => !known.has(s));
      if (!more.length) continue;
      for (const s of more) { known.add(s); stops.push(s); }
      extend();
      if (i < rounds - 1) continue;
      // last round: slot them in where they cost least
      for (let s = m.n - more.length; s < m.n; s++) {
        let best = Infinity, li = 0, pi = 0;
        loops.forEach((l, i) => l.forEach((a, j) => { const b = l[(j + 1) % l.length], x = m.d[a * m.n + s] + m.d[s * m.n + b] - m.d[a * m.n + b] + (o.first && !i ? 100 : 0); if (x < best) { best = x; li = i; pi = j; } }));
        loops[li].splice(pi + 1, 0, s);
      }
    }
    return loops;
  };

  const today = Math.max(0.5 * MILE, miles * MILE), later = Math.max(today, USUAL);
  const ms = seconds * 1000;
  // 1. everything left, in normal-length walks
  const short = later - today >= 0.5 * MILE, index = new Map(stops.map((s, i) => [s, i]));
  const base = solveAll({ cap: later, ms: ms * (short ? 0.45 : 1), start: old.length ? old.map((l) => l.map((s) => index.get(s)!)) : undefined }, 4);
  const total = (ls: number[][]) => ls.reduce((s, l) => s + loopLength(m, l) + outing(loopLength(m, l)), 0);
  const without = total(base), withoutMiles = base.reduce((s, l) => s + loopLength(m, l), 0) / MILE;
  const stationSet = new Set(stationStops);
  const appeal = (l: number[]) => (l.length / loopLength(m, l)) * 100 + 0.15 * l.filter((s) => stationSet.has(stops[s])).length;

  let loops: number[][];
  if (process.env.PLAN_DEBUG) console.log({ nodes: todo.length, stops: stops.length, loops: base.length, miles: withoutMiles });
  if (car >= 0) {
    // 2a. today's walk has to pass the car: grow it from there, or bend a good short loop to reach it
    if (!known.has(car)) { known.add(car); stops.push(car); extend(); }
    const pin = stops.indexOf(car), D = (a: number, b: number) => m.d[a * m.n + b];
    const near = stops.map((_, i) => i).filter((i) => i !== pin && D(pin, i) < FAR).sort((a, b) => D(pin, a) - D(pin, b));
    if (!near.length || 2 * D(pin, near[0]) > today) throw new PlanError("Everything left to walk is too far from that parking spot for this much time. Pick a closer spot or a longer walk.");
    const slot = (l: number[], s: number) => { // cheapest place for s in l, and what it adds
      let best = Infinity, at = 0;
      l.forEach((a, j) => { const b = l[(j + 1) % l.length], x = D(a, s) + D(s, b) - D(a, b); if (x < best) { best = x; at = j + 1; } });
      return { best, at };
    };
    // go out to a street, then keep adding whatever is closest to the route until the time is used
    const pool = near.slice(0, 800), grow = (seed: number) => {
      const l = [pin, seed], left = new Set(pool); left.delete(seed);
      for (let len = 2 * D(pin, seed);;) {
        let best = Infinity, at = 0, s = -1;
        for (const x of left) { const q = slot(l, x); if (q.best < best) { best = q.best; at = q.at; s = x; } }
        if (s < 0 || len + best > today) return l;
        l.splice(at, 0, s); left.delete(s); len += best;
      }
    };
    // seeds spread out from each other, so different directions get a try
    const seeds: number[] = [];
    for (const s of pool) if (seeds.length < 10 && 2 * D(pin, s) < 0.8 * today && seeds.every((x) => D(x, s) > today / 10)) seeds.push(s);
    const grown = (seeds.length ? seeds : [near[0]]).map(grow);
    const bent = solveLoops(m, { cap: today, iters: 1e9, ms: ms * 0.12 }).map((l) => {
      const r = l.filter((s) => s !== pin); if (!r.length) return { r, add: Infinity };
      const { best, at } = slot(r, pin); r.splice(at, 0, pin);
      while (r.length > 1 && loopLength(m, r) > today) { // drop whatever saves the most
        let save = -1, k = -1;
        r.forEach((s, j) => { const a = r[(j - 1 + r.length) % r.length], b = r[(j + 1) % r.length], x = D(a, s) + D(s, b) - D(a, b); if (s !== pin && x > save) { save = x; k = j; } });
        r.splice(k, 1);
      }
      return { r, add: best };
    }).filter((x) => x.r.length > 1).sort((a, b) => a.add - b.add).slice(0, 3).map((x) => x.r);
    const starts = [...grown, ...bent].sort((a, b) => b.length - a.length).slice(0, 5);
    // aim for as many stops as the fullest of these reaches; a target in miles would reward wandering
    const first = { cap: today, min: 0, stops: starts[0].length };
    const tries = starts.map((l) => {
      const inL = new Set(l), start = [l, ...base.map((b) => b.filter((s) => !inL.has(s))).filter((b) => b.length)];
      const res = solveLoops(m, { cap: later, first, pin, start, iters: 1e9, ms: ms * 0.04 });
      return { res, score: total(res) + shortfall(first, 0, res[0].length) - 0.01 * without * Math.min(1, appeal(res[0]) / 2) };
    }).sort((a, b) => a.score - b.score);
    loops = solveAll({ cap: later, first, pin, start: tries[0].res, ms: ms * 0.25 }, 3);
  } else if (!short || base.length === 1 && loopLength(m, base[0]) <= today) {
    loops = [...base].sort((a, b) => appeal(b) - appeal(a));
    if (loops.length > 1) { // a nearly empty leftover loop is never today's recommendation
      const i = loops.findIndex((l) => loopLength(m, l) >= 0.75 * today);
      if (i > 0) loops.unshift(...loops.splice(i, 1));
    }
  } else {
    // 2. try several short loops as today's walk; keep the one that leaves the least walking for later
    const quick = solveLoops(m, { cap: today, iters: 1e9, ms: ms * 0.15 }).filter((l) => loopLength(m, l) >= 0.7 * today).sort((a, b) => appeal(b) - appeal(a));
    const tries = quick.slice(0, 5).map((l) => {
      const inL = new Set(l), start = [l, ...base.map((b) => b.filter((s) => !inL.has(s))).filter((b) => b.length)];
      const res = solveLoops(m, { cap: later, first: { cap: today, min: 0.9 * today }, start, iters: 1e9, ms: ms * 0.03 });
      // what matters most is total miles; nodes per mile today breaks near-ties (worth up to ~1%)
      return { res, score: total(res) - without - 0.01 * without * Math.min(1, appeal(res[0]) / 2) };
    });
    tries.sort((a, b) => a.score - b.score);
    const start = tries[0]?.res ?? [[], ...base];
    loops = solveAll({ cap: later, first: { cap: today, min: 0.9 * today }, start, ms: ms * 0.25 }, 3);
  }

  const walks = loops.map(walkPath), lines = walks.map(lineOf);
  const todoAll = g.area.flatMap((a, i) => (a >= 0 && !done.has(i) ? [i] : [])), scanAll = alongTrack(g, todoAll, COVER);
  const claimed = new Set<number>(); // a node counts for the first loop that reaches it
  const out = walks.map((w, i) => {
    const r = rotate(g, w, i ? -1 : car), line = lineOf(r), nodes = new Set<number>();
    scanAll(line, (n) => { if (!claimed.has(n)) nodes.add(n); });
    nodes.forEach((n) => claimed.add(n));
    const fresh = new Set<number>();
    r.edges.forEach((e) => { if (nodes.has(g.edges[e].a) || nodes.has(g.edges[e].b)) fresh.add(e); });
    const loop: Loop = {
      miles: pathLength(line) / MILE, nodes: nodes.size, newMiles: [...fresh].reduce((s, e) => s + g.edges[e].len, 0) / MILE,
      line, cues: directions(g, r), park: { at: g.pos[r.nodes[0]], corner: corner(g, r.nodes[0]) },
      places: hereabouts.map(({ p }) => ({ ...p, off: trackDistance(p.at, line), mile: mileAt(line, p.at) }))
        .filter((p) => p.off <= (p.kind === "landmark" ? ON_ROUTE : STATION_SEEN) || (p.kind !== "landmark" && r.nodes.includes(hereabouts.find((h) => h.p.id === p.id)!.near)))
        .sort((a, b) => a.mile - b.mile),
    };
    return { loop, nodes };
  });

  const todays = out[0].nodes, allTodo = new Set(left), inArea = [...todays].filter((n) => allTodo.has(n)).length;
  const on = new Set(out[0].loop.places.map((p) => p.id)), final = lines;
  return {
    area: g.areas[area].name, loops: out.map((o) => o.loop),
    before: all.length - left.length, after: all.length - left.length + inArea, total: all.length,
    milesLeft: out.slice(1).reduce((s, o) => s + o.loop.miles, 0),
    milesLeftWithout: withoutMiles,
    nearby: hereabouts.filter(({ p }) => !on.has(p.id)).map(({ p }) => ({ ...p, off: trackDistance(p.at, out[0].loop.line) })).filter((p) => p.off < 800).sort((a, b) => a.off - b.off).slice(0, 8),
    stops: loops.map((l) => l.map((s) => stops[s])),
    unreachable: left.filter((n) => !final.some((l) => l.length) || !claimed.has(n)).length,
  };
}

const nameOf = (g: Graph, e: number) => g.names[g.edges[e].name];
const kindOf = (g: Graph, e: number) => g.names[g.edges[e].kind];
const corner = (g: Graph, n: number) => [...new Set(g.adj[n].map((e) => nameOf(g, e)).filter(Boolean))].slice(0, 2).join(" & ");

/** Start the loop at the car, or else at a residential corner: easy to park, easy to find. */
function rotate(g: Graph, w: { nodes: number[]; edges: number[] }, car: number) {
  let best = Math.max(0, w.nodes.indexOf(car)), score = -1;
  if (car < 0) for (let i = 0; i < w.edges.length; i++) {
    const es = g.adj[w.nodes[i]], s = (es.every((e) => kindOf(g, e) === "residential") ? 2 : 0) + (new Set(es.map((e) => nameOf(g, e))).size > 1 ? 1 : 0);
    if (s > score) { score = s; best = i; }
  }
  return { nodes: [...w.nodes.slice(best, -1), ...w.nodes.slice(0, best + 1)], edges: [...w.edges.slice(best), ...w.edges.slice(0, best)] };
}

function mileAt(line: LatLng[], p: LatLng) {
  let best = Infinity, at = 0, run = 0;
  for (let i = 1; i < line.length; i++) {
    const d = trackDistance(p, [line[i - 1], line[i]]);
    if (d < best - 1) { best = d; at = run; }
    run += dist(line[i - 1], line[i]);
  }
  return at / MILE;
}

function directions(g: Graph, w: { nodes: number[]; edges: number[] }): Cue[] {
  const label = (e: number) => nameOf(g, e) || ({ steps: "the steps", path: "the path", footway: "the footpath", track: "the trail" }[kindOf(g, e)] ?? "the connector");
  const head = (a: LatLng, b: LatLng) => (Math.atan2((b[1] - a[1]) * Math.cos((a[0] * Math.PI) / 180), b[0] - a[0]) * 180) / Math.PI;
  const cues: Cue[] = [];
  let m = 0, last = "";
  w.edges.forEach((e, i) => {
    const name = label(e), line = edgeLine(g, e, w.nodes[i]);
    if (!i) cues.push({ m: 0, text: `Start on ${name}` });
    else if (w.edges[i - 1] === e && w.nodes[i + 1] === w.nodes[i - 1]) cues.push({ m: m / MILE, text: `Turn around on ${name}` });
    else if (name !== last) {
      const prev = edgeLine(g, w.edges[i - 1], w.nodes[i - 1]), t = ((head(line[0], line[1]) - head(prev[prev.length - 2], prev[prev.length - 1]) + 540) % 360) - 180;
      cues.push({ m: m / MILE, text: `${t < -35 ? "Left onto" : t > 35 ? "Right onto" : "Continue onto"} ${name}` });
    }
    last = name; m += g.edges[e].len;
  });
  return cues;
}
