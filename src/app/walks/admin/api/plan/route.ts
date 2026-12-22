import { denied, isAdmin } from "@/lib/walkAdmin/auth";
import { loadCampaign, loadPlaces, progress } from "@/lib/walkAdmin/progress";
import { encodePolyline, type LatLng } from "@/lib/geo";
import { loadGraph } from "@/lib/walkplan/graph";
import { PlanError, planWalks, type Plan } from "@/lib/walkplan/plan";

export const maxDuration = 300;

export async function POST(req: Request) {
  if (!(await isAdmin())) return denied();
  const body = await req.json().catch(() => ({})), area = Number(body.area), minutes = Number(body.minutes), graph = loadGraph();
  if (!graph.areas[area] || !(minutes >= 20 && minutes <= 480)) return Response.json({ error: "Pick a neighborhood and a time between 20 minutes and 8 hours." }, { status: 400 });
  const park = body.park ?? undefined;
  if (park && !(Array.isArray(park) && park.length === 2 && park.every(Number.isFinite))) return Response.json({ error: "That parking spot didn't come through. Set it again." }, { status: 400 });
  const { done, seen, mph } = await progress(), p = loadPlaces();
  let plan: Plan | null;
  try {
    plan = planWalks({ graph, area, miles: (minutes / 60) * mph, done, seen, places: [...p.stations, ...p.landmarks], warm: loadCampaign()[graph.areas[area].name]?.stops, park: park as LatLng | undefined });
  } catch (e) {
    if (e instanceof PlanError) return Response.json({ error: e.message }, { status: 409 });
    throw e;
  }
  if (!plan) return Response.json({ error: "Every street here is done. Pick another neighborhood." }, { status: 409 });
  return Response.json({ ...plan, stops: undefined, mph, story: p.areas[plan.area] ?? null, loops: plan.loops.map((l) => ({ ...l, line: encodePolyline(l.line) })) });
}
