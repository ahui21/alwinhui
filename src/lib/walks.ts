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
