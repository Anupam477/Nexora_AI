import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * Bespoke Nexora AI logo mark blending #8DB9F0, #E9E8F8, and #F5B69E.
 * Collapsed sidebar ke liye compact mode support karta hai.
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
      className={cn(
        "inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-none",
        className
      )}
    >
      <div
        aria-hidden="true"
        className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-gradient-to-br from-[#8db9f0] via-[#e9e8f8] to-[#f5b69e] shadow-xs"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5 text-slate-900"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 18V6l12 12V6" />
          <circle cx="18" cy="6" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      </div>

      {!compact ? (
        <div className="flex flex-col leading-none">
          <span className="font-[family-name:var(--font-jakarta)] text-base font-bold tracking-tight text-[var(--foreground)]">
            Nexora <span className="text-[var(--primary-deep)]">AI</span>
          </span>
          <span className="mt-0.5 font-mono text-[10px] font-medium tracking-wider text-[var(--muted-foreground)] uppercase">
            Enterprise RAG
          </span>
        </div>
      ) : null}
    </Link>
  );
}
