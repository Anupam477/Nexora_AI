import { AlertCircle, CheckCircle2 } from "lucide-react";

import { cn } from "@/lib/utils";

interface AlertBannerProps {
  variant?: "error" | "success";
  message: string;
  className?: string;
}

/** Shared inline error/success banner preserving consistent workspace styling. */
export function AlertBanner({
  variant = "error",
  message,
  className,
}: AlertBannerProps) {
  const isError = variant === "error";
  const Icon = isError ? AlertCircle : CheckCircle2;

  return (
    <div
      role={isError ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs font-medium",
        isError
          ? "border-[var(--danger-fg)]/30 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
          : "border-emerald-500/30 bg-[var(--success-bg)] text-[var(--success-fg)]",
        className
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
