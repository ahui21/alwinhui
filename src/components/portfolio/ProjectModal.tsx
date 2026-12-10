"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect } from "react";
import type { Project } from "./projects";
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

interface ProjectModalProps {
  project: Project | null;
  onClose: () => void;
}

export function ProjectModal({ project, onClose }: ProjectModalProps) {
  useEffect(() => {
    if (!project) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [project, onClose]);

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={`${project.name} — project details`}
        >
          <div className="absolute inset-0 bg-charcoal/65 backdrop-blur-sm" />

          <motion.div
            className="relative w-full max-w-3xl max-h-[88vh] overflow-y-auto bg-cream rounded-sm shadow-2xl border border-rule"
            initial={{ y: 24, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 16, opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.28, ease: [0.25, 0.1, 0.25, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={onClose}
              aria-label="Close"
              className="absolute top-3 right-3 z-10 w-9 h-9 flex items-center justify-center rounded-full bg-cream/80 hover:bg-cream-dark text-charcoal transition-colors"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 6l12 12M6 18L18 6" />
              </svg>
            </button>

            <ModalPreview id={project.id} />

            <div className="px-6 sm:px-10 pt-7 pb-9">
              <div className="flex items-baseline justify-between gap-4 flex-wrap">
                <h3 className="text-charcoal font-semibold text-[clamp(1.6rem,3.5vw,2.1rem)] leading-tight tracking-[-0.025em]">
                  {project.name}
                </h3>
                {project.years && (
                  <span className="text-muted-light text-xs tracking-[0.18em] uppercase">
                    {project.years}
                  </span>
                )}
              </div>

              <p className="mt-2 text-terracotta text-[1.05rem] leading-snug font-medium tracking-[-0.005em]">
                {project.tagline}
              </p>

              <div className="mt-6 flex items-center gap-3 text-[0.82rem] text-muted">
                <span className="px-2 py-0.5 bg-cream-dark rounded-sm tracking-wide">
                  Role · {project.role}
                </span>
              </div>

              <p className="mt-6 text-[1.04rem] leading-[1.7] text-charcoal-light">
                {project.detail}
              </p>

              {project.screenshots && project.screenshots.length > 0 && (
                <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {project.screenshots.map((s) => (
                    <figure key={s.src} className="space-y-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={s.src}
                        alt={s.caption}
                        className="w-full rounded-sm border border-rule"
                      />
                      <figcaption className="text-xs text-muted-light">
                        {s.caption}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              )}

              {project.links && project.links.length > 0 && (
                <div className="mt-8 flex flex-wrap gap-3">
                  {project.links.map((l) => (
                    <a
                      key={l.href}
                      href={l.href}
                      target={l.href.startsWith("http") ? "_blank" : undefined}
                      rel={l.href.startsWith("http") ? "noreferrer" : undefined}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-charcoal text-cream text-sm font-medium rounded-sm transition-colors hover:bg-charcoal-light"
                    >
                      {l.label}
                      <span aria-hidden="true">↗</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ModalPreview({ id }: { id: string }) {
  const Preview = previewMap[id as keyof typeof previewMap];
  if (!Preview) return null;
  return (
    <div className="relative w-full aspect-[16/8] overflow-hidden">
      <Preview />
    </div>
  );
}
