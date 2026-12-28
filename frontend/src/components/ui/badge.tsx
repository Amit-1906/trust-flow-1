import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide",
  {
    variants: {
      variant: {
        default: "border-white/10 bg-white/5 text-[#94A3B8]",
        cyan: "border-[#35D6F2]/30 bg-[#35D6F2]/10 text-[#35D6F2]",
        purple: "border-[#8875FF]/30 bg-[#8875FF]/10 text-[#8875FF]",
        healthy: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
        attention: "border-amber-500/30 bg-amber-500/10 text-amber-400",
        critical: "border-rose-500/30 bg-rose-500/10 text-rose-400",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
