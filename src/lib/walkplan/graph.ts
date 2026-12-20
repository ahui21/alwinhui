// The citywide walking graph and which of its street nodes have been walked.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { decodePolyline, dist, toXY, type LatLng } from "../geo.ts";

export const RADIUS = 25; // m: CityStrides counts a node when the track passes about this close

export type Graph = {
  built: string;
  areas: { name: string; rings: string[] }[];
  pos: LatLng[];
  area: number[]; // planning area of each street node, -1 for nodes that only connect
  names: string[];
  edges: { a: number; b: number; len: number; name: number; kind: number; via: string }[];
  adj: number[][]; // edge ids at each node
  closed?: [area: number, street: string, nodes: number, lat: number, lng: number][]; // streets no public way leads to
};

let cached: Graph | undefined;
export function loadGraph(path = join(process.cwd(), "data/graph.json.gz")): Graph {
  if (cached) return cached;
  const j = JSON.parse(gunzipSync(readFileSync(path)).toString());
  const pos = decodePolyline(j.nodes), adj: number[][] = pos.map(() => []);
  const edges = (j.edges as [number, number, number, number, number, string?][]).map(([a, b, len, name, kind, via], i) => {
    adj[a].push(i); adj[b].push(i);
    return { a, b, len, name, kind, via: via ?? "" };
  });
  return (cached = { built: j.built, areas: j.areas, pos, area: j.area, names: j.names, edges, adj, closed: j.closed });
}

/** Shape of an edge walked from `from`, end points included. */
export function edgeLine(g: Graph, id: number, from: number): LatLng[] {
  const e = g.edges[id], mid = e.via ? decodePolyline(e.via) : [];
  return e.a === from ? [g.pos[e.a], ...mid, g.pos[e.b]] : [g.pos[e.b], ...mid.reverse(), g.pos[e.a]];
}

/** Calls `hit(node, index of the track point)` for every listed node within `radius` of the track. */
export function alongTrack(g: Graph, nodes: Iterable<number>, radius: number) {
  const cell = (x: number, y: number) => Math.floor(x / radius) * 1e6 + Math.floor(y / radius), grid = new Map<number, number[]>();
  const xy = new Map<number, [number, number]>();
  for (const n of nodes) {
    const p = toXY(g.pos[n]), k = cell(...p);
    xy.set(n, p); (grid.get(k) ?? grid.set(k, []).get(k)!).push(n);
  }
  return (track: LatLng[], hit: (node: number, at: number) => void) => {
    for (let i = 0; i < track.length; i++) {
      const b = toXY(track[i]), a = i ? toXY(track[i - 1]) : b;
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5));
      for (let s = i ? 1 : steps; s <= steps; s++) {
        const x = a[0] + ((b[0] - a[0]) * s) / steps, y = a[1] + ((b[1] - a[1]) * s) / steps;
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++)
          for (const n of grid.get(cell(x + dx * radius, y + dy * radius)) ?? []) {
            const p = xy.get(n)!;
            if (Math.hypot(p[0] - x, p[1] - y) <= radius) hit(n, i);
          }
      }
    }
  };
}

export function streetNodes(g: Graph): number[] {
  return g.area.flatMap((a, i) => (a >= 0 ? [i] : []));
}

/** Node -> index of the first track that reached it. */
export function walkedNodes(g: Graph, tracks: LatLng[][]): Map<number, number> {
  const done = new Map<number, number>(), scan = alongTrack(g, streetNodes(g), RADIUS);
  tracks.forEach((t, i) => scan(t, (n) => { if (!done.has(n)) done.set(n, i); }));
  return done;
}

/** Distance from a point to a track, in metres. */
export function trackDistance(p: LatLng, track: LatLng[]): number {
  let best = Infinity;
  const [px, py] = toXY(p);
  for (let i = 1; i < track.length; i++) {
    const [ax, ay] = toXY(track[i - 1]), [bx, by] = toXY(track[i]);
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(px - ax - t * dx, py - ay - t * dy));
  }
  return track.length === 1 ? dist(p, track[0]) : best;
}
