import type { Metadata } from "next";
import Link from "next/link";
import { ScrollReveal } from "@/components/ScrollReveal";

export const metadata: Metadata = {
  title: "All Walks with Alwin — Alwin Hui",
  description:
    "Every street. Every neighborhood. On foot. Walking every street in San Diego.",
};

export default function WalksPage() {
  return (
    <section className="pt-32 pb-20 sm:pt-40 sm:pb-28 px-6 sm:px-8">
      <div className="mx-auto max-w-3xl">
        <ScrollReveal>
          <h1 className="text-charcoal font-semibold text-[clamp(2rem,5vw,3rem)] leading-tight tracking-[-0.03em]">
            All Walks with Alwin
          </h1>
        </ScrollReveal>

        <ScrollReveal delay={0.06}>
          <p className="mt-4 text-terracotta text-[clamp(1.1rem,2vw,1.35rem)] leading-snug font-medium tracking-[-0.005em]">
            Every street. Every neighborhood. On foot.
          </p>
        </ScrollReveal>

        <ScrollReveal delay={0.12}>
          <div className="mt-10 space-y-5 text-[1.08rem] leading-[1.65] text-charcoal-light">
            <p>I&rsquo;m walking every street in San Diego.</p>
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
              publishing notes from each one. A real-time tracker is coming soon;
              for now, the best way to follow along is on social.
            </p>
          </div>
        </ScrollReveal>

        {/* Tracker placeholder */}
        <ScrollReveal delay={0.16}>
          <div className="mt-16 border border-rule rounded-sm p-10 text-center">
            <p className="text-muted text-sm tracking-wide uppercase">
              Walk tracker
            </p>
            <p className="mt-2 text-muted-light text-sm">
              Interactive map and walk log coming soon.
            </p>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={0.18}>
          <div className="mt-12">
            <Link
              href="/"
              className="text-muted text-sm hover:text-charcoal transition-colors underline underline-offset-4 decoration-rule"
            >
              ← Back home
            </Link>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
