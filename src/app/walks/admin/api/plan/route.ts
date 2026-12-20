import { denied, isAdmin } from "@/lib/walkAdmin/auth";
import { loadCampaign, loadPlaces, progress } from "@/lib/walkAdmin/progress";
import { encodePolyline } from "@/lib/geo";
import { loadGraph } from "@/lib/walkplan/graph";
import { planWalks } from "@/lib/walkplan/plan";

export const maxDuration = 300;

export async function POST(req: Request) {
  if (!(await isAdmin())) return denied();
  const body = await req.json().catch(() => ({})), area = Number(body.area), minutes = Number(body.minutes), graph = loadGraph();
  if (!graph.areas[area] || !(minutes >= 20 && minutes <= 480)) return Response.json({ error: "Pick a neighborhood and a time between 20 minutes and 8 hours." }, { status: 400 });
  const { done, seen, mph } = await progress(), p = loadPlaces();
  const plan = planWalks({ graph, area, miles: (minutes / 60) * mph, done, seen, places: [...p.stations, ...p.landmarks], warm: loadCampaign()[graph.areas[area].name]?.stops });
  if (!plan) return Response.json({ error: "Every street here is done. Pick another neighborhood." }, { status: 409 });
  return Response.json({ ...plan, stops: undefined, mph, story: p.areas[plan.area] ?? null, loops: plan.loops.map((l) => ({ ...l, line: encodePolyline(l.line) })) });
}
