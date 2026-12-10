"use client";

import { motion } from "framer-motion";

export function AlmunakhPreview() {
  return (
    <div className="absolute inset-0 overflow-hidden bg-gradient-to-br from-[#1F3B2D] via-[#26513B] to-[#15291F]">
      {/* Globe / latitude grid */}
      <svg
        viewBox="0 0 320 200"
        className="absolute inset-0 w-full h-full opacity-[0.22]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="alm-globe" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#9CC4A6" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#9CC4A6" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="160" cy="100" r="72" fill="url(#alm-globe)" />
        {[88, 100, 112, 124, 136].map((cy, i) => (
          <ellipse
            key={i}
            cx="160"
            cy={cy}
            rx="72"
            ry={Math.max(4, 36 - Math.abs(cy - 100) * 1.5)}
            stroke="#9CC4A6"
            strokeWidth="0.5"
            fill="none"
          />
        ))}
        {[100, 130, 160, 190, 220].map((cx) => (
          <line
            key={cx}
            x1={cx}
            y1="32"
            x2={cx}
            y2="168"
            stroke="#9CC4A6"
            strokeWidth="0.5"
          />
        ))}
      </svg>

      {/* Risk pulses on the globe */}
      {[
        { x: 130, y: 90, delay: 0 },
        { x: 195, y: 110, delay: 1.2 },
        { x: 165, y: 70, delay: 2.4 },
      ].map((p, i) => (
        <motion.div
          key={i}
          className="absolute rounded-full"
          style={{
            left: `${(p.x / 320) * 100}%`,
            top: `${(p.y / 200) * 100}%`,
            width: 6,
            height: 6,
            backgroundColor: "#E8C16A",
            boxShadow: "0 0 12px #E8C16A",
          }}
          animate={{ scale: [1, 2.2, 1], opacity: [1, 0.2, 1] }}
          transition={{
            duration: 2.6,
            delay: p.delay,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
      ))}

      {/* Risk gauge card */}
      <div className="absolute left-4 top-4 right-4 flex items-start justify-between gap-3">
        <div className="bg-white/8 backdrop-blur-[2px] border border-white/15 rounded-sm px-3 py-2">
          <div className="text-[9px] tracking-[0.18em] uppercase text-white/55">
            Climate Risk
          </div>
          <motion.div
            className="text-white text-base font-semibold mt-0.5 tabular-nums"
            animate={{ opacity: [0.6, 1, 0.6] }}
            transition={{ duration: 2.4, repeat: Infinity }}
          >
            <RiskNumber />
          </motion.div>
        </div>

        <div className="flex items-end gap-[3px] h-9">
          {[0.3, 0.55, 0.4, 0.7, 0.5, 0.85, 0.6, 0.9].map((h, i) => (
            <motion.div
              key={i}
              className="w-1.5 bg-[#E8C16A] rounded-[1px] h-full"
              style={{ transformOrigin: "bottom" }}
              animate={{ scaleY: [h * 0.6, h, h * 0.7] }}
              transition={{
                duration: 1.6,
                delay: i * 0.08,
                repeat: Infinity,
                repeatType: "mirror",
                ease: "easeInOut",
              }}
            />
          ))}
        </div>
      </div>

      {/* Bottom alert ticker */}
      <motion.div
        className="absolute bottom-3 left-4 right-4 flex items-center gap-2 text-[10px] text-white/70"
        animate={{ opacity: [0.4, 1, 0.4] }}
        transition={{ duration: 3, repeat: Infinity }}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#E8C16A]" />
        <span className="tracking-wide">SFO · Atmospheric river · 36h</span>
      </motion.div>
    </div>
  );
}

function RiskNumber() {
  return (
    <motion.span
      animate={{ opacity: [1, 0.7, 1] }}
      transition={{ duration: 1.8, repeat: Infinity }}
    >
      0.74<span className="text-white/40 text-xs ml-1">/ 1.0</span>
    </motion.span>
  );
}
