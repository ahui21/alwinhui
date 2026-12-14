import Link from "next/link";

export default function NotFound() {
  return (
    <section className="pt-32 pb-20 sm:pt-40 sm:pb-28 px-6 sm:px-8">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-charcoal font-semibold text-[clamp(2rem,5vw,3rem)] leading-tight tracking-[-0.03em]">
          This page doesn&rsquo;t exist
        </h1>
        <p className="mt-6 text-[1.08rem] leading-[1.65] text-charcoal-light">
          The link may be old, or the page may have moved. Here are the main
          places to go from here.
        </p>
        <ul className="mt-8 space-y-3 text-[1.08rem]">
          <li><Link href="/" className="text-charcoal border-b border-terracotta hover:text-terracotta">Home</Link></li>
          <li><Link href="/walks" className="text-charcoal border-b border-terracotta hover:text-terracotta">All Walks with Alwin</Link></li>
          <li><Link href="/now" className="text-charcoal border-b border-terracotta hover:text-terracotta">Now</Link></li>
        </ul>
      </div>
    </section>
  );
}
