"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  Dna,
  Radar,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STAGES = [
  {
    id: "normal",
    label: "NORMAL PROJECT ACTIVITY",
    detail: "Baseline commit cadence, PR velocity & client response rhythm",
    icon: Activity,
    score: "96% Stability",
    color: "text-emerald-400",
    border: "border-emerald-500/30",
    bg: "bg-emerald-500/10",
  },
  {
    id: "learning",
    label: "PROJECT DNA LEARNING",
    detail: "Continuous behavioral fingerprinting of individual project patterns",
    icon: Dna,
    score: "Baseline Mapped",
    color: "text-[#35D6F2]",
    border: "border-[#35D6F2]/30",
    bg: "bg-[#35D6F2]/10",
  },
  {
    id: "deviation",
    label: "BEHAVIORAL DEVIATION",
    detail: "Abnormal silence, review latency drift & scope friction detected",
    icon: AlertTriangle,
    score: "-34% Cadence",
    color: "text-amber-400",
    border: "border-amber-500/30",
    bg: "bg-amber-500/10",
  },
  {
    id: "detection",
    label: "PREDICTIVE RISK DETECTION",
    detail: "Early-warning failure probability surfaced before deadline impact",
    icon: Radar,
    score: "Risk Flagged",
    color: "text-rose-400",
    border: "border-rose-500/30",
    bg: "bg-rose-500/10",
  },
  {
    id: "recovery",
    label: "INTELLIGENT RECOVERY",
    detail: "Structured milestone recalibration & guided resolution workflow",
    icon: Zap,
    score: "Recovery Active",
    color: "text-[#8875FF]",
    border: "border-[#8875FF]/30",
    bg: "bg-[#8875FF]/10",
  },
];

export function DnaJourney() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % STAGES.length);
    }, 2800);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#0D1424]/90 p-5 sm:p-6 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-white/[0.08]">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#35D6F2] animate-pulse" />
          <span className="text-xs font-semibold tracking-wide text-[#F1F5FC]">
            PROJECT DNA — CONCEPTUAL INTELLIGENCE PIPELINE
          </span>
        </div>
        <Badge variant="cyan">Simulated Demonstration</Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        {STAGES.map((stage, idx) => {
          const Icon = stage.icon;
          const isActive = idx === activeIndex;

          return (
            <motion.button
              key={stage.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              animate={{
                scale: isActive ? 1.02 : 1,
                opacity: isActive ? 1 : 0.65,
              }}
              transition={{ duration: 0.25 }}
              className={cn(
                "text-left rounded-xl border p-3.5 transition-colors cursor-pointer",
                isActive
                  ? `${stage.border} ${stage.bg}`
                  : "border-white/[0.06] bg-[#111C30]/60 hover:border-white/15"
              )}
            >
              <div className="flex items-center justify-between mb-2">
                <Icon className={cn("h-4 w-4", stage.color)} />
                <span className="text-[10px] font-mono text-[#94A3B8]">
                  0{idx + 1}
                </span>
              </div>
              <p className="text-[11px] font-semibold tracking-wide text-[#F1F5FC] leading-snug">
                {stage.label}
              </p>
              <p className="mt-1.5 text-[11px] text-[#94A3B8] leading-relaxed">
                {stage.detail}
              </p>
              <div className="mt-3 pt-2 border-t border-white/[0.06]">
                <span className={cn("text-[10px] font-mono font-medium", stage.color)}>
                  {stage.score}
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
