"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { projects, type Project } from "./projects";
import { ProjectModal } from "./ProjectModal";
import { AlmunakhPreview } from "./previews/AlmunakhPreview";
import { ProsciaPreview } from "./previews/ProsciaPreview";
import { PokerEdgePreview } from "./previews/PokerEdgePreview";
import { KubandaPreview } from "./previews/KubandaPreview";

const previewMap = {
  almunakh: AlmunakhPreview,
  proscia: ProsciaPreview,
  pokeredge: PokerEdgePreview,
  kubanda: KubandaPreview,
} as const;

export function PortfolioCarousel() {
  const [active, setActive] = useState<Project | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const updateArrows = () => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    updateArrows();
    const el = scrollerRef.current;
    if (!el) return;
    el.addEventListener("scroll", updateArrows, { passive: true });
    window.addEventListener("resize", updateArrows);
    return () => {
      el.removeEventListener("scroll", updateArrows);
      window.removeEventListener("resize", updateArrows);
    };
  }, []);

  const scrollBy = (dir: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>("[data-card]");
    const step = card ? card.offsetWidth + 24 : el.clientWidth * 0.8;
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  };

  return (
    <>
      <div className="relative">
        {/* Edge fades */}
        <div className="pointer-events-none absolute left-0 top-0 bottom-2 w-8 bg-gradient-to-r from-cream to-transparent z-10" />
        <div className="pointer-events-none absolute right-0 top-0 bottom-2 w-8 bg-gradient-to-l from-cream to-transparent z-10" />

        {/* Arrows */}
        <button
          aria-label="Previous"
          onClick={() => scrollBy(-1)}
          disabled={!canPrev}
          className="hidden sm:flex absolute -left-2 top-[38%] -translate-y-1/2 z-20 w-10 h-10 items-center justify-center rounded-full bg-cream border border-rule shadow-sm text-charcoal transition-opacity hover:bg-cream-dark disabled:opacity-0 disabled:pointer-events-none"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <button
          aria-label="Next"
          onClick={() => scrollBy(1)}
          disabled={!canNext}
          className="hidden sm:flex absolute -right-2 top-[38%] -translate-y-1/2 z-20 w-10 h-10 items-center justify-center rounded-full bg-cream border border-rule shadow-sm text-charcoal transition-opacity hover:bg-cream-dark disabled:opacity-0 disabled:pointer-events-none"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 6l6 6-6 6" />
          </svg>
        </button>

        <div
          ref={scrollerRef}
          className="flex gap-6 overflow-x-auto snap-x snap-mandatory pb-4 -mx-6 sm:-mx-8 px-6 sm:px-8 scroll-smooth"
          style={{ scrollbarWidth: "none" }}
        >
          {projects.map((p) => (
            <ProjectCard key={p.id} project={p} onOpen={() => setActive(p)} />
          ))}
        </div>
      </div>

      <ProjectModal project={active} onClose={() => setActive(null)} />
    </>
  );
}

function ProjectCard({
  project,
  onOpen,
}: {
  project: Project;
  onOpen: () => void;
}) {
  const Preview = previewMap[project.id as keyof typeof previewMap];

  return (
    <motion.button
      data-card
      onClick={onOpen}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.25, ease: [0.25, 0.1, 0.25, 1] }}
      className="group relative shrink-0 snap-start text-left w-[82vw] sm:w-[440px] focus:outline-none"
      aria-label={`Open ${project.name} details`}
    >
      <div className="relative aspect-[5/3] rounded-sm overflow-hidden border border-rule bg-cream-dark shadow-sm group-hover:shadow-md transition-shadow">
        <Preview />
        {/* Hover overlay */}
        <div className="absolute inset-0 bg-charcoal/0 group-hover:bg-charcoal/10 transition-colors" />
        <div className="absolute bottom-3 right-3 flex items-center gap-1.5 text-[10px] tracking-[0.18em] uppercase text-white/0 group-hover:text-white/85 transition-colors bg-charcoal/0 group-hover:bg-charcoal/40 px-2 py-1 rounded-sm backdrop-blur-[1px]">
          View
          <span aria-hidden="true">→</span>
        </div>
      </div>

      <div className="mt-4 flex items-baseline justify-between gap-4">
        <h3 className="text-charcoal font-semibold text-lg tracking-[-0.015em]">
          {project.name}
        </h3>
        {project.years && (
          <span className="text-muted-light text-[0.7rem] tracking-[0.18em] uppercase shrink-0">
            {project.years}
          </span>
        )}
      </div>
      <p className="mt-1 text-[0.95rem] leading-snug text-charcoal-light">
        {project.blurb}
      </p>
    </motion.button>
  );
}
