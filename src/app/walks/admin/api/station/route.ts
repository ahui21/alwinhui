import { denied, isAdmin } from "@/lib/walkAdmin/auth";
import { loadPlaces } from "@/lib/walkAdmin/progress";
import { setVisit } from "@/lib/walkAdmin/store";

/** Checks a fire station off (date) or on again (null). */
export async function POST(req: Request) {
  if (!(await isAdmin())) return denied();
  const { id, date } = await req.json().catch(() => ({}));
  if (!loadPlaces().stations.some((s) => s.id === id) || !(date === null || /^\d{4}-\d\d-\d\d$/.test(date))) return Response.json({ error: "Unknown station." }, { status: 400 });
  await setVisit(id, date);
  return Response.json({ ok: true });
}
