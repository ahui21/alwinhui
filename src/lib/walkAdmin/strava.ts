import "server-only";
import { encodePolyline, simplify, type LatLng } from "../geo";
import { addActivities, readActivities, readRefreshToken, saveRefreshToken, hasRedis, type Activity } from "./store";

export const stravaReady = () => Boolean(process.env.STRAVA_CLIENT_ID && process.env.STRAVA_CLIENT_SECRET && process.env.STRAVA_REFRESH_TOKEN);
/** The local copy can use Claude's Strava connection instead (scripts/walks/pull-claude.ts). It writes the local file, so not with Redis. */
export const canPull = () => !process.env.VERCEL && !hasRedis;
const ON_FOOT = new Set(["Walk", "Hike", "Run", "TrailRun"]);
const inCity = (p?: number[]) => !!p?.length && p[0] > 32.5 && p[0] < 33.15 && p[1] > -117.35 && p[1] < -116.85;

/** Adds walks and runs in San Diego that aren't stored yet; returns how many. */
export async function syncStrava(): Promise<number> {
  const tr = await fetch("https://www.strava.com/oauth/token", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: process.env.STRAVA_CLIENT_ID, client_secret: process.env.STRAVA_CLIENT_SECRET, grant_type: "refresh_token", refresh_token: await readRefreshToken() }),
  });
  if (!tr.ok) throw new Error(`Strava sign-in failed (${tr.status}).`);
  const tok = await tr.json();
  await saveRefreshToken(tok.refresh_token);
  const get = async (path: string) => {
    const r = await fetch(`https://www.strava.com/api/v3${path}`, { headers: { Authorization: `Bearer ${tok.access_token}` } });
    if (!r.ok) throw new Error(`Strava answered ${r.status}${r.status === 429 ? " (rate limit, try again in 15 minutes)" : ""}.`);
    return r.json();
  };
  const have = new Set((await readActivities()).map((a) => a.id));
  let added = 0;
  for (let page = 1; ; page++) {
    const list = await get(`/athlete/activities?per_page=100&page=${page}`);
    const fresh = list.filter((a: { id: number; sport_type: string; start_latlng?: number[] }) => !have.has(String(a.id)) && ON_FOOT.has(a.sport_type) && inCity(a.start_latlng));
    for (const a of fresh) { // saved one by one, so a rate limit halfway loses nothing
      const pts: LatLng[] = (await get(`/activities/${a.id}/streams?keys=latlng&key_by_type=true`)).latlng?.data ?? [];
      if (pts.length < 2) continue;
      const act: Activity = {
        id: String(a.id), name: a.name, sport: a.sport_type, start_local: a.start_date_local.replace("Z", ""),
        distance: a.distance, moving_time: a.moving_time, elevation_gain: a.total_elevation_gain, polyline: encodePolyline(simplify(pts, 2)),
      };
      await addActivities([act]); added++;
    }
    if (list.length < 100 || (page > 1 && !fresh.length)) return added;
  }
}
