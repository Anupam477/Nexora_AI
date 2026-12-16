import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-[family-name:var(--font-outfit)] text-xs font-semibold backdrop-blur-md transition-colors",
  {
    variants: {
      variant: {
        primary:
          "border border-[#8db9f0]/50 bg-[#8db9f0]/20 text-[#1e40af] dark:border-[#8db9f0]/35 dark:bg-[#8db9f0]/15 dark:text-[#b7cef5]",
        surface:
          "border border-[var(--border)] bg-white/75 text-[var(--surface-foreground)] dark:border-white/[0.12] dark:bg-white/[0.045] dark:text-white/85",
        warm:
          "border border-[var(--warm)]/55 bg-[var(--warm)]/30 text-[var(--warm-foreground)] dark:border-[#f5b69e]/35 dark:bg-[#f5b69e]/15 dark:text-[#ffd9cb]",
        success:
          "border border-emerald-500/25 bg-[var(--success-bg)] text-[var(--success-fg)] dark:bg-emerald-500/15 dark:text-emerald-300",
        danger:
          "border border-rose-500/30 bg-[var(--danger-bg)] text-[var(--danger-fg)] dark:bg-rose-500/15 dark:text-rose-300",
        outline:
          "border border-[var(--border)] text-[var(--muted-foreground)] dark:border-white/[0.14] dark:text-white/75",
      },
    },
    defaultVariants: {
      variant: "surface",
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
