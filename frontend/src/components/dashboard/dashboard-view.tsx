"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  FileText,
  FolderOpen,
  HardDrive,
  History,
  Layers,
  LayoutGrid,
  MessageSquare,
  RefreshCw,
  Settings,
  ShieldCheck,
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
import { LiquidTabs, type LiquidTabOption } from "@/components/ui/liquid-tabs";
import {
  ErrorState,
  LoadingState,
} from "@/components/ui/state-views";
import { useAsyncData } from "@/hooks/use-async-data";
import { fetchDashboardSummary } from "@/lib/api";
import { getDocumentFileIcon, getStatusBadgeVariant } from "@/lib/document-ui";
import { formatBytes, formatRelativeTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { DashboardSummaryResponse } from "@/types/dashboard";

type DashboardTab = "overview" | "breakdown" | "documents" | "activity";

/**
 * Real PostgreSQL-backed Dashboard displaying document stats, format breakdown,
 * recent activity timeline, and liquid tab navigation responsive on desktop & phone.
 */
export function DashboardView() {
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const fetcher = useCallback(() => fetchDashboardSummary(), []);
  const { data, loading, refreshing, error, reload, retry } =
    useAsyncData<DashboardSummaryResponse>(fetcher, {
      fallbackError:
        "Failed to load dashboard summary. Verify backend server is running.",
    });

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
        onRetry={retry}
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
      spanFull: false,
    },
    {
      title: "AI Chat",
      subtitle: "Ask cited questions",
      href: "/chat",
      icon: MessageSquare,
      accent: "warm",
      spanFull: false,
    },
    {
      title: "Chat History",
      subtitle: "Past conversations",
      href: "/history",
      icon: History,
      accent: "surface",
      spanFull: false,
    },
    {
      title: "Analytics",
      subtitle: "Usage & retrieval metrics",
      href: "/analytics",
      icon: BarChart3,
      accent: "primary",
      spanFull: false,
    },
    ...(data.user_role === "admin"
      ? [
        {
          title: "Admin Panel",
          subtitle: "Users & permissions",
          href: "/admin",
          icon: ShieldCheck,
          accent: "warm",
          spanFull: false,
        },
        {
          title: "Settings",
          subtitle: "Profile & PWA install",
          href: "/settings",
          icon: Settings,
          accent: "surface",
          spanFull: false,
        },
      ]
      : [
        {
          title: "Settings",
          subtitle: "Profile, theme & PWA install",
          href: "/settings",
          icon: Settings,
          accent: "surface",
          spanFull: true,
        },
      ]),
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

  const dashboardTabs: LiquidTabOption<DashboardTab>[] = [
    { id: "overview", label: "All Overview", icon: LayoutGrid },
    { id: "breakdown", label: "Breakdown", icon: Layers },
    {
      id: "documents",
      label: "Recent Files",
      icon: FolderOpen,
      badge: recentDocs.length,
    },
    {
      id: "activity",
      label: "Activity",
      icon: Clock,
      badge: recentActivity.length,
    },
  ];

  const showKpiAndBreakdown =
    activeTab === "overview" || activeTab === "breakdown";
  const showQuickActions =
    activeTab === "overview" ||
    activeTab === "breakdown" ||
    activeTab === "activity";
  const showRecentDocs =
    activeTab === "overview" || activeTab === "documents";
  const showRecentActivity =
    activeTab === "overview" || activeTab === "activity";

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-6">
        {/* Studio Header Welcome Card */}
        <Card tinted withGrid>
          <CardContent className="flex flex-col gap-5 pt-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {/* <Badge variant="primary" className="font-[family-name:var(--font-space)] tabular-nums text-[10px] tracking-wider uppercase">
                  <Sparkles className="h-3.5 w-3.5" />
                  Nexora RAG Workspace
                </Badge> */}
                {/* <Badge
                  variant={stats.ready_count > 0 ? "success" : "warm"}
                  className="font-[family-name:var(--font-space)] tabular-nums text-[10px]"
                >
                  {stats.ready_count > 0
                    ? `${stats.ready_count} Indexed Ready`
                    : "Ready for First Upload"}
                </Badge> */}
              </div>
              <h2 className="font-[family-name:var(--font-crimson)] text-[1.95rem] leading-[1.12] font-bold tracking-[-0.015em] text-[var(--foreground)] sm:text-[2.35rem] dark:text-white">
                Welcome back,{" "}
                <span className="font-semibold italic text-[#2563eb] dark:text-[#8db9f0]">
                  {data.user_name}
                </span>
              </h2>
              <p className="max-w-2xl font-[family-name:var(--font-ubuntu)] text-sm leading-relaxed text-[var(--muted-foreground)] dark:text-white/65">
                Manage your documents, track vector indexing progress, and start asking AI
                questions backed by <span className="italic">verifiable source citations</span>.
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
                onClick={() => void reload(true)}
                title="Refresh workspace statistics"
              >
                <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
                {refreshing ? "Syncing..." : "Refresh"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Liquid Glass Dashboard Section Tabs (Desktop & Mobile Scrollable) */}
        <div className="flex justify-start">
          <LiquidTabs
            tabs={dashboardTabs}
            activeId={activeTab}
            onChange={setActiveTab}
            layoutId="nexora-dashboard-liquid-tab"
            ariaLabel="Dashboard section tabs"
            className="w-full sm:w-auto"
          />
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="space-y-6"
          >
            {/* 4 KPI Summary Cards */}
            {showKpiAndBreakdown ? (
              <section
                aria-label="Document statistics"
                className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
              >
                <Link href="/documents" className="group block">
                  <Card className="h-full transition-all group-hover:-translate-y-0.5 group-hover:border-[var(--primary)]/70 dark:group-hover:border-white/25">
                    <CardContent className="pt-5">
                      <div className="flex items-center justify-between">
                        <span className="font-[family-name:var(--font-space)] tabular-nums text-[10.5px] font-semibold tracking-wider text-[var(--muted-foreground)] uppercase">
                          Total Documents
                        </span>
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8db9f0]/20 text-[#2563eb] dark:bg-[#8db9f0]/15 dark:text-[#8db9f0]">
                          <FileText className="h-4 w-4" />
                        </div>
                      </div>
                      <p className="mt-3 font-[family-name:var(--font-space)] tabular-nums text-3xl font-bold tracking-tight text-[var(--foreground)] dark:text-white">
                        {stats.total_documents}
                      </p>
                      <p className="mt-1 font-[family-name:var(--font-space)] tabular-nums text-xs text-[var(--muted-foreground)]">
                        {stats.owned_documents} owned · {stats.shared_with_me} shared with you
                      </p>
                    </CardContent>
                  </Card>
                </Link>

                <Link href="/chat" className="group block">
                  <Card className="h-full transition-all group-hover:-translate-y-0.5 group-hover:border-[var(--primary)]/70 dark:group-hover:border-white/25">
                    <CardContent className="pt-5">
                      <div className="flex items-center justify-between">
                        <span className="font-[family-name:var(--font-space)] tabular-nums text-[10.5px] font-semibold tracking-wider text-[var(--muted-foreground)] uppercase">
                          Indexed & Ready
                        </span>
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-4 w-4" />
                        </div>
                      </div>
                      <p className="mt-3 font-[family-name:var(--font-space)] tabular-nums text-3xl font-bold tracking-tight text-[var(--foreground)] dark:text-white">
                        {stats.ready_count}
                      </p>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface)] dark:bg-white/10">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{ width: `${readyPct}%` }}
                        />
                      </div>
                      <p className="mt-1.5 font-[family-name:var(--font-space)] tabular-nums text-xs text-[var(--muted-foreground)]">
                        {stats.total_documents > 0
                          ? `${readyPct}% searchable by AI Chat`
                          : "Upload files to enable AI search"}
                      </p>
                    </CardContent>
                  </Card>
                </Link>

                <Link href="/documents" className="group block">
                  <Card className="h-full transition-all group-hover:-translate-y-0.5 group-hover:border-[var(--warm)]/80 dark:group-hover:border-white/25">
                    <CardContent className="pt-5">
                      <div className="flex items-center justify-between">
                        <span className="font-[family-name:var(--font-space)] tabular-nums text-[10.5px] font-semibold tracking-wider text-[var(--muted-foreground)] uppercase">
                          Queue & Attention
                        </span>
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--warm)]/30 text-[var(--warm-foreground)] dark:bg-[#f5b69e]/15 dark:text-[#f5b69e]">
                          <Clock className="h-4 w-4" />
                        </div>
                      </div>
                      <p className="mt-3 font-[family-name:var(--font-space)] tabular-nums text-3xl font-bold tracking-tight text-[var(--foreground)] dark:text-white">
                        {activeQueue}
                      </p>
                      <p className="mt-1 font-[family-name:var(--font-space)] tabular-nums text-xs text-[var(--muted-foreground)]">
                        {stats.processing_count} processing · {stats.failed_count} failed
                      </p>
                    </CardContent>
                  </Card>
                </Link>

                <Card>
                  <CardContent className="pt-5">
                    <div className="flex items-center justify-between">
                      <span className="font-[family-name:var(--font-space)] tabular-nums text-[10.5px] font-semibold tracking-wider text-[var(--muted-foreground)] uppercase">
                        Storage Used
                      </span>
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface)] text-[#2563eb] dark:bg-white/[0.06] dark:text-[#8db9f0]">
                        <HardDrive className="h-4 w-4" />
                      </div>
                    </div>
                    <p className="mt-3 font-[family-name:var(--font-space)] tabular-nums text-3xl font-bold tracking-tight text-[var(--foreground)] dark:text-white">
                      {formatBytes(stats.total_size_bytes)}
                    </p>
                    <p className="mt-1 font-[family-name:var(--font-ubuntu)] text-xs italic text-[var(--muted-foreground)]">
                      Across PDF, DOCX & XLSX files
                    </p>
                  </CardContent>
                </Card>
              </section>
            ) : null}

            {/* Format Distribution + Quick Actions */}
            {showKpiAndBreakdown || showQuickActions ? (
              <div className="grid gap-6 lg:grid-cols-5">
                {showKpiAndBreakdown ? (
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
                              <span className="font-[family-name:var(--font-outfit)] text-[var(--foreground)] dark:text-white/90">{row.label}</span>
                              <span className="font-[family-name:var(--font-space)] tabular-nums text-xs text-[var(--muted-foreground)]">
                                {row.count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface)] dark:bg-white/10">
                              <div
                                className={cn("h-full rounded-full transition-all", row.barClass)}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}

                      <div className="flex flex-wrap gap-2 border-t border-[var(--border)]/80 pt-4 dark:border-white/[0.08]">
                        <Badge variant="success" className="font-[family-name:var(--font-space)] tabular-nums text-[10.5px]">Ready: {stats.ready_count}</Badge>
                        <Badge variant="primary" className="font-[family-name:var(--font-space)] tabular-nums text-[10.5px]">Processing: {stats.processing_count}</Badge>
                        <Badge variant="warm" className="font-[family-name:var(--font-space)] tabular-nums text-[10.5px]">Pending: {stats.pending_count}</Badge>
                        <Badge variant="danger" className="font-[family-name:var(--font-space)] tabular-nums text-[10.5px]">Failed: {stats.failed_count}</Badge>
                      </div>
                    </CardContent>
                  </Card>
                ) : null}

                {showQuickActions ? (
                  <Card className={showKpiAndBreakdown ? "lg:col-span-3" : "lg:col-span-5"}>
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
                            className={cn(
                              "group flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)]/85 bg-white/75 p-3.5 transition-all hover:-translate-y-0.5 hover:border-[var(--primary)]/80 dark:border-white/[0.08] dark:bg-white/[0.03] dark:hover:border-white/25 dark:hover:bg-white/[0.05]",
                              action.spanFull && "sm:col-span-2"
                            )}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div
                                className={cn(
                                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                                  action.accent === "warm"
                                    ? "bg-[var(--warm)]/35 text-[var(--warm-foreground)] dark:bg-[#f5b69e]/15 dark:text-[#f5b69e]"
                                    : "bg-[#8db9f0]/20 text-[#2563eb] dark:bg-[#8db9f0]/15 dark:text-[#8db9f0]"
                                )}
                              >
                                <Icon className="h-5 w-5" />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-[family-name:var(--font-outfit)] text-sm font-semibold text-[var(--foreground)] dark:text-white">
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
                ) : null}
              </div>
            ) : null}

            {/* Recent Documents + Recent Activity */}
            {showRecentDocs || showRecentActivity ? (
              <div className="grid gap-6 lg:grid-cols-12">
                {showRecentDocs ? (
                  <Card className={showRecentActivity ? "lg:col-span-7" : "lg:col-span-12"}>
                    <CardHeader className="flex flex-row items-center justify-between gap-2">
                      <div>
                        <CardTitle>Recent Documents</CardTitle>
                        <CardDescription>
                          Latest files owned by you or shared with your account
                        </CardDescription>
                      </div>
                      <Link
                        href="/documents"
                        className="font-[family-name:var(--font-outfit)] text-xs font-semibold text-[var(--primary-deep)] hover:underline"
                      >
                        View All
                      </Link>
                    </CardHeader>
                    <CardContent>
                      {recentDocs.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)]/35 p-5">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <h4 className="font-[family-name:var(--font-crimson)] text-lg font-bold text-[var(--foreground)] dark:text-white">
                                Start in <span className="italic text-[#2563eb] dark:text-[#8db9f0]">3 Simple Steps</span>
                              </h4>
                              <p className="mt-0.5 font-[family-name:var(--font-ubuntu)] text-xs text-[var(--muted-foreground)]">
                                Upload your first PDF, DOCX, or Excel file to enable instant RAG search.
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
                            <div className="rounded-2xl border border-[var(--border)] bg-white/90 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
                              <span className="font-[family-name:var(--font-space)] tabular-nums text-[10px] font-medium text-[#2563eb] dark:text-[#8db9f0]">
                                01 · UPLOAD
                              </span>
                              <p className="mt-1 font-[family-name:var(--font-outfit)] text-xs font-bold text-[var(--foreground)] dark:text-white">
                                PDF, Word, or Excel
                              </p>
                              <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                                Max 20 MB secure upload
                              </p>
                            </div>
                            <div className="rounded-2xl border border-[var(--border)] bg-white/90 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
                              <span className="font-[family-name:var(--font-space)] tabular-nums text-[10px] font-medium text-[#2563eb] dark:text-[#8db9f0]">
                                02 · INDEX
                              </span>
                              <p className="mt-1 font-[family-name:var(--font-outfit)] text-xs font-bold text-[var(--foreground)] dark:text-white">
                                Auto Vector Chunking
                              </p>
                              <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                                pgvector + Hybrid Search
                              </p>
                            </div>
                            <div className="rounded-2xl border border-[var(--border)] bg-white/90 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
                              <span className="font-[family-name:var(--font-space)] tabular-nums text-[10px] font-medium text-[#9a3412] dark:text-[#f5b69e]">
                                03 · ASK AI
                              </span>
                              <p className="mt-1 font-[family-name:var(--font-outfit)] text-xs font-bold text-[var(--foreground)] dark:text-white">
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
                            const Icon = getDocumentFileIcon(doc.file_type);
                            return (
                              <Link
                                key={doc.id}
                                href="/documents"
                                className="group flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)]/85 bg-white/70 px-4 py-3 transition-all hover:border-[var(--primary)]/80 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.025] dark:hover:border-white/25 dark:hover:bg-white/[0.05]"
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8db9f0]/20 text-[#2563eb] dark:bg-[#8db9f0]/15 dark:text-[#8db9f0]">
                                    <Icon className="h-4 w-4" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="truncate font-[family-name:var(--font-outfit)] text-sm font-semibold text-[var(--foreground)] group-hover:text-[#2563eb] dark:text-white dark:group-hover:text-[#8db9f0]">
                                      {doc.title}
                                    </p>
                                    <p className="truncate font-[family-name:var(--font-space)] tabular-nums text-[10.5px] text-[var(--muted-foreground)]">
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
                ) : null}

                {showRecentActivity ? (
                  <Card className={showRecentDocs ? "lg:col-span-5" : "lg:col-span-12"}>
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
                              className="flex items-start gap-3 rounded-2xl border border-[var(--border)]/80 bg-white/70 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.025]"
                            >
                              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#8db9f0]/20 text-[#2563eb] dark:bg-[#8db9f0]/15 dark:text-[#8db9f0]">
                                <UserCheck className="h-4 w-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-[var(--foreground)] dark:text-white/90">
                                  {item.description}
                                </p>
                                <div className="mt-1 flex items-center gap-2 font-[family-name:var(--font-space)] tabular-nums text-[10.5px] text-[var(--muted-foreground)]">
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
                ) : null}
              </div>
            ) : null}
          </motion.div>
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
