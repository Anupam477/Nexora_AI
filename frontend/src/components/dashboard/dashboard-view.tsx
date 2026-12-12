"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  HardDrive,
  History,
  Layers,
  MessageSquare,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  UserCheck,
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
  ErrorState,
  LoadingState,
} from "@/components/ui/state-views";
import { ApiError, fetchDashboardSummary } from "@/lib/api";
import { formatBytes, formatRelativeTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { DashboardSummaryResponse } from "@/types/dashboard";

function getStatusBadgeVariant(
  status: string
): "success" | "primary" | "warm" | "danger" | "surface" {
  switch (status) {
    case "ready":
      return "success";
    case "processing":
      return "primary";
    case "pending":
      return "warm";
    case "failed":
      return "danger";
    default:
      return "surface";
  }
}

/**
 * Real PostgreSQL-backed Dashboard displaying document stats, format breakdown,
 * recent activity timeline, and working quick navigation actions.
 */
export function DashboardView() {
  const [data, setData] = useState<DashboardSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    }
    try {
      const summary = await fetchDashboardSummary();
      setData(summary);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Dashboard summary load nahi ho paaya. Backend server check karein.");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        const summary = await fetchDashboardSummary();
        if (active) {
          setData(summary);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Dashboard summary load nahi ho paaya. Backend server check karein."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void init();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingState label="Loading dashboard summary..." rows={4} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        title="Unable to Load Dashboard"
        message={error ?? "Unknown error occurred."}
        onRetry={() => {
          setLoading(true);
          void loadSummary(false);
        }}
      />
    );
  }

  const { stats, recent_documents: recentDocs, recent_activity: recentActivity } = data;
  const readyPct =
    stats.total_documents > 0
      ? Math.round((stats.ready_count / stats.total_documents) * 100)
      : 0;
  const activeQueue = stats.processing_count + stats.pending_count;

  const quickActions = [
    {
      title: "Documents",
      subtitle: "Upload PDF, DOCX, XLSX",
      href: "/documents",
      icon: FolderOpen,
      accent: "primary",
    },
    {
      title: "AI Chat",
      subtitle: "Ask cited questions",
      href: "/chat",
      icon: MessageSquare,
      accent: "warm",
    },
    {
      title: "Chat History",
      subtitle: "Past conversations",
      href: "/history",
      icon: History,
      accent: "surface",
    },
    {
      title: "Analytics",
      subtitle: "Usage & retrieval metrics",
      href: "/analytics",
      icon: BarChart3,
      accent: "primary",
    },
    data.user_role === "admin"
      ? {
          title: "Admin Panel",
          subtitle: "Users & permissions",
          href: "/admin",
          icon: ShieldCheck,
          accent: "warm",
        }
      : {
          title: "Settings",
          subtitle: "Profile & PWA install",
          href: "/settings",
          icon: Settings,
          accent: "surface",
        },
    {
      title: "System Health",
      subtitle: "FastAPI & pgvector",
      href: "/status",
      icon: Activity,
      accent: "surface",
    },
  ];

  const typeRows = [
    {
      label: "PDF Documents",
      count: stats.by_type.pdf,
      barClass: "bg-[var(--primary)]",
    },
    {
      label: "Word (.docx)",
      count: stats.by_type.docx,
      barClass: "bg-[#9d9ae8] dark:bg-[#a9a6f2]",
    },
    {
      label: "Excel (.xlsx)",
      count: stats.by_type.xlsx,
      barClass: "bg-[var(--warm)]",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Welcome Card */}
      <Card className="overflow-hidden border-[var(--primary)]/35 bg-gradient-to-br from-[var(--primary)]/18 via-[var(--surface)]/80 to-[var(--warm)]/18 dark:from-[var(--primary)]/12 dark:via-[var(--card)] dark:to-[var(--warm)]/10">
        <CardContent className="flex flex-col gap-5 pt-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">
                <Sparkles className="h-3.5 w-3.5" />
                Nexora RAG Workspace
              </Badge>
              <Badge variant={stats.ready_count > 0 ? "success" : "warm"}>
                {stats.ready_count > 0
                  ? `${stats.ready_count} Indexed Ready`
                  : "Ready for First Upload"}
              </Badge>
            </div>
            <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-3xl">
              Welcome back, {data.user_name}
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--muted-foreground)]">
              Apne documents manage karein, vector indexing progress track karein, aur
              source citations ke saath AI Q&A start karein.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/documents"
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              <UploadCloud className="h-4 w-4" />
              Upload Document
            </Link>
            <Link
              href="/chat"
              className={buttonVariants({ variant: "warm", size: "md" })}
            >
              <MessageSquare className="h-4 w-4" />
              Ask AI Chat
            </Link>
            <Button
              type="button"
              variant="outline"
              size="md"
              isLoading={refreshing}
              onClick={() => void loadSummary(true)}
              title="Refresh workspace statistics"
            >
              <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
              {refreshing ? "Syncing..." : "Refresh"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 4 KPI Summary Cards */}
      <section
        aria-label="Document statistics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Link href="/documents" className="group block">
          <Card className="h-full transition-all group-hover:-translate-y-0.5 group-hover:border-[var(--primary)]">
            <CardContent className="pt-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider text-[var(--muted-foreground)] uppercase">
                  Total Documents
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary)]/25 text-[var(--primary-deep)]">
                  <FileText className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 font-[family-name:var(--font-jakarta)] text-3xl font-extrabold text-[var(--foreground)]">
                {stats.total_documents}
              </p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                {stats.owned_documents} owned · {stats.shared_with_me} shared with you
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/chat" className="group block">
          <Card className="h-full transition-all group-hover:-translate-y-0.5 group-hover:border-[var(--primary)]">
            <CardContent className="pt-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider text-[var(--muted-foreground)] uppercase">
                  Indexed & Ready
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 font-[family-name:var(--font-jakarta)] text-3xl font-extrabold text-[var(--foreground)]">
                {stats.ready_count}
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${readyPct}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-[var(--muted-foreground)]">
                {stats.total_documents > 0
                  ? `${readyPct}% searchable by AI Chat`
                  : "Upload files to enable AI search"}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/documents" className="group block">
          <Card className="h-full transition-all group-hover:-translate-y-0.5 group-hover:border-[var(--warm)]">
            <CardContent className="pt-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider text-[var(--muted-foreground)] uppercase">
                  Queue & Attention
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--warm)]/35 text-[var(--warm-foreground)] dark:text-[#ffd9cb]">
                  <Clock className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 font-[family-name:var(--font-jakarta)] text-3xl font-extrabold text-[var(--foreground)]">
                {activeQueue}
              </p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                {stats.processing_count} processing · {stats.failed_count} failed
              </p>
            </CardContent>
          </Card>
        </Link>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-[var(--muted-foreground)] uppercase">
                Storage Used
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface)] text-[var(--primary-deep)]">
                <HardDrive className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 font-[family-name:var(--font-jakarta)] text-3xl font-extrabold text-[var(--foreground)]">
              {formatBytes(stats.total_size_bytes)}
            </p>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              Across PDF, DOCX & XLSX files
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Format Distribution + Quick Actions */}
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[var(--primary-deep)]" />
              <CardTitle>Document Breakdown</CardTitle>
            </div>
            <CardDescription>
              Accessible knowledge files by format and status
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {typeRows.map((row) => {
              const pct =
                stats.total_documents > 0
                  ? Math.round((row.count / stats.total_documents) * 100)
                  : 0;
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-[var(--foreground)]">{row.label}</span>
                    <span className="font-mono text-[var(--muted-foreground)]">
                      {row.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                    <div
                      className={cn("h-full rounded-full transition-all", row.barClass)}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}

            <div className="flex flex-wrap gap-2 border-t border-[var(--border)] pt-4">
              <Badge variant="success">Ready: {stats.ready_count}</Badge>
              <Badge variant="primary">Processing: {stats.processing_count}</Badge>
              <Badge variant="warm">Pending: {stats.pending_count}</Badge>
              <Badge variant="danger">Failed: {stats.failed_count}</Badge>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>
              Jump directly to any active workspace tool or diagnostic
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.href}
                  href={action.href}
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/45 p-3.5 transition-all hover:-translate-y-0.5 hover:border-[var(--primary)] hover:bg-[var(--surface)]/80"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                        action.accent === "warm"
                          ? "bg-[var(--warm)]/40 text-[var(--warm-foreground)] dark:text-[#ffd9cb]"
                          : "bg-[var(--primary)]/25 text-[var(--primary-deep)]"
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--foreground)]">
                        {action.title}
                      </p>
                      <p className="truncate text-xs text-[var(--muted-foreground)]">
                        {action.subtitle}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--muted-foreground)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--primary-deep)]" />
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Recent Documents + Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Recent Documents</CardTitle>
              <CardDescription>
                Latest files owned by you or shared with your account
              </CardDescription>
            </div>
            <Link
              href="/documents"
              className="text-xs font-semibold text-[var(--primary-deep)] hover:underline"
            >
              View All
            </Link>
          </CardHeader>
          <CardContent>
            {recentDocs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)]/35 p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h4 className="font-[family-name:var(--font-jakarta)] text-sm font-bold text-[var(--foreground)]">
                      Start in 3 Simple Steps
                    </h4>
                    <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                      Apni pehli PDF, DOCX, ya Excel file upload karke instant RAG search shuru karein.
                    </p>
                  </div>
                  <Link
                    href="/documents"
                    className={buttonVariants({ variant: "primary", size: "sm" })}
                  >
                    <UploadCloud className="h-3.5 w-3.5" />
                    Upload First File
                  </Link>
                </div>

                <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-3">
                    <span className="font-mono text-[10px] font-bold text-[var(--primary-deep)]">
                      01 · UPLOAD
                    </span>
                    <p className="mt-1 text-xs font-semibold text-[var(--foreground)]">
                      PDF, Word, or Excel
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                      Max 20 MB secure upload
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-3">
                    <span className="font-mono text-[10px] font-bold text-[var(--primary-deep)]">
                      02 · INDEX
                    </span>
                    <p className="mt-1 text-xs font-semibold text-[var(--foreground)]">
                      Auto Vector Chunking
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                      pgvector + Hybrid Search
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-3">
                    <span className="font-mono text-[10px] font-bold text-[var(--warm-foreground)] dark:text-[var(--warm)]">
                      03 · ASK AI
                    </span>
                    <p className="mt-1 text-xs font-semibold text-[var(--foreground)]">
                      Cited Answers
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                      Page & sheet references
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentDocs.map((doc) => {
                  const Icon =
                    doc.file_type === "xlsx" ? FileSpreadsheet : FileText;
                  return (
                    <Link
                      key={doc.id}
                      href="/documents"
                      className="group flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--background)]/65 px-4 py-3 transition-all hover:border-[var(--primary)] hover:bg-[var(--surface)]/55"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface)] text-[var(--primary-deep)]">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--foreground)] group-hover:text-[var(--primary-deep)]">
                            {doc.title}
                          </p>
                          <p className="truncate font-mono text-[11px] text-[var(--muted-foreground)]">
                            {doc.filename} · {formatBytes(doc.file_size)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px]">
                          {doc.is_owner ? "Owner" : "Shared"}
                        </Badge>
                        <Badge
                          variant={getStatusBadgeVariant(doc.status)}
                          className="capitalize text-[10px]"
                        >
                          {doc.status}
                        </Badge>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>
              Live events recorded for your account in PostgreSQL
            </CardDescription>
          </CardHeader>
          <CardContent>
            {recentActivity.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--muted-foreground)]">
                No activity recorded yet.
              </p>
            ) : (
              <ol className="space-y-3">
                {recentActivity.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/40 p-3.5"
                  >
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)]/25 text-[var(--primary-deep)]">
                      <UserCheck className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[var(--foreground)]">
                        {item.description}
                      </p>
                      <div className="mt-1 flex items-center gap-2 font-mono text-[11px] text-[var(--muted-foreground)]">
                        <span>{item.action}</span>
                        <span>·</span>
                        <span>{formatRelativeTime(item.created_at)}</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
