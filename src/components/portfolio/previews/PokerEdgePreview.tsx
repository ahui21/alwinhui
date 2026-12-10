"use client";

import { motion } from "framer-motion";

export function PokerEdgePreview() {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#0E1614]">
      {/* Felt texture */}
      <div
        className="absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            "radial-gradient(ellipse at 50% 60%, #1B3A2E 0%, #0E1614 70%)",
        }}
      />

      {/* Profit curve */}
      <svg
        viewBox="0 0 320 200"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="pe-curve" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E8B85B" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#E8B85B" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Grid */}
        {[40, 80, 120, 160].map((y) => (
          <line
            key={y}
            x1="20"
            y1={y}
            x2="300"
            y2={y}
            stroke="#FFFFFF"
            strokeOpacity="0.05"
            strokeDasharray="2 4"
          />
        ))}

        {/* Filled area */}
        <motion.path
          d="M 20 150 L 60 140 L 100 145 L 140 120 L 180 95 L 220 100 L 260 70 L 300 55 L 300 200 L 20 200 Z"
          fill="url(#pe-curve)"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1] }}
          transition={{ duration: 1.2 }}
        />

        {/* Curve line */}
        <motion.path
          d="M 20 150 L 60 140 L 100 145 L 140 120 L 180 95 L 220 100 L 260 70 L 300 55"
          fill="none"
          stroke="#E8B85B"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 2.4, repeat: Infinity, repeatType: "loop", repeatDelay: 1.2 }}
        />

        {/* Live point */}
        <motion.circle
          r="3"
          fill="#E8B85B"
          animate={{
            cx: [20, 60, 100, 140, 180, 220, 260, 300],
            cy: [150, 140, 145, 120, 95, 100, 70, 55],
          }}
          transition={{ duration: 2.4, repeat: Infinity, repeatType: "loop", repeatDelay: 1.2 }}
        />
      </svg>

      {/* Flying cards */}
      <div className="absolute right-3 top-3 flex gap-1.5">
        {[
          { rank: "A", suit: "♠", color: "#0E1614", delay: 0 },
          { rank: "K", suit: "♥", color: "#C04A3A", delay: 0.15 },
        ].map((c, i) => (
          <motion.div
            key={i}
            className="w-7 h-9 rounded-[3px] bg-[#F4ECDC] flex flex-col items-center justify-center shadow-md"
            initial={{ y: -20, opacity: 0, rotate: -8 }}
            animate={{
              y: [0, -2, 0],
              opacity: 1,
              rotate: [-4, 4, -4],
            }}
            transition={{
              y: { duration: 3, delay: c.delay, repeat: Infinity, ease: "easeInOut" },
              rotate: { duration: 4, delay: c.delay, repeat: Infinity, ease: "easeInOut" },
              opacity: { duration: 0.5, delay: c.delay },
            }}
            style={{ color: c.color }}
          >
            <span className="text-[11px] font-semibold leading-none">{c.rank}</span>
            <span className="text-[10px] leading-none">{c.suit}</span>
          </motion.div>
        ))}
      </div>

      {/* KPI strip */}
      <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between text-white/85">
        <div>
          <div className="text-[9px] tracking-[0.18em] uppercase text-white/45">
            Net BB / 100
          </div>
          <motion.div
            className="text-[#E8B85B] text-base font-semibold tabular-nums leading-none mt-1"
            animate={{ opacity: [0.7, 1, 0.7] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            +18.4
          </motion.div>
        </div>
        <div className="text-right">
          <div className="text-[9px] tracking-[0.18em] uppercase text-white/45">
            VPIP / PFR
          </div>
          <div className="text-white text-sm font-semibold tabular-nums leading-none mt-1">
            22 / 18
          </div>
        </div>
      </div>
    </div>
  );
}
