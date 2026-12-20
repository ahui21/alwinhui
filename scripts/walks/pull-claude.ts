// Adds new San Diego walks to .data/walks-admin/activities.json through Claude's Strava connection,
// so no Strava API app is needed. Claude only makes the call; this script saves Strava's raw answer.
// Runs every morning from scripts/launchd/com.alwinhui.walks-pull.plist. By hand: npm run walks:pull
import { spawnSync } from "node:child_process";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

type Row = { id: string; name: string; sport_type: string; start_local: string; reduced_polyline?: string; summary: { distance: number; moving_time: number; elevation_gain?: number } };
const FILE = process.argv[2] ?? ".data/walks-admin/activities.json", TOOL = "mcp__claude_ai_Strava__search_activities";

function pull() {
  const have = JSON.parse(readFileSync(FILE, "utf8")) as { id: string; start_local: string }[];
  // a month of overlap catches late uploads and mornings the Mac was off
  const latest = have.map((a) => a.start_local).sort().at(-1) ?? "2010-01-01T00:00:00";
  const from = new Date(Date.parse(`${latest.slice(0, 10)}T00:00:00Z`) - 30 * 86400_000).toISOString().slice(0, 19);
  const args = { bounding_box: { north: 33.12, south: 32.53, east: -116.9, west: -117.29 }, sport_types: ["Walk", "Hike", "Run", "TrailRun"], include_polyline: true, first: 100, start_date_min: from };
  const run = spawnSync("claude", ["-p", `Load ${TOOL} with ToolSearch, then call it exactly once with these arguments: ${JSON.stringify(args)}. Then reply "done" and nothing else.`,
    "--model", "haiku", "--tools", "ToolSearch", "--allowedTools", TOOL, "--output-format", "stream-json", "--verbose", "--no-session-persistence"],
    { cwd: tmpdir(), encoding: "utf8", timeout: 300_000, maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] });
  if (run.error) throw run.error;

  let rows: Row[] | null = null, call = "";
  for (const line of run.stdout.split("\n").filter(Boolean)) {
    const content = JSON.parse(line).message?.content;
    for (const b of Array.isArray(content) ? content : []) {
      if (b.type === "tool_use" && b.name === TOOL) { call = b.id; if (b.input.start_date_min !== from || !b.input.include_polyline) throw new Error("Claude changed the search."); }
      if (b.type === "tool_result" && b.tool_use_id === call) {
        const text = typeof b.content === "string" ? b.content : b.content.map((c: { text?: string }) => c.text ?? "").join("");
        if (b.is_error) throw new Error(`Strava: ${text.slice(0, 200)}`);
        rows = JSON.parse(text).activities;
      }
    }
  }
  if (!rows) throw new Error(`No answer from Strava. ${run.stderr.slice(0, 300)}`);

  const ids = new Set(have.map((a) => a.id));
  const fresh = rows.filter((a) => !ids.has(a.id) && a.reduced_polyline).map((a) => ({
    id: a.id, name: a.name, sport: a.sport_type, start_local: a.start_local,
    distance: a.summary.distance, moving_time: a.summary.moving_time, elevation_gain: a.summary.elevation_gain ?? 0, polyline: a.reduced_polyline,
  }));
  if (fresh.length) { writeFileSync(`${FILE}.tmp`, JSON.stringify([...have, ...fresh])); renameSync(`${FILE}.tmp`, FILE); }
  console.log(`${new Date().toLocaleString()}: checked ${rows.length} since ${from.slice(0, 10)}, added ${fresh.length}.`);
}

try { pull(); } catch (e) {
  console.error(`${new Date().toLocaleString()}: FAILED ${(e as Error).message}`);
  spawnSync("osascript", ["-e", 'display notification "This morning\'s Strava update failed. See ~/Library/Logs/walks-pull.log" with title "Walk map"']);
  process.exitCode = 1;
}
