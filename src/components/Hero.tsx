import Image from "next/image";
import Link from "next/link";
import { ScrollReveal } from "./ScrollReveal";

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
              <p className="mt-6 text-terracotta text-[clamp(1.15rem,2.2vw,1.5rem)] leading-snug font-medium tracking-[-0.01em] max-w-[32ch]">
                I build climate and health companies, and I&rsquo;m walking
                every street in San Diego to listen to the people who live here.
              </p>
            </ScrollReveal>

            <ScrollReveal delay={0.16}>
              <div className="mt-8 max-w-prose text-[1.08rem] leading-relaxed text-charcoal-light space-y-5">
                <p>
                  Today, I&rsquo;m a co-founder of Almunakh, which helps
                  airlines, retailers, and tourism companies plan around climate
                  risk. Over the past decade, I&rsquo;ve also helped build two
                  cancer startups (Proscia and Kubanda Cryotherapy), co-led the
                  Global Aviation Practice at Deloitte Consulting (170+ airline
                  clients across 30+ countries), and built the first climate
                  strategy for an international fund with more than $300M under
                  management.
                </p>
                <p>
                  Right now, I&rsquo;m spending more of my time closer to home.
                  I&rsquo;m walking every street in the city I grew up in,
                  talking with the people who live there, and trying to
                  understand what it actually takes for a normal family to build
                  a life in San Diego today.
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
                  Get in touch
                </Link>
              </div>
            </ScrollReveal>
          </div>

          <ScrollReveal delay={0.12} className="order-first lg:order-none">
            <Image
              src="/images/GSBphoto-og.jpg"
              alt="Alwin Hui"
              width={1200}
              height={1200}
              priority
              sizes="(min-width: 1024px) 320px, 224px"
              className="w-40 sm:w-56 lg:w-full lg:max-w-[320px] aspect-[4/5] object-cover rounded-sm"
            />
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}
