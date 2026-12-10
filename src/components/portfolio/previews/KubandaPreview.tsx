"use client";

import { motion } from "framer-motion";

export function KubandaPreview() {
  return (
    <div className="absolute inset-0 overflow-hidden bg-gradient-to-b from-[#0F2235] via-[#143049] to-[#0A1827]">
      {/* Soft tissue background */}
      <div
        className="absolute inset-0 opacity-70"
        style={{
          backgroundImage:
            "radial-gradient(ellipse at 50% 55%, rgba(193, 145, 138, 0.25) 0%, transparent 65%)",
        }}
      />

      {/* Probe (vertical) */}
      <div className="absolute left-1/2 -translate-x-1/2 top-0 bottom-[42%] w-[6px] bg-gradient-to-b from-[#9DB4C8] to-[#5A748B] rounded-b-[3px] shadow-[0_0_12px_rgba(170,210,240,0.35)]" />

      {/* Frost rings — concentric expanding ice ball */}
      {[0, 0.6, 1.2, 1.8].map((delay, i) => (
        <motion.div
          key={i}
          className="absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 rounded-full border"
          style={{
            borderColor: "rgba(180, 220, 245, 0.45)",
            background:
              "radial-gradient(circle, rgba(200,232,250,0.18) 0%, rgba(200,232,250,0.05) 60%, transparent 100%)",
          }}
          initial={{ width: 18, height: 18, opacity: 0.9 }}
          animate={{
            width: [18, 110],
            height: [18, 110],
            opacity: [0.9, 0],
          }}
          transition={{
            duration: 3,
            delay,
            repeat: Infinity,
            ease: "easeOut",
          }}
        />
      ))}

      {/* Ice ball core */}
      <motion.div
        className="absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, #E8F4FB 0%, #B5DCEF 50%, rgba(120,180,210,0.4) 100%)",
          boxShadow: "0 0 24px rgba(200,232,250,0.45)",
        }}
        animate={{ width: [22, 38, 22], height: [22, 38, 22] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Snowflakes drifting */}
      {[
        { x: 22, delay: 0, dur: 5 },
        { x: 38, delay: 1.4, dur: 6 },
        { x: 64, delay: 0.7, dur: 5.5 },
        { x: 80, delay: 2.1, dur: 6.5 },
      ].map((s, i) => (
        <motion.div
          key={i}
          className="absolute text-[#D6ECF7] text-[10px] select-none"
          style={{ left: `${s.x}%`, textShadow: "0 0 6px #BFE0F2" }}
          initial={{ y: -10, opacity: 0 }}
          animate={{ y: ["0%", "120%"], opacity: [0, 0.7, 0] }}
          transition={{
            duration: s.dur,
            delay: s.delay,
            repeat: Infinity,
            ease: "linear",
          }}
        >
          ❄
        </motion.div>
      ))}

      {/* Temperature readout */}
      <div className="absolute top-3 left-3 right-3 flex items-start justify-between">
        <div className="bg-white/8 border border-white/15 rounded-sm px-2 py-1.5">
          <div className="text-[8px] tracking-[0.18em] uppercase text-white/55">
            Probe Temp
          </div>
          <motion.div
            className="text-[#BFE0F2] text-sm font-semibold tabular-nums leading-none mt-0.5"
            animate={{ opacity: [0.7, 1, 0.7] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            −78.4°C
          </motion.div>
        </div>
        <div className="text-right">
          <div className="text-[8px] tracking-[0.18em] uppercase text-white/55">
            CO₂
          </div>
          <div className="text-white/85 text-xs font-medium tabular-nums leading-none mt-0.5">
            ACTIVE
          </div>
        </div>
      </div>

      <div className="absolute bottom-3 left-3 text-[9px] tracking-[0.18em] uppercase text-white/45">
        Cryoablation · Cycle 2
      </div>
    </div>
  );
}
