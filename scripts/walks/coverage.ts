// Street coverage: which street edges each walk covered, per planning area.
import { dist, decodePolyline, encodePolyline, simplify, toXY, type LatLng } from "../../src/lib/geo.ts";

export type Streets = {
  areas: { name: string; total_m: number; rings: string[] }[];
  ways: [number, string][]; // [area index, encoded polyline]
};

export type Walk = {
  id: string;
  name: string;
  start_local: string;
  distance: number;
  moving_time: number;
  elevation_gain: number;
  points: LatLng[];
};

const RADIUS = 25; // m: a street sample within this distance of the track counts as walked
const STEP = 10; // m: spacing of samples along each street edge
const SHARE = 0.6; // share of an edge's samples that must be hit for the edge to count
const CELL = RADIUS;

/** Drop the first and last `m` metres of a track so start and end points (home) never publish. */
export function trimEnds(pts: LatLng[], m: number): LatLng[] {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
  const total = cum[cum.length - 1];
  if (total <= 2 * m) return [];
  return pts.filter((_, i) => cum[i] >= m && cum[i] <= total - m);
}

/** Insert points so no gap exceeds `step` metres (summary polylines are sparse on straight streets). */
function densify(pts: LatLng[], step: number): LatLng[] {
  const out: LatLng[] = [];
  for (let i = 0; i < pts.length; i++) {
    if (i) {
      const a = pts[i - 1], b = pts[i], n = Math.ceil(dist(a, b) / step);
      for (let k = 1; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    out.push(pts[i]);
  }
  return out;
}

const key = (x: number, y: number) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;

export function computeCoverage(streets: Streets, walks: Walk[]) {
  // Street edges and their samples, indexed in a grid.
  const wayPts = streets.ways.map(([, enc]) => decodePolyline(enc));
  const edges: { way: number; i: number; len: number; area: number; samples: number }[] = [];
  const sampleEdge: number[] = [];
  const sampleXY: [number, number][] = [];
  const grid = new Map<string, number[]>();
  wayPts.forEach((pts, w) => {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], len = dist(a, b);
      const n = Math.max(1, Math.round(len / STEP));
      const e = edges.push({ way: w, i, len, area: streets.ways[w][0], samples: n }) - 1;
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const xy = toXY([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        const s = sampleXY.push(xy) - 1;
        sampleEdge.push(e);
        const kk = key(xy[0], xy[1]);
        (grid.get(kk) ?? grid.set(kk, []).get(kk)!).push(s);
      }
    }
  });

  const firstWalk = new Int32Array(edges.length).fill(-1); // index of the first walk that covered the edge
  const perWalk = walks.map((walk, wi) => {
    const hit = new Set<number>();
    for (const p of densify(walk.points, 5)) {
      const [x, y] = toXY(p);
      const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          for (const s of grid.get(`${cx + dx},${cy + dy}`) ?? [])
            if (!hit.has(s) && Math.hypot(sampleXY[s][0] - x, sampleXY[s][1] - y) <= RADIUS) hit.add(s);
    }
    const count = new Map<number, number>();
    for (const s of hit) count.set(sampleEdge[s], (count.get(sampleEdge[s]) ?? 0) + 1);
    let streets_m = 0, new_m = 0;
    const areaM = new Map<number, number>();
    for (const [e, c] of count) {
      if (c / edges[e].samples < SHARE) continue;
      const { len, area } = edges[e];
      streets_m += len;
      areaM.set(area, (areaM.get(area) ?? 0) + len);
      if (firstWalk[e] < 0) { firstWalk[e] = wi; new_m += len; }
    }
    const areas = [...areaM].sort((a, b) => b[1] - a[1]).map(([a]) => streets.areas[a].name);
    return { streets_m, new_m, areas };
  });

  // Cumulative: walked metres per area, and the walked network as merged runs per way.
  const walkedByArea = new Array(streets.areas.length).fill(0);
  const walked: string[] = [];
  let run: LatLng[] = [], runWay = -1;
  const flush = () => { if (run.length > 1) walked.push(encodePolyline(simplify(run, 2))); run = []; };
  edges.forEach((e, idx) => {
    if (firstWalk[idx] < 0) return;
    walkedByArea[e.area] += e.len;
    const pts = wayPts[e.way];
    if (e.way !== runWay || run.length === 0 || run[run.length - 1] !== pts[e.i - 1]) { flush(); run = [pts[e.i - 1]]; }
    run.push(pts[e.i]);
    runWay = e.way;
  });
  flush();

  const total_m = streets.areas.reduce((s, a) => s + a.total_m, 0);
  const walked_m = walkedByArea.reduce((s, v) => s + v, 0);
  return {
    total_m,
    walked_m,
    areas: streets.areas.map((a, i) => ({ name: a.name, total_m: a.total_m, walked_m: Math.round(walkedByArea[i]), rings: a.rings })),
    walked,
    perWalk,
  };
}
