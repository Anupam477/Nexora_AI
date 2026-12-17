import * as React from "react";

import { cn } from "@/lib/utils";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Secondary Lavender Mist / radial Studio tinted surface option */
  tinted?: boolean;
  /** Subtle architectural hairline grid background inside the card */
  withGrid?: boolean;
}

export function Card({
  className,
  tinted = false,
  withGrid = false,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[24px] border transition-all duration-300",
        tinted
          ? "border-[var(--border)]/90 bg-gradient-to-br from-white via-[#f2f4fc] to-[#e9e8f8]/75 text-[var(--surface-foreground)] shadow-[0_14px_38px_-22px_rgba(37,79,141,0.16),inset_0_1px_1px_rgba(255,255,255,0.95)] dark:border-white/[0.1] dark:bg-[radial-gradient(85%_120%_at_20%_0%,rgba(141,185,240,0.12),rgba(11,14,22,0.88)_60%,rgba(245,182,158,0.06)_100%)] dark:text-[var(--foreground)] dark:shadow-[inset_0_0_26px_rgba(255,255,255,0.045)]"
          : "border-[var(--border)]/85 bg-white/92 text-[var(--card-foreground)] shadow-[0_14px_38px_-22px_rgba(37,79,141,0.14),inset_0_1px_1px_rgba(255,255,255,0.9)] backdrop-blur-md dark:border-white/[0.09] dark:bg-white/[0.025] dark:shadow-[inset_0_0_24px_rgba(255,255,255,0.04)]",
        className
      )}
      {...props}
    >
      {withGrid ? (
        <div
          aria-hidden="true"
          className="studio-card-grid pointer-events-none absolute inset-0 opacity-70"
        />
      ) : null}
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-col gap-1.5 p-5 sm:p-6", className)}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn(
        "font-[family-name:var(--font-crimson)] text-[20px] leading-snug font-bold tracking-[-0.01em] text-[var(--foreground)] sm:text-[21px] dark:text-white",
        className
      )}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn(
        "font-[family-name:var(--font-ubuntu)] text-[13.5px] leading-relaxed text-[var(--muted-foreground)] dark:text-white/65",
        className
      )}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 pb-5 sm:px-6 sm:pb-6", className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 border-t border-[var(--border)]/80 px-5 py-4 sm:px-6 dark:border-white/[0.08]",
        className
      )}
      {...props}
    />
  );
}
