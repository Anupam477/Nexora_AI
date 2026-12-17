import { AlertTriangle, Inbox, RefreshCw, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Reusable loading skeleton layout for cards and tables */
export function LoadingState({
  label = "Loading workspace data...",
  rows = 3,
}: {
  label?: string;
  rows?: number;
}) {
  return (
    <Card aria-busy="true" aria-label={label}>
      <CardContent className="space-y-4 pt-6">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
        <div className="space-y-2.5">
          {Array.from({ length: rows }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/** Reusable empty state component with optional real action button */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon?: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <Card tinted className="border-dashed">
      <CardContent className="flex flex-col items-center justify-center px-6 py-10 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--primary)]/25 text-[var(--primary-deep)]">
          <Icon className="h-6 w-6" />
        </div>
        <h3 className="mt-4 font-[family-name:var(--font-crimson)] text-xl font-bold text-[var(--foreground)] dark:text-white">
          {title}
        </h3>
        <p className="mt-1.5 max-w-md font-[family-name:var(--font-ubuntu)] text-sm text-[var(--muted-foreground)]">
          {description}
        </p>
        {actionLabel && onAction ? (
          <Button variant="primary" size="sm" onClick={onAction} className="mt-5">
            {actionLabel}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}

/** Reusable error state with retry callback */
export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <Card className="border-[var(--warm)] bg-[var(--warm)]/15">
      <CardContent className="flex flex-col items-start gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--warm)]/45 text-[var(--warm-foreground)] dark:text-[#ffd9cb]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-[family-name:var(--font-crimson)] text-base font-bold text-[var(--foreground)] dark:text-white">
              {title}
            </h3>
            <p className="mt-0.5 font-[family-name:var(--font-ubuntu)] text-sm text-[var(--muted-foreground)]">
              {message}
            </p>
          </div>
        </div>
        {onRetry ? (
          <Button variant="warm" size="sm" onClick={onRetry}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
