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
 * Frosted Studio Pill Segmented Tab Bar matching the Landing Dynamic-Island aesthetic
 * with elastic spring indicator and responsive horizontal scrolling on phones.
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
        "relative flex max-w-full items-center gap-1 overflow-x-auto rounded-full border p-1.5 backdrop-blur-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        "border-[var(--border)]/90 bg-white/80 shadow-[0_12px_30px_-14px_rgba(37,79,141,0.18),inset_0_1px_1px_rgba(255,255,255,0.9)]",
        "dark:border-white/[0.1] dark:bg-[#0d0f15]/85 dark:shadow-[0_18px_40px_-14px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.1)]",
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
              "relative flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 font-[family-name:var(--font-outfit)] text-xs font-semibold transition-colors cursor-pointer touch-manipulation sm:px-4 sm:py-2 sm:text-[13px]",
              active
                ? "text-[var(--foreground)] dark:text-white"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)] dark:text-white/65 dark:hover:text-white"
            )}
          >
            {active ? (
              <motion.span
                layoutId={layoutId}
                transition={{
                  type: "spring",
                  stiffness: 400,
                  damping: 30,
                  mass: 0.8,
                }}
                className={cn(
                  "absolute inset-0 rounded-full border border-white/95 bg-gradient-to-b from-white via-[#f2f4fc] to-[#e9e8f8]",
                  "shadow-[0_4px_14px_-4px_rgba(37,99,235,0.22),inset_0_1px_1px_rgba(255,255,255,0.95)]",
                  "dark:border-white/20 dark:bg-[radial-gradient(120%_120%_at_50%_0%,rgba(255,255,255,0.14),rgba(20,25,38,0.88))] dark:shadow-[0_6px_18px_-6px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.2)]"
                )}
              />
            ) : null}

            <span className="relative z-10 flex items-center gap-1.5">
              {Icon ? (
                <Icon
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 transition-transform",
                    active
                      ? "scale-105 text-[#2563eb] dark:text-[#8db9f0]"
                      : "opacity-80"
                  )}
                />
              ) : null}
              <span>{tab.label}</span>
              {tab.badge !== undefined ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-[1px] font-[family-name:var(--font-space)] font-semibold tabular-nums text-[10px]",
                    active
                      ? "bg-[#8db9f0]/25 text-[#2563eb] dark:bg-[#8db9f0]/20 dark:text-[#8db9f0]"
                      : "bg-[var(--surface)]/80 text-[var(--muted-foreground)] dark:bg-white/[0.06] dark:text-white/60"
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
