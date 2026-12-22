"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { decodePolyline, type LatLng } from "@/lib/geo";
import { AdminMap, same } from "./AdminMap";
import type { AreaDetail, AreaRow, Data, LoopRow, PlanResult, Station } from "./types";

const n = (x: number, d = 0) => x.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (a: number, b: number) => { const p = b ? (100 * a) / b : 0; return `${p >= 99.95 ? (a === b ? "100" : "99.9") : p >= 10 || p === 0 ? p.toFixed(0) : p.toFixed(1)}%`; };
const hm = (min: number) => { const h = Math.floor(Math.round(min) / 60), m = Math.round(min) % 60; return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`; };
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const TIMES = Array.from({ length: 47 }, (_, i) => 20 + 10 * i); // 20 minutes to 8 hours
const SAVED = "walk-plan";

// places to check off by hand
const KINDS = ["station", "yard"] as const;
type Kind = (typeof KINDS)[number];
const LABEL: Record<Kind, { one: string; many: string; cap: string }> = {
  station: { one: "Fire station", many: "fire stations", cap: "Fire stations" },
  yard: { one: "City work yard", many: "city work yards", cap: "City work yards" },
};
const of = (xs: Station[], k: string) => xs.filter((s) => s.kind === k);
const short = (s: Station) => s.name.replace(/^.*Fire Station /, "");
const progressOf = (xs: Station[], k: Kind) => { const all = of(xs, k), seen = all.filter((s) => s.visited).length; return `${seen} visited, ${all.length - seen} to go.`; };

const card = "rounded-sm border border-rule bg-white/60 p-4";
const btn = "inline-flex min-h-11 items-center justify-center rounded-sm px-4 font-medium disabled:opacity-60";

function gpx(name: string, l: LoopRow) {
  const x = (s: string) => s.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const pts = decodePolyline(l.line).map(([a, b]) => `<trkpt lat="${a}" lon="${b}"/>`).join("");
  const wpt = l.places.map((p) => `<wpt lat="${p.at[0]}" lon="${p.at[1]}"><name>${x(p.name)}</name><desc>${x(p.why)}</desc></wpt>`).join("");
  const url = URL.createObjectURL(new Blob([`<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="walk-planner" xmlns="http://www.topografix.com/GPX/1/1">${wpt}<trk><name>${x(name)}</name><trkseg>${pts}</trkseg></trk></gpx>`], { type: "application/gpx+xml" }));
  Object.assign(document.createElement("a"), { href: url, download: `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.gpx` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function Dashboard({ data: given, strava }: { data: Data; strava: boolean }) {
  const router = useRouter();
  const [area, setArea] = useState<number | null>(null), [minutes, setMinutes] = useState(120);
  const [detail, setDetail] = useState<AreaDetail | null>(null), [plan, setPlan] = useState<PlanResult | null>(null);
  const [loop, setLoop] = useState(0), [mile, setMile] = useState<number | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [note, setNote] = useState(""), [syncing, setSyncing] = useState(false);
  const [hover, setHover] = useState<number | null>(null), [hoverDetail, setHoverDetail] = useState<{ id: number; detail: AreaDetail } | null>(null);
  const [spot, setSpot] = useState<LatLng | null>(null), [picking, setPicking] = useState(false);
  const [checks, setChecks] = useState<Record<string, string | null>>({}); // places just ticked, until the server has them
  const data = useMemo(() => ({ ...given, stations: given.stations.map((s) => (s.id in checks ? { ...s, visited: checks[s.id] } : s)) }), [given, checks]);
  const moved = plan !== null && loop === 0 && !same(plan.spot, spot);
  const result = useRef<HTMLDivElement>(null);

  // neighborhood streets, kept until new walks arrive
  const cache = useRef(new Map<number, Promise<AreaDetail>>());
  const load = useCallback((id: number) => {
    let p = cache.current.get(id);
    if (!p) {
      p = fetch(`/walks/admin/api/area/?id=${id}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error("area"))));
      cache.current.set(id, p);
      p.catch(() => cache.current.delete(id));
    }
    return p;
  }, []);

  const pick = useCallback((id: number | null) => { setArea(id); setDetail(null); setPlan((p) => (p && p.areaId === id ? p : null)); setLoop(0); setMile(null); setError(""); setSpot(null); setPicking(false); }, []);

  // the last plan survives a reload, so it's still there when you get to the start
  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem(SAVED) ?? "null") as PlanResult | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage only exists in the browser
      if (p?.loops) { setArea(p.areaId); setMinutes(p.minutes); setSpot(p.spot ?? null); setPlan(p); }
    } catch { /* unreadable: start fresh */ }
  }, []);

  useEffect(() => {
    if (area === null) return;
    let dead = false;
    load(area).then((d) => { if (!dead) setDetail(d); }).catch(() => { if (!dead) setError("Couldn't load that neighborhood. Reload the page to try again."); });
    return () => { dead = true; };
  }, [area, load]);

  // a short pause, so sweeping across the list doesn't load every neighborhood
  useEffect(() => {
    if (hover === null) return;
    let dead = false;
    const t = setTimeout(() => load(hover).then((d) => { if (!dead) setHoverDetail({ id: hover, detail: d }); }).catch(() => { /* the outline still shows */ }), 80);
    return () => { dead = true; clearTimeout(t); };
  }, [hover, load]);

  const placeCar = useCallback((at: LatLng) => { setSpot(at); setPicking(false); setLoop(0); setError(""); }, []);
  function parkedHere() {
    setError("");
    if (!navigator.geolocation) { setError("This browser can't share your location. Choose the spot on the map."); return; }
    navigator.geolocation.getCurrentPosition((p) => placeCar([p.coords.latitude, p.coords.longitude]), () => setError("Couldn't get your location. Choose the spot on the map."), { enableHighAccuracy: true, timeout: 15000 });
  }

  async function checkStation(id: string, done: boolean) {
    const date = done ? new Date().toLocaleDateString("en-CA") : null, was = data.stations.find((s) => s.id === id)?.visited ?? null;
    setChecks((c) => ({ ...c, [id]: date })); setNote("");
    const r = await fetch("/walks/admin/api/station/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, date }) }).catch(() => null);
    if (!r?.ok) { setChecks((c) => ({ ...c, [id]: was })); setNote("Couldn't save that visit. Try again."); }
  }

  async function makePlan(e?: React.FormEvent) {
    e?.preventDefault();
    if (area === null) { setError("Pick a neighborhood first."); return; }
    setBusy(true); setError(""); setPicking(false); setLoop(0); setMile(null);
    try {
      const r = await fetch("/walks/admin/api/plan/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ area, minutes, park: spot }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      const p: PlanResult = { ...j, areaId: area, minutes, spot };
      setPlan(p);
      try { localStorage.setItem(SAVED, JSON.stringify(p)); } catch { /* storage full or off */ }
      setTimeout(() => result.current?.focus(), 0);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Planning failed. Try again.");
    } finally { setBusy(false); }
  }

  async function sync() {
    setSyncing(true); setNote("Checking Strava, about 10 seconds…");
    const r = await fetch("/walks/admin/api/sync/", { method: "POST" }).catch(() => null), j = await r?.json().catch(() => null);
    setSyncing(false);
    setNote(r?.ok ? (j.added ? `Added ${j.added} new ${j.added === 1 ? "activity" : "activities"}.` : "Already up to date.") : j?.error ?? "Update failed. Try again.");
    if (r?.ok && j.added) { cache.current.clear(); setHoverDetail(null); if (area !== null) load(area).then(setDetail).catch(() => setDetail(null)); setPlan(null); localStorage.removeItem(SAVED); router.refresh(); }
  }

  const sum = useMemo(() => data.areas.reduce((s, a) => ({ done: s.done + a.done, total: s.total + a.total, miles: s.miles + a.milesLeft, walks: s.walks + a.walksLeft, started: s.started + (a.done ? 1 : 0), finished: s.finished + (a.done === a.total ? 1 : 0) }), { done: 0, total: 0, miles: 0, walks: 0, started: 0, finished: 0 }), [data]);
  const row = data.areas.find((a) => a.id === area) ?? null;
  const last = data.activities[0];

  return (
    <div className="mx-auto max-w-[1500px] px-4 pt-24 pb-16 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em]">Every street in San Diego</h1>
          <p className="text-sm text-muted">{last ? `Includes ${data.activities.length} walks and runs, the latest from ${day(last.date)}.` : "No walks loaded yet."}</p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span role="status" className="text-muted">{note || (strava ? "" : "Strava isn't connected, so new walks won't appear yet.")}</span>
          {strava && <button onClick={sync} disabled={syncing} className={`${btn} bg-charcoal text-white`}>{syncing ? "Updating…" : "Get most recent updates"}</button>}
          <form action="/walks/admin/api/logout/" method="post"><button className={`${btn} text-muted hover:text-charcoal`}>Sign out</button></form>
        </div>
      </div>

      <div className="mt-5">
        <div className="h-3 w-full overflow-hidden rounded-full bg-cream-dark" role="img" aria-label={`${pct(sum.done, sum.total)} of street nodes walked`}><div className="h-full bg-sage" style={{ width: `${(100 * sum.done) / sum.total}%` }} /></div>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
          <Stat v={pct(sum.done, sum.total)} l="of the city done" />
          <Stat v={n(sum.done)} l={`of ${n(sum.total)} nodes walked`} />
          <Stat v={n(sum.miles)} l="miles left to walk (estimate)" />
          <Stat v={n(sum.walks)} l={`walks left, averaging ${n(sum.miles / Math.max(1, sum.walks), 0)} miles`} />
          {KINDS.map((k) => <Stat key={k} v={`${of(data.stations, k).filter((s) => s.visited).length} of ${of(data.stations, k).length}`} l={`${LABEL[k].many} visited`} />)}
          <Stat v={`${sum.started} of ${data.areas.length}`} l={`neighborhoods started, ${sum.finished} finished`} />
        </dl>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(400px,460px)_1fr]">
        <div className="order-2 space-y-5 lg:order-1">
          <form onSubmit={makePlan} className={card}>
            <h2 className="text-lg font-semibold">Plan a walk</h2>
            <label className="mt-3 block text-sm text-muted" htmlFor="area">Neighborhood</label>
            <select id="area" value={area ?? ""} onChange={(e) => pick(e.target.value === "" ? null : Number(e.target.value))} className="mt-1 h-11 w-full rounded-sm border border-rule bg-white px-2 text-base">
              <option value="">Choose one</option>
              {[...data.areas].sort((a, b) => a.name.localeCompare(b.name)).map((a) => <option key={a.id} value={a.id}>{a.name} ({pct(a.done, a.total)})</option>)}
            </select>
            <label className="mt-3 block text-sm text-muted" htmlFor="time">Time to walk</label>
            <select id="time" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="mt-1 h-11 w-full rounded-sm border border-rule bg-white px-2 text-base">
              {TIMES.map((t) => <option key={t} value={t}>{hm(t)} (about {n((t / 60) * data.mph, 1)} miles)</option>)}
            </select>
            <p className="mt-3 text-sm text-muted" id="park">Parking</p>
            <p className="text-sm" aria-live="polite">{picking ? "Click the map where you can park." : spot ? "Starting from the spot you set. Drag the P on the map to fine-tune it." : "The planner picks an easy corner. You can set your own."}</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="park">
              <button type="button" disabled={area === null} aria-pressed={picking} onClick={() => setPicking((p) => !p)} className={`${btn} border text-sm ${picking ? "border-terracotta bg-terracotta/10" : "border-rule bg-white"}`}>{picking ? "Cancel" : "Choose on map"}</button>
              <button type="button" disabled={area === null} onClick={parkedHere} className={`${btn} border border-rule bg-white text-sm`}>I&rsquo;m parked here</button>
              {spot && <button type="button" onClick={() => setSpot(null)} className={`${btn} text-sm text-muted hover:text-charcoal`}>Clear</button>}
            </div>
            <button disabled={busy} className={`${btn} mt-4 w-full bg-terracotta text-white hover:bg-terracotta-hover`}>{busy ? "Planning, up to a minute…" : "Plan my walk"}</button>
            {error && <p role="alert" className="mt-3 text-sm text-terracotta">{error}</p>}
          </form>

          {plan && <div ref={result} tabIndex={-1} className="space-y-5 outline-none"><PlanView plan={plan} loop={loop} setLoop={(i) => { setLoop(i); setMile(null); }} mile={mile} setMile={setMile} stations={data.stations} check={checkStation} /></div>}
          {!plan && row && <AreaCard row={row} detail={detail} stations={data.stations} />}
          {!plan && !row && <Suggestions areas={data.areas} pick={pick} hover={setHover} />}
          <AreaTable areas={data.areas} stations={data.stations} hover={setHover} pick={(id) => { pick(id); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
        </div>
        <div className="order-1 lg:sticky lg:top-20 lg:order-2 lg:self-start">
          {(moved || (busy && plan)) && (
            <div role="status" className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-rule bg-white p-2 pl-3 text-sm">
              <span>{busy ? "Rebuilding your walk, up to a minute…" : spot ? "New parking spot. The route still starts at the old one." : "Parking spot cleared."}</span>
              {!busy && <span className="flex gap-2"><button onClick={() => setSpot(plan?.spot ?? null)} className={`${btn} text-muted hover:text-charcoal`}>Undo</button><button onClick={() => makePlan()} className={`${btn} bg-terracotta text-white hover:bg-terracotta-hover`}>Update my walk</button></span>}
            </div>
          )}
          <AdminMap data={data} spot={spot} picking={picking} onSpot={placeCar} area={area} detail={detail} plan={plan} loop={loop} mile={mile} hover={hover} hoverDetail={hoverDetail?.id === hover ? hoverDetail.detail : null} onPick={pick} onHover={setHover} />
        </div>
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-2">
        <section>
          <h2 className="text-lg font-semibold">Fire stations</h2>
          <p className="text-sm text-muted">{progressOf(data.stations, "station")} Tap a station once you&rsquo;ve stopped in; tap again to undo.</p>
          <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(3.5rem,1fr))] gap-1.5 text-center text-sm">
            {of(data.stations, "station").map((s) => (
              <li key={s.id}>
                <button aria-pressed={!!s.visited} onClick={() => checkStation(s.id, !s.visited)} title={`${s.name}, ${s.why}${s.visited ? `, visited ${day(s.visited)}` : s.passed ? `, walked past ${day(s.passed)}` : ""}`}
                  className={`min-h-11 w-full rounded-sm border py-2 tabular-nums ${s.visited ? "border-sage bg-sage/30 font-medium" : "border-rule text-muted hover:border-charcoal"}`}>
                  <span className="sr-only">Station </span>{s.visited ? "✓ " : ""}{short(s)}
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="text-lg font-semibold">Walk log</h2>
          <div className="mt-3 max-h-96 overflow-auto border-y border-rule">
            <table className="w-full text-sm tabular-nums">
              <thead className="sticky top-0 bg-cream text-left text-muted"><tr><th className="py-2 font-normal">Date</th><th className="font-normal">Activity</th><th className="text-right font-normal">Miles</th><th className="text-right font-normal">New nodes</th><th className="text-right font-normal">Per mile</th></tr></thead>
              <tbody>{data.activities.map((a) => <tr key={a.id} className="border-t border-rule"><td className="py-2">{day(a.date)}</td><td>{a.sport}</td><td className="text-right">{n(a.miles, 1)}</td><td className="text-right">{n(a.newNodes)}</td><td className="text-right">{n(a.newNodes / Math.max(a.miles, 0.1))}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
        <VisitList stations={data.stations} areas={data.areas} check={checkStation} />
      </div>
      {data.closed.length > 0 && (
        <details className="mt-10 max-w-3xl text-sm"><summary className="min-h-11 cursor-pointer text-lg font-semibold">Streets that look closed to the public ({data.closed.length})</summary>
          <p className="text-muted">CityStrides counts these {n(data.closed.reduce((s, c) => s + c[2], 0))} nodes, but the map data shows no public way in: gates, military land, utility roads. They stay in your totals and out of your routes.</p>
          <ul className="mt-2 max-h-96 overflow-auto border-y border-rule">{data.closed.map(([a, street, count, lat, lng]) => <li key={`${a}${street}${lat}`} className="flex justify-between gap-3 border-b border-rule py-1.5"><span>{street}, <span className="text-muted">{data.areas.find((x) => x.id === a)?.name}</span></span><span className="shrink-0 tabular-nums text-muted">{n(count)} {count === 1 ? "node" : "nodes"} <a href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`} target="_blank" rel="noopener noreferrer" className="ml-2 underline underline-offset-2 hover:text-charcoal">Look<span className="sr-only"> at {street} on a map</span></a></span></li>)}</ul>
        </details>
      )}
      <p className="mt-10 max-w-3xl text-xs text-muted">Street nodes come from OpenStreetMap and are matched to your Strava tracks within 25 meters. The streets counted are the ones CityStrides counts. Its own node total is higher because it counts a corner once for every street that meets there.</p>
    </div>
  );
}

function Stat({ v, l }: { v: string; l: string }) {
  return <div className="flex flex-col-reverse justify-end"><dt className="text-sm text-muted">{l}</dt><dd className="text-2xl font-semibold tabular-nums tracking-[-0.02em]">{v}</dd></div>;
}

const Source = ({ url }: { url?: string }) => (url ? <a href={url} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap text-muted underline underline-offset-2 hover:text-charcoal">Source</a> : null);

function PlanView({ plan, loop, setLoop, mile, setMile, stations, check }: { plan: PlanResult; loop: number; setLoop: (i: number) => void; mile: number | null; setMile: (m: number | null) => void; stations: Data["stations"]; check: (id: string, done: boolean) => void }) {
  const l = plan.loops[loop], today = loop === 0, visited = new Set(stations.filter((s) => s.visited).map((s) => s.id)), newStations = l.places.filter((p) => p.kind !== "landmark" && !visited.has(p.id));
  const time = (m: number) => hm((m / plan.mph) * 60), name = `${plan.area} ${today ? "walk" : `later walk ${loop}`}`;
  const extra = plan.loops[0].miles + plan.milesLeft - plan.milesLeftWithout;
  const finishes = plan.after === plan.total;
  return (
    <>
      <section className={card} aria-label="Route">
        <div className="flex items-baseline justify-between gap-3"><h2 className="text-lg font-semibold">{today ? "Your walk" : `Later walk ${loop}`}</h2><span className="text-sm text-muted">{plan.area}</span></div>
        <dl className="mt-3 grid grid-cols-3 gap-3">
          <Stat v={`${n(l.miles, 1)} mi`} l={time(l.miles)} />
          <Stat v={n(l.nodes)} l="new nodes" />
          <Stat v={n(l.nodes / l.miles)} l="nodes per mile" />
        </dl>
        <p className="mt-3 text-sm"><strong>Park at {l.park.corner}.</strong> The loop ends back at your car.{today && " Can\u2019t park there? Drag the P on the map."} {n(100 * Math.min(1, l.newMiles / l.miles))}% of it is streets you haven&rsquo;t walked.</p>
        {today && plan.spot && l.miles < 0.7 * (plan.minutes / 60) * plan.mph && <p className="mt-3 rounded-sm bg-terracotta/10 p-2 text-sm">This is shorter than you asked for. Most of what&rsquo;s left is too far from this parking spot, so a closer one would cover more.</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={() => gpx(name, l)} className={`${btn} bg-charcoal text-white`}>Download GPX</button>
          <a href={`https://www.google.com/maps/dir/?api=1&destination=${l.park.at.join(",")}`} target="_blank" rel="noopener noreferrer" className={`${btn} border border-rule bg-white`}>Drive there</a>
        </div>
        <label className="mt-4 block text-sm text-muted" htmlFor="mile">Follow the route: mile {n(mile ?? 0, 1)}</label>
        <input id="mile" type="range" min={0} max={l.miles} step={0.05} value={mile ?? 0} onChange={(e) => setMile(Number(e.target.value))} className="h-8 w-full accent-terracotta" />
        <details className="mt-2 text-sm"><summary className="min-h-8 cursor-pointer">Turn-by-turn directions</summary>
          <ol className="mt-2 max-h-72 overflow-auto border-t border-rule">{l.cues.map((c, i) => <li key={i} className="flex gap-3 border-b border-rule py-1.5"><span className="w-9 shrink-0 tabular-nums text-muted">{n(c.m, 1)}</span>{c.text}</li>)}</ol>
        </details>
      </section>

      {today && (
        <section className={card} aria-label="Effect on the neighborhood">
          <h2 className="font-semibold">{finishes ? `This finishes ${plan.area}` : `${plan.area}: ${pct(plan.before, plan.total)} to ${pct(plan.after, plan.total)}`}</h2>
          <p className="mt-1 text-sm">{finishes ? "Nothing is left here after this walk." : `After this, ${plan.loops.length - 1} more ${plan.loops.length === 2 ? "walk" : "walks"} and about ${n(plan.milesLeft)} miles finish the neighborhood.`}{" "}
            {extra > 0.3 ? `Going out for this length adds about ${n(extra, 1)} miles overall compared with long walks only.` : "It leaves no extra walking for later."}</p>
          {plan.unreachable > 0 && <p className="mt-2 text-sm text-muted">{n(plan.unreachable)} nodes here can&rsquo;t be reached on public streets in the map data.</p>}
        </section>
      )}

      <section className={card} aria-label="Worth stopping for">
        <h2 className="font-semibold">Worth stopping for</h2>
        {l.places.length ? (
          <ol className="mt-2 space-y-3 text-sm">{l.places.map((p) => (
            <li key={p.id} className="flex gap-3"><span className="w-12 shrink-0 tabular-nums text-muted">mi {n(p.mile, 1)}</span><div><strong>{p.name}</strong>{p.kind !== "landmark" && <span className="ml-2 rounded-full bg-cream-dark px-2 py-0.5 text-xs">{LABEL[p.kind].one}</span>}<p>{p.why} <Source url={p.source} /></p>{p.kind !== "landmark" && <button aria-pressed={visited.has(p.id)} onClick={() => check(p.id, !visited.has(p.id))} className={`mt-1.5 min-h-11 rounded-sm border px-3 ${visited.has(p.id) ? "border-sage bg-sage/30" : "border-rule bg-white"}`}>{visited.has(p.id) ? "✓ Visited" : "Mark as visited"}</button>}</div></li>
          ))}</ol>
        ) : <p className="mt-1 text-sm text-muted">No landmarks on record along this loop.</p>}
        {today && plan.nearby.length > 0 && <details className="mt-3 text-sm"><summary className="min-h-8 cursor-pointer">Close by, not on the route ({plan.nearby.length})</summary><ul className="mt-2 space-y-2">{plan.nearby.map((p) => <li key={p.id}><strong>{p.name}</strong>, {n(p.off / 1609.344, 1)} mi away. {p.why} <Source url={p.source} /></li>)}</ul></details>}
      </section>

      <section className={card} aria-label="For the video">
        <h2 className="font-semibold">For the video</h2>
        {plan.story && <p className="mt-2">{plan.story.hook}</p>}
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">
          {today && <li>{finishes ? `Last walk in ${plan.area}: every street done.` : `${plan.area} goes from ${pct(plan.before, plan.total)} to ${pct(plan.after, plan.total)}.`}</li>}
          {newStations.map((s, i) => { const all = of(stations, s.kind); return <li key={s.id}>{s.name} {today ? `is ${LABEL[s.kind as Kind].one.toLowerCase()} ${all.filter((x) => x.visited).length + newStations.slice(0, i + 1).filter((x) => x.kind === s.kind).length} of ${all.length}` : "is still to visit"}.</li>; })}
          {plan.story?.facts.map((f) => <li key={f.text}>{f.text} <Source url={f.source_url} /></li>)}
        </ul>
      </section>

      {plan.loops.length > 1 && (
        <section className={card} aria-label="All walks needed here">
          <h2 className="font-semibold">The full plan for {plan.area}</h2>
          <p className="mt-1 text-sm text-muted">Plan again after each walk; the later ones adjust to what you covered.</p>
          <ul className="mt-2 space-y-1.5">{plan.loops.map((x, i) => (
            <li key={i}><button aria-pressed={i === loop} onClick={() => setLoop(i)} className={`flex min-h-11 w-full items-center justify-between rounded-sm border px-3 text-left text-sm ${i === loop ? "border-terracotta bg-terracotta/10" : "border-rule bg-white"}`}><span>{i ? `Later walk ${i}` : "Your walk"}</span><span className="tabular-nums text-muted">{n(x.miles, 1)} mi, {n(x.nodes)} nodes{KINDS.filter((k) => x.places.some((p) => p.kind === k)).map((k) => `, ${LABEL[k].one.toLowerCase()}`).join("")}</span></button></li>
          ))}</ul>
        </section>
      )}
    </>
  );
}

function AreaCard({ row, detail, stations }: { row: AreaRow; detail: AreaDetail | null; stations: Data["stations"] }) {
  const here = stations.filter((s) => s.area === row.id);
  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">{row.name}</h2>
      <dl className="mt-3 grid grid-cols-3 gap-3"><Stat v={pct(row.done, row.total)} l="done" /><Stat v={n(row.total - row.done)} l="nodes left" /><Stat v={`${n(row.milesLeft)} mi`} l="left, estimate" /></dl>
      {KINDS.map((k) => { const all = of(here, k), left = all.filter((s) => !s.visited); return all.length > 0 && <p key={k} className="mt-3 text-sm">{left.length ? `${LABEL[k].cap} to visit: ${left.map(short).join(", ")}.` : `All ${LABEL[k].many} here are visited.`}</p>; })}
      {detail?.story && <><p className="mt-3">{detail.story.hook}</p><ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">{detail.story.facts.map((f) => <li key={f.text}>{f.text} <Source url={f.source_url} /></li>)}</ul></>}
      {!!detail?.landmarks.length && <details className="mt-3 text-sm"><summary className="min-h-8 cursor-pointer">Landmarks ({detail.landmarks.length})</summary><ul className="mt-2 space-y-2">{detail.landmarks.map((p) => <li key={p.id}><strong>{p.name}.</strong> {p.why} <Source url={p.source} /></li>)}</ul></details>}
    </section>
  );
}

function VisitList({ stations, areas, check }: { stations: Station[]; areas: AreaRow[]; check: (id: string, done: boolean) => void }) {
  return (
    <section>
      <h2 className="text-lg font-semibold">City work yards</h2>
      <p className="text-sm text-muted">{progressOf(stations, "yard")} These are workplaces, not open to the public: arrange a visit first.</p>
      <ul className="mt-3 border-y border-rule text-sm">
        {of(stations, "yard").sort((a, b) => short(a).localeCompare(short(b))).map((s) => (
          <li key={s.id} className={`border-b border-rule ${s.visited ? "bg-sage/30" : ""}`}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 px-2 py-1.5">
              <input type="checkbox" checked={!!s.visited} onChange={(e) => check(s.id, e.target.checked)} className="h-5 w-5 shrink-0 accent-sage" />
              <span><span className="font-medium">{short(s)}</span><span className="block text-muted">{s.why}, {areas.find((a) => a.id === s.area)?.name}{s.visited ? `. Visited ${day(s.visited)}` : s.passed ? `. Walked past ${day(s.passed)}` : ""}</span></span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

type Hover = (id: number | null) => void;
function Suggestions({ areas, pick, hover }: { areas: AreaRow[]; pick: (id: number) => void; hover: Hover }) {
  const near = areas.filter((a) => a.done < a.total && a.milesLeft > 0).sort((a, b) => a.milesLeft - b.milesLeft).slice(0, 4);
  const going = areas.filter((a) => a.done > 0 && a.done < a.total && !near.includes(a)).sort((a, b) => b.done / b.total - a.done / a.total).slice(0, 4);
  const list = (title: string, xs: AreaRow[]) => xs.length > 0 && <><h3 className="mt-4 text-sm text-muted">{title}</h3><ul className="mt-1 space-y-1.5" onMouseLeave={() => hover(null)}>{xs.map((a) => <li key={a.id}><button onClick={() => { hover(null); pick(a.id); }} onMouseEnter={() => hover(a.id)} onFocus={() => hover(a.id)} onBlur={() => hover(null)} className="flex min-h-11 w-full items-center justify-between rounded-sm border border-rule bg-white px-3 text-left text-sm hover:border-terracotta"><span>{a.name}</span><span className="tabular-nums text-muted">{pct(a.done, a.total)} done, {n(Math.max(1, a.milesLeft))} mi left</span></button></li>)}</ul></>;
  return <section className={card}><h2 className="text-lg font-semibold">Where to go next</h2>{list("Quickest to finish", near)}{list("Furthest along", going)}</section>;
}

type Key = "name" | "share" | "left" | "miles";
function AreaTable({ areas, stations, pick, hover }: { areas: AreaRow[]; stations: Data["stations"]; pick: (id: number) => void; hover: Hover }) {
  const [sort, setSort] = useState<{ k: Key; up: boolean }>({ k: "share", up: false });
  const val = (a: AreaRow) => ({ name: a.name, share: a.done / a.total, left: a.total - a.done, miles: a.milesLeft })[sort.k];
  const rows = [...areas].sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : a.name.localeCompare(b.name)) * (sort.up ? 1 : -1); });
  const left = new Map<number, number>();
  for (const s of stations) if (!s.visited) { const a = s.area; left.set(a, (left.get(a) ?? 0) + 1); }
  const th = (k: Key, t: string, cls = "") => <th aria-sort={sort.k === k ? (sort.up ? "ascending" : "descending") : "none"} className={`font-normal ${cls}`}><button className="min-h-11 hover:text-charcoal" onClick={() => setSort((s) => ({ k, up: s.k === k ? !s.up : k === "name" }))}>{t}{sort.k === k ? (sort.up ? " ↑" : " ↓") : ""}</button></th>;
  return (
    <section>
      <h2 className="text-lg font-semibold">Neighborhoods</h2>
      <p className="text-sm text-muted">Point at one to see it on the map: green is walked, red is still to walk.</p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-sm [&_td]:pl-2 [&_td:first-child]:pl-0 [&_th]:pl-2 [&_th:first-child]:pl-0 [&_th]:align-bottom tabular-nums">
          <thead className="text-left text-muted"><tr>{th("name", "Neighborhood")}{th("share", "Done", "text-right")}{th("left", "Nodes left", "text-right")}{th("miles", "Miles left", "text-right")}<th className="text-right font-normal">Walks left</th><th className="text-right font-normal">Visits left</th></tr></thead>
          <tbody onMouseLeave={() => hover(null)}>{rows.map((a) => (
            <tr key={a.id} onMouseEnter={() => hover(a.id)} className="border-t border-rule hover:bg-cream-dark">
              <td className="py-1"><button onClick={() => { hover(null); pick(a.id); }} onFocus={() => hover(a.id)} onBlur={() => hover(null)} className="min-h-9 text-left underline decoration-rule underline-offset-4 hover:decoration-charcoal">{a.name}</button></td>
              <td className="text-right">{pct(a.done, a.total)}</td>
              <td className="text-right">{n(a.total - a.done)}</td><td className="text-right">{n(a.milesLeft)}</td><td className="text-right">{a.walksLeft}</td><td className="text-right">{left.get(a.id) ?? 0}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}
