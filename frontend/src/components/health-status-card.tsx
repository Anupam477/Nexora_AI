"use client";

import { useCallback } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  RefreshCw,
  Server,
  Sparkles,
} from "lucide-react";

import { useAsyncData } from "@/hooks/use-async-data";
import { fetchBackendHealth, type HealthResponse } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * Live system health monitor for FastAPI backend and PostgreSQL + pgvector readiness.
 */
export function HealthStatusCard() {
  const fetcher = useCallback(() => fetchBackendHealth(), []);
  const { data, loading, error, retry } = useAsyncData<HealthResponse>(fetcher, {
    fallbackError: "Unable to reach FastAPI backend on port 8000.",
    includeGenericError: true,
  });

  const backendOnline = Boolean(data && data.status === "ok");
  const dbConnected = data?.database.status === "connected";
  const pgvectorReady = Boolean(data?.database.pgvector_enabled);

  return (
    <section
      aria-label="System Health Monitor"
      className="rounded-[26px] border border-[var(--border)]/85 bg-white/90 p-6 shadow-xs backdrop-blur-xl sm:p-8 dark:border-white/[0.09] dark:bg-white/[0.025] dark:shadow-[inset_0_0_24px_rgba(255,255,255,0.04)]"
    >
      <div className="flex flex-col gap-4 border-b border-[var(--border)]/80 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.08]">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#8db9f0]/20 text-[#2563eb] dark:bg-[#8db9f0]/15 dark:text-[#8db9f0]">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-[family-name:var(--font-outfit)] text-lg font-bold text-[var(--foreground)] dark:text-white">
              Live Environment Diagnostics
            </h2>
            <p className="text-sm text-[var(--muted-foreground)] dark:text-white/65">
              Real-time check between Next.js Frontend, FastAPI Backend & PostgreSQL
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={retry}
          disabled={loading}
          className={cn(
            "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 font-[family-name:var(--font-outfit)] text-sm font-semibold transition-all cursor-pointer",
            "bg-slate-900 text-white shadow-xs hover:bg-slate-800 dark:bg-gradient-to-r dark:from-[#8db9f0] dark:to-[#e9e8f8] dark:text-slate-950 active:scale-[0.98]",
            "disabled:cursor-not-allowed disabled:opacity-70"
          )}
        >
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          {loading ? "Checking..." : "Re-check Status"}
        </button>
      </div>

      {error ? (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-[var(--warm)] bg-[var(--warm)]/20 p-4 text-[var(--foreground)]">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--warm-foreground)] dark:text-[var(--warm)]" />
          <div className="space-y-1 text-sm">
            <p className="font-semibold">Backend Connection Pending</p>
            <p className="text-[var(--muted-foreground)]">{error}</p>
            <p className="font-mono text-xs text-[var(--muted-foreground)]">
              Start backend: cd backend; .\.venv\Scripts\Activate.ps1; uvicorn app.main:app --reload
            </p>
          </div>
        </div>
      ) : null}

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {/* Card 1: FastAPI Backend */}
        <div className="rounded-2xl border border-[var(--border)]/80 bg-white/75 p-4 dark:border-white/[0.08] dark:bg-white/[0.03]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-[family-name:var(--font-space)] font-semibold tracking-wider text-[10px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
              <Server className="h-4 w-4 text-[#2563eb] dark:text-[#8db9f0]" />
              Backend API
            </span>
            <StatusPill ok={backendOnline} loading={loading} okText="Online" failText="Offline" />
          </div>
          <p className="mt-3 font-[family-name:var(--font-outfit)] text-base font-bold text-[var(--foreground)] dark:text-white">
            {data ? `${data.app_name} v${data.version}` : "FastAPI (Port 8000)"}
          </p>
          <p className="mt-1 font-[family-name:var(--font-space)] font-semibold tracking-wider text-[10.5px] text-[var(--muted-foreground)]">
            GET /api/v1/health
          </p>
        </div>

        {/* Card 2: PostgreSQL + pgvector */}
        <div className="rounded-2xl border border-[var(--border)]/80 bg-white/75 p-4 dark:border-white/[0.08] dark:bg-white/[0.03]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-[family-name:var(--font-space)] font-semibold tracking-wider text-[10px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
              <Database className="h-4 w-4 text-[#2563eb] dark:text-[#8db9f0]" />
              PostgreSQL + pgvector
            </span>
            <StatusPill
              ok={dbConnected && pgvectorReady}
              loading={loading}
              okText="Ready"
              failText={dbConnected ? "No Vector" : "Pending"}
            />
          </div>
          <p className="mt-3 font-[family-name:var(--font-outfit)] text-base font-bold text-[var(--foreground)] dark:text-white">
            {dbConnected
              ? pgvectorReady
                ? "Connected & Vector Ready"
                : "DB Connected (Enable pgvector)"
              : "Local DB Not Running"}
          </p>
          <p className="mt-1 text-xs text-[var(--muted-foreground)]">
            {data?.database.message ?? "Waiting for backend response..."}
          </p>
        </div>

        {/* Card 3: Gemini AI Config */}
        <div className="rounded-2xl border border-[var(--warm)]/45 bg-[var(--warm)]/15 p-4 dark:border-[#f5b69e]/25 dark:bg-[#f5b69e]/[0.06]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-[family-name:var(--font-space)] font-semibold tracking-wider text-[10px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
              <Sparkles className="h-4 w-4 text-[var(--warm-foreground)] dark:text-[var(--warm)]" />
              Gemini AI Key
            </span>
            <StatusPill
              ok={Boolean(data?.gemini_configured)}
              loading={loading}
              okText="Configured"
              failText="Missing Key"
            />
          </div>
          <p className="mt-3 font-[family-name:var(--font-outfit)] text-base font-bold text-[var(--foreground)] dark:text-white">
            {data?.gemini_configured ? "API Key Detected" : "Gemini API Key Required"}
          </p>
          <p className="mt-1 text-xs text-[var(--muted-foreground)]">
            Set GEMINI_API_KEY in backend/.env for embeddings & AI Chat.
          </p>
        </div>
      </div>
    </section>
  );
}

function StatusPill({
  ok,
  loading,
  okText,
  failText,
}: {
  ok: boolean;
  loading: boolean;
  okText: string;
  failText: string;
}) {
  if (loading) {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-medium text-slate-700">
        Checking
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        ok
          ? "bg-emerald-100 text-emerald-800"
          : "bg-[#f5b69e]/45 text-[#7c2d12]"
      )}
    >
      {ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
      {ok ? okText : failText}
    </span>
  );
}
