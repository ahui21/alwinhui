import { ScrollReveal } from "./ScrollReveal";

const builtItems = [
  {
    label: "Healthcare",
    text: `I co-founded two startups focused on cancer. Proscia builds AI-powered software that helps pathologists diagnose cancer faster and more accurately, and Kubanda Cryotherapy designed a breast cancer treatment for women in rural communities in developing countries at under 6% of the cost of existing options.`,
  },
  {
    label: "Education",
    text: `Earlier in my career, I worked on technology to improve educational outcomes for lower-income and at-risk students. A kid's zip code shouldn't decide how far they can go, and of all the gaps I've worked on, I think that one is amongst the most fixable.`,
  },
  {
    label: "Aviation and public-private partnerships",
    text: `At Deloitte Consulting, I co-led the Global Aviation Practice, working with 170+ airline clients across 30+ countries. Much of that work sat between Fortune 500 companies, federal and state governments, and the communities affected by their decisions, which taught me firsthand how large institutions actually move (and how often they don't).`,
  },
  {
    label: "Climate",
    text: `For the past few years, I've advised venture funds on building their climate portfolios. I've sat on investment committees that evaluated 250+ climate startups, advised seed and Series A companies, and built the first climate thesis and strategy for an international fund with more than $300M under management. To me, climate comes down to whether the places we love will still be livable for our kids, which is a question I keep coming back to.`,
  },
];

export function About() {
  return (
    <section id="about" className="py-20 sm:py-28 px-6 sm:px-8 border-t border-rule">
      <div className="mx-auto max-w-3xl">
        <ScrollReveal>
          <h2 className="text-charcoal font-semibold text-[clamp(1.75rem,4vw,2.5rem)] leading-tight tracking-[-0.025em]">
            Who I am
          </h2>
        </ScrollReveal>

        <ScrollReveal delay={0.06}>
          <div className="mt-8 space-y-5 text-[1.08rem] leading-[1.65] text-charcoal-light">
            <p>
              I was born and raised in San Diego. My parents moved here more than
              30 years ago with very little, bought a home on a normal salary,
              and sent three kids to good public schools. That path is
              significantly harder for my generation to follow, and it&rsquo;s a
              big part of why I care about housing, jobs, and the future of the
              city I grew up in.
            </p>
            <p>
              I studied Biomedical Engineering and Computer Science at Johns
              Hopkins. At Stanford, I&rsquo;m earning an MBA from the Graduate
              School of Business and a Master&rsquo;s in Environment and
              Resources from the Doerr School of Sustainability.
            </p>
          </div>
        </ScrollReveal>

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

        <ScrollReveal delay={0.06}>
          <h3 className="mt-16 text-charcoal font-semibold text-xl tracking-[-0.01em]">
            What I believe
          </h3>
        </ScrollReveal>

        <ScrollReveal delay={0.08}>
          <div className="mt-8 space-y-5 text-[1.08rem] leading-[1.65] text-charcoal-light">
            <p>
              Technology is only as useful as the people it actually serves, and
              institutions are only as good as their accountability to the
              communities around them. In my experience, cities are where that
              accountability gets tested most often, which is why I&rsquo;m
              focusing on my own.
            </p>
            <p>
              I grew up in the church, and my faith shapes how I think about
              service, humility, and showing up for the people around me. When
              I&rsquo;m not working, I&rsquo;m usually at a concert, on a
              mountain, or traveling somewhere new.
            </p>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
