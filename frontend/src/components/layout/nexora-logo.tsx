import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * Iconic tilted dual-tile 3D [N][AI] prism mark shared across LandingNavbar,
 * AuthShell, and Workspace Navigation.
 */
export function NexoraTileMark({ size = "md" }: { size?: "sm" | "md" }) {
  const isSm = size === "sm";
  return (
    <div aria-hidden="true" className="relative flex shrink-0 items-center">
      <span
        className={cn(
          "flex -rotate-12 items-center justify-center rounded-[7px] border font-[family-name:var(--font-outfit)] font-black tracking-tight transition-transform duration-300 ease-out group-hover:rotate-0",
          isSm ? "h-[22px] w-[22px] text-[10px]" : "h-[24px] w-[24px] text-[11px]",
          "border-slate-300/90 bg-gradient-to-br from-white via-[#e6ebfa] to-[#b9cff4] text-slate-900 shadow-[0_4px_10px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.95)]",
          "dark:border-white/30 dark:bg-gradient-to-br dark:from-[#323846] dark:via-[#171a22] dark:to-[#07090d] dark:text-white dark:shadow-[0_6px_14px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.28)]"
        )}
      >
        N
      </span>
      <span
        className={cn(
          "-ml-1 mt-2 flex rotate-12 items-center justify-center rounded-[6px] border font-[family-name:var(--font-bitcount)] font-semibold transition-transform duration-300 ease-out group-hover:rotate-0",
          isSm ? "h-[19px] w-[19px] text-[8.5px]" : "h-[21px] w-[21px] text-[9px]",
          "border-[#8db9f0]/75 bg-gradient-to-br from-[#8db9f0] via-[#b7cef5] to-[#e9e8f8] text-slate-950 shadow-[0_4px_10px_rgba(37,99,235,0.2),inset_0_1px_0_rgba(255,255,255,0.85)]",
          "dark:border-white/25 dark:bg-gradient-to-br dark:from-[#262d3d] dark:via-[#12151d] dark:to-[#06070a] dark:text-white/95 dark:shadow-[0_6px_14px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.22)]"
        )}
      >
        AI
      </span>
    </div>
  );
}

/**
 * Unified Nexora AI Studio brand mark combining the tilted [N][AI] emblem
 * with Outfit wordmark and Bitcount eyebrow label.
 */
export function NexoraLogo({
  compact = false,
  href = "/dashboard",
  className,
}: {
  compact?: boolean;
  href?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      title="Nexora AI"
      aria-label="Nexora AI"
      className={cn(
        "group inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-none",
        className
      )}
    >
      <NexoraTileMark />

      {!compact ? (
        <div className="flex flex-col leading-none">
          <span className="font-[family-name:var(--font-outfit)] text-[15px] font-bold tracking-tight text-[var(--foreground)] dark:text-white">
            Nexora <span className="text-[var(--primary-deep)]">AI</span>
          </span>
          <span className="mt-0.5 font-[family-name:var(--font-bitcount)] text-[9.5px] font-medium tracking-wider text-[var(--muted-foreground)] uppercase">
            Enterprise RAG
          </span>
        </div>
      ) : null}
    </Link>
  );
}
