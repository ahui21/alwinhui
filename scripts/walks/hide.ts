// Hide or unhide walks on the site without touching them on Strava.
//   npm run walks:hide -- list           every cached walk with its id ([hidden] marks hidden ones)
//   npm run walks:hide -- <id> [<id>...] hide
//   npm run walks:hide -- show <id>...   unhide
// Keeps the list in .data/walks-hidden.json (gitignored) and mirrors it to the WALKS_HIDDEN
// GitHub secret, then reruns the nightly workflow so the change goes live within minutes.
// Hidden ids are never committed: on a public repo they would point straight at the walk on Strava.
// (Setting a walk to "Only You" on Strava hides it too, with no command needed.)
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const FILE = ".data/walks-hidden.json";
const hidden = new Set<string>(existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : []);
const [cmd, ...rest] = process.argv.slice(2);

if (!cmd || cmd === "list") {
  type W = { id: string; start_local: string; name: string; distance: number };
  const walks = new Map<string, W>();
  for (const f of existsSync(".data/strava") ? readdirSync(".data/strava") : []) {
    const raw = JSON.parse(readFileSync(`.data/strava/${f}`, "utf8"));
    for (const a of Array.isArray(raw) ? raw : [raw]) walks.set(a.id, a);
  }
  for (const w of [...walks.values()].sort((a, b) => b.start_local.localeCompare(a.start_local)))
    console.log(`${w.id}  ${w.start_local.slice(0, 16).replace("T", " ")}  ${(w.distance / 1609.344).toFixed(1).padStart(5)} mi  ${w.name}${hidden.has(w.id) ? "  [hidden]" : ""}`);
  process.exit(0);
}

const ids = cmd === "show" ? rest : [cmd, ...rest];
if (!ids.every((id) => /^\d+$/.test(id))) throw new Error("Walk ids are numbers; run `npm run walks:hide -- list`.");
for (const id of ids) {
  if (cmd === "show") hidden.delete(id);
  else hidden.add(id);
}
writeFileSync(FILE, JSON.stringify([...hidden]));
console.log(`${hidden.size} walk(s) hidden.`);

execFileSync("node", ["scripts/walks/sync.ts"], { stdio: "inherit" });
execFileSync("gh", ["secret", "set", "WALKS_HIDDEN", "--body", [...hidden].join(",") || "none"], { stdio: "inherit" });
execFileSync("gh", ["workflow", "run", "walks-sync.yml"], { stdio: "inherit" });
console.log("Secret updated and the walks-sync workflow started; the site updates when it commits.");
