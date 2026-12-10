import { ScrollReveal } from "./ScrollReveal";
import { EmailSignup } from "./EmailSignup";

const socials = [
  {
    href: "#",
    label: "Instagram",
    svg: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <circle cx="12" cy="12" r="5" />
        <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    href: "#",
    label: "LinkedIn",
    svg: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
        <rect width="4" height="12" x="2" y="9" />
        <circle cx="4" cy="4" r="2" />
      </svg>
    ),
  },
  {
    href: "#",
    label: "X / Twitter",
    svg: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
];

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
              I read everything. The best way to reach me is email:{" "}
              <a
                href="mailto:alwin@alwinhui.com"
                className="text-charcoal font-medium border-b border-terracotta transition-colors hover:text-terracotta"
              >
                alwin@alwinhui.com
              </a>
            </p>
            <p>
              If you&rsquo;re working on something interesting in climate,
              healthcare, education, housing, or local civic life — or if you
              just want to say hi on a walk — I want to hear from you.
            </p>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={0.1}>
          <div className="mt-10 flex items-center gap-5">
            {socials.map(({ href, label, svg }) => (
              <a
                key={label}
                href={href}
                aria-label={label}
                className="text-muted transition-colors hover:text-terracotta"
              >
                {svg}
              </a>
            ))}
          </div>
        </ScrollReveal>

        <ScrollReveal delay={0.14}>
          <EmailSignup />
        </ScrollReveal>
      </div>
    </section>
  );
}
