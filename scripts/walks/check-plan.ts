// Self-check for the walk planner: npm run walks:check-plan
import assert from "node:assert/strict";
import type { LatLng } from "../../src/lib/geo.ts";
import { dist, pathLength } from "../../src/lib/geo.ts";
import { alongTrack, loadGraph, trackDistance, walkedNodes, type Graph } from "../../src/lib/walkplan/graph.ts";
import { MILE, planWalks, type Place } from "../../src/lib/walkplan/plan.ts";
import { loopLength, solveLoops } from "../../src/lib/walkplan/solver.ts";

// solver: 20 points on a circle have one obvious best loop
const ring = Array.from({ length: 20 }, (_, i) => [1000 * Math.cos((i * Math.PI) / 10), 1000 * Math.sin((i * Math.PI) / 10)]);
const order = ring.map((_, i) => (i * 7) % 20);
const d = new Uint16Array(400);
order.forEach((a, i) => order.forEach((b, j) => { d[i * 20 + j] = Math.round(Math.hypot(ring[a][0] - ring[b][0], ring[a][1] - ring[b][1])); }));
const one = solveLoops({ n: 20, d }, { cap: 60000, iters: 5000, ms: 5000 });
assert.equal(one.length, 1);
assert.ok(loopLength({ n: 20, d }, one[0]) < 6300, "finds the circle");

// toy town: an 8x8 grid of blocks with a short dead end on each corner
function town(): Graph {
  const pos: LatLng[] = [], edges: Graph["edges"] = [], adj: number[][] = [], names = ["", "residential"];
  const node = (x: number, y: number) => { pos.push([32.8 + (y * 100) / 110574, -117.1 + (x * 100) / 93570]); adj.push([]); return pos.length - 1; };
  const street = (a: number, b: number, name: string) => {
    let n = names.indexOf(name); if (n < 0) n = names.push(name) - 1;
    adj[a].push(edges.length); adj[b].push(edges.length);
    edges.push({ a, b, len: dist(pos[a], pos[b]), name: n, kind: 1, via: "" });
  };
  const at = Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => node(x, y)));
  for (let i = 0; i < 8; i++) for (let j = 0; j < 7; j++) { street(at[i][j], at[i][j + 1], `${i} Street`); street(at[j][i], at[j + 1][i], `${i} Avenue`); }
  for (const [x, y] of [[0, 0], [7, 0], [0, 7], [7, 7]]) street(at[y][x], node(x + (x ? 0.8 : -0.8), y), "Stub Court");
  return { built: "", areas: [{ name: "Town", rings: [] }], pos, area: pos.map(() => 0), names, edges, adj };
}
function verify(g: Graph, area: number, miles: number, done: Set<number>, places: Place[], seconds: number, warm?: number[][], park?: LatLng) {
  const t0 = Date.now(), plan = planWalks({ graph: g, area, miles, done, seen: new Set(), places, seconds, warm, park });
  if (!plan) return null;
  const ends = g.area.flatMap((a, i) => (a === area && !done.has(i) ? [i] : [])), got = new Set<number>(), scan = alongTrack(g, ends, 15);
  for (const l of plan.loops) {
    assert.ok(dist(l.line[0], l.line[l.line.length - 1]) < 1, "loops close at the car");
    assert.ok(Math.abs(pathLength(l.line) / MILE - l.miles) < 0.01);
    scan(l.line, (n) => got.add(n));
  }
  assert.equal(ends.length - got.size, plan.unreachable, "every node is on some loop or reported");
  assert.ok(plan.loops[0].miles <= miles * 1.03 + 0.1, `today's loop fits the time (${plan.loops[0].miles.toFixed(2)} of ${miles})`);
  for (const p of places.filter((x) => x.kind !== "landmark" && (x as { area?: number }).area === (warm ? area : undefined))) assert.ok(plan.loops.some((l) => l.places.some((x) => x.id === p.id)), `${p.name} is on a loop`);
  if (park) assert.ok(dist(plan.loops[0].line[0], park) < 300, "today's loop starts at the car");
  const sum = plan.loops.reduce((s, l) => s + l.miles, 0);
  console.log(`${plan.area}: today ${plan.loops[0].miles.toFixed(1)} of ${miles.toFixed(1)} mi, ${plan.loops[0].nodes} nodes; ${plan.loops.length} loops, ${sum.toFixed(1)} mi in all (${plan.milesLeftWithout.toFixed(1)} with long walks only), ${plan.unreachable} unreachable, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return plan;
}
const g = town(), station: Place = { id: "fs-1", name: "Station 1", kind: "station", at: [g.pos[27][0] + 0.0003, g.pos[27][1]], why: "" };
const toy = verify(g, 0, 2, new Set(), [station], 4)!;
// 64 corners 100 m apart need at least 6.4 km, the four stubs add 160 m each
assert.ok(toy.loops.reduce((s, l) => s + l.miles, 0) < (7.04 / 1.609344) * 1.12, "near the lower bound");
// parked at a corner of town, then in the middle: same streets covered, little extra walking
for (const at of [g.pos[7], g.pos[28]]) {
  const p = verify(g, 0, 2, new Set(), [station], 4, undefined, at)!;
  assert.ok(dist(p.loops[0].line[0], at) < 1, "starts exactly at the car");
  assert.ok(p.loops.reduce((s, l) => s + l.miles, 0) < (7.04 / 1.609344) * 1.2);
}
assert.throws(() => planWalks({ graph: g, area: 0, miles: 2, done: new Set(), seen: new Set(), places: [], seconds: 1, park: [33, -117] }), /Pick one closer/);
assert.equal(trackDistance(g.pos[0], [g.pos[0], g.pos[1]]), 0);
assert.equal(walkedNodes(g, [[g.pos[0], g.pos[7]]]).size, 8, "a track along one street walks its 8 corners");

// real neighborhoods, when asked for: npm run walks:check-plan -- University 6   (or: all 6 [shard/shards])
const [name, miles, shard = "0/1"] = process.argv.slice(2);
if (name) {
  const { readFileSync } = await import("node:fs"), { gunzipSync } = await import("node:zlib"), { decodePolyline } = await import("../../src/lib/geo.ts");
  const real = loadGraph(), acts = JSON.parse(readFileSync(".data/walks-admin/activities.json", "utf8")) as { polyline: string }[];
  const { stations, landmarks } = JSON.parse(readFileSync("data/places.json", "utf8")), campaign = JSON.parse(gunzipSync(readFileSync("data/campaign.json.gz")).toString());
  const done = new Set(walkedNodes(real, acts.map((a) => decodePolyline(a.polyline))).keys()), [k, n] = shard.split("/").map(Number);
  real.areas.forEach((a, i) => {
    if (name === "all" ? i % n !== k : a.name !== name) return;
    try { verify(real, i, Number(miles ?? 6), done, [...stations, ...landmarks], 24, campaign[a.name]?.stops, process.env.PARK?.split(",").map(Number) as LatLng | undefined); } catch (e) { console.log(`FAILED ${a.name}: ${(e as Error).message}`); process.exitCode = 1; }
  });
}
console.log("ok");
