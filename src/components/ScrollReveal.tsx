import type { ReactNode } from "react";

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "section" | "article" | "li";
}

// Content is visible in the HTML; the fade-up is CSS-only (scroll-driven, see .reveal in globals.css),
// so first paint, crawlers and no-JS readers never wait on JavaScript.
// ponytail: `delay` is accepted but unused; scroll-driven animations stagger by position instead.
export function ScrollReveal({ children, className, as: Tag = "div" }: ScrollRevealProps) {
  return <Tag className={className ? `reveal ${className}` : "reveal"}>{children}</Tag>;
}
