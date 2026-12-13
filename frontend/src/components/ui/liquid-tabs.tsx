"use client";

import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export interface LiquidTabOption<T extends string = string> {
  id: T;
  label: string;
  icon?: LucideIcon;
  badge?: string | number;
}

interface LiquidTabsProps<T extends string = string> {
  tabs: ReadonlyArray<LiquidTabOption<T>>;
  activeId: T;
  onChange: (id: T) => void;
  layoutId: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Apple-inspired Liquid Glass Segmented Tab Bar with elastic spring indicator,
 * specular glass sheen, and horizontal scroll support on small phone screens.
 */
export function LiquidTabs<T extends string = string>({
  tabs,
  activeId,
  onChange,
  layoutId,
  ariaLabel = "View tabs",
  className,
}: LiquidTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "relative flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-white/65 bg-[var(--surface)]/75 p-1.5 backdrop-blur-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        "shadow-[0_8px_24px_-10px_rgba(37,99,235,0.16),inset_0_1px_1px_rgba(255,255,255,0.75)]",
        "dark:border-white/10 dark:bg-[var(--card)]/75 dark:shadow-[0_12px_28px_-10px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.08)]",
        className
      )}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        const Icon = tab.icon;

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              "relative flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer touch-manipulation sm:px-3.5 sm:py-2 sm:text-[13px]",
              active
                ? "text-[var(--foreground)]"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            )}
          >
            {active ? (
              <motion.span
                layoutId={layoutId}
                transition={{
                  type: "spring",
                  stiffness: 420,
                  damping: 30,
                  mass: 0.8,
                }}
                className={cn(
                  "absolute inset-0 rounded-xl border border-white/85 bg-gradient-to-b from-white/95 via-white/85 to-[#e9e8f8]/90",
                  "shadow-[0_4px_14px_-4px_rgba(37,99,235,0.22),inset_0_1px_1px_rgba(255,255,255,0.95)]",
                  "dark:border-[var(--primary)]/45 dark:from-[#8db9f0]/25 dark:via-[#1e293b]/90 dark:to-[#8db9f0]/15 dark:shadow-[0_6px_18px_-6px_rgba(141,185,240,0.35),inset_0_1px_0_rgba(255,255,255,0.18)]"
                )}
              />
            ) : null}

            <span className="relative z-10 flex items-center gap-1.5">
              {Icon ? (
                <Icon
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 transition-transform",
                    active
                      ? "scale-105 text-[var(--primary-deep)]"
                      : "opacity-80"
                  )}
                />
              ) : null}
              <span>{tab.label}</span>
              {tab.badge !== undefined ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-[1px] font-mono text-[10px]",
                    active
                      ? "bg-[var(--primary)]/25 text-[var(--primary-deep)]"
                      : "bg-[var(--card)]/80 text-[var(--muted-foreground)]"
                  )}
                >
                  {tab.badge}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
