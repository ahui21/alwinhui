import { ScrollReveal } from "./ScrollReveal";

export function Contact() {
  return (
    <section id="contact" className="py-20 sm:py-28 px-6 sm:px-8 border-t border-rule">
      <div className="mx-auto max-w-3xl">
        <ScrollReveal>
          <h2 className="text-charcoal font-semibold text-[clamp(1.75rem,4vw,2.5rem)] leading-tight tracking-[-0.025em]">
            Get in touch
          </h2>
        </ScrollReveal>

        <ScrollReveal delay={0.06}>
          <div className="mt-8 space-y-5 text-[1.08rem] leading-[1.65] text-charcoal-light">
            <p>
              Email is the best way to reach me, and I read everything:{" "}
              <a
                href="mailto:alwin@alwinhui.com"
                className="text-charcoal font-medium border-b border-terracotta transition-colors hover:text-terracotta"
              >
                alwin@alwinhui.com
              </a>
              . You can also find me on{" "}
              <a
                href="https://www.linkedin.com/in/alwin-hui"
                className="text-charcoal font-medium border-b border-terracotta transition-colors hover:text-terracotta"
              >
                LinkedIn
              </a>
              .
            </p>
            <p>
              If you&rsquo;re working on climate, healthcare, education, housing,
              or local civic issues in San Diego, I would love to hear from you.
              The same goes if there&rsquo;s a neighborhood you think I should
              walk next, or if you see me out on a walk and want to say hello.
            </p>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
