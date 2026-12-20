// Build (yearly, or when OSM changes) of the walking graph behind /walks/admin.
// Usage: node scripts/walks/build-graph.ts <cpa.geojson> <schools.json> <city.json> <osm.json>...
//   osm.json:     Overpass ways with their nodes (queries in README); several files are merged
//   schools.json: Overpass `way["amenity"="school"]` with `out geom`; unnamed paths on school grounds are dropped
//   city.json:    Overpass relation of the city boundary with `out geom`
// Writes data/graph.json.gz, read by src/lib/walkplan/graph.ts, and prints streets no public way leads to.
//
// "Street nodes" are the ones CityStrides counts. `counts` below was worked out from OpenStreetMap tags and checked
// on 2026-12-19 against its unwalked nodes: it finds 99.9% of them, with 0.2% extra (streets edited in OSM since).
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { dist, encodePolyline, inRing, simplify, type LatLng } from "../../src/lib/geo.ts";
import { areaOf, readAreas } from "./areas.ts";

const [cpaPath, schoolsPath, cityPath, ...osmPaths] = process.argv.slice(2);
type Way = { type: "way"; id: number; nodes: number[]; tags: Record<string, string> };
type Node = { type: "node"; id: number; lat: number; lon: number };
const els: (Way | Node)[] = osmPaths.flatMap((p) => JSON.parse(readFileSync(p, "utf8")).elements);
const areas = readAreas(cpaPath);
const schools: LatLng[][] = JSON.parse(readFileSync(schoolsPath, "utf8")).elements
  .filter((e: { geometry?: unknown }) => e.geometry)
  .map((e: { geometry: { lat: number; lon: number }[] }) => e.geometry.map((g) => [g.lat, g.lon] as LatLng));
const schoolBox = schools.map((r) => [Math.min(...r.map((p) => p[0])), Math.max(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[1]))]);
const onSchool = (p: LatLng) => schools.some((r, i) => {
  const b = schoolBox[i];
  return p[0] >= b[0] && p[0] <= b[1] && p[1] >= b[2] && p[1] <= b[3] && inRing(p, r);
});

// the boundary comes as loose pieces; even-odd counting doesn't need them joined
const border = (JSON.parse(readFileSync(cityPath, "utf8")).elements[0].members as { type: string; geometry: { lat: number; lon: number }[] }[])
  .filter((m) => m.type === "way").flatMap((m) => m.geometry.slice(1).map((b, i) => [m.geometry[i], b]));
const inCity = ([la, ln]: LatLng) => border.reduce((c, [a, b]) => (a.lat > la !== b.lat > la && ln < ((b.lon - a.lon) * (la - a.lat)) / (b.lat - a.lat) + a.lon ? !c : c), false);
// the port, the airport and military land have no planning area: their streets go to the nearest one
const nearestArea = (p: LatLng) => {
  let best = Infinity, at = -1;
  areas.forEach((a, i) => { for (const [o] of a.polys) for (const q of o) { const d = dist(p, q); if (d < best) { best = d; at = i; } } });
  return at;
};

const ROAD = /^(residential|tertiary|secondary|primary|unclassified|living_street|pedestrian|track|service|trunk|road|(tertiary|secondary|primary)_link)$/;
const counts = (t: Record<string, string>) => !!t.name && ROAD.test(t.highway) && !/^(private|no|customers|permit)$/.test(t.access ?? "") && !/^(no|customers)$/.test(t.foot ?? "")
  && t.expressway !== "yes" && t.area !== "yes" && t.fee !== "yes" && !/^(driveway|parking_aisle|drive-through)$/.test(t.service ?? "");
const STREET = new Set(["residential", "tertiary", "secondary", "primary", "unclassified", "living_street"]);
const LINK = new Set(["footway", "path", "steps", "pedestrian", "track", "cycleway", "bridleway", "service", "tertiary_link", "secondary_link", "primary_link"]);
const CLOSED = /^(private|no|permit|military)$/;

const pos = new Map<number, LatLng>();
for (const e of els) if (e.type === "node") pos.set(e.id, [e.lat, e.lon]);

type Edge = { to: number; len: number; name: string; kind: string; via: LatLng[] }; // via: shape points from this node to `to`
const adj = new Map<number, Edge[]>();
const add = (a: number, b: number, e: Omit<Edge, "to">) => {
  (adj.get(a) ?? adj.set(a, []).get(a)!).push({ ...e, to: b });
  (adj.get(b) ?? adj.set(b, []).get(b)!).push({ ...e, to: a, via: [...e.via].reverse() });
};
const want = new Map<number, number>(), nameOf = new Map<number, string>(); // street node -> area index, street name
for (const w of els) {
  if (w.type !== "way") continue;
  const t = w.tags, h = t.highway, street = STREET.has(h), counted = counts(t);
  if (counted) for (const n of w.nodes) {
    const p = pos.get(n);
    if (!p || want.has(n) || !inCity(p)) continue;
    const ar = areaOf(areas, p); want.set(n, ar < 0 ? nearestArea(p) : ar); nameOf.set(n, t.name);
  }
  if (!street && !counted && !LINK.has(h)) continue;
  if (CLOSED.test(t.access ?? "") || CLOSED.test(t.foot ?? "")) continue;
  if (/^(sidewalk|crossing|traffic_island)$/.test(t.footway ?? "")) continue; // the street itself carries the route
  const express = t.expressway === "yes";
  if (express && t.sidewalk === "no") continue;
  const ns = w.nodes.filter((n) => pos.has(n));
  for (let i = 1; i < ns.length; i++) {
    const a = pos.get(ns[i - 1])!, b = pos.get(ns[i])!;
    if (!street && !counted && onSchool([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) continue;
    if (ns[i] !== ns[i - 1]) add(ns[i - 1], ns[i], { len: dist(a, b), name: t.name ?? "", kind: h, via: [] });
  }
}

// Streets cut off from the walking network (gated pockets) still count, but lose their edges so no route uses them.
const comp = new Map<number, number>(), size: number[] = [];
for (const s of adj.keys()) {
  if (comp.has(s)) continue;
  const id = size.length; let k = 0; const st = [s]; comp.set(s, id);
  while (st.length) { const n = st.pop()!; k++; for (const e of adj.get(n)!) if (!comp.has(e.to)) { comp.set(e.to, id); st.push(e.to); } }
  size.push(k);
}
const main = size.indexOf(Math.max(...size));
const cut = new Map<string, number[]>();
for (const n of want.keys()) if (comp.get(n) !== main) { const k = `${areas[want.get(n)!].name}: ${nameOf.get(n)}`; (cut.get(k) ?? cut.set(k, []).get(k)!).push(n); }
for (const n of new Set([...adj.keys(), ...want.keys()])) if (comp.get(n) !== main) { if (want.has(n)) adj.set(n, []); else adj.delete(n); }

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
  closed: [...cut.values()].map((ns) => [want.get(ns[0])!, nameOf.get(ns[0])!, ns.length, ...pos.get(ns[ns.length >> 1])!]).sort((a, b) => Number(b[2]) - Number(a[2])),
};
const buf = gzipSync(JSON.stringify(out), { level: 9 });
writeFileSync("data/graph.json.gz", buf);
console.log(`${want.size} street nodes (${[...cut.values()].flat().length} of them cut off from the network), ${ids.length} graph nodes, ${edges.length} edges, ${(buf.length / 1e6).toFixed(1)} MB gz`);
for (const [k, ns] of [...cut].sort((a, b) => b[1].length - a[1].length)) console.log(`cut off\t${ns.length}\t${k}\t${pos.get(ns[ns.length >> 1])!.join()}`);
