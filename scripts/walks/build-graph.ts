// Build (yearly, or when OSM changes) of the walking graph behind /walks/admin.
// Usage: node scripts/walks/build-graph.ts <osm.json> <cpa.geojson> <schools.json>
//   osm.json:     Overpass `way["highway"]` in the San Diego bbox with its nodes (query in README)
//   schools.json: Overpass `way["amenity"="school"]` with `out geom`; paths on school grounds are dropped
// Writes data/graph.json.gz, read by src/lib/walkplan/graph.ts.
//
// "Street nodes" approximate what CityStrides counts: nodes of named public streets inside the city.
// CityStrides publishes no list and disallows automated access, so this was matched by eye to one of its maps:
// service roads, paths, freeways and roads tagged expressway=yes (e.g. Genesee Ave) don't count.
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { dist, encodePolyline, inRing, simplify, type LatLng } from "../../src/lib/geo.ts";
import { areaOf, readAreas } from "./areas.ts";

const [osmPath, cpaPath, schoolsPath] = process.argv.slice(2);
type Way = { type: "way"; id: number; nodes: number[]; tags: Record<string, string> };
type Node = { type: "node"; id: number; lat: number; lon: number };
const els: (Way | Node)[] = JSON.parse(readFileSync(osmPath, "utf8")).elements;
const areas = readAreas(cpaPath);
const schools: LatLng[][] = JSON.parse(readFileSync(schoolsPath, "utf8")).elements
  .filter((e: { geometry?: unknown }) => e.geometry)
  .map((e: { geometry: { lat: number; lon: number }[] }) => e.geometry.map((g) => [g.lat, g.lon] as LatLng));
const schoolBox = schools.map((r) => [Math.min(...r.map((p) => p[0])), Math.max(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[1]))]);
const onSchool = (p: LatLng) => schools.some((r, i) => {
  const b = schoolBox[i];
  return p[0] >= b[0] && p[0] <= b[1] && p[1] >= b[2] && p[1] <= b[3] && inRing(p, r);
});

const STREET = new Set(["residential", "tertiary", "secondary", "primary", "unclassified", "living_street"]);
const LINK = new Set(["footway", "path", "steps", "pedestrian", "track", "tertiary_link", "secondary_link", "primary_link"]);
const CLOSED = /^(private|no|permit|military)$/;

const pos = new Map<number, LatLng>();
for (const e of els) if (e.type === "node") pos.set(e.id, [e.lat, e.lon]);

