import Link from "next/link";
import { ScrollReveal } from "./ScrollReveal";
import { fmtMi, fmtPct, pct, walksData as d } from "@/lib/walks";

const visited = d.areas.filter((a) => a.walked_m > 0).length;

export function WalksPreview() {
  return (
    <section id="walks" className="py-20 sm:py-28 px-6 sm:px-8 border-t border-rule">
      <div className="mx-auto max-w-3xl">
        <ScrollReveal>
          <h2 className="text-charcoal font-semibold text-[clamp(1.75rem,4vw,2.5rem)] leading-tight tracking-[-0.025em]">
            All Walks with Alwin
          </h2>
        </ScrollReveal>

        <ScrollReveal delay={0.06}>
          <p className="mt-4 text-terracotta text-[clamp(1.1rem,2vw,1.35rem)] leading-snug font-medium tracking-[-0.005em]">
            Every street. Every neighborhood. On foot.
          </p>
        </ScrollReveal>

        <ScrollReveal delay={0.12}>
          <div className="mt-8 space-y-5 text-[1.08rem] leading-[1.65] text-charcoal-light">
            <p>
              I&rsquo;m walking every street in San Diego.
            </p>
            <p>
              Not as a stunt, and not in a hurry. Just a commitment to actually
              show up in every neighborhood of the city I grew up in — to see it
              at walking pace, meet the people who live there, and pay attention
              to what&rsquo;s working and what isn&rsquo;t. The fancy word for
              this is &ldquo;ethnography.&rdquo; The honest word is{" "}
              <em>listening</em>.
            </p>
            <p>
              I&rsquo;ll be documenting the walks — the blocks, the businesses,
              the people who say yes to a conversation on their porch — and
              publishing notes from each one.
            </p>
            <p>
              So far I&rsquo;ve covered {fmtMi(d.walked_m)} miles of streets
              across {visited} neighborhoods, which is {fmtPct(pct(d.walked_m, d.total_m))} of
              the city. The tracker updates every night from Strava.
            </p>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={0.16}>
          <div className="mt-10">
            <Link
              href="/walks"
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-terracotta text-white text-sm font-medium rounded-sm transition-colors hover:bg-terracotta-hover"
            >
              Follow the walks
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
