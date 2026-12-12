import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        primary: "bg-[var(--primary)]/30 text-[var(--foreground)] border border-[var(--primary)]/50",
        surface: "bg-[var(--surface)] text-[var(--surface-foreground)] border border-[var(--border)]",
        warm: "bg-[var(--warm)]/40 text-[var(--warm-foreground)] dark:text-[#ffd9cb] border border-[var(--warm)]/60",
        success: "bg-[var(--success-bg)] text-[var(--success-fg)]",
        danger: "bg-[var(--danger-bg)] text-[var(--danger-fg)]",
        outline: "border border-[var(--border)] text-[var(--muted-foreground)]",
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
