"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  RefreshCw,
  Server,
  Sparkles,
} from "lucide-react";

import { fetchBackendHealth, type HealthResponse } from "@/lib/api";
import { cn } from "@/lib/utils";

interface HealthState {
  loading: boolean;
  data: HealthResponse | null;
  error: string | null;
}

/**
 * Live system health monitor for Phase 1 verification.
 * FastAPI backend aur PostgreSQL + pgvector connection ka real-time status dikhata hai.
 */
export function HealthStatusCard() {
  const [state, setState] = useState<HealthState>({
    loading: true,
    data: null,
    error: null,
  });

  const loadHealth = useCallback(async () => {
    try {
      const data = await fetchBackendHealth();
      setState({ loading: false, data, error: null });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to reach FastAPI backend on port 8000.";
      setState({ loading: false, data: null, error: message });
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function initCheck() {
      try {
        const data = await fetchBackendHealth();
        if (active) {
          setState({ loading: false, data, error: null });
        }
      } catch (err) {
        if (active) {
          const message =
            err instanceof Error
              ? err.message
              : "Unable to reach FastAPI backend on port 8000.";
          setState({ loading: false, data: null, error: message });
        }
      }
    }

    void initCheck();
    return () => {
      active = false;
    };
  }, []);

  const handleRefresh = () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    void loadHealth();
  };

  const backendOnline = Boolean(state.data && state.data.status === "ok");
  const dbConnected = state.data?.database.status === "connected";
  const pgvectorReady = Boolean(state.data?.database.pgvector_enabled);

  return (
    <section
      aria-label="System Health Monitor"
      className="rounded-3xl border border-[var(--border)] bg-[var(--card)]/95 p-6 shadow-xs backdrop-blur-sm sm:p-8"
    >
      <div className="flex flex-col gap-4 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--primary)]/25 text-[var(--primary-deep)]">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-[family-name:var(--font-jakarta)] text-lg font-semibold text-[var(--foreground)]">
              Live Environment Diagnostics
            </h2>
            <p className="text-sm text-[var(--muted-foreground)]">
              Real-time check between Next.js Frontend, FastAPI Backend & PostgreSQL
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={state.loading}
          className={cn(
            "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all cursor-pointer",
            "bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs hover:bg-[var(--primary-hover)] active:scale-[0.99]",
            "disabled:cursor-not-allowed disabled:opacity-70"
          )}
        >
          <RefreshCw className={cn("h-4 w-4", state.loading && "animate-spin")} />
          {state.loading ? "Checking..." : "Re-check Status"}
        </button>
      </div>

      {state.error ? (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-[var(--warm)] bg-[var(--warm)]/20 p-4 text-[var(--foreground)]">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--warm-foreground)] dark:text-[var(--warm)]" />
          <div className="space-y-1 text-sm">
            <p className="font-semibold">Backend Connection Pending</p>
            <p className="text-[var(--muted-foreground)]">{state.error}</p>
            <p className="font-mono text-xs text-[var(--muted-foreground)]">
              Start backend: cd backend; .\.venv\Scripts\Activate.ps1; uvicorn app.main:app --reload
            </p>
          </div>
        </div>
      ) : null}

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {/* Card 1: FastAPI Backend */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/45 p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              <Server className="h-4 w-4 text-[var(--primary-deep)]" />
              Backend API
            </span>
            <StatusPill ok={backendOnline} loading={state.loading} okText="Online" failText="Offline" />
          </div>
          <p className="mt-3 font-[family-name:var(--font-jakarta)] text-base font-semibold text-[var(--foreground)]">
            {state.data ? `${state.data.app_name} v${state.data.version}` : "FastAPI (Port 8000)"}
          </p>
          <p className="mt-1 font-mono text-xs text-[var(--muted-foreground)]">
            GET /api/v1/health
          </p>
        </div>

        {/* Card 2: PostgreSQL + pgvector */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/45 p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              <Database className="h-4 w-4 text-[var(--primary-deep)]" />
              PostgreSQL + pgvector
            </span>
            <StatusPill
              ok={dbConnected && pgvectorReady}
              loading={state.loading}
              okText="Ready"
              failText={dbConnected ? "No Vector" : "Pending"}
            />
          </div>
          <p className="mt-3 font-[family-name:var(--font-jakarta)] text-base font-semibold text-[var(--foreground)]">
            {dbConnected
              ? pgvectorReady
                ? "Connected & Vector Ready"
                : "DB Connected (Enable pgvector)"
              : "Local DB Not Running"}
          </p>
          <p className="mt-1 text-xs text-[var(--muted-foreground)]">
            {state.data?.database.message ?? "Waiting for backend response..."}
          </p>
        </div>

        {/* Card 3: Gemini AI Config */}
        <div className="rounded-2xl border border-[var(--warm)]/45 bg-[var(--warm)]/15 p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              <Sparkles className="h-4 w-4 text-[var(--warm-foreground)] dark:text-[var(--warm)]" />
              Gemini AI Key
            </span>
            <StatusPill
              ok={Boolean(state.data?.gemini_configured)}
              loading={state.loading}
              okText="Configured"
              failText="Missing Key"
            />
          </div>
          <p className="mt-3 font-[family-name:var(--font-jakarta)] text-base font-semibold text-[var(--foreground)]">
            {state.data?.gemini_configured ? "API Key Detected" : "Gemini API Key Required"}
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
