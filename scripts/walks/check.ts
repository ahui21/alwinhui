// Self-check for the walks pipeline: `npm run walks:check`
import assert from "node:assert/strict";
import { decodePolyline, encodePolyline, pathLength, simplify, type LatLng } from "../../src/lib/geo.ts";
import { computeCoverage, trimEnds } from "./coverage.ts";

// Polyline round trip (Google's documented example).
const ex = "_p~iF~ps|U_ulLnnqC_mqNvxq`@";
assert.deepEqual(decodePolyline(ex), [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]);
assert.equal(encodePolyline(decodePolyline(ex)), ex);

// Two parallel 1 km streets 200 m apart; the walk follows the first one with ~8 m GPS offset.
const line = (lat: number): LatLng[] => [[lat, -117.16], [lat, -117.1493]];
const A = line(32.75), B = line(32.75 + 200 / 110574);
const streets = {
  areas: [{ name: "Test", total_m: Math.round(pathLength(A) + pathLength(B)), rings: [] }],
  ways: [[0, encodePolyline(A)], [0, encodePolyline(B)]] as [number, string][],
};
const walk = { id: "1", name: "w", start_local: "2026-01-01T00:00:00", distance: 1000, moving_time: 600, elevation_gain: 0,
  points: [[32.75 + 8 / 110574, -117.16], [32.75 + 8 / 110574, -117.1493]] as LatLng[] };
const cov = computeCoverage(streets, [walk, { ...walk, id: "2" }]);
assert.ok(Math.abs(cov.walked_m - pathLength(A)) < 20, `walked ${cov.walked_m}`);
assert.equal(cov.perWalk[1].new_m, 0, "a repeat walk adds no new streets");
assert.deepEqual(cov.perWalk[0].areas, ["Test"]);

// Privacy trim: 300 m off each end of a ~1 km track.
const trimmed = trimEnds(decodePolyline(encodePolyline(
  Array.from({ length: 101 }, (_, i) => [32.75, -117.16 + i * 0.0001063] as LatLng))), 300);
assert.ok(Math.abs(pathLength(trimmed) - 395) < 25, `trimmed ${pathLength(trimmed)}`);
assert.deepEqual(trimEnds(A.slice(), 600), [], "short tracks vanish entirely");

// Simplifying a closed ring keeps its shape.
const square: LatLng[] = [[32.75, -117.16], [32.75, -117.15], [32.76, -117.15], [32.76, -117.16], [32.75, -117.16]];
assert.equal(simplify(square, 5).length, 5);

console.log("walks check: ok");
