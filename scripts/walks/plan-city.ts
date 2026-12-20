// Splits the whole city, as if nothing were walked, into loops of up to 11 miles -> data/campaign.json.gz.
// The page scales these totals by what's left, and the planner starts from these loops.
// Usage: node scripts/walks/plan-city.ts [seconds per area, default 90]   (4 at a time; about 25 minutes)
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { loadGraph } from "../../src/lib/walkplan/graph.ts";
import { planWalks } from "../../src/lib/walkplan/plan.ts";

const graph = loadGraph();
if (!isMainThread) {
  parentPort!.on("message", (area: number) => {
    const p = planWalks({ graph, area, miles: 11, done: new Set(), seen: new Set(), places: [], seconds: workerData });
    parentPort!.postMessage(p && { name: p.area, nodes: p.total, missed: p.unreachable, miles: Math.round(p.loops.reduce((s, l) => s + l.miles, 0) * 10) / 10, walks: p.loops.length, stops: p.stops });
  });
} else {
  const out: Record<string, { miles: number; walks: number; stops: number[][] }> = {}, queue = graph.areas.map((_, i) => i);
  await Promise.all(Array.from({ length: 4 }, () => new Promise<void>((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url), { workerData: Number(process.argv[2] ?? 90) });
    const next = () => { const a = queue.shift(); if (a === undefined) { void w.terminate(); resolve(); } else w.postMessage(a); };
    w.on("error", reject);
    w.on("message", (r) => {
      if (r) { const { name, nodes, missed, ...rest } = r; out[name] = rest; console.log(`${name}: ${nodes} nodes, ${rest.walks} walks, ${rest.miles} mi${missed ? `, ${missed} missed` : ""}`); }
      next();
    });
    next();
  })));
  writeFileSync("data/campaign.json.gz", gzipSync(JSON.stringify(out), { level: 9 }));
  const t = Object.values(out).reduce((s, a) => [s[0] + a.miles, s[1] + a.walks], [0, 0]);
  console.log(`Whole city: ${t[0].toFixed(0)} miles in ${t[1]} walks`);
}