type Edge = { to: number; len: number; name: string; kind: string; via: LatLng[] }; // via: shape points from this node to `to`
const adj = new Map<number, Edge[]>();
const add = (a: number, b: number, e: Omit<Edge, "to">) => {
  (adj.get(a) ?? adj.set(a, []).get(a)!).push({ ...e, to: b });
  (adj.get(b) ?? adj.set(b, []).get(b)!).push({ ...e, to: a, via: [...e.via].reverse() });
};
const want = new Map<number, number>(); // street node -> area index
for (const w of els) {
  if (w.type !== "way") continue;
  const t = w.tags, h = t.highway, street = STREET.has(h);
  if (!street && !LINK.has(h)) continue;
  if (CLOSED.test(t.access ?? "") || CLOSED.test(t.foot ?? "")) continue;
  if (/^(sidewalk|crossing|traffic_island)$/.test(t.footway ?? "")) continue; // the street itself carries the route
  const express = t.expressway === "yes";
  if (express && t.sidewalk === "no") continue;
  const ns = w.nodes.filter((n) => pos.has(n));
  for (let i = 1; i < ns.length; i++) {
    const a = pos.get(ns[i - 1])!, b = pos.get(ns[i])!;
    if (!street && onSchool([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) continue;
    if (ns[i] !== ns[i - 1]) add(ns[i - 1], ns[i], { len: dist(a, b), name: t.name ?? "", kind: h, via: [] });
  }
  if (street && t.name && !express)
    for (const n of ns) if (!want.has(n)) { const ar = areaOf(areas, pos.get(n)!); if (ar >= 0) want.set(n, ar); }
}

// Streets cut off from the walking network (gated pockets) can't be routed; leave them out and report them.
const comp = new Map<number, number>(), size: number[] = [];
for (const s of adj.keys()) {
  if (comp.has(s)) continue;
  const id = size.length; let k = 0; const st = [s]; comp.set(s, id);
  while (st.length) { const n = st.pop()!; k++; for (const e of adj.get(n)!) if (!comp.has(e.to)) { comp.set(e.to, id); st.push(e.to); } }
  size.push(k);
}
const main = size.indexOf(Math.max(...size));
let cut = 0;
for (const n of [...want.keys()]) if (comp.get(n) !== main && size[comp.get(n) ?? 0] < 30) { want.delete(n); cut++; }

// Keep only what can matter: prune dead ends without street nodes, then merge pass-through nodes into edge shapes.
const drop = (n: number) => { for (const e of adj.get(n)!) adj.set(e.to, adj.get(e.to)!.filter((x) => x.to !== n)); adj.delete(n); };
const near = new Set([...want.keys()].flatMap((n) => {
  const [x, y] = [Math.floor(pos.get(n)![0] * 100), Math.floor(pos.get(n)![1] * 100)];
  return [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => `${x + i},${y + j}`)); // ~1 km cells
}));
for (const n of [...adj.keys()]) { const p = pos.get(n)!; if (!near.has(`${Math.floor(p[0] * 100)},${Math.floor(p[1] * 100)}`)) drop(n); }
const queue = [...adj.keys()];
while (queue.length) {
  const n = queue.pop()!, es = adj.get(n);
  if (!es || want.has(n) || es.length > 1) continue;
  const next = es[0]?.to; drop(n); if (next !== undefined) queue.push(next);
}
for (const n of [...adj.keys()]) {
  if (want.has(n)) continue;
  const es = adj.get(n)!;
  if (es.length !== 2 || es[0].to === es[1].to || es[0].to === n || es[0].name !== es[1].name || es[0].kind !== es[1].kind) continue;
  const [a, b] = es;
  adj.set(a.to, adj.get(a.to)!.filter((x) => x.to !== n)); adj.set(b.to, adj.get(b.to)!.filter((x) => x.to !== n)); adj.delete(n);
  add(a.to, b.to, { len: a.len + b.len, name: a.name, kind: a.kind, via: [...[...a.via].reverse(), pos.get(n)!, ...b.via] });
}

const ids = [...adj.keys()].sort((a, b) => (want.get(a) ?? 99) - (want.get(b) ?? 99) || a - b), index = new Map(ids.map((n, i) => [n, i]));
const names: string[] = [], nameIdx = new Map<string, number>();
const ni = (s: string) => nameIdx.get(s) ?? (nameIdx.set(s, names.length), names.push(s) - 1);
const edges: (number | string)[][] = [];
for (const n of ids) for (const e of adj.get(n)!) {
  const a = index.get(n)!, b = index.get(e.to)!;
  if (a < b) edges.push([a, b, Math.round(e.len * 10) / 10, ni(e.name), ni(e.kind), ...(e.via.length ? [encodePolyline(e.via)] : [])]);
}
const out = {
  source: "OpenStreetMap contributors (ODbL); City of San Diego community planning areas",
  built: new Date().toISOString().slice(0, 10),
  areas: areas.map((a) => ({ name: a.name, rings: a.polys.map(([o]) => encodePolyline(simplify(o, 15))) })),
  names,
  nodes: encodePolyline(ids.map((n) => pos.get(n)!)),
  area: ids.map((n) => want.get(n) ?? -1),
  edges,
};
const buf = gzipSync(JSON.stringify(out), { level: 9 });
writeFileSync("data/graph.json.gz", buf);
console.log(`${want.size} street nodes (${cut} more are cut off from the network), ${ids.length} graph nodes, ${edges.length} edges, ${(buf.length / 1e6).toFixed(1)} MB gz`);
