"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Database,
  FileText,
  Gauge,
  MessageSquare,
  RefreshCw,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/ui/state-views";
import { useAsyncData } from "@/hooks/use-async-data";
import { fetchAnalyticsOverview } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { AnalyticsOverview, DailyUsagePoint } from "@/types/analytics";

/**
 * Interactive Usage & AI Performance Analytics Dashboard powered by PostgreSQL logs.
 */
export function AnalyticsView() {
  const [days, setDays] = useState<7 | 14 | 30>(14);
  const [selectedDay, setSelectedDay] = useState<DailyUsagePoint | null>(null);

  const fetcher = useCallback(() => fetchAnalyticsOverview(days), [days]);
  const handleSuccess = useCallback((res: AnalyticsOverview) => {
    setSelectedDay(res.daily_usage[res.daily_usage.length - 1] ?? null);
  }, []);
  const { data, loading, refreshing, error, reload, retry } =
    useAsyncData<AnalyticsOverview>(fetcher, {
      fallbackError: "Failed to load analytics.",
      onSuccess: handleSuccess,
    });

  if (loading) {
    return <LoadingState label="Calculating usage & AI performance metrics..." rows={4} />;
  }

  if (error || !data) {
    return (
      <ErrorState
        title="Unable to Load Analytics"
        message={error ?? "Unknown analytics error."}
        onRetry={retry}
      />
    );
  }

  const maxDailyActivity = Math.max(
    1,
    ...data.daily_usage.map((d) => d.queries + d.uploads)
  );
  const totalDocsFmt = Math.max(
    1,
    data.format_distribution.pdf +
      data.format_distribution.docx +
      data.format_distribution.xlsx
  );

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <Card tinted withGrid>
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Badge variant="primary" className="mb-2 font-[family-name:var(--font-space)] tabular-nums text-[11px] font-semibold tracking-[0.08em] uppercase">
              <BarChart3 className="h-3.5 w-3.5" />
              Real-Time Usage & AI Performance
            </Badge>
            <h2 className="font-[family-name:var(--font-crimson)] text-2xl leading-tight font-bold tracking-tight text-[var(--foreground)] sm:text-[2rem] dark:text-white">
              Workspace <span className="italic font-semibold text-[#2563eb] dark:text-[#8db9f0]">Observability</span>
            </h2>
            <p className="font-[family-name:var(--font-ubuntu)] text-sm text-[var(--muted-foreground)] dark:text-white/65">
              Query volume, AI grounding accuracy, response latency, and top cited
              knowledge files.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {([7, 14, 30] as const).map((period) => (
              <Button
                key={period}
                type="button"
                size="sm"
                variant={days === period ? "primary" : "outline"}
                onClick={() => setDays(period)}
              >
                {period}D
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant="secondary"
              isLoading={refreshing}
              onClick={() => void reload(true)}
            >
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="font-[family-name:var(--font-space)] tabular-nums text-[10.5px] font-semibold tracking-wider text-[var(--muted-foreground)] uppercase">
                Total AI Queries
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8db9f0]/20 text-[#2563eb] dark:bg-[#8db9f0]/15 dark:text-[#8db9f0]">
                <MessageSquare className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 font-[family-name:var(--font-space)] tabular-nums text-3xl font-bold tracking-tight text-[var(--foreground)] dark:text-white">
              {data.total_queries}
            </p>
            <p className="mt-1 font-[family-name:var(--font-space)] tabular-nums text-xs text-[var(--muted-foreground)]">
              Across {data.total_conversations} conversation(s)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="font-[family-name:var(--font-space)] tabular-nums text-[10.5px] font-semibold tracking-wider text-[var(--muted-foreground)] uppercase">
                Grounding Rate
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 font-[family-name:var(--font-space)] tabular-nums text-3xl font-bold tracking-tight text-[var(--foreground)] dark:text-white">
              {data.grounding_rate_pct}%
            </p>
            <p className="mt-1 font-[family-name:var(--font-space)] tabular-nums text-xs text-[var(--muted-foreground)]">
              {data.grounded_queries} grounded · {data.out_of_context_queries} out-of-context
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="font-[family-name:var(--font-space)] tabular-nums text-[10.5px] font-semibold tracking-wider text-[var(--muted-foreground)] uppercase">
                AI Latency
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--warm)]/30 text-[var(--warm-foreground)] dark:bg-[#f5b69e]/15 dark:text-[#f5b69e]">
                <Gauge className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 font-[family-name:var(--font-space)] tabular-nums text-3xl font-bold tracking-tight text-[var(--foreground)] dark:text-white">
              {data.avg_latency_ms} ms
            </p>
            <p className="mt-1 font-[family-name:var(--font-space)] tabular-nums text-xs text-[var(--muted-foreground)]">
              P95 latency: {data.p95_latency_ms} ms
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="font-[family-name:var(--font-space)] tabular-nums text-[10.5px] font-semibold tracking-wider text-[var(--muted-foreground)] uppercase">
                Vector Knowledge
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface)] text-[#2563eb] dark:bg-white/[0.06] dark:text-[#8db9f0]">
                <Database className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 font-[family-name:var(--font-space)] tabular-nums text-3xl font-bold tracking-tight text-[var(--foreground)] dark:text-white">
              {data.total_chunks}
            </p>
            <p className="mt-1 font-[family-name:var(--font-space)] tabular-nums text-xs text-[var(--muted-foreground)]">
              Chunks across {data.indexed_documents}/{data.accessible_documents} docs
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Interactive Daily Chart + Grounding Breakdown */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Daily Queries & Document Uploads ({days}D)</CardTitle>
              <CardDescription>
                Hover or tap any bar to inspect exact daily metrics
              </CardDescription>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--primary)]" />
                Queries
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--warm)]" />
                Uploads
              </span>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="flex h-48 items-end gap-1.5 rounded-2xl border border-[var(--border)]/80 bg-[var(--surface)]/30 px-3 pt-6 pb-3 sm:gap-2 dark:border-white/[0.08] dark:bg-black/25">
              {data.daily_usage.map((point) => {
                const qHeight = Math.round((point.queries / maxDailyActivity) * 100);
                const uHeight = Math.round((point.uploads / maxDailyActivity) * 100);
                const isSelected = selectedDay?.date === point.date;

                return (
                  <button
                    key={point.date}
                    type="button"
                    onMouseEnter={() => setSelectedDay(point)}
                    onClick={() => setSelectedDay(point)}
                    aria-label={`${point.date}: ${point.queries} queries, ${point.uploads} uploads`}
                    className={cn(
                      "group flex h-full flex-1 flex-col items-center justify-end gap-1 rounded-lg px-0.5 py-1 transition-colors cursor-pointer",
                      isSelected ? "bg-[var(--primary)]/15" : "hover:bg-[var(--surface)]"
                    )}
                  >
                    <div className="flex h-full w-full max-w-6 flex-col justify-end gap-0.5">
                      {point.uploads > 0 ? (
                        <div
                          className="w-full rounded-t-sm bg-[var(--warm)] transition-all"
                          style={{ height: `${Math.max(8, uHeight)}%` }}
                        />
                      ) : null}
                      {point.queries > 0 ? (
                        <div
                          className="w-full rounded-t-sm bg-[var(--primary)] transition-all"
                          style={{ height: `${Math.max(10, qHeight)}%` }}
                        />
                      ) : point.uploads === 0 ? (
                        <div className="h-1 w-full rounded-full bg-[var(--border)]" />
                      ) : null}
                    </div>
                    <span className="hidden font-[family-name:var(--font-space)] tabular-nums text-[9.5px] text-[var(--muted-foreground)] sm:block">
                      {point.date.slice(8)}
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedDay ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)]/80 bg-white/75 px-4 py-2.5 text-xs dark:border-white/[0.08] dark:bg-white/[0.03]">
                <span className="font-[family-name:var(--font-space)] tabular-nums font-medium text-[var(--foreground)] dark:text-white">
                  Date: {selectedDay.date}
                </span>
                <div className="flex flex-wrap items-center gap-3 font-[family-name:var(--font-space)] tabular-nums text-[var(--muted-foreground)]">
                  <span>Queries: {selectedDay.queries}</span>
                  <span>Uploads: {selectedDay.uploads}</span>
                  <span>Avg Latency: {selectedDay.avg_latency_ms} ms</span>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>AI Grounding & Formats</CardTitle>
            <CardDescription>
              Context-grounded replies vs out-of-context guardrails
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-medium">
                <span className="font-[family-name:var(--font-outfit)]">Document Grounded</span>
                <span className="font-[family-name:var(--font-space)] tabular-nums">{data.grounding_rate_pct}%</span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--warm)]/45">
                <div
                  className="h-full rounded-full bg-[var(--primary)] transition-all"
                  style={{ width: `${data.grounding_rate_pct}%` }}
                />
              </div>
              <p className="text-[11px] text-[var(--muted-foreground)]">
                {data.grounded_queries} cited · {data.out_of_context_queries} refused
                outside context
              </p>
            </div>

            <div className="space-y-2.5 border-t border-[var(--border)] pt-4">
              <p className="font-[family-name:var(--font-space)] tabular-nums text-[10px] font-semibold text-[var(--muted-foreground)] uppercase">
                Knowledge Base Formats
              </p>
              {(["pdf", "docx", "xlsx"] as const).map((fmt) => {
                const count = data.format_distribution[fmt] ?? 0;
                const pct = Math.round((count / totalDocsFmt) * 100);
                return (
                  <div key={fmt} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-[family-name:var(--font-outfit)] font-semibold uppercase">{fmt}</span>
                      <span className="font-[family-name:var(--font-space)] tabular-nums text-[var(--muted-foreground)]">
                        {count}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          fmt === "pdf"
                            ? "bg-[var(--primary)]"
                            : fmt === "docx"
                              ? "bg-[#9d9ae8]"
                              : "bg-[var(--warm)]"
                        )}
                        style={{ width: `${count > 0 ? Math.max(8, pct) : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top Cited Documents */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle>Most Cited Documents</CardTitle>
            <CardDescription>
              Files cited most frequently as sources in AI Chat answers
            </CardDescription>
          </div>
          <Link
            href="/chat"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Activity className="h-3.5 w-3.5" />
            Open AI Chat
          </Link>
        </CardHeader>
        <CardContent>
          {data.top_cited_documents.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No Citations Recorded Yet"
              description="Ask questions across your indexed documents in AI Chat to see top cited files ranked here."
            />
          ) : (
            <div className="space-y-2.5">
              {data.top_cited_documents.map((doc, idx) => (
                <div
                  key={doc.document_id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)]/85 bg-white/75 px-4 py-3 dark:border-white/[0.08] dark:bg-white/[0.025]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Badge variant="surface" className="font-[family-name:var(--font-space)] tabular-nums text-xs">
                      #{idx + 1}
                    </Badge>
                    <div className="min-w-0">
                      <p className="truncate font-[family-name:var(--font-outfit)] text-sm font-semibold text-[var(--foreground)] dark:text-white">
                        {doc.title}
                      </p>
                      <p className="truncate font-[family-name:var(--font-space)] tabular-nums text-[10.5px] text-[var(--muted-foreground)]">
                        {doc.filename} · {doc.indexed_chunks} chunks
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="primary" className="font-[family-name:var(--font-space)] tabular-nums text-xs">
                      {doc.citation_count} citation(s)
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
