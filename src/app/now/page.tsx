import type { Metadata } from "next";
import Link from "next/link";
import { ScrollReveal } from "@/components/ScrollReveal";

export const metadata: Metadata = {
  title: "Now",
  alternates: { canonical: "/now/" },
  description: "What Alwin Hui is working on right now: walking every street in San Diego and thinking about housing and jobs in the city.",
};

// ────────────────────────────────────────────
// Edit this section to update the /now page.
// ────────────────────────────────────────────
const LAST_UPDATED = "April 2026";

const NOW_ITEMS = [
  "Building Almunakh, which helps airlines, retailers, and tourism companies plan around climate risk.",
  "Walking every street in San Diego, one neighborhood at a time. Right now, I’m working through the northern communities.",
  "Reading more local reporting than I ever have, mostly Voice of San Diego, inewsource, and the San Diego Union-Tribune.",
  "Thinking about housing, jobs, and what it takes for a normal family to build a life in a coastal California city in 2026.",
  "Talking with anyone working on those questions. If that’s you, email me at alwin@alwinhui.com.",
];
// ────────────────────────────────────────────

export default function NowPage() {
  return (
    <section className="pt-32 pb-20 sm:pt-40 sm:pb-28 px-6 sm:px-8">
      <div className="mx-auto max-w-3xl">
        <ScrollReveal>
          <h1 className="text-charcoal font-semibold text-[clamp(2rem,5vw,3rem)] leading-tight tracking-[-0.03em]">
            Now
          </h1>
        </ScrollReveal>

        <ScrollReveal delay={0.06}>
          <p className="mt-3 text-muted text-sm tracking-wide">
            What I&rsquo;m working on, {LAST_UPDATED}
          </p>
        </ScrollReveal>

        <ScrollReveal delay={0.1}>
          <ul className="mt-10 space-y-5 list-disc pl-5 marker:text-muted-light">
            {NOW_ITEMS.map((item, i) => (
              <li
                key={i}
                className="text-[1.08rem] leading-[1.65] text-charcoal-light pl-1"
              >
                {item}
              </li>
            ))}
          </ul>
        </ScrollReveal>

        <ScrollReveal delay={0.14}>
          <p className="mt-16 text-muted-light text-sm">
            This is a{" "}
            <a
              href="https://nownownow.com/about"
              target="_blank"
              rel="noopener noreferrer"
              className="border-b border-rule hover:text-charcoal transition-colors"
            >
              now page
            </a>
            , which I update whenever the list changes in a meaningful way.
          </p>
        </ScrollReveal>

        <ScrollReveal delay={0.16}>
          <div className="mt-8">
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
