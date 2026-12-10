"use client";

import { usePathname } from "next/navigation";

export function Footer() {
  if (usePathname()?.startsWith("/asiatrip")) return null;
  return (
    <footer className="border-t border-rule">
      <div className="mx-auto max-w-6xl px-6 sm:px-8 py-8 flex items-center justify-between text-muted-light text-xs tracking-wide">
        <span>© 2026 Alwin Hui</span>
        <span>Built in San Diego.</span>
      </div>
    </footer>
  );
}
