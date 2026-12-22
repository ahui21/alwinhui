import { denied, isAdmin } from "@/lib/walkAdmin/auth";
import { loadPlaces, progress } from "@/lib/walkAdmin/progress";
import { encodePolyline } from "@/lib/geo";
import { edgeLine, loadGraph } from "@/lib/walkplan/graph";

/** Streets of one area, split into walked and left, plus its story and landmarks. */
export async function GET(req: Request) {
  if (!(await isAdmin())) return denied();
  const g = loadGraph(), id = Number(new URL(req.url).searchParams.get("id") ?? NaN);
  if (!g.areas[id]) return Response.json({ error: "Unknown neighborhood." }, { status: 400 });
  const { done } = await progress(), p = loadPlaces(), walked: string[] = [], left: string[] = [], open: number[] = [];
  g.edges.forEach((e, i) => {
    const a = g.area[e.a] === id, b = g.area[e.b] === id;
    if (!a && !b) return;
    if (g.area[e.a] < 0 || g.area[e.b] < 0) return; // connectors aren't streets to complete
    (done.has(e.a) && done.has(e.b) ? walked : left).push(encodePolyline(edgeLine(g, i, e.a)));
  });
  g.area.forEach((a, n) => { if (a === id && !done.has(n)) open.push(n); });
  return Response.json({
    walked, left, nodes: encodePolyline(open.map((n) => g.pos[n])),
    story: p.areas[g.areas[id].name] ?? null, landmarks: p.landmarks.filter((l) => l.area === id),
  });
}
