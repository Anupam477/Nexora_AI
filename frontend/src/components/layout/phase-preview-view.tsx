import Link from "next/link";
import { ArrowLeft, CalendarClock, type LucideIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface PhasePreviewViewProps {
  icon: LucideIcon;
  title: string;
  phase: string;
  description: string;
  plannedFeatures: string[];
}

/**
 * Honest module preview card for upcoming phases.
 * Broken links ya dummy fake buttons ki jagah real roadmap status dikhata hai.
 */
export function PhasePreviewView({
  icon: Icon,
  title,
  phase,
  description,
  plannedFeatures,
}: PhasePreviewViewProps) {
  return (
    <div className="space-y-6">
      <Card tinted>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary)]/35 text-[var(--primary-deep)]">
              <Icon className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-xl">{title}</CardTitle>
                <Badge variant="warm" className="font-mono text-[11px]">
                  <CalendarClock className="h-3 w-3" />
                  Scheduled: {phase}
                </Badge>
              </div>
              <CardDescription className="mt-1.5 max-w-2xl">
                {description}
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
            <h4 className="font-[family-name:var(--font-jakarta)] text-sm font-semibold text-[var(--foreground)]">
              Planned Capabilities ({phase})
            </h4>
            <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {plannedFeatures.map((feature) => (
                <li
                  key={feature}
                  className="flex items-center gap-2.5 rounded-xl bg-[var(--surface)]/55 px-3.5 py-2.5 text-sm text-[var(--foreground)]"
                >
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--primary)]" />
                  {feature}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              <ArrowLeft className="h-4 w-4" />
              Back to UI Foundation Dashboard
            </Link>
            <Link
              href="/status"
              className={buttonVariants({ variant: "outline", size: "md" })}
            >
              System Health Check
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
