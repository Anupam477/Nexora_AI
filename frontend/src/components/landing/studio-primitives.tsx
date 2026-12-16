"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Dialedweb-inspired frosted glass pill eyebrow badge rendered cleanly in Bitcount Grid Double.
 */
export function StudioEyebrow({
  icon: Icon,
  label,
  className,
}: {
  icon?: LucideIcon;
  label: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-white/80 px-3.5 py-1.5 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]",
        "dark:border-white/12 dark:bg-white/[0.04] dark:shadow-[inset_0_0_14px_rgba(255,255,255,0.06)]",
        className
      )}
    >
      {Icon ? (
        <Icon className="h-3.5 w-3.5 shrink-0 text-[#2563eb] dark:text-[#8db9f0]" />
      ) : (
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563eb] dark:bg-[#8db9f0]" />
      )}
      <span className="font-[family-name:var(--font-bitcount)] text-[11px] font-medium tracking-[0.14em] text-[var(--muted-foreground)] uppercase">
        {label}
      </span>
    </div>
  );
}

/**
 * Scroll-triggered contrast reveal section heading styled in Outfit.
 */
export function ScrollLuminanceHeading({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.h2
      initial={{ opacity: 0.35, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.55, ease: [0.19, 1, 0.22, 1] }}
      className={cn(
        "font-[family-name:var(--font-outfit)] text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]",
        className
      )}
    >
      {children}
    </motion.h2>
  );
}

/**
 * Dual-layer rolling-text pill CTA matching Dialedweb's kinetic hover interaction:
 * renders duplicate label layers that vertically swap inside overflow-hidden on hover.
 */
export function RollingPillButton({
  href,
  label,
  variant = "contrast",
  icon = "arrow-up-right",
  showLiveDot = false,
  size = "md",
  className,
}: {
  href: string;
  label: string;
  variant?: "contrast" | "glass" | "brand";
  icon?: "arrow-up-right" | "arrow-right";
  showLiveDot?: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const IconComp = icon === "arrow-up-right" ? ArrowUpRight : ArrowRight;
  const isAnchor = href.startsWith("#");

  const classes = cn(
    "group relative inline-flex items-center justify-center gap-2.5 rounded-full font-[family-name:var(--font-outfit)] font-semibold transition-all duration-300 cursor-pointer select-none",
    size === "sm" ? "h-10 px-4 text-[13px]" : "h-11 px-5 text-sm",
    variant === "contrast" &&
      "border border-slate-900 bg-slate-900 text-white shadow-sm hover:bg-slate-800 dark:border-white dark:bg-white dark:text-slate-950 dark:hover:bg-[#e9e8f8]",
    variant === "brand" &&
      "border border-[#8db9f0]/60 bg-gradient-to-r from-[#8db9f0] via-[#b7cef5] to-[#e9e8f8] text-slate-950 shadow-[0_12px_30px_-10px_rgba(141,185,240,0.6)] hover:brightness-105",
    variant === "glass" &&
      "border border-[var(--border)] bg-white/85 text-[var(--foreground)] backdrop-blur-md hover:border-[var(--primary)] dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:shadow-[inset_0_0_16px_rgba(255,255,255,0.06)] dark:hover:bg-white/[0.08]",
    className
  );

  const badgeClasses = cn(
    "flex shrink-0 items-center justify-center rounded-full transition-transform duration-300 group-hover:rotate-12",
    size === "sm" ? "h-6 w-6" : "h-7 w-7",
    variant === "contrast"
      ? "bg-white/15 text-white dark:bg-slate-950 dark:text-white"
      : variant === "brand"
        ? "bg-slate-950 text-white"
        : "bg-[var(--surface)] text-[var(--primary-deep)] dark:bg-white dark:text-slate-950"
  );

  const inner = (
    <>
      {showLiveDot ? (
        <span className="relative flex h-2 w-2 shrink-0">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
      ) : null}

      <span className="relative inline-flex h-5 flex-col overflow-hidden leading-5">
        <span className="inline-block transition-transform duration-500 ease-[cubic-bezier(0.19,1,0.22,1)] group-hover:-translate-y-full">
          {label}
        </span>
        <span
          aria-hidden="true"
          className="inline-block transition-transform duration-500 ease-[cubic-bezier(0.19,1,0.22,1)] group-hover:-translate-y-full"
        >
          {label}
        </span>
      </span>

      <span className={badgeClasses}>
        <IconComp className="h-3.5 w-3.5" />
      </span>
    </>
  );

  if (isAnchor) {
    return (
      <a href={href} className={classes}>
        {inner}
      </a>
    );
  }

  return (
    <Link href={href} className={classes}>
      {inner}
    </Link>
  );
}

/**
 * Consistent 24px-rounded Studio Bento container with subtle inner glow in Dark Mode
 * and soft porcelain border elevation in Light Mode.
 */
export function StudioCard({
  children,
  withGrid = false,
  className,
}: {
  children: ReactNode;
  withGrid?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[24px] border border-[var(--border)]/85 bg-white/90 transition-all duration-300",
        "shadow-[0_14px_38px_-22px_rgba(37,79,141,0.16),inset_0_1px_1px_rgba(255,255,255,0.9)]",
        "hover:border-[var(--primary)]/60",
        "dark:border-white/[0.09] dark:bg-white/[0.025] dark:shadow-[inset_0_0_24px_rgba(255,255,255,0.045)] dark:hover:border-white/[0.2] dark:hover:bg-white/[0.04]",
        className
      )}
    >
      {withGrid ? (
        <div
          aria-hidden="true"
          className="studio-card-grid pointer-events-none absolute inset-0 opacity-75"
        />
      ) : null}
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}
