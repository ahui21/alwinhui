import { ScrollReveal } from "./ScrollReveal";

const builtItems = [
  {
    label: "Healthcare",
    text: `I co-founded two biotech startups focused on cancer — one developing AI-based cloud software that helps pathologists diagnose cancer faster and more accurately, another designing a low-cost breast cancer treatment system for women in rural communities in developing countries, at under 6% the cost of existing options.`,
  },
  {
    label: "Education",
    text: `Earlier in my career I worked on technology designed to improve educational outcomes for lower-income and at-risk students — because the gap between what a kid is capable of and what their zip code allows them to reach is one of the most fixable injustices we have.`,
  },
  {
    label: "Aviation and public-private partnerships",
    text: `I co-led the Global Aviation Practice at Deloitte Consulting, working with 170+ airline clients across 30+ countries, and spent a lot of that time in the seams between Fortune 500 companies, federal and state governments, and the communities they affect. I learned how big institutions actually move — and how often they don't.`,
  },
  {
    label: "Climate",
    text: `For the past few years I've advised venture funds on building their climate portfolios from the ground up. I've sat on investment committees evaluating 250+ climate startups, advised seed and Series A companies, and built the first climate thesis and strategy for an international fund with more than $300M under management. Climate is, in the end, a question about whether the places we love will still be livable for our kids. That's a question I can't stop thinking about.`,
  },
];

export function About() {
  return (
    <section id="about" className="py-20 sm:py-28 px-6 sm:px-8 border-t border-rule">
      <div className="mx-auto max-w-3xl">
        {/* Who I am */}
        <ScrollReveal>
          <h2 className="text-charcoal font-semibold text-[clamp(1.75rem,4vw,2.5rem)] leading-tight tracking-[-0.025em]">
            Who I am
          </h2>
        </ScrollReveal>

        <ScrollReveal delay={0.06}>
          <div className="mt-8 space-y-5 text-[1.08rem] leading-[1.65] text-charcoal-light">
            <p>
              I was born and raised in San Diego. My parents moved here more
              than thirty years ago with very little, bought a home on a normal
              salary, sent three kids to good public schools, and built the kind
              of life that made this city famous. That story is the reason I care
              about the questions I care about — and it&rsquo;s getting harder
              for the next generation to write.
            </p>
            <p>
              I studied Biomedical Engineering and Computer Science at Johns
              Hopkins, and I&rsquo;m currently finishing an MBA at the Stanford
              Graduate School of Business alongside a Master&rsquo;s in
              Environment and Resources at the Stanford Doerr School of
              Sustainability. Somewhere in between, I&rsquo;ve spent the last
              decade building.
            </p>
          </div>
        </ScrollReveal>

        {/* What I've built */}
        <ScrollReveal delay={0.08}>
          <h3 className="mt-16 text-charcoal font-semibold text-xl tracking-[-0.01em]">
            What I&rsquo;ve built
          </h3>
        </ScrollReveal>

        <div className="mt-8 space-y-8">
          {builtItems.map(({ label, text }, i) => (
            <ScrollReveal key={label} delay={0.04 * i}>
              <div className="text-[1.08rem] leading-[1.65] text-charcoal-light">
                <em className="not-italic font-medium text-charcoal">{label}.</em>{" "}
                {text}
              </div>
            </ScrollReveal>
          ))}
        </div>

        {/* What I believe */}
        <ScrollReveal delay={0.06}>
          <h3 className="mt-16 text-charcoal font-semibold text-xl tracking-[-0.01em]">
            What I believe
          </h3>
        </ScrollReveal>

        <ScrollReveal delay={0.08}>
          <div className="mt-8 space-y-5 text-[1.08rem] leading-[1.65] text-charcoal-light">
            <p>
              Technology is only as good as the people it serves. Institutions
              are only as good as their accountability to the communities they
              operate in. And cities — the places we actually live — are where
              most of the real work of building a good society happens.
            </p>
            <p>
              I grew up in the church, and my faith shapes how I think about
              service, humility, and showing up for the people around you.
              I&rsquo;m a lifelong San Diegan. When I&rsquo;m not working
              I&rsquo;m at a concert, on a mountain, traveling somewhere new, or
              losing a modest amount of money at a poker table.
            </p>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
