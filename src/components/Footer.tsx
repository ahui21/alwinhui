"use client";

import { usePathname } from "next/navigation";

export function Footer() {
  if (usePathname()?.startsWith("/asiatrip")) return null;
  return (
    <footer className="border-t border-rule">
      <div className="mx-auto max-w-6xl px-6 sm:px-8 py-8 flex items-center justify-between text-muted-light text-xs tracking-wide">
        <span>© 2026 Alwin Hui · Built in San Diego.</span>
        <span className="flex gap-5">
          <a href="mailto:alwin@alwinhui.com" className="hover:text-charcoal transition-colors">Email</a>
          <a href="https://www.linkedin.com/in/alwin-hui" className="hover:text-charcoal transition-colors">LinkedIn</a>
        </span>
      </div>
    </footer>
  );
}
