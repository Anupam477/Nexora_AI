"use client";

import { useCallback, useEffect, useState } from "react";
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
import { ApiError, fetchAnalyticsOverview } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { AnalyticsOverview, DailyUsagePoint } from "@/types/analytics";

/**
 * Interactive Usage & AI Performance Analytics Dashboard powered by PostgreSQL logs.
 */
export function AnalyticsView() {
  const [days, setDays] = useState<7 | 14 | 30>(14);
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [selectedDay, setSelectedDay] = useState<DailyUsagePoint | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async (period: number, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await fetchAnalyticsOverview(period);
      setData(res);
      setSelectedDay(res.daily_usage[res.daily_usage.length - 1] ?? null);
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Analytics load nahi ho paayi."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const res = await fetchAnalyticsOverview(days);
        if (active) {
          setData(res);
          setSelectedDay(res.daily_usage[res.daily_usage.length - 1] ?? null);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof ApiError ? err.message : "Analytics load nahi ho paayi."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [days]);

  if (loading) {
    return <LoadingState label="Calculating usage & AI performance metrics..." rows={4} />;
  }

  if (error || !data) {
    return (
      <ErrorState
        title="Unable to Load Analytics"
        message={error ?? "Unknown analytics error."}
        onRetry={() => {
          setLoading(true);
          void loadAnalytics(days, false);
        }}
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
      <Card tinted>
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Badge variant="primary" className="mb-2">
              <BarChart3 className="h-3.5 w-3.5" />
              Real-Time Usage & AI Performance
            </Badge>
            <h2 className="font-[family-name:var(--font-jakarta)] text-xl font-bold text-[var(--foreground)] sm:text-2xl">
              Workspace Observability
            </h2>
            <p className="text-sm text-[var(--muted-foreground)]">
              Query volume, AI grounding accuracy, response latency, aur top cited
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
              onClick={() => void loadAnalytics(days, true)}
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
              <span className="text-xs font-semibold tracking-wider text-[var(--muted-foreground)] uppercase">
                Total AI Queries
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary)]/25 text-[var(--primary-deep)]">
                <MessageSquare className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 font-[family-name:var(--font-jakarta)] text-3xl font-extrabold text-[var(--foreground)]">
              {data.total_queries}
            </p>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              Across {data.total_conversations} conversation(s)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-[var(--muted-foreground)] uppercase">
                Grounding Rate
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 font-[family-name:var(--font-jakarta)] text-3xl font-extrabold text-[var(--foreground)]">
              {data.grounding_rate_pct}%
            </p>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              {data.grounded_queries} grounded · {data.out_of_context_queries} out-of-context
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-[var(--muted-foreground)] uppercase">
                AI Latency
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--warm)]/35 text-[var(--warm-foreground)] dark:text-[#ffd9cb]">
                <Gauge className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 font-[family-name:var(--font-jakarta)] text-3xl font-extrabold text-[var(--foreground)]">
              {data.avg_latency_ms} ms
            </p>
            <p className="mt-1 font-mono text-xs text-[var(--muted-foreground)]">
              P95 latency: {data.p95_latency_ms} ms
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-[var(--muted-foreground)] uppercase">
                Vector Knowledge
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface)] text-[var(--primary-deep)]">
                <Database className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 font-[family-name:var(--font-jakarta)] text-3xl font-extrabold text-[var(--foreground)]">
              {data.total_chunks}
            </p>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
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
                Hover ya tap karein kisi bhi bar par exact daily metrics dekhne ke liye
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
            <div className="flex h-48 items-end gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/35 px-3 pt-6 pb-3 sm:gap-2">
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
                    <span className="hidden font-mono text-[9px] text-[var(--muted-foreground)] sm:block">
                      {point.date.slice(8)}
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedDay ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--background)]/75 px-4 py-2.5 text-xs">
                <span className="font-mono font-semibold text-[var(--foreground)]">
                  Date: {selectedDay.date}
                </span>
                <div className="flex flex-wrap items-center gap-3 font-mono text-[var(--muted-foreground)]">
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
                <span>Document Grounded</span>
                <span className="font-mono">{data.grounding_rate_pct}%</span>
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
              <p className="font-mono text-[10px] font-semibold text-[var(--muted-foreground)] uppercase">
                Knowledge Base Formats
              </p>
              {(["pdf", "docx", "xlsx"] as const).map((fmt) => {
                const count = data.format_distribution[fmt] ?? 0;
                const pct = Math.round((count / totalDocsFmt) * 100);
                return (
                  <div key={fmt} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold uppercase">{fmt}</span>
                      <span className="font-mono text-[var(--muted-foreground)]">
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
              Files sabse zyada baar AI Chat answers mein source ke roop mein cite hui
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
              description="Jab aap AI Chat mein apne indexed documents par questions poochhenge, tab top cited files yahan rank hongi."
            />
          ) : (
            <div className="space-y-2.5">
              {data.top_cited_documents.map((doc, idx) => (
                <div
                  key={doc.document_id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--background)]/65 px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Badge variant="surface" className="font-mono text-xs">
                      #{idx + 1}
                    </Badge>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--foreground)]">
                        {doc.title}
                      </p>
                      <p className="truncate font-mono text-xs text-[var(--muted-foreground)]">
                        {doc.filename} · {doc.indexed_chunks} chunks
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="primary" className="font-mono text-xs">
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
