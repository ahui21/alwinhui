// Fire stations, landmarks and neighborhood stories -> data/places.json, read by /walks/admin.
// Usage: node scripts/walks/build-places.ts <cpa.geojson> <stations.json> <landmarks_curated.json> <areas.json> <landmarks_open_data.json>
// The open-data list only fills gaps: places with a nameable artist, or on a historic register, not already covered.
// Every landmark and fact carries the page it came from.
import { readFileSync, writeFileSync } from "node:fs";
import { dist } from "../../src/lib/geo.ts";
import { areaOf, readAreas } from "./areas.ts";

const [cpa, stationsPath, landmarksPath, areasPath, openPath] = process.argv.slice(2);
const areas = readAreas(cpa), read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const web = (u: unknown) => (typeof u === "string" && /^https?:\/\//.test(u) ? u : undefined);

const stations = read(stationsPath)
  .filter((s: { note?: string }) => !/not on official/i.test(s.note ?? ""))
  .map((s: { num: number | string; address: string; lat: number; lon: number; source: string }) => ({
    id: `fs-${s.num}`, name: `Fire Station ${s.num === "AIRPORT" ? "Airport" : s.num}`, kind: "station",
    at: [s.lat, s.lon], why: s.address,
    // the airport lies outside the planning areas; its station is on the edge of Midway
    area: s.num === "AIRPORT" ? areas.findIndex((a) => a.name.startsWith("Midway")) : areaOf(areas, [s.lat, s.lon]),
  }));
// position or street view couldn't be confirmed, or it's a crash site
const DROP = /^(PSA Flight|Rosecroft|Beth Sarim|Liebner House|Fort Rosecrans National Cemetery|Scripps Pier|[A-C] Pedestrian Bridge)/;
type Raw = { name: string; kind: string; lat: number; lon: number; blurb: string; source_url: string };
const plain = (l: Raw): string | null => {
  const artist = l.blurb.match(/artist ([^;]+)/)?.[1]?.trim(), year = l.blurb.match(/start_date (\d{4})/)?.[1];
  if (/mapped in OpenStreetMap/.test(l.blurb) && artist && /^(mural|public_art|sculpture)$/.test(l.kind))
    return `${l.kind === "mural" ? "Mural" : l.blurb.startsWith("statue") ? "Statue" : "Public art"} by ${artist}${year ? `, ${year}` : ""}.`;
  if (l.kind === "pedestrian_bridge") return "A named footbridge.";
  if (l.kind === "hrb_landmark") return "On San Diego's register of historic places.";
  if (l.kind === "nrhp") return "On the National Register of Historic Places.";
  return null;
};
const curated: { name: string; lat: number; lon: number; why: string; source_url: string }[] = read(landmarksPath).filter((l: { name: string }) => !DROP.test(l.name));
for (const l of read(openPath) as Raw[]) {
  const why = plain(l);
  if (why && !DROP.test(l.name) && !curated.some((c) => c.name === l.name || dist([c.lat, c.lon], [l.lat, l.lon]) < 30)) curated.push({ ...l, why });
}
const landmarks = curated
  .map((l, i) => ({
    id: `lm-${i}`, name: l.name, kind: "landmark", at: [l.lat, l.lon], why: l.why, source: web(l.source_url), area: areaOf(areas, [l.lat, l.lon]),
  }))
  .filter((l) => l.area >= 0 && l.source);

// stories are keyed by the city's raw area names; match them to ours by position in the geojson
const raw = read(cpa).features.map((f: { properties: { cpname: string } }) => f.properties.cpname as string)
  .filter((n: string) => !/^(Military Facilities|Reserve Area)/.test(n));
const src = read(areasPath), stories: Record<string, unknown> = {};
raw.forEach((n: string, i: number) => {
  const s = src[n];
  if (s?.hook) stories[areas[i].name] ??= { hook: s.hook, facts: (s.facts ?? []).filter((f: { source_url: string }) => web(f.source_url)) };
});
// city work yards were added by hand from the city's inventory (see README); keep them
const others = read("data/places.json").stations.filter((s: { kind: string }) => s.kind !== "station");
writeFileSync("data/places.json", JSON.stringify({ stations: [...stations, ...others], landmarks, areas: stories }));
console.log(`${stations.length} stations (${stations.filter((s: { area: number }) => s.area < 0).length} outside planning areas), ${landmarks.length} landmarks, ${Object.keys(stories).length} of ${areas.length} areas with stories`);
