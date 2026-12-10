"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { decodePolyline } from "@/lib/geo";

type Area = { name: string; pct: number; walkedMi: number; totalMi: number; rings: string[] };

// ponytail: OSM's public tiles (light use, attributed), toned down in CSS; switch to a keyed provider if traffic grows
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function WalksMap({ areas, walked }: { areas: Area[]; walked: string[] }) {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let dead = false, map: import("leaflet").Map | undefined;
    import("leaflet").then(({ default: L }) => {
      if (dead || !el.current) return;
      map = L.map(el.current, { scrollWheelZoom: false });
      L.tileLayer(TILES, { attribution: ATTR, maxZoom: 19 }).addTo(map);

      const maxPct = Math.max(...areas.map((a) => a.pct), 1);
      for (const a of areas) {
        const visited = a.pct > 0;
        L.polygon(a.rings.map((r) => [decodePolyline(r)]), {
          color: visited ? "#7A8B6C" : "#B9B0A4",
          weight: visited ? 1.25 : 0.75,
          dashArray: visited ? undefined : "3 4",
          fillColor: "#8A9A7B",
          fillOpacity: visited ? 0.1 + 0.35 * (a.pct / maxPct) : 0,
        })
          .bindTooltip(
            `<strong>${esc(a.name)}</strong><br>${a.pct.toFixed(1)}% of ${a.totalMi.toFixed(0)} mi of streets`,
            { sticky: true, className: "walks-tip" },
          )
          .addTo(map);
      }

      const lines = walked.map(decodePolyline);
      const walkedLayer = L.polyline(lines, { color: "#C65D3A", weight: 3, opacity: 0.95, lineCap: "round", lineJoin: "round", interactive: false }).addTo(map);
      if (lines.length) map.fitBounds(walkedLayer.getBounds(), { padding: [32, 32] });
      else map.setView([32.78, -117.15], 11);
    });
    return () => { dead = true; map?.remove(); };
  }, [areas, walked]);

  return (
    <div
      ref={el}
      role="img"
      aria-label="Map of every San Diego street walked so far, with neighborhoods shaded by coverage"
      className="walks-map h-[68vh] min-h-[420px] w-full rounded-sm border border-rule bg-cream-dark"
    />
  );
}
