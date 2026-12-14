import type { Metadata } from "next";
import Link from "next/link";
import { ScrollReveal } from "@/components/ScrollReveal";
import { WalksMap } from "@/components/walks/WalksMap";
import { WalkCard } from "@/components/walks/WalkCard";
import { fmtDate, fmtDuration, fmtMi, fmtPct, miles, pct, walksData as d } from "@/lib/walks";

export const metadata: Metadata = {
  title: "All Walks with Alwin",
  description:
    "Alwin Hui is walking every street in San Diego. A live map of every street walked, coverage by neighborhood, and a card for each walk, updated nightly from Strava.",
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

  return (
    <>
      <section className="pt-32 pb-12 sm:pt-40 px-6 sm:px-8">
        <div className="mx-auto max-w-3xl">
          <ScrollReveal>
            <h1 className="text-charcoal font-semibold text-[clamp(2rem,5vw,3rem)] leading-tight tracking-[-0.03em]">
              All Walks with Alwin
            </h1>
          </ScrollReveal>

          <ScrollReveal delay={0.06}>
            <p className="mt-4 text-terracotta text-[clamp(1.1rem,2vw,1.35rem)] leading-snug font-medium tracking-[-0.005em]">
              Every street in San Diego, on foot.
            </p>
          </ScrollReveal>

          <ScrollReveal delay={0.12}>
            <div className="mt-10 space-y-5 text-[1.08rem] leading-[1.65] text-charcoal-light">
              <p>
                I&rsquo;m walking every street in San Diego, the city I grew up
                in. It isn&rsquo;t a stunt, and I&rsquo;m not in a hurry. The goal
                is to see every neighborhood at walking pace, meet the people who
                live there, and pay attention to what&rsquo;s working and what
                isn&rsquo;t. The academic word for this is &ldquo;ethnography&rdquo;,
                but for me, it mostly means listening.
              </p>
              <p>
                The map below updates every night from Strava. Each walk gets its
                own card, with square and Story-sized images you can download.
              </p>
            </div>
          </ScrollReveal>
        </div>
      </section>

      <section className="px-6 sm:px-8 pb-16">
        <div className="mx-auto max-w-6xl">
          <dl className="grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-6 border-t border-rule pt-8">
            <Stat label="Streets walked" value={`${fmtMi(d.walked_m)} mi`} />
            <Stat label={`of ${fmtMi(d.total_m, 0)} miles of city streets`} value={fmtPct(pct(d.walked_m, d.total_m))} accent />
            <Stat label="Neighborhoods visited" value={`${visited.length} of ${areas.length}`} />
            <Stat label={`${fmtMi(d.distance_m)} miles on foot`} value={`${d.walks.length} walks`} sub={fmtDuration(d.moving_s)} />
          </dl>

          <div className="mt-10">
            <WalksMap areas={areas} walked={d.walked} />
          </div>
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            {d.updated && <span>Last walk {fmtDate(d.updated)}.</span>}
            <span>Shaded areas are city community planning areas; darker means more of its streets walked.</span>
            <span className="flex gap-3">
              Download
              <a className={linkCls} href="/walks/export/all/square/" download="all-walks-square.png">Square</a>
              <a className={linkCls} href="/walks/export/all/story/" download="all-walks-story.png">Story</a>
            </span>
          </p>
        </div>
      </section>

      <section className="px-6 sm:px-8 pb-16">
        <div className="mx-auto max-w-6xl grid gap-12 lg:grid-cols-[1fr_2fr]">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <h2 className="text-charcoal font-semibold text-xl tracking-[-0.02em]">Neighborhoods</h2>
            <p className="mt-2 text-sm text-muted">
              Share of each area&rsquo;s street miles walked. {areas.length - visited.length} to go.
            </p>
            <ul className="mt-6 space-y-4">
              {visited.map((a) => (
                <li key={a.name}>
                  <div className="flex justify-between text-sm">
                    <span className="text-charcoal">{a.name}</span>
                    <span className="tabular-nums text-charcoal-light">{fmtPct(a.pct)}</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full rounded-full bg-cream-dark" aria-hidden="true">
                    <div className="h-full rounded-full bg-sage" style={{ width: `${Math.max(a.pct, 0.5)}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-muted tabular-nums">
                    {a.walkedMi.toFixed(1)} of {a.totalMi.toFixed(0)} mi
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-charcoal font-semibold text-xl tracking-[-0.02em]">Walks</h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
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
                      <span className="text-charcoal">{fmtDate(w.start_local, "short")}</span>
                      <span className="text-charcoal-light">{w.areas.slice(0, 2).join(" · ")}</span>
                      <span className="tabular-nums text-terracotta">+{fmtMi(w.new_m)} mi</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        </div>

        <div className="mx-auto max-w-6xl mt-16">
          <Link href="/" className={`text-muted text-sm transition-colors ${linkCls}`}>
            ← Back home
          </Link>
        </div>
      </section>
    </>
  );
}

function Stat({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="mt-1 text-sm text-muted">
        {label}
        {sub && <span className="text-muted-light"> · {sub}</span>}
      </dt>
      <dd className={`text-[clamp(1.75rem,3.5vw,2.5rem)] font-semibold tracking-[-0.03em] tabular-nums ${accent ? "text-terracotta" : "text-charcoal"}`}>
        {value}
      </dd>
    </div>
  );
}
