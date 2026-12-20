// Copies .data/walks-admin/activities.json to the Redis store behind /walks/admin.
// Usage: node --env-file=<file with KV_REST_API_URL and KV_REST_API_TOKEN> scripts/walks/upload-activities.ts
import { readFileSync } from "node:fs";
import { Redis } from "@upstash/redis";

const { KV_REST_API_URL: url, KV_REST_API_TOKEN: token } = process.env;
if (!url || !token) throw new Error("Set KV_REST_API_URL and KV_REST_API_TOKEN.");
const list = JSON.parse(readFileSync(".data/walks-admin/activities.json", "utf8")) as { id: string }[];
const redis = new Redis({ url, token });
await redis.hset("walks:activities", Object.fromEntries(list.map((a) => [a.id, a])));
console.log(`${list.length} uploaded, ${await redis.hlen("walks:activities")} stored.`);
