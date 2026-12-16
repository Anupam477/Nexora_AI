import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Reusable Studio Pill Button preserving Nexora AI's color hierarchy:
 * primary (#8DB9F0), secondary (frosted glass), warm (#F5B69E), outline, ghost, destructive.
 */
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-[family-name:var(--font-outfit)] text-sm font-semibold transition-all duration-200 cursor-pointer disabled:pointer-events-none disabled:opacity-55 active:scale-[0.97]",
  {
    variants: {
      variant: {
        primary:
          "border border-slate-900/15 bg-slate-900 text-white shadow-sm hover:bg-slate-800 dark:border-white/20 dark:bg-gradient-to-r dark:from-[#8db9f0] dark:via-[#b7cef5] dark:to-[#e9e8f8] dark:text-slate-950 dark:shadow-[0_10px_28px_-10px_rgba(141,185,240,0.55)] dark:hover:brightness-105",
        secondary:
          "border border-[var(--border)] bg-[var(--surface)]/80 text-[var(--surface-foreground)] backdrop-blur-md hover:border-[var(--primary)]/70 hover:bg-[var(--surface)] dark:border-white/[0.12] dark:bg-white/[0.05] dark:text-white dark:shadow-[inset_0_0_14px_rgba(255,255,255,0.05)] dark:hover:border-white/25 dark:hover:bg-white/[0.09]",
        warm:
          "border border-[#efa386]/45 bg-[var(--warm)] text-[var(--warm-foreground)] shadow-xs hover:bg-[var(--warm-hover)] dark:border-[#f5b69e]/40",
        outline:
          "border border-[var(--border)] bg-white/70 text-[var(--foreground)] backdrop-blur-md hover:border-[var(--primary)] hover:bg-[var(--surface)]/70 dark:border-white/[0.12] dark:bg-white/[0.025] dark:text-white/90 dark:hover:border-white/25 dark:hover:bg-white/[0.07]",
        ghost:
          "bg-transparent text-[var(--foreground)] hover:bg-[var(--surface)]/70 dark:text-white/85 dark:hover:bg-white/[0.07]",
        destructive:
          "bg-[var(--danger-bg)] text-[var(--danger-fg)] border border-[var(--danger-fg)]/25 hover:opacity-90",
      },
      size: {
        sm: "h-8 px-3.5 text-xs",
        md: "h-10 px-5 text-sm",
        lg: "h-11 px-6 text-sm",
        icon: "h-9 w-9 p-0",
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
    VariantProps<typeof buttonVariants> {
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, isLoading = false, children, disabled, ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {isLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";
