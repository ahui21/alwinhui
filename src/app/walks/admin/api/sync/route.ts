import { denied, isAdmin } from "@/lib/walkAdmin/auth";
import { stravaReady, syncStrava } from "@/lib/walkAdmin/strava";

export const maxDuration = 300;

export async function POST() {
  if (!(await isAdmin())) return denied();
  if (!stravaReady()) return Response.json({ error: "Strava isn't connected yet." }, { status: 409 });
  try {
    return Response.json({ added: await syncStrava() });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Sync failed." }, { status: 502 });
  }
}
