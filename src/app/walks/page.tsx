import type { Metadata } from "next";
import Link from "next/link";
import { ScrollReveal } from "@/components/ScrollReveal";
import { WalkExplorer } from "@/components/walks/WalkExplorer";
import { WalkCard } from "@/components/walks/WalkCard";
import { fmtDate, fmtDuration, fmtMi, fmtPct, miles, pct, walksData as d } from "@/lib/walks";

export const metadata: Metadata = {
  title: "All Walks with Alwin",
  description:
    "Alwin Hui is walking every street in San Diego. A live map of every street walked, coverage by neighborhood, and a card for each walk, from Strava, with a step-by-step replay of every walk.",
  alternates: { canonical: "/walks/" },
  openGraph: { url: "/walks/", images: ["/walks/export/all/square/"] },
  twitter: { card: "summary_large_image", images: ["/walks/export/all/square/"] },
};

const LATEST = 12; // cards; older walks collapse into a list

const linkCls = "underline underline-offset-4 decoration-rule hover:text-charcoal";

export default function WalksPage() {
  const areas = d.areas
    .map((a) => ({ name: a.name, rings: a.rings, pct: pct(a.walked_m, a.total_m), walkedMi: miles(a.walked_m), totalMi: miles(a.total_m) }))
    .sort((a, b) => b.pct - a.pct);
  const visited = areas.filter((a) => a.pct > 0);
  const cityPct = pct(d.walked_m, d.total_m);
  const walks = d.walks.map((w) => ({ id: w.id, date: fmtDate(w.start_local, "short"), areas: w.areas, track: w.track, distance: w.distance, moving_time: w.moving_time, new_m: w.new_m }));

  return (
    <>
      <section className="pt-32 pb-10 sm:pt-40 px-6 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-3xl">
            <ScrollReveal>
              <h1 className="text-charcoal font-semibold text-[clamp(2.25rem,6vw,3.75rem)] leading-[1.05] tracking-[-0.035em]">
                All Walks with Alwin
              </h1>
            </ScrollReveal>
            <ScrollReveal delay={0.06}>
              <p className="mt-4 text-terracotta text-[clamp(1.1rem,2vw,1.35rem)] leading-snug font-medium tracking-[-0.005em]">
                Every street in San Diego, on foot.
              </p>
            </ScrollReveal>
            <ScrollReveal delay={0.12}>
              <div className="mt-8 space-y-5 text-[1.08rem] leading-[1.65] text-charcoal-light">
                <p>
                  I&rsquo;m walking every street in San Diego, the city I grew up
                  in. It isn&rsquo;t a stunt, and I&rsquo;m not in a hurry. The goal
                  is to see every neighborhood at walking pace, meet the people who
                  live there, and pay attention to what&rsquo;s working and what
                  isn&rsquo;t. The academic word for this is &ldquo;ethnography&rdquo;,
                  but for me, it mostly means listening.
                </p>
                <p>
                  The map below comes from Strava. Pick any walk to replay it street
                  by street. Each walk also gets its own card, with square and
                  Story-sized images you can download.
                </p>
              </div>
            </ScrollReveal>
          </div>

          <ScrollReveal delay={0.18}>
            <div className="mt-14 rounded-2xl border border-rule bg-white/60 p-6 sm:p-8 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
              <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
                <div>
                  <p className="text-sm text-muted">Share of the city&rsquo;s streets walked</p>
                  <p className="mt-1 text-[clamp(3rem,9vw,5.5rem)] font-semibold leading-none tracking-[-0.045em] text-terracotta tabular-nums">
                    {fmtPct(cityPct)}
                  </p>
                </div>
                <p className="pb-2 text-sm text-charcoal-light tabular-nums">
                  {fmtMi(d.walked_m)} of {fmtMi(d.total_m, 0)} miles
                </p>
              </div>
              <div className="mt-5 h-3 w-full overflow-hidden rounded-full bg-cream-dark" aria-hidden="true">
                <div className="h-full rounded-full bg-terracotta" style={{ width: `${Math.max(cityPct, 0.6)}%` }} />
              </div>
              <dl className="mt-8 grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-4">
                <Stat label="Walks" value={`${d.walks.length}`} />
                <Stat label="Miles on foot" value={fmtMi(d.distance_m)} />
                <Stat label="Time walking" value={fmtDuration(d.moving_s)} />
                <Stat label="Neighborhoods visited" value={`${visited.length}`} sub={`of ${areas.length}`} />
              </dl>
            </div>
          </ScrollReveal>
        </div>
      </section>

      <section id="explore" className="px-6 sm:px-8 pb-20">
        <div className="mx-auto max-w-6xl">
          <SectionHead title="The map" note={d.updated ? `Last walk ${fmtDate(d.updated)}` : undefined} />
          <WalkExplorer areas={areas} walked={d.walked} walks={walks} />
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            <span>Orange lines are streets walked. Green areas are city community planning areas, darker where more of their streets are walked.</span>
            <span className="flex gap-3">
              Download
              <a className={linkCls} href="/walks/export/all/square/" download="all-walks-square.png">Square</a>
              <a className={linkCls} href="/walks/export/all/story/" download="all-walks-story.png">Story</a>
            </span>
          </p>
        </div>
      </section>

      <section className="px-6 sm:px-8 pb-20">
        <div className="mx-auto max-w-6xl grid gap-6 lg:grid-cols-[3fr_2fr]">
          <div className="rounded-2xl border border-rule bg-white/60 p-6 sm:p-8 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
            <h2 className="text-charcoal font-semibold text-xl tracking-[-0.02em]">New streets over time</h2>
            <p className="mt-1 text-sm text-muted">Miles of streets walked for the first time, added up walk by walk.</p>
            <ProgressChart />
          </div>

          <div className="rounded-2xl border border-rule bg-white/60 p-6 sm:p-8 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
            <h2 className="text-charcoal font-semibold text-xl tracking-[-0.02em]">Neighborhoods</h2>
            <p className="mt-1 text-sm text-muted">
              {visited.length} started, {areas.length - visited.length} to go.
            </p>
            <ul className="mt-6 space-y-5">
              {visited.map((a) => (
                <li key={a.name}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium text-charcoal">{a.name}</span>
                    <span className="tabular-nums font-semibold text-charcoal">{fmtPct(a.pct)}</span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-cream-dark" aria-hidden="true">
                    <div className="h-full rounded-full bg-sage" style={{ width: `${Math.max(a.pct, 1)}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-muted tabular-nums">
                    {a.walkedMi.toFixed(1)} of {a.totalMi.toFixed(0)} mi
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="px-6 sm:px-8 pb-16">
        <div className="mx-auto max-w-6xl">
          <SectionHead title="Every walk" note={`${d.walks.length} so far, newest first`} />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {d.walks.slice(0, LATEST).map((w) => (
              <WalkCard key={w.id} walk={w} />
            ))}
          </div>
          {d.walks.length > LATEST && (
            <details className="mt-8 text-sm">
              <summary className="cursor-pointer text-muted hover:text-charcoal">
                All {d.walks.length} walks
              </summary>
              <ul className="mt-4 divide-y divide-rule border-y border-rule">
                {d.walks.slice(LATEST).map((w) => (
                  <li key={w.id} className="flex flex-wrap justify-between gap-x-4 py-2.5">
                    <a href={`?walk=${w.id}#explore`} className={`text-charcoal ${linkCls}`}>{fmtDate(w.start_local, "short")}</a>
                    <span className="text-charcoal-light">{w.areas.slice(0, 2).join(" · ")}</span>
                    <span className="tabular-nums text-terracotta">+{fmtMi(w.new_m)} mi</span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <div className="mt-16">
            <Link href="/" className={`text-muted text-sm transition-colors ${linkCls}`}>
              ← Back home
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

function SectionHead({ title, note }: { title: string; note?: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-charcoal font-semibold text-2xl tracking-[-0.025em]">{title}</h2>
      {note && <p className="text-sm text-muted">{note}</p>}
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="mt-1 text-sm text-muted">{label}</dt>
      <dd className="text-[clamp(1.5rem,3vw,2rem)] font-semibold tracking-[-0.03em] tabular-nums text-charcoal">
        {value}
        {sub && <span className="ml-1.5 text-base font-normal text-muted">{sub}</span>}
      </dd>
    </div>
  );
}

/** Step chart of cumulative new street miles, one dot per walk. Server-rendered SVG. */
function ProgressChart() {
  const W = 640, H = 260, L = 44, R = 16, T = 16, B = 30;
  const day = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const pts = [...d.walks].reverse().reduce<{ t: number; mi: number; w: (typeof d.walks)[number] }[]>(
    (acc, w) => [...acc, { t: day(w.start_local), mi: (acc.at(-1)?.mi ?? 0) + miles(w.new_m), w }], []);
  if (!pts.length) return null;
  const t0 = pts[0].t - 7 * 864e5, t1 = pts.at(-1)!.t + 7 * 864e5;
  const top = Math.max(5, Math.ceil(pts.at(-1)!.mi / 5) * 5);
  const x = (t: number) => L + ((t - t0) / (t1 - t0)) * (W - L - R);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const line = pts.reduce((s, p, i) => s + (i ? `H${x(p.t).toFixed(1)}V${y(p.mi).toFixed(1)}` : `M${x(t0)} ${y(0)}H${x(p.t).toFixed(1)}V${y(p.mi).toFixed(1)}`), "") + `H${x(t1)}`;
  const ticks = Array.from({ length: 6 }, (_, i) => (top / 5) * i);
  const months: number[] = [];
  for (let m = new Date(t0); ; ) {
    m = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1));
    if (m.getTime() > t1) break;
    months.push(m.getTime());
  }
  const fmtMonth = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-6 w-full" role="img"
      aria-label={`Cumulative new street miles: ${pts.at(-1)!.mi.toFixed(1)} miles over ${pts.length} walks`}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#D9D3CA" strokeDasharray={v ? "2 4" : undefined} />
          <text x={L - 8} y={y(v)} dy="0.32em" textAnchor="end" fontSize="11" fill="#6B6259">{v === top ? `${v} mi` : v}</text>
        </g>
      ))}
      {months.map((t) => (
        <text key={t} x={x(t)} y={H - 8} textAnchor="middle" fontSize="11" fill="#6B6259">{fmtMonth(t)}</text>
      ))}
      <path d={`${line}V${y(0)}H${x(t0)}Z`} fill="#C65D3A" opacity={0.1} />
      <path d={line} fill="none" stroke="#C65D3A" strokeWidth={2.5} strokeLinejoin="round" />
      {pts.map((p) => (
        <a key={p.w.id} href={`?walk=${p.w.id}#explore`}>
          <circle cx={x(p.t)} cy={y(p.mi)} r={3 + Math.sqrt(miles(p.w.new_m)) * 1.6} fill="#fff" stroke="#C65D3A" strokeWidth={2.5}>
            <title>{`${fmtDate(p.w.start_local, "short")}: +${fmtMi(p.w.new_m)} mi new, ${p.mi.toFixed(1)} mi total`}</title>
          </circle>
        </a>
      ))}
      <text x={x(pts.at(-1)!.t) - 10} y={y(pts.at(-1)!.mi) - 4} textAnchor="end" fontSize="12" fontWeight="600" fill="#A84B2A">
        {pts.at(-1)!.mi.toFixed(1)} mi
      </text>
    </svg>
  );
}
