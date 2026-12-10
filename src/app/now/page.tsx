import type { Metadata } from "next";
import Link from "next/link";
import { ScrollReveal } from "@/components/ScrollReveal";

export const metadata: Metadata = {
  title: "Now — Alwin Hui",
  description: "What I'm working on right now.",
};

// ────────────────────────────────────────────
// Edit this section to update the /now page.
// ────────────────────────────────────────────
const LAST_UPDATED = "April 2026";

const NOW_ITEMS = [
  "Walking San Diego, neighborhood by neighborhood. Currently working through the northern communities.",
  "Finishing my MBA and MS at Stanford.",
  "Reading more local reporting — Voice of San Diego, inewsource, the San Diego Union-Tribune — than I ever have.",
  "Thinking about housing, jobs, and what it takes for a normal family to build a life in a coastal California city in 2026.",
  "Open to conversations with anyone working on those questions.",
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
          <ul className="mt-10 space-y-5">
            {NOW_ITEMS.map((item, i) => (
              <li
                key={i}
                className="text-[1.08rem] leading-[1.65] text-charcoal-light pl-5 border-l-2 border-rule"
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
            , updated whenever the list changes meaningfully.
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
