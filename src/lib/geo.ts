// Shared geometry helpers for the walks pipeline (scripts/walks) and the site.

export type LatLng = [number, number];

/** Google encoded polyline (precision 5) -> [lat, lng][] */
export function decodePolyline(str: string): LatLng[] {
  const out: LatLng[] = [];
  let i = 0, lat = 0, lng = 0;
  while (i < str.length) {
    for (const k of [0, 1]) {
      let shift = 0, result = 0, b;
      do {
        b = str.charCodeAt(i++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const d = result & 1 ? ~(result >> 1) : result >> 1;
      if (k === 0) lat += d; else lng += d;
    }
    out.push([lat / 1e5, lng / 1e5]);
  }
  return out;
}

export function encodePolyline(pts: LatLng[]): string {
  let out = "", pLat = 0, pLng = 0;
  const enc = (v: number) => {
    v = v < 0 ? ~(v << 1) : v << 1;
    while (v >= 0x20) {
      out += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
      v >>= 5;
    }
    out += String.fromCharCode(v + 63);
  };
  for (const [la, ln] of pts) {
    const a = Math.round(la * 1e5), b = Math.round(ln * 1e5);
    enc(a - pLat); enc(b - pLng);
    pLat = a; pLng = b;
  }
  return out;
}

// ponytail: equirectangular projection at San Diego's latitude; error < 0.5% across the city.
const KX = 111320 * Math.cos((32.8 * Math.PI) / 180);
const KY = 110574;
/** [lat, lng] -> local metres [x, y] */
export const toXY = ([la, ln]: LatLng): [number, number] => [ln * KX, la * KY];

export const dist = (a: LatLng, b: LatLng) => {
  const [ax, ay] = toXY(a), [bx, by] = toXY(b);
  return Math.hypot(ax - bx, ay - by);
};

export const pathLength = (pts: LatLng[]) =>
  pts.reduce((s, p, i) => (i ? s + dist(pts[i - 1], p) : 0), 0);

/** Ray-casting point-in-ring; ring is [lat, lng][] */
export function inRing([la, ln]: LatLng, ring: LatLng[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ai, oi] = ring[i], [aj, oj] = ring[j];
    if (ai > la !== aj > la && ln < ((oj - oi) * (la - ai)) / (aj - ai) + oi) inside = !inside;
  }
  return inside;
}

/** Douglas–Peucker simplification, tolerance in metres */
export function simplify(pts: LatLng[], tol: number): LatLng[] {
  if (pts.length < 3) return pts;
  const xy = pts.map(toXY);
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop()!;
    const [x1, y1] = xy[s], [x2, y2] = xy[e];
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    let max = 0, idx = -1;
    for (let i = s + 1; i < e; i++) {
      // closed rings start and end on the same point: fall back to distance from it
      const d = len
        ? Math.abs(dy * xy[i][0] - dx * xy[i][1] + x2 * y1 - y2 * x1) / len
        : Math.hypot(xy[i][0] - x1, xy[i][1] - y1);
      if (d > max) { max = d; idx = i; }
    }
    if (max > tol) { keep[idx] = 1; stack.push([s, idx], [idx, e]); }
  }
  return pts.filter((_, i) => keep[i]);
}
