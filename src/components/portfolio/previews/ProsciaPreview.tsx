"use client";

import { motion } from "framer-motion";

export function ProsciaPreview() {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#2A1410]">
      {/* H&E-stained tissue field — clusters of pink/purple cells */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `
            radial-gradient(circle at 18% 32%, #B14A6B 0 6px, transparent 7px),
            radial-gradient(circle at 28% 22%, #8E3A6F 0 5px, transparent 6px),
            radial-gradient(circle at 36% 40%, #C25E80 0 5px, transparent 6px),
            radial-gradient(circle at 50% 28%, #7A2E5C 0 4px, transparent 5px),
            radial-gradient(circle at 62% 44%, #B14A6B 0 6px, transparent 7px),
            radial-gradient(circle at 74% 30%, #8E3A6F 0 5px, transparent 6px),
            radial-gradient(circle at 84% 50%, #C25E80 0 4px, transparent 5px),
            radial-gradient(circle at 22% 64%, #B14A6B 0 5px, transparent 6px),
            radial-gradient(circle at 42% 76%, #7A2E5C 0 5px, transparent 6px),
            radial-gradient(circle at 60% 70%, #C25E80 0 6px, transparent 7px),
            radial-gradient(circle at 78% 80%, #8E3A6F 0 4px, transparent 5px),
            radial-gradient(circle at 14% 84%, #B14A6B 0 5px, transparent 6px),
            radial-gradient(circle at 90% 18%, #7A2E5C 0 4px, transparent 5px),
            linear-gradient(135deg, #3A1E26 0%, #2A1410 60%)
          `,
          filter: "blur(0.4px)",
        }}
      />

      {/* Pan motion */}
      <motion.div
        className="absolute inset-0"
        animate={{ x: [0, -8, 0, 6, 0], y: [0, 4, -4, 2, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
        style={{
          backgroundImage: `
            radial-gradient(circle at 45% 55%, rgba(255,200,220,0.18) 0 18px, transparent 24px),
            radial-gradient(circle at 70% 35%, rgba(255,200,220,0.12) 0 14px, transparent 20px)
          `,
        }}
      />

      {/* AI detection boxes — appear, hold, fade */}
      {[
        { x: 18, y: 26, w: 18, h: 18, delay: 0 },
        { x: 56, y: 38, w: 16, h: 14, delay: 1.5 },
        { x: 38, y: 68, w: 14, h: 16, delay: 3 },
      ].map((b, i) => (
        <motion.div
          key={i}
          className="absolute border border-[#7DD3C0]"
          style={{
            left: `${b.x}%`,
            top: `${b.y}%`,
            width: `${b.w}%`,
            height: `${b.h}%`,
            boxShadow: "0 0 0 1px rgba(125,211,192,0.2), inset 0 0 12px rgba(125,211,192,0.15)",
          }}
          animate={{ opacity: [0, 1, 1, 0] }}
          transition={{
            duration: 4.5,
            delay: b.delay,
            repeat: Infinity,
            times: [0, 0.15, 0.85, 1],
          }}
        >
          <span className="absolute -top-3.5 left-0 text-[8px] tracking-wide text-[#7DD3C0] bg-[#0E2422] px-1 py-[1px]">
            CARC · 0.9{i + 2}
          </span>
        </motion.div>
      ))}

      {/* Scan line */}
      <motion.div
        className="absolute left-0 right-0 h-[2px]"
        style={{
          background: "linear-gradient(90deg, transparent, #7DD3C0, transparent)",
          boxShadow: "0 0 12px #7DD3C0",
        }}
        animate={{ top: ["0%", "100%"] }}
        transition={{ duration: 3.6, repeat: Infinity, ease: "linear" }}
      />

      {/* Chrome */}
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between text-[9px] tracking-[0.18em] uppercase text-white/60">
        <span>Slide · WSI-04823</span>
        <span className="text-[#7DD3C0]">AI · ON</span>
      </div>
    </div>
  );
}
