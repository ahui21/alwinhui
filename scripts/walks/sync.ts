// Nightly walks sync: Strava -> street coverage -> src/data/walks.json (committed, public).
//
// With STRAVA_CLIENT_ID / STRAVA_CLIENT_SECRET / STRAVA_REFRESH_TOKEN set, it lists the athlete's
// walks from the Strava API and caches each track in .data/strava/<id>.json (gitignored).
// Without them it rebuilds from whatever is already cached (including .data/strava/seed.json).
//
// Privacy, applied before anything is written:
//   - walks set to "Only You" on Strava are skipped
//   - walk ids in WALKS_HIDDEN (comma-separated env) or .data/walks-hidden.json are skipped
//   - the first and last 300 m of every track are cut
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { decodePolyline, encodePolyline, simplify, type LatLng } from "../../src/lib/geo.ts";
import { computeCoverage, trimEnds, type Streets, type Walk } from "./coverage.ts";

const CACHE = process.env.WALKS_CACHE ?? ".data/strava";
const OUT = "src/data/walks.json";
const TRIM_M = 300;
const SD_BBOX = { s: 32.5, n: 33.15, w: -117.35, e: -116.85 };

type Cached = Omit<Walk, "points"> & { polyline: string; detail: "summary" | "full"; only_me?: boolean };

function readCache(): Map<string, Cached> {
  const m = new Map<string, Cached>();
  if (!existsSync(CACHE)) return m;
  for (const f of readdirSync(CACHE).filter((f) => f.endsWith(".json")).sort()) {
    const raw = JSON.parse(readFileSync(`${CACHE}/${f}`, "utf8"));
    for (const a of Array.isArray(raw) ? raw : [raw]) {
      const prev = m.get(a.id);
      if (!prev || prev.detail !== "full") m.set(a.id, { detail: "summary", ...a });
    }
  }
  return m;
}

async function strava(path: string, token: string) {
  const r = await fetch(`https://www.strava.com/api/v3${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`Strava ${path}: ${r.status} ${await r.text()}`);
  return r.json();
}

async function fetchFromStrava(cache: Map<string, Cached>): Promise<Map<string, Cached>> {
  const { STRAVA_CLIENT_ID: id, STRAVA_CLIENT_SECRET: secret, STRAVA_REFRESH_TOKEN: refresh } = process.env;
  if (!id || !secret || !refresh) {
    console.log("No Strava credentials; rebuilding from cache only.");
    return cache;
  }
  const tr = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: id, client_secret: secret, grant_type: "refresh_token", refresh_token: refresh }),
  });
  if (!tr.ok) throw new Error(`Strava token refresh: ${tr.status} ${await tr.text()}`);
  const tok = await tr.json();
  if (tok.refresh_token !== refresh)
    console.warn("::warning::Strava issued a new refresh token; update the STRAVA_REFRESH_TOKEN secret.");

  const current = new Map<string, Cached>();
  mkdirSync(CACHE, { recursive: true });
  for (let page = 1; ; page++) {
    const list = await strava(`/athlete/activities?per_page=200&page=${page}`, tok.access_token);
    if (!list.length) break;
    for (const a of list) {
      const [lat, lng] = a.start_latlng ?? [];
      if (!["Walk", "Hike"].includes(a.sport_type)) continue;
      if (!(lat > SD_BBOX.s && lat < SD_BBOX.n && lng > SD_BBOX.w && lng < SD_BBOX.e)) continue;
      const sid = String(a.id);
      let c = cache.get(sid);
      if (c?.detail !== "full") {
        const st = await strava(`/activities/${sid}/streams?keys=latlng&key_by_type=true`, tok.access_token);
        const pts: LatLng[] = st.latlng?.data ?? [];
        c = {
          id: sid, name: a.name, start_local: a.start_date_local.replace("Z", ""), distance: a.distance,
          moving_time: a.moving_time, elevation_gain: a.total_elevation_gain,
          polyline: encodePolyline(pts), detail: "full",
        };
        writeFileSync(`${CACHE}/${sid}.json`, JSON.stringify(c));
      }
      // name and visibility can change after upload; always take the latest
      current.set(sid, { ...c, name: a.name, only_me: a.visibility === "only_me" || a.private === true });
    }
  }
  return current; // activities deleted on Strava drop out here
}

function hiddenIds(): Set<string> {
  const ids = (process.env.WALKS_HIDDEN ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (existsSync(".data/walks-hidden.json")) ids.push(...JSON.parse(readFileSync(".data/walks-hidden.json", "utf8")));
  return new Set(ids);
}

const all = await fetchFromStrava(readCache());
if (all.size === 0) {
  // never publish an empty map because credentials or the cache went missing
  console.error("No walks found (no Strava credentials and an empty cache?); leaving the published data alone.");
  process.exit(1);
}
const hidden = hiddenIds();
const walks: Walk[] = [...all.values()]
  .filter((a) => !a.only_me && !hidden.has(a.id))
  .map((a) => ({
    id: a.id, name: a.name, start_local: a.start_local, distance: a.distance, moving_time: a.moving_time,
    elevation_gain: a.elevation_gain, points: trimEnds(decodePolyline(a.polyline), TRIM_M),
  }))
  .filter((w) => w.points.length > 1)
  .sort((a, b) => a.start_local.localeCompare(b.start_local));

const streets: Streets = JSON.parse(gunzipSync(readFileSync("data/streets.json.gz")).toString());
const cov = computeCoverage(streets, walks);

const out = {
  updated: walks.at(-1)?.start_local ?? null,
  total_m: Math.round(cov.total_m),
  walked_m: Math.round(cov.walked_m),
  distance_m: Math.round(walks.reduce((s, w) => s + w.distance, 0)),
  moving_s: walks.reduce((s, w) => s + w.moving_time, 0),
  areas: cov.areas,
  walked: cov.walked,
  walks: walks
    .map((w, i) => ({
      id: w.id, name: w.name, start_local: w.start_local, distance: w.distance, moving_time: w.moving_time,
      elevation_gain: w.elevation_gain,
      track: encodePolyline(simplify(w.points, 3)),
      streets_m: Math.round(cov.perWalk[i].streets_m),
      new_m: Math.round(cov.perWalk[i].new_m),
      areas: cov.perWalk[i].areas,
    }))
    .reverse(),
};
mkdirSync("src/data", { recursive: true });
writeFileSync(OUT, JSON.stringify(out) + "\n");
console.log(
  `${walks.length} walks (${all.size - walks.length} hidden or too short), ` +
    `${(out.walked_m / 1000).toFixed(1)} of ${(out.total_m / 1000).toFixed(0)} km of streets ` +
    `(${((100 * out.walked_m) / out.total_m).toFixed(2)}%) -> ${OUT}`,
);
