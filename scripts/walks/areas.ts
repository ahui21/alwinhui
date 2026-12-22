// City of San Diego community planning areas, read from the city's geojson.
import { readFileSync } from "node:fs";
import { inRing, type LatLng } from "../../src/lib/geo.ts";

const SKIP = /^(Military Facilities|Reserve Area)/;
const RENAME: Record<string, string> = {
  "Ncfua Subarea Ii": "NCFUA Subarea II",
  "Los Penasquitos Canyon": "Los Peñasquitos Canyon",
  "Rancho Penasquitos": "Rancho Peñasquitos",
  "Encanto Neighborhoods": "Encanto",
};
const pretty = (n: string) => RENAME[n] ?? n.replace(/^Mid-City:/, "");

export type Area = { name: string; polys: LatLng[][][]; bbox: number[] };

export function readAreas(path: string): Area[] {
  const areas: Area[] = [];
  for (const f of JSON.parse(readFileSync(path, "utf8")).features) {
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
  return areas;
}

export function areaOf(areas: Area[], p: LatLng): number {
  for (let i = 0; i < areas.length; i++) {
    const { bbox, polys } = areas[i];
    if (p[0] < bbox[0] || p[0] > bbox[2] || p[1] < bbox[1] || p[1] > bbox[3]) continue;
    for (const [outer, ...holes] of polys)
      if (inRing(p, outer) && !holes.some((h) => inRing(p, h))) return i;
  }
  return -1;
}
