import React from "react";
import { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle: string;
  icon: LucideIcon;
  tone?: "default" | "cyan" | "healthy" | "attention" | "critical";
}

export function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = "default",
}: MetricCardProps) {
  const toneClasses = {
    default: "text-[#F1F5FC] bg-white/5",
    cyan: "text-[#35D6F2] bg-[#35D6F2]/10",
    healthy: "text-emerald-400 bg-emerald-500/10",
    attention: "text-amber-400 bg-amber-500/10",
    critical: "text-rose-400 bg-rose-500/10",
  };

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#94A3B8]">{title}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#F1F5FC]">
            {value}
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">{subtitle}</p>
        </div>
        <div className={cn("rounded-lg p-2.5", toneClasses[tone])}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </Card>
  );
}
