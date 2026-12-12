"use client";

import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  FileSearch,
  Lock,
  Sparkles,
} from "lucide-react";

import { CrystalJellyOrb } from "@/components/landing/crystal/crystal-jelly-orb";
import { useAuth } from "@/components/auth/auth-provider";

/**
 * Editorial Split Hero pairing clean typographic hierarchy with
 * an original 3D glass vault visual and floating RAG telemetry pills.
 */
export function LandingHero() {
  const { isAuthenticated } = useAuth();

  return (
    <section className="relative overflow-hidden border-b border-[var(--border)] bg-white dark:bg-[#0b0f1a]">
      {/* Subtle Studio Ambient Radial Accents (#8DB9F0, #E9E8F8, #F5B69E) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-28 h-[420px] w-[420px] rounded-full bg-[#8db9f0]/14 dark:bg-[#8db9f0]/12 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-10 right-0 h-[440px] w-[440px] rounded-full bg-[#e9e8f8]/55 dark:bg-[#8db9f0]/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-20 -bottom-24 h-72 w-72 rounded-full bg-[#f5b69e]/18 dark:bg-[#f5b69e]/10 blur-3xl"
      />

      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pt-12 pb-16 sm:px-6 sm:pt-16 sm:pb-20 lg:grid-cols-12 lg:gap-8 lg:px-8 lg:pt-20 lg:pb-24">
        {/* Left Editorial Typography & CTAs */}
        <div className="space-y-6 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)]/55 px-3.5 py-1.5 text-xs font-medium text-[var(--foreground)]">
            <span className="h-2 w-2 rounded-full bg-[#3b76c4] dark:bg-[#8db9f0]" />
            <span>Enterprise RAG Platform</span>
            <span className="text-[var(--muted-foreground)]">·</span>
            <span className="font-mono text-[11px] font-semibold text-[var(--warm-foreground)] dark:text-[var(--warm)]">
              PDF · DOCX · XLSX
            </span>
          </div>

          <h1 className="font-[family-name:var(--font-jakarta)] text-4xl font-bold tracking-[-0.03em] text-slate-900 dark:text-[var(--foreground)] sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]">
            <span className="block text-slate-700 dark:text-slate-300 font-semibold">
              Answers from your
            </span>
            <span className="block bg-gradient-to-r from-[#284b7a] via-[#3b76c4] to-[#1e3a5f] dark:from-[#8db9f0] dark:via-[#e9e8f8] dark:to-[#f5b69e] bg-clip-text text-transparent">
              Private Documents.
            </span>
            <span className="block font-extrabold">Backed by Citations.</span>
          </h1>

          <p className="max-w-lg text-base leading-relaxed text-[var(--muted-foreground)] sm:text-[17px]">
            Nexora AI turns private PDFs, DOCX files, and Excel workbooks into secure,
            citation-backed answers — with document-level RBAC and zero hallucinations.
          </p>

          <div className="flex flex-wrap items-center gap-3.5 pt-1">
            <Link
              href={isAuthenticated ? "/dashboard" : "/signup"}
              className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#2563eb] dark:bg-[var(--primary)] dark:text-[var(--primary-foreground)] dark:hover:bg-[var(--primary-hover)]"
            >
              {isAuthenticated ? "Open Workspace" : "Get Started Free"}
              <ArrowRight className="h-4 w-4" />
            </Link>

            <a
              href="#live-preview"
              className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 shadow-2xs transition-all hover:border-[var(--primary)] hover:bg-[var(--surface)]/55 dark:border-[var(--border)] dark:bg-[var(--card)] dark:text-[var(--foreground)]"
            >
              Try Interactive Demo
              <ArrowDown className="h-3.5 w-3.5 text-[var(--muted-foreground)]" />
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--border)]/70 pt-5 text-xs font-medium text-[var(--muted-foreground)] sm:text-[13px]">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#3b76c4] dark:text-[#8db9f0]" />
              Hybrid pgvector Search
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#3b76c4] dark:text-[#8db9f0]" />
              Page & Sheet Citations
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#d97757] dark:text-[#f5b69e]" />
              Strict RBAC Isolation
            </span>
          </div>
        </div>

        {/* Right Architectural 3D Stage + Floating Citation Telemetry */}
        <div className="relative flex min-w-0 w-full items-center justify-center lg:col-span-6">
          <div className="relative mx-auto w-full min-w-0 max-w-[490px]">
            {/* Ambient studio glow behind interactive 3D jelly crystal */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-8 rounded-full bg-gradient-to-tr from-[#8db9f0]/22 via-[#e9e8f8]/45 to-[#f5b69e]/22 blur-2xl"
            />

            {/* Real Interactive Crystal Jelly Orb */}
            <div className="relative z-10">
              <CrystalJellyOrb />
            </div>

            {/* Floating Telemetry Pill 1: Verified Source Citation */}
            <div className="pointer-events-none animate-nexora-float [animation-delay:0.8s] absolute top-1 -right-3 z-20 hidden rounded-2xl border border-[var(--border)] bg-white/90 px-3.5 py-2.5 shadow-md backdrop-blur-md sm:flex sm:items-center sm:gap-2.5 dark:bg-[#111827]/95">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#8db9f0]/25 text-[#2563eb] dark:text-[#8db9f0]">
                <FileSearch className="h-3.5 w-3.5" />
              </span>
              <div className="leading-tight">
                <p className="font-mono text-[10px] font-semibold text-[#2563eb] dark:text-[#8db9f0]">
                  [S1] Page 14 · 94% match
                </p>
                <p className="text-[11px] font-semibold text-[var(--foreground)]">
                  Q4_Enterprise_Report.pdf
                </p>
              </div>
            </div>

            {/* Floating Telemetry Pill 2: RBAC Scope & Grounding */}
            <div className="pointer-events-none animate-nexora-float [animation-delay:1.6s] absolute bottom-2 -left-4 z-20 hidden rounded-2xl border border-[var(--border)] bg-white/90 px-3.5 py-2.5 shadow-md backdrop-blur-md sm:flex sm:items-center sm:gap-2.5 dark:bg-[#111827]/95">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#f5b69e]/35 text-[#8a3a1e] dark:text-[#f5b69e]">
                <Lock className="h-3.5 w-3.5" />
              </span>
              <div className="leading-tight">
                <p className="flex items-center gap-1 text-[11px] font-semibold text-[var(--foreground)]">
                  <Sparkles className="h-3 w-3 text-[#2563eb] dark:text-[#8db9f0]" />
                  Document Grounded
                </p>
                <p className="font-mono text-[10px] text-[var(--muted-foreground)]">
                  Scoped RBAC · Zero Hallucinations
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
