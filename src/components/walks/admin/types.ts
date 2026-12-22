import type { LatLng } from "@/lib/geo";
import type { Cue, Place } from "@/lib/walkplan/plan";

export type AreaRow = { id: number; name: string; rings: string[]; total: number; done: number; milesLeft: number; walksLeft: number; landmarks: number; hook: string | null };
export type Station = Place & { area: number; visited: string | null; passed: string | null };
export type ActivityRow = { id: string; name: string; sport: string; date: string; miles: number; newNodes: number; polyline: string };
export type Data = { areas: AreaRow[]; stations: Station[]; activities: ActivityRow[]; mph: number; closed: [area: number, street: string, nodes: number, lat: number, lng: number][] };
export type Story = { hook: string; facts: { text: string; source_url: string }[] } | null;
export type AreaDetail = { walked: string[]; left: string[]; nodes: string; story: Story; landmarks: Place[] };
export type LoopRow = { miles: number; nodes: number; newMiles: number; line: string; cues: Cue[]; park: { at: [number, number]; corner: string }; places: (Place & { mile: number; off: number })[] };
export type PlanResult = {
  area: string; areaId: number; minutes: number; loops: LoopRow[]; before: number; after: number; total: number; milesLeft: number; milesLeftWithout: number;
  nearby: (Place & { off: number })[]; unreachable: number; mph: number; story: Story;
  spot?: LatLng | null; // the parking spot asked for, if any
};
