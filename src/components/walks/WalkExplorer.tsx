"use client";

import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useEffect, useMemo, useRef, useState } from "react";
import { decodePolyline, dist, type LatLng } from "@/lib/geo";
import { TILE_ATTR, TILE_URL } from "@/lib/walks";

type Area = { name: string; pct: number; totalMi: number; rings: string[] };
export type ExplorerWalk = { id: string; date: string; areas: string[]; track: string; distance: number; moving_time: number; new_m: number };
type Layers = { all?: Leaflet.Polyline; ghost?: Leaflet.Polyline; casing?: Leaflet.Polyline; done?: Leaflet.Polyline; start?: Leaflet.CircleMarker; dot?: Leaflet.CircleMarker };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const mi = (m: number) => (m / 1609.344).toFixed(1);
const clock = (s: number) => { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h}h ${m}m` : `${m}m`; };

export function WalkExplorer({ areas, walked, walks }: { areas: Area[]; walked: string[]; walks: ExplorerWalk[] }) {
  const el = useRef<HTMLDivElement>(null);
  const L = useRef<typeof Leaflet>(null);
  const map = useRef<Leaflet.Map>(null);
  const layers = useRef<Layers>({});
  const [ready, setReady] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [p, setP] = useState(1); // replay progress 0..1
  const [playing, setPlaying] = useState(false);
  const pRef = useRef(p);
  useEffect(() => { pRef.current = p; }, [p]);

  // pick a walk (or null for all) and start its replay from the beginning
  const choose = (id: string | null) => {
    const play = !!id && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    pRef.current = play ? 0 : 1;
    setSel(id); setP(pRef.current); setPlaying(play);
  };
  const chooseRef = useRef(choose);
  useEffect(() => { chooseRef.current = choose; });

  const walk = walks.find((w) => w.id === sel);
  const route = useMemo(() => {
    if (!walk) return null;
    const pts = decodePolyline(walk.track), cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
    return { pts, cum, len: cum[cum.length - 1] || 1 };
  }, [walk]);

  // the map, once
  useEffect(() => {
    let dead = false;
    import("leaflet").then(({ default: lf }) => {
      if (dead || !el.current) return;
      L.current = lf;
      const m = (map.current = lf.map(el.current, { scrollWheelZoom: false, zoomControl: false }));
      lf.control.zoom({ position: "topright" }).addTo(m);
      m.attributionControl.setPrefix(false);
      lf.tileLayer(TILE_URL, { attribution: TILE_ATTR, maxZoom: 19 }).addTo(m);
      const maxPct = Math.max(...areas.map((a) => a.pct), 1);
      for (const a of areas)
        lf.polygon(a.rings.map((r) => [decodePolyline(r)]), {
          color: a.pct > 0 ? "#6E8560" : "#B9B0A4", weight: a.pct > 0 ? 1.2 : 0.6, dashArray: a.pct > 0 ? undefined : "3 4",
          fillColor: "#7A9A6A", fillOpacity: a.pct > 0 ? 0.1 + 0.3 * (a.pct / maxPct) : 0.02,
        }).bindTooltip(`<strong>${esc(a.name)}</strong><br>${a.pct.toFixed(1)}% of ${a.totalMi.toFixed(0)} mi of streets`, { sticky: true, className: "walks-tip" }).addTo(m);
      const all = (layers.current.all = lf.polyline(walked.map(decodePolyline), { color: "#C65D3A", weight: 3, opacity: 0.95, lineCap: "round", interactive: false }).addTo(m));
      m.fitBounds(all.getBounds(), { padding: [40, 40] });
      setReady(true);
    });
    return () => { dead = true; map.current?.remove(); map.current = null; };
  }, [areas, walked]);

  // "Replay walk" links on the cards below
  useEffect(() => {
    const pick = (id: string | null) => { if (id && walks.some((w) => w.id === id)) chooseRef.current(id); };
    pick(new URLSearchParams(location.search).get("walk"));
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="?walk="]');
      if (!a) return;
      e.preventDefault();
      pick(new URLSearchParams(a.getAttribute("href")!.split("#")[0]).get("walk"));
      document.getElementById("explore")?.scrollIntoView({ behavior: "smooth" });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [walks]);

  // switch walk: redraw layers and start the replay
  useEffect(() => {
    const lf = L.current, m = map.current, ly = layers.current;
    if (!ready || !lf || !m) return;
    for (const k of ["ghost", "casing", "done", "start", "dot"] as const) { ly[k]?.remove(); ly[k] = undefined; }
    if (!route) {
      if (location.search) history.replaceState(null, "", location.pathname);
      ly.all?.setStyle({ opacity: 0.95, weight: 3 });
      m.flyToBounds(ly.all!.getBounds(), { padding: [40, 40], duration: 0.8 });
      return;
    }
    history.replaceState(null, "", `?walk=${sel}#explore`);
    ly.all?.setStyle({ opacity: 0.3, weight: 2 });
    ly.ghost = lf.polyline(route.pts, { color: "#C65D3A", weight: 4, opacity: 0.35, dashArray: "1 7", lineCap: "round", interactive: false }).addTo(m);
    ly.casing = lf.polyline([], { color: "#fff", weight: 9, opacity: 0.9, lineCap: "round", lineJoin: "round", interactive: false }).addTo(m);
    ly.done = lf.polyline([], { color: "#B4482A", weight: 5, lineCap: "round", lineJoin: "round", interactive: false }).addTo(m);
    ly.start = lf.circleMarker(route.pts[0], { radius: 6, color: "#fff", weight: 2, fillColor: "#2F6B4F", fillOpacity: 1 }).bindTooltip("Start").addTo(m);
    ly.dot = lf.circleMarker(route.pts[0], { radius: 8, color: "#fff", weight: 3, fillColor: "#1A1A1A", fillOpacity: 1, interactive: false }).addTo(m);
    m.flyToBounds(ly.ghost.getBounds(), { padding: [48, 48], maxZoom: 16, duration: 0.8 });
  }, [ready, sel, route]);

  // draw progress up to `at` metres
  const at = route ? p * route.len : 0;
  useEffect(() => {
    const ly = layers.current;
    if (!route || !ly.done) return;
    const n = route.pts.length;
    let i = route.cum.findIndex((c) => c >= at);
    i = Math.min(Math.max(i < 0 ? n - 1 : i, 1), n - 1);
    const a = route.pts[i - 1] ?? route.pts[0], b = route.pts[i] ?? route.pts[0];
    const seg = route.cum[i] - route.cum[i - 1] || 1, t = Math.min(1, Math.max(0, (at - route.cum[i - 1]) / seg));
    const head: LatLng = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const line = [...route.pts.slice(0, i), head];
    ly.done.setLatLngs(line); ly.casing?.setLatLngs(line); ly.dot?.setLatLng(head);
  }, [route, at]);

  // play loop: ~5s plus 1s per mile, capped at 16s
  useEffect(() => {
    if (!playing || !route) return;
    const ms = Math.min(16000, 5000 + (route.len / 1609.344) * 1000);
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      const n = Math.min(1, pRef.current + (now - last) / ms);
      last = now; pRef.current = n;
      setP(n);
      if (n >= 1) setPlaying(false); else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, route]);

  const btn = (on: boolean) => `w-full rounded-lg px-3 py-2.5 text-left transition-colors ${on ? "bg-charcoal text-cream" : "hover:bg-cream-dark"}`;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-2xl border border-rule bg-white/60 shadow-[0_1px_2px_rgb(0_0_0/0.04)] lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="relative">
        <div ref={el} role="img" aria-label="Map of every San Diego street walked so far, with neighborhoods shaded by coverage"
          className="walks-map h-[62vh] min-h-[420px] w-full bg-cream-dark" />
        {walk && route && (
          <div className="absolute inset-x-3 bottom-6 z-[1000] rounded-xl border border-rule bg-white/95 p-3 shadow-lg sm:inset-x-auto sm:left-3 sm:w-[380px]">
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => { if (p >= 1) { pRef.current = 0; setP(0); } setPlaying(!playing); }}
                aria-label={playing ? "Pause replay" : "Play replay"}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-terracotta text-white transition-colors hover:bg-terracotta-hover">
                {playing
                  ? <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><rect x="2" y="1" width="3.5" height="12" rx="1" fill="currentColor" /><rect x="8.5" y="1" width="3.5" height="12" rx="1" fill="currentColor" /></svg>
                  : <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5v11l9.5-5.5z" fill="currentColor" /></svg>}
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="truncate font-medium text-charcoal">{walk.date}</span>
                  <span className="shrink-0 tabular-nums text-charcoal-light">{mi(at)} / {mi(route.len)} mi</span>
                </div>
                <input type="range" min={0} max={1000} value={Math.round(p * 1000)} aria-label="Replay position"
                  onChange={(e) => { setPlaying(false); setP(Number(e.target.value) / 1000); }}
                  className="walks-range mt-1.5 w-full" style={{ ["--p" as string]: `${p * 100}%` }} />
                <p className="mt-0.5 text-[11px] text-muted tabular-nums">about {clock(p * walk.moving_time)} in · {walk.areas.join(" · ") || "San Diego"}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex max-h-[50vh] min-h-0 flex-col border-t border-rule lg:max-h-none lg:border-l lg:border-t-0">
        <p className="px-4 pt-4 text-xs font-medium uppercase tracking-wider text-muted">Pick a walk to replay it</p>
        <ul className="mt-2 flex-1 space-y-1 overflow-y-auto px-2 pb-3 lg:h-0">
          <li>
            <button type="button" className={btn(!sel)} onClick={() => choose(null)}>
              <span className="block text-sm font-medium">All walks</span>
              <span className={`block text-xs ${!sel ? "text-cream/70" : "text-muted"}`}>Every street so far</span>
            </button>
          </li>
          {walks.map((w) => (
            <li key={w.id}>
              <button type="button" className={btn(sel === w.id)} onClick={() => choose(w.id)}>
                <span className="flex justify-between gap-2 text-sm font-medium"><span>{w.date}</span><span className="tabular-nums">{mi(w.distance)} mi</span></span>
                <span className={`flex justify-between gap-2 text-xs ${sel === w.id ? "text-cream/70" : "text-muted"}`}>
                  <span className="truncate">{w.areas.join(" · ") || "San Diego"}</span>
                  <span className={`shrink-0 tabular-nums ${sel === w.id ? "" : "text-terracotta"}`}>+{mi(w.new_m)} new</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
