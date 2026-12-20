// Private walk history. Full tracks show where walks start, so they never go in the (public) repo:
// Redis in production, .data/walks-admin/activities.json (gitignored) on this machine.
import "server-only";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { Redis } from "@upstash/redis";

export type Activity = {
  id: string; name: string; sport: string; start_local: string;
  distance: number; moving_time: number; elevation_gain: number; polyline: string;
};
const KEY = "walks:activities", TOKEN = "walks:strava-refresh", FILE = ".data/walks-admin/activities.json";

const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;
export const hasRedis = redis !== null;

export async function readActivities(): Promise<Activity[]> {
  const list = redis
    ? Object.values((await redis.hgetall<Record<string, Activity>>(KEY)) ?? {})
    : existsSync(FILE) ? (JSON.parse(readFileSync(FILE, "utf8")) as Activity[]) : [];
  return list.sort((a, b) => a.start_local.localeCompare(b.start_local));
}

export async function addActivities(list: Activity[]) {
  if (!list.length) return;
  if (redis) await redis.hset(KEY, Object.fromEntries(list.map((a) => [a.id, a])));
  else {
    if (process.env.VERCEL) throw new Error("No Redis store is connected.");
    const all = new Map((await readActivities()).map((a) => [a.id, a]));
    for (const a of list) all.set(a.id, a);
    writeFileSync(FILE, JSON.stringify([...all.values()]));
  }
}

// Strava may hand out a new refresh token at any time; the newest one wins over the env variable.
export const readRefreshToken = async () => (redis ? await redis.get<string>(TOKEN) : null) ?? process.env.STRAVA_REFRESH_TOKEN ?? null;
export const saveRefreshToken = async (t: string) => { if (redis) await redis.set(TOKEN, t); };
