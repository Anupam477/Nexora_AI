import { cn } from "@/lib/utils";

/** Loading placeholder skeleton aligned with Lavender Mist surface */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-xl bg-[var(--surface)]/80",
        className
      )}
    />
  );
}
