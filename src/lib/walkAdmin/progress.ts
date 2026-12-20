import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { decodePolyline, type LatLng } from "../geo";
import { loadGraph, trackDistance, walkedNodes } from "../walkplan/graph";
import type { Place } from "../walkplan/plan";
import { readActivities, readVisits, type Activity } from "./store";

const STATION_PASSED = 75; // m from the track; stations sit back from the street
const json = (f: string) => JSON.parse(readFileSync(join(process.cwd(), "data", f), "utf8"));

export type Places = { stations: (Place & { area: number })[]; landmarks: (Place & { area: number })[]; areas: Record<string, { hook: string; facts: { text: string; source_url: string }[] }> };
let places: Places | undefined;
export const loadPlaces = (): Places => (places ??= json("places.json"));
/** Offline plan of the whole city from nothing walked (scripts/walks/plan-city.ts). */
let city: Record<string, { miles: number; walks: number; stops: number[][] }> | undefined;
export const loadCampaign = () => (city ??= JSON.parse(gunzipSync(readFileSync(join(process.cwd(), "data/campaign.json.gz"))).toString()) as NonNullable<typeof city>);

let memo: { key: string; value: Awaited<ReturnType<typeof compute>> } | undefined;
export async function progress() {
  const acts = await readActivities(), key = acts.map((a) => a.id).join();
  if (memo?.key !== key) memo = { key, value: await compute(acts) };
  const visits = await readVisits(), stations = memo.value.stations.map((s) => ({ ...s, visited: visits[s.id] ?? null }));
  return { ...memo.value, stations, seen: new Set(stations.filter((s) => s.visited).map((s) => s.id)) };
}

async function compute(acts: Activity[]) {
  const g = loadGraph(), p = loadPlaces(), camp = loadCampaign();
  const tracks: LatLng[][] = acts.map((a) => decodePolyline(a.polyline));
  const walked = walkedNodes(g, tracks), done = new Set(walked.keys());
  const near = (at: LatLng) => tracks.findIndex((t) => trackDistance(at, t) <= STATION_PASSED);
  const stations = p.stations.map((s) => { const i = near(s.at); return { ...s, passed: i < 0 ? null : acts[i].start_local.slice(0, 10) }; });
  const areas = g.areas.map((a, i) => ({ id: i, name: a.name, rings: a.rings, total: 0, done: 0, milesLeft: 0, walksLeft: 0, landmarks: p.landmarks.filter((l) => l.area === i).length, hook: p.areas[a.name]?.hook ?? null }));
  const perWalk = acts.map(() => 0);
  g.area.forEach((a, n) => {
    if (a < 0) return;
    areas[a].total++;
    const w = walked.get(n);
    if (w !== undefined) { areas[a].done++; perWalk[w]++; }
  });
  for (const a of areas) {
    const share = a.total ? 1 - a.done / a.total : 0, c = camp[a.name];
    a.milesLeft = (c?.miles ?? 0) * share; a.walksLeft = share ? Math.ceil((c?.walks ?? 0) * share) : 0;
  }
  const walks = acts.filter((a) => a.sport === "Walk" || a.sport === "Hike"), time = walks.reduce((s, a) => s + a.moving_time, 0);
  return {
    done, stations, areas: areas.filter((a) => a.total),
    mph: time ? (walks.reduce((s, a) => s + a.distance, 0) / time) * 2.23694 : 3,
    activities: acts.map((a, i) => ({ id: a.id, name: a.name, sport: a.sport, date: a.start_local.slice(0, 10), miles: a.distance / 1609.344, newNodes: perWalk[i], polyline: a.polyline })).reverse(),
  };
}
