import { ScrollReveal } from "./ScrollReveal";
import { PortfolioCarousel } from "./portfolio/PortfolioCarousel";

export function Portfolio() {
  return (
    <section
      id="portfolio"
      className="py-20 sm:py-28 px-6 sm:px-8 border-t border-rule"
    >
      <div className="mx-auto max-w-6xl">
        <div className="max-w-3xl">
          <ScrollReveal>
            <h2 className="text-charcoal font-semibold text-[clamp(1.75rem,4vw,2.5rem)] leading-tight tracking-[-0.025em]">
              Selected work
            </h2>
          </ScrollReveal>

          <ScrollReveal delay={0.06}>
            <p className="mt-4 text-terracotta text-[clamp(1.1rem,2vw,1.35rem)] leading-snug font-medium tracking-[-0.005em]">
              Companies and projects I&rsquo;ve built or helped build.
            </p>
          </ScrollReveal>

          <ScrollReveal delay={0.12}>
            <p className="mt-6 text-[1.05rem] leading-[1.65] text-charcoal-light">
              Click any card for the longer story, my role, and where to find
              the project today.
            </p>
          </ScrollReveal>
        </div>

        <ScrollReveal delay={0.16} className="mt-12">
          <PortfolioCarousel />
        </ScrollReveal>
      </div>
    </section>
  );
}
