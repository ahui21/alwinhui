import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { denied, isAdmin } from "@/lib/walkAdmin/auth";
import { readActivities } from "@/lib/walkAdmin/store";
import { canPull, stravaReady, syncStrava } from "@/lib/walkAdmin/strava";

export const maxDuration = 300;

// On this Mac, without a Strava API app: ask Strava through Claude.
async function pullThroughClaude() {
  const before = (await readActivities()).length;
  await promisify(execFile)("node", ["scripts/walks/pull-claude.ts"], { timeout: 290_000 }).catch((e: { stderr?: string }) => {
    console.error(e.stderr || e);
    throw new Error("Couldn't reach Strava through Claude. Try again in a minute.");
  });
  return (await readActivities()).length - before;
}

export async function POST() {
  if (!(await isAdmin())) return denied();
  if (!stravaReady() && !canPull()) return Response.json({ error: "Strava isn't connected yet." }, { status: 409 });
  try {
    return Response.json({ added: await (stravaReady() ? syncStrava() : pullThroughClaude()) });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Sync failed." }, { status: 502 });
  }
}
