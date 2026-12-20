"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { LatLng, LayerGroup, Map as LMap } from "leaflet";
import { decodePolyline } from "@/lib/geo";
import type { AreaDetail, Data, PlanResult } from "./types";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const INK = "#1A1A1A", ROUTE = "#1F5FA8", DONE = "#2F7D3B", LEFT = "#D0342C", STATION = "#6B3FA0", LANDMARK = "#C48A1B";

type Props = { data: Data; area: number | null; detail: AreaDetail | null; plan: PlanResult | null; loop: number; mile: number | null; hover: number | null; hoverDetail: AreaDetail | null; onPick: (id: number) => void; onHover: (id: number | null) => void };

export function AdminMap({ data, area, detail, plan, loop, mile, hover, hoverDetail, onPick, onHover }: Props) {
  const el = useRef<HTMLDivElement>(null), pick = useRef(onPick), hov = useRef(onHover);
  const home = useRef<{ at: LatLng; zoom: number } | null>(null); // view to go back to after a hover zooms out
  const [ctx, setCtx] = useState<{ L: typeof import("leaflet"); map: LMap; areas: LayerGroup; streets: LayerGroup; glow: LayerGroup; route: LayerGroup; here: LayerGroup } | null>(null);
  useEffect(() => { pick.current = onPick; hov.current = onHover; }, [onPick, onHover]);

  useEffect(() => {
    let dead = false, map: LMap | undefined;
    import("leaflet").then(({ default: L }) => {
      if (dead || !el.current) return;
      map = L.map(el.current, { preferCanvas: true });
      map.attributionControl.setPrefix(false);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', maxZoom: 19, detectRetina: true }).addTo(map);
      map.setView([32.81, -117.13], 11);
      setCtx({ L, map, areas: L.layerGroup().addTo(map), streets: L.layerGroup().addTo(map), glow: L.layerGroup().addTo(map), route: L.layerGroup().addTo(map), here: L.layerGroup().addTo(map) });
    });
    return () => { dead = true; map?.remove(); setCtx(null); };
  }, []);

  // neighborhoods shaded by progress, tracks, fire stations
  useEffect(() => {
    if (!ctx) return;
    const { L, areas } = ctx;
    areas.clearLayers();
    for (const a of data.areas) {
      const p = a.done / a.total, on = a.id === area;
      L.polygon(a.rings.map((r) => [decodePolyline(r)]), { color: on ? INK : "#8C8378", weight: on ? 2 : 1, fillColor: DONE, fillOpacity: on ? 0 : p ? 0.15 + 0.6 * p : 0.04 })
        .bindTooltip(`<strong>${esc(a.name)}</strong><br>${(100 * p).toFixed(1)}% done, ${(a.total - a.done).toLocaleString()} nodes left`, { sticky: true, className: "walks-tip" })
        .on({ click: () => pick.current(a.id), mouseover: () => hov.current(a.id), mouseout: () => hov.current(null) }).addTo(areas);
    }
    if (area === null) L.polyline(data.activities.map((a) => decodePolyline(a.polyline)), { color: DONE, weight: 2.5, interactive: false }).addTo(areas);
    for (const s of data.stations)
      L.circleMarker(s.at, { radius: 5, weight: 1.5, color: "#fff", fillColor: s.visited ? DONE : STATION, fillOpacity: 1 })
        .bindTooltip(`<strong>${esc(s.name)}</strong><br>${s.visited ? `Visited ${s.visited}` : "Not visited yet"}`, { className: "walks-tip" }).addTo(areas);
  }, [ctx, data, area]);

  useEffect(() => {
    if (!ctx) return;
    const { L, map, streets } = ctx, row = data.areas.find((a) => a.id === area);
    streets.clearLayers();
    home.current = null;
    if (row) map.fitBounds(L.latLngBounds(row.rings.flatMap(decodePolyline)), { padding: [16, 16] });
    if (!detail) return;
    L.polyline(detail.left.map(decodePolyline), { color: LEFT, weight: 3, opacity: 0.9, interactive: false }).addTo(streets);
    L.polyline(detail.walked.map(decodePolyline), { color: DONE, weight: 3, interactive: false }).addTo(streets);
    // streets can arrive after a saved plan is drawn; keep the route on top
    for (const g of [ctx.route, ctx.here]) g.eachLayer((l) => { if (l instanceof L.Path) l.bringToFront(); });
  }, [ctx, data, area, detail]);

  // the hovered neighborhood: outline at once, walked and unwalked streets when they load
  useEffect(() => {
    if (!ctx) return;
    const { L, glow } = ctx, row = data.areas.find((a) => a.id === hover);
    glow.clearLayers();
    if (!row) return;
    L.polygon(row.rings.map((r) => [decodePolyline(r)]), { color: INK, weight: 3, fillColor: "#fff", fillOpacity: row.id === area ? 0 : 0.5, interactive: false }).addTo(glow);
    if (hoverDetail && row.id !== area) {
      L.polyline(hoverDetail.left.map(decodePolyline), { color: LEFT, weight: 1.5, interactive: false }).addTo(glow);
      L.polyline(hoverDetail.walked.map(decodePolyline), { color: DONE, weight: 3, interactive: false }).addTo(glow);
    }
    for (const g of [ctx.route, ctx.here]) g.eachLayer((l) => { if (l instanceof L.Path) l.bringToFront(); });
  }, [ctx, data, area, hover, hoverDetail]);

  // hovering a list can point at a neighborhood that's off screen: zoom out to show it, then go back
  useEffect(() => {
    if (!ctx || el.current?.matches(":hover")) return;
    const { L, map } = ctx, row = data.areas.find((a) => a.id === hover);
    if (!row) {
      if (home.current) map.setView(home.current.at, home.current.zoom, { animate: false });
      home.current = null;
      return;
    }
    const b = L.latLngBounds(row.rings.flatMap(decodePolyline));
    if (map.getBounds().contains(b)) return;
    home.current ??= { at: map.getCenter(), zoom: map.getZoom() };
    map.fitBounds(L.latLngBounds(data.areas.flatMap((a) => a.rings.flatMap(decodePolyline))), { animate: false });
  }, [ctx, data, hover]);

  useEffect(() => {
    if (!ctx) return;
    const { L, map, route } = ctx, l = plan?.loops[loop];
    route.clearLayers();
    home.current = null;
    if (!l) return;
    const pts = decodePolyline(l.line);
    L.polyline(pts, { color: "#fff", weight: 8, opacity: 0.9, interactive: false }).addTo(route);
    L.polyline(pts, { color: ROUTE, weight: 4, interactive: false }).addTo(route);
    for (const p of l.places.filter((x) => x.kind === "landmark"))
      L.circleMarker(p.at, { radius: 6, weight: 2, color: "#fff", fillColor: LANDMARK, fillOpacity: 1 }).bindTooltip(`<strong>${esc(p.name)}</strong><br>${esc(p.why)}`, { className: "walks-tip walks-tip-wide" }).addTo(route);
    L.marker(l.park.at, { icon: L.divIcon({ className: "", html: `<div style="background:${INK};color:#fff;border:2px solid #fff;border-radius:4px;width:26px;height:26px;text-align:center;font:700 14px/22px var(--font-inter)">P</div>`, iconSize: [26, 26] }), alt: `Park at ${l.park.corner}` }).addTo(route);
    map.fitBounds(L.latLngBounds(pts), { padding: [24, 24] });
  }, [ctx, plan, loop]);

  // where you'd be at a given mile
  useEffect(() => {
    if (!ctx) return;
    const { L, map, here } = ctx, l = plan?.loops[loop];
    here.clearLayers();
    if (!l || mile === null) return;
    const pts = decodePolyline(l.line), trail = [pts[0]];
    let left = mile * 1609.344;
    for (let i = 1; i < pts.length; i++) {
      const d = map.distance(pts[i - 1], pts[i]);
      if (d >= left) { const t = left / (d || 1); trail.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]); break; }
      left -= d; trail.push(pts[i]);
    }
    L.polyline(trail, { color: INK, weight: 4, interactive: false }).addTo(here);
    L.circleMarker(trail[trail.length - 1], { radius: 8, weight: 3, color: "#fff", fillColor: INK, fillOpacity: 1 }).addTo(here);
  }, [ctx, plan, loop, mile]);

  return (
    <div>
      <div ref={el} role="region" aria-label="Map of San Diego neighborhoods, walked streets and the planned route" className="walks-map relative z-0 h-[60vh] min-h-[380px] w-full rounded-sm border border-rule bg-cream-dark lg:h-[calc(100vh-9rem)]" />
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {[[DONE, "Walked"], [LEFT, "Still to walk"], [ROUTE, "Planned route"], [STATION, "Fire station to visit"], [LANDMARK, "Landmark on route"]].map(([c, t]) => (
          <li key={t} className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: c }} />{t}</li>
        ))}
      </ul>
    </div>
  );
}
