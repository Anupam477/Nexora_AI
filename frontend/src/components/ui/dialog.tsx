"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}

/**
 * Accessible frosted Studio modal dialog closing cleanly on Escape or backdrop click.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  className,
}: DialogProps) {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nexora-dialog-title"
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
        aria-hidden="true"
      />

      <div
        className={cn(
          "relative z-10 w-full max-w-lg rounded-[28px] border border-[var(--border)] bg-white/95 p-5 shadow-2xl backdrop-blur-2xl sm:p-6",
          "dark:border-white/[0.12] dark:bg-[#0b0e16]/95 dark:shadow-[0_28px_72px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,255,255,0.1)]",
          className
        )}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="nexora-dialog-title"
              className="font-[family-name:var(--font-crimson)] text-[22px] leading-tight font-bold tracking-tight text-[var(--foreground)] dark:text-white"
            >
              {title}
            </h2>
            {description ? (
              <p className="mt-1 font-[family-name:var(--font-ubuntu)] text-sm text-[var(--muted-foreground)] dark:text-white/65">
                {description}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-full border border-transparent p-1.5 text-[var(--muted-foreground)] transition-colors hover:border-[var(--border)] hover:bg-[var(--surface)] hover:text-[var(--foreground)] dark:hover:border-white/15 dark:hover:bg-white/[0.06] dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
