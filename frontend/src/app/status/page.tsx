import Link from "next/link";
import {
  ArrowRight,
  FileCode2,
  FolderGit2,
  Layers3,
  ShieldCheck,
} from "lucide-react";

import { HealthStatusCard } from "@/components/health-status-card";
import { NexoraLogo } from "@/components/layout/nexora-logo";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";

const FOUNDATION_ITEMS = [
  {
    icon: FolderGit2,
    title: "Monorepo Structure",
    detail: "Clean frontend/, backend/, and infra/ layout across all platform modules.",
  },
  {
    icon: Layers3,
    title: "Studio Glass UI Shell",
    detail: "Dynamic Island headers, Collapsible Sidebar, Ctrl+K Search, Light/Dark Studio.",
  },
  {
    icon: FileCode2,
    title: "FastAPI Health Service",
    detail: "Python 3.12 venv, CORS, Pydantic config, and /api/v1/health endpoint.",
  },
  {
    icon: ShieldCheck,
    title: "PostgreSQL + pgvector",
    detail: "Local Docker container running with 768-dim HNSW vector index verified.",
  },
];

export default function StatusPage() {
  return (
    <div className="relative flex-1 overflow-hidden bg-[#f8fafe] font-[family-name:var(--font-ubuntu)] dark:bg-[#020307]">
      <div
        aria-hidden="true"
        className="studio-hero-grid pointer-events-none fixed inset-0"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 left-[-8%] h-[420px] w-[420px] rounded-full bg-[#8db9f0]/18 blur-3xl"
      />

      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-8 sm:py-10">
        {/* Floating Studio Top Pill Bar */}
        <div className="flex h-[58px] items-center justify-between gap-3 rounded-full border border-[var(--border)]/90 bg-[radial-gradient(65%_140%_at_50%_0%,rgba(255,255,255,0.98),rgba(235,241,252,0.86)_75%)] px-4 backdrop-blur-xl shadow-[0_14px_34px_-14px_rgba(15,23,42,0.14),inset_0_1px_0_rgba(255,255,255,0.95)] dark:border-white/[0.11] dark:bg-[radial-gradient(60%_145%_at_50%_0%,rgba(255,255,255,0.11),rgba(13,15,21,0.84)_72%)] dark:shadow-[0_18px_44px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12)]">
          <NexoraLogo href="/" />
          <div className="flex items-center gap-2">
            <ThemeToggle className="h-8 w-8 rounded-full border-transparent bg-transparent hover:bg-[var(--surface)]/80 dark:hover:bg-white/[0.08]" />
            <Link
              href="/"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Landing
            </Link>
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <header className="relative overflow-hidden rounded-[26px] border border-[var(--border)]/90 bg-gradient-to-br from-white/95 via-[#f1f4fc] to-[#e9e8f8]/80 p-6 backdrop-blur-xl sm:p-8 dark:border-white/[0.1] dark:bg-[radial-gradient(85%_120%_at_20%_0%,rgba(141,185,240,0.12),rgba(11,14,22,0.9)_65%)]">
          <div
            aria-hidden="true"
            className="studio-card-grid pointer-events-none absolute inset-0 opacity-65"
          />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Badge variant="primary" className="font-[family-name:var(--font-space)] font-semibold tracking-wide text-[10px]">
                System Health & Diagnostics
              </Badge>
              <Badge variant="warm" className="font-[family-name:var(--font-space)] font-semibold tracking-wide text-[10px]">
                FASTAPI · POSTGRESQL · PGVECTOR
              </Badge>
            </div>
            <h1 className="font-[family-name:var(--font-crimson)] text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-3xl dark:text-white">
              Nexora AI Infrastructure Status
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--muted-foreground)] dark:text-white/65">
              Verify in real time whether the Next.js frontend, FastAPI backend, and
              PostgreSQL + pgvector container are properly connected.
            </p>
          </div>
        </header>

        <HealthStatusCard />

        <section className="rounded-[26px] border border-[var(--border)]/85 bg-white/90 p-6 shadow-xs backdrop-blur-md dark:border-white/[0.09] dark:bg-white/[0.025]">
          <h2 className="font-[family-name:var(--font-outfit)] text-base font-bold text-[var(--foreground)] dark:text-white">
            Core Foundation Modules
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {FOUNDATION_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[var(--border)]/80 bg-white/75 p-4 dark:border-white/[0.08] dark:bg-white/[0.03]"
                >
                  <Icon className="h-5 w-5 text-[#2563eb] dark:text-[#8db9f0]" />
                  <h3 className="mt-2.5 font-[family-name:var(--font-outfit)] text-sm font-bold text-[var(--foreground)] dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--muted-foreground)] dark:text-white/65">
                    {item.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
