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
    detail: "Clean frontend/, backend/, and infra/ layout ready for all 12 phases.",
  },
  {
    icon: Layers3,
    title: "UI Foundation Shell",
    detail: "Collapsible Sidebar, Navbar Ctrl+K search, Light/Dark themes & UI kit.",
  },
  {
    icon: FileCode2,
    title: "FastAPI Health Service",
    detail: "Python 3.12 venv, CORS, Pydantic config, and /api/v1/health endpoint.",
  },
  {
    icon: ShieldCheck,
    title: "PostgreSQL + pgvector",
    detail: "Local Docker container running with vector extension verified.",
  },
];

export default function StatusPage() {
  return (
    <div className="relative flex-1 overflow-hidden">
      <main className="relative mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8 sm:px-8 sm:py-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <NexoraLogo href="/" />
          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <Link
              href="/"
              className={buttonVariants({ variant: "outline", size: "md" })}
            >
              Landing Page
            </Link>
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              Open Workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <header className="flex flex-col gap-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)]/65 p-6 backdrop-blur-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Badge variant="primary">System Health & Diagnostics</Badge>
            <Badge variant="warm" className="font-mono text-[11px]">
              FASTAPI · POSTGRESQL · PGVECTOR
            </Badge>
          </div>
          <h1 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-3xl">
            Nexora AI Infrastructure Status
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--muted-foreground)]">
            Yahan se aap real-time verify kar sakte hain ki Next.js frontend, FastAPI
            backend, aur PostgreSQL + pgvector container properly connected hain ya nahi.
          </p>
        </header>

        <HealthStatusCard />

        <section className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-xs">
          <h2 className="font-[family-name:var(--font-jakarta)] text-base font-semibold text-[var(--foreground)]">
            Core Foundation Modules
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {FOUNDATION_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/45 p-4"
                >
                  <Icon className="h-5 w-5 text-[var(--primary-deep)]" />
                  <h3 className="mt-2.5 text-sm font-semibold text-[var(--foreground)]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--muted-foreground)]">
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
