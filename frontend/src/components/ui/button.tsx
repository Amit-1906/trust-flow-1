import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35D6F2]/50 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        primary:
          "bg-[#35D6F2] text-[#080D18] font-semibold hover:bg-[#5ce0f6] shadow-[0_0_20px_rgba(53,214,242,0.18)]",
        secondary:
          "bg-[#111C30] text-[#F1F5FC] border border-white/10 hover:border-[#35D6F2]/40 hover:bg-[#16233b]",
        accent:
          "bg-[#8875FF] text-white font-semibold hover:bg-[#9b8bff] shadow-[0_0_20px_rgba(136,117,255,0.2)]",
        ghost:
          "text-[#94A3B8] hover:text-[#F1F5FC] hover:bg-white/5",
        outline:
          "border border-white/15 bg-transparent text-[#F1F5FC] hover:bg-white/5 hover:border-white/25",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-10 px-4 text-sm",
        lg: "h-11 px-6 text-sm",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";
