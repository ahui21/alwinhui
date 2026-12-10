import Link from "next/link";
import { ScrollReveal } from "./ScrollReveal";
import { ImagePlaceholder } from "./ImagePlaceholder";

export function Hero() {
  return (
    <section className="pt-32 pb-20 sm:pt-40 sm:pb-28 px-6 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-12 lg:gap-16 items-start">
          <div>
            <ScrollReveal>
              <h1 className="text-charcoal font-semibold text-[clamp(2.75rem,7vw,4.5rem)] leading-[0.95] tracking-[-0.035em]">
                Alwin Hui
              </h1>
            </ScrollReveal>

            <ScrollReveal delay={0.08}>
              <p className="mt-6 text-terracotta text-[clamp(1.15rem,2.2vw,1.5rem)] leading-snug font-medium tracking-[-0.01em] max-w-[28ch]">
                I build things that help people — and I&rsquo;m most interested
                in what we build next.
              </p>
            </ScrollReveal>

            <ScrollReveal delay={0.16}>
              <div className="mt-8 max-w-prose text-[1.08rem] leading-relaxed text-charcoal-light space-y-5">
                <p>
                  For the past decade I&rsquo;ve worked at the intersection of
                  technology, business, and public good — building cancer
                  diagnostics, low-cost treatments for women in rural
                  communities, education tools for at-risk students, and climate
                  strategies for funds managing hundreds of millions of dollars.
                  The throughline has always been the same: technology and systems
                  are only as good as the people they serve.
                </p>
                <p>
                  Right now I&rsquo;m spending more time closer to home, walking
                  the streets of my own city, listening to neighbors, and
                  thinking about what it actually takes to build communities
                  where the next generation can thrive.
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.24}>
              <div className="mt-10 flex flex-wrap gap-4">
                <Link
                  href="#about"
                  className="inline-flex items-center px-6 py-2.5 bg-charcoal text-cream text-sm font-medium rounded-sm transition-colors hover:bg-charcoal-light"
                >
                  About
                </Link>
                <Link
                  href="/walks"
                  className="inline-flex items-center px-6 py-2.5 border border-charcoal text-charcoal text-sm font-medium rounded-sm transition-colors hover:bg-charcoal hover:text-cream"
                >
                  All Walks with Alwin
                </Link>
                <Link
                  href="#contact"
                  className="inline-flex items-center px-6 py-2.5 text-muted text-sm font-medium transition-colors hover:text-charcoal underline underline-offset-4 decoration-rule"
                >
                  Follow Along
                </Link>
              </div>
            </ScrollReveal>
          </div>

          <ScrollReveal delay={0.12} className="hidden lg:block">
            <ImagePlaceholder
              caption="Portrait of Alwin — replace with final asset"
              aspectRatio="4/5"
              className="w-full max-w-[320px]"
            />
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}
