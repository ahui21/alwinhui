// One-time (or yearly) build of the street network the coverage is measured against.
// Usage: node scripts/walks/build-streets.ts <overpass.json> <cmty_plan_datasd.geojson>
//   overpass.json: Overpass `out geom` of walkable highway ways in the San Diego bbox (query in README)
//   geojson: City of San Diego community planning areas (data.sandiego.gov)
// Writes data/streets.json.gz — committed; read by scripts/walks/sync.ts.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { encodePolyline, inRing, pathLength, simplify, type LatLng } from "../../src/lib/geo.ts";

const [osmPath, cpaPath] = process.argv.slice(2);
const osm = JSON.parse(readFileSync(osmPath, "utf8"));
const cpa = JSON.parse(readFileSync(cpaPath, "utf8"));

const SKIP = /^(Military Facilities|Reserve Area)/;
const RENAME: Record<string, string> = {
  "Ncfua Subarea Ii": "NCFUA Subarea II",
  "Los Penasquitos Canyon": "Los Peñasquitos Canyon",
  "Rancho Penasquitos": "Rancho Peñasquitos",
  "Encanto Neighborhoods": "Encanto",
};
const pretty = (n: string) => RENAME[n] ?? n.replace(/^Mid-City:/, "");

type Area = { name: string; polys: LatLng[][][]; bbox: number[] };
const areas: Area[] = [];
for (const f of cpa.features) {
  const name = f.properties.cpname as string;
  if (SKIP.test(name)) continue;
  const g = f.geometry;
  const polys: LatLng[][][] = (g.type === "Polygon" ? [g.coordinates] : g.coordinates).map(
    (p: number[][][]) => p.map((r) => r.map(([x, y]) => [y, x] as LatLng)),
  );
  const all = polys.flat(2);
  const bbox = [
    Math.min(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1])),
    Math.max(...all.map((p) => p[0])), Math.max(...all.map((p) => p[1])),
  ];
  areas.push({ name: pretty(name), polys, bbox });
}

function areaOf(p: LatLng): number {
  for (let i = 0; i < areas.length; i++) {
    const { bbox, polys } = areas[i];
    if (p[0] < bbox[0] || p[0] > bbox[2] || p[1] < bbox[1] || p[1] > bbox[3]) continue;
    for (const [outer, ...holes] of polys)
      if (inRing(p, outer) && !holes.some((h) => inRing(p, h))) return i;
  }
  return -1;
}

// Split each way into runs of edges that fall in the same planning area.
const ways: [number, string][] = [];
const total = new Array(areas.length).fill(0);
for (const el of osm.elements) {
  if (el.type !== "way" || !el.geometry || el.tags?.foot === "no") continue;
  const pts: LatLng[] = el.geometry.map((g: { lat: number; lon: number }) => [g.lat, g.lon]);
  let run: LatLng[] = [], runArea = -2;
  const flush = () => {
    if (runArea >= 0 && run.length > 1) {
      ways.push([runArea, encodePolyline(run)]);
      total[runArea] += pathLength(run);
    }
  };
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const ar = areaOf([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
    if (ar !== runArea) { flush(); run = [a]; runArea = ar; }
    run.push(b);
  }
  flush();
}

const out = {
  source: "OpenStreetMap contributors (ODbL); City of San Diego community planning areas",
  built: new Date().toISOString().slice(0, 10),
  areas: areas.map((a, i) => ({
    name: a.name,
    total_m: Math.round(total[i]),
    // display outline only: outer rings, simplified to ~25 m
    rings: a.polys.map(([outer]) => encodePolyline(simplify(outer, 25))),
  })),
  ways,
};
mkdirSync("data", { recursive: true });
const buf = gzipSync(JSON.stringify(out));
writeFileSync("data/streets.json.gz", buf);
console.log(`${ways.length} street pieces, ${(total.reduce((s, v) => s + v, 0) / 1000).toFixed(0)} km, ${(buf.length / 1e6).toFixed(1)} MB gz`);
