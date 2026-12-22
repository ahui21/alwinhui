import data from "@/data/walks.json";
import { decodePolyline, toXY, type LatLng } from "./geo";

export type WalkData = typeof data;
export type WalkEntry = WalkData["walks"][number];
export const walksData: WalkData = data;

export const miles = (m: number) => m / 1609.344;
export const fmtMi = (m: number, d = 1) =>
  miles(m).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
export const pct = (part: number, whole: number) => (whole ? (100 * part) / whole : 0);
export const fmtPct = (p: number) => (p >= 10 ? p.toFixed(0) : p >= 1 ? p.toFixed(1) : p.toFixed(2)) + "%";

export function fmtDuration(s: number) {
  const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}

/** "2026-04-09T10:39:11" (Strava local time) -> "Thursday, April 9, 2026" without timezone shifts */
export function fmtDate(local: string, style: "long" | "short" = "long") {
  const [y, mo, d] = local.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, d)).toLocaleDateString("en-US", {
    timeZone: "UTC",
    ...(style === "long"
      ? { weekday: "long", month: "long", day: "numeric", year: "numeric" }
      : { month: "short", day: "numeric", year: "numeric" }),
  });
}

/** Fit `focus` lines into a w×h frame; returns a projector for any lines into SVG path data. */
export function frame(focus: LatLng[][], w: number, h: number, pad: number, minSpan = 1500) {
  const xy = focus.flat().map(toXY);
  const minX = Math.min(...xy.map((p) => p[0])), maxX = Math.max(...xy.map((p) => p[0]));
  const minY = Math.min(...xy.map((p) => p[1])), maxY = Math.max(...xy.map((p) => p[1]));
  // never zoom closer than `minSpan` metres across, so short walks don't blow up into a single line
  const s = Math.min((w - 2 * pad) / (maxX - minX || 1), (h - 2 * pad) / (maxY - minY || 1), (Math.min(w, h) - 2 * pad) / minSpan);
  const ox = (w - s * (maxX - minX)) / 2, oy = (h - s * (maxY - minY)) / 2;
  const pt = (p: LatLng) => {
    const [x, y] = toXY(p);
    return `${(ox + (x - minX) * s).toFixed(1)} ${(h - oy - (y - minY) * s).toFixed(1)}`;
  };
  const inView = (line: LatLng[]) => {
    const pts = line.map(toXY);
    const m = pad / s; // metres of slack around the frame
    return pts.some(([x, y]) => x > minX - (ox / s) - m && x < maxX + (ox / s) + m && y > minY - (oy / s) - m && y < maxY + (oy / s) + m);
  };
  return {
    path: (lines: LatLng[][]) => lines.filter(inView).map((l) => "M" + l.map(pt).join("L")).join(""),
  };
}

export const decodeAll = (encoded: string[]) => encoded.map(decodePolyline);

// Basemap for the cards and the interactive map.
// ponytail: OSM's public tiles (light use, attributed), toned down in CSS; CARTO now needs a key. Switch to a keyed provider if traffic grows.
export const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const merc = ([la, ln]: LatLng): [number, number] => {
  const s = Math.sin((la * Math.PI) / 180);
  return [(ln + 180) / 360 * 256, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256];
};

/** Static web-map layout for a w×h box: the tiles to draw and a projector for lines, both in box pixels. */
export function staticMap(lines: LatLng[][], w: number, h: number, pad: number, maxZoom = 16) {
  const pts = lines.flat().map(merc);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min((w - 2 * pad) / (x1 - x0 || 1e-9), (h - 2 * pad) / (y1 - y0 || 1e-9), 2 ** maxZoom);
  const left = (x0 + x1) / 2 - w / 2 / scale, top = (y0 + y1) / 2 - h / 2 / scale; // world units at the box's corner
  const z = Math.min(18, Math.ceil(Math.log2(scale))), n = 2 ** z, size = (256 * scale) / n; // tile size on screen
  const tiles: { src: string; x: number; y: number; size: number }[] = [];
  for (let tx = Math.floor((left * n) / 256); tx * size < (left * scale) + w; tx++)
    for (let ty = Math.floor((top * n) / 256); ty * size < (top * scale) + h; ty++)
      tiles.push({
        src: TILE_URL.replace("{z}", `${z}`).replace("{x}", `${tx}`).replace("{y}", `${ty}`),
        x: tx * size - left * scale, y: ty * size - top * scale, size,
      });
  const pt = (p: LatLng) => { const [x, y] = merc(p); return `${((x - left) * scale).toFixed(1)} ${((y - top) * scale).toFixed(1)}`; };
  return { tiles, pt, path: (ls: LatLng[][]) => ls.map((l) => "M" + l.map(pt).join("L")).join("") };
}
