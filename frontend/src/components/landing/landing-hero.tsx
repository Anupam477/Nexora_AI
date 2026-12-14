"use client";

import Link from "next/link";
import { MotionConfig, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  FileSearch,
  Lock,
  Sparkles,
} from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { CrystalJellyOrb } from "@/components/landing/crystal/crystal-jelly-orb";

const HERO_PILLARS = [
  { label: "Hybrid pgvector Search", warm: false },
  { label: "Page & Sheet Citations", warm: false },
  { label: "Scoped Team RBAC", warm: true },
];

/**
 * Clean Editorial Split Hero pairing sharp SaaS typography with the interactive
 * CrystalJellyOrb and frosted Liquid Glass RAG telemetry badges.
 */
export function LandingHero() {
  const { isAuthenticated } = useAuth();

  return (
    <MotionConfig reducedMotion="user">
      <section className="relative overflow-hidden border-b border-[var(--border)]/70 bg-white dark:bg-[#0b0f1a]">
        {/* Subtle Studio Ambient Mesh (#8DB9F0, #E9E8F8, #F5B69E) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -left-24 h-[420px] w-[420px] rounded-full bg-[#8db9f0]/15 blur-3xl dark:bg-[#8db9f0]/12"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-12 right-0 h-[440px] w-[440px] rounded-full bg-[#e9e8f8]/60 blur-3xl dark:bg-[#8db9f0]/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-24 -bottom-24 h-72 w-72 rounded-full bg-[#f5b69e]/20 blur-3xl dark:bg-[#f5b69e]/10"
        />

        <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 pt-12 pb-16 sm:px-6 sm:pt-16 sm:pb-20 lg:grid-cols-12 lg:gap-8 lg:px-8 lg:pt-20 lg:pb-24">
          {/* Left Editorial Typography & CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="min-w-0 space-y-6 lg:col-span-6"
          >
            <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)]/55 px-3.5 py-1.5 text-[11px] font-medium whitespace-nowrap text-[var(--foreground)] backdrop-blur-xs sm:text-xs">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#2563eb] dark:bg-[#8db9f0]" />
              <span className="truncate">Enterprise RAG</span>
              <span className="text-[var(--muted-foreground)]">·</span>
              <span className="shrink-0 font-mono text-[11px] font-semibold text-[var(--primary-deep)]">
                PDF · DOCX · XLSX
              </span>
            </div>

            <h1 className="font-[family-name:var(--font-jakarta)] text-4xl font-bold tracking-[-0.03em] text-slate-900 dark:text-[var(--foreground)] sm:text-5xl lg:text-[3.4rem] lg:leading-[1.09]">
              <span className="block font-semibold text-slate-600 dark:text-slate-300">
                Answers from your
              </span>
              <span className="block bg-gradient-to-r from-[#284b7a] via-[#2563eb] to-[#1e3a5f] bg-clip-text text-transparent dark:from-[#8db9f0] dark:via-[#e9e8f8] dark:to-[#f5b69e]">
                Private Documents.
              </span>
              <span className="block font-extrabold">Backed by Citations.</span>
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-[var(--muted-foreground)] sm:text-[17px]">
              Turn private PDFs, Word policies, and Excel spreadsheets into verified,
              citation-backed answers — with document-level access control and zero guesswork.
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
                className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-white/85 px-5 py-3 text-sm font-semibold text-slate-800 shadow-2xs backdrop-blur-xs transition-all hover:border-[var(--primary)] hover:bg-[var(--surface)]/55 dark:bg-[var(--card)]/90 dark:text-[var(--foreground)]"
              >
                Live Demo
                <ArrowDown className="h-3.5 w-3.5 text-[var(--muted-foreground)]" />
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--border)]/70 pt-5 text-xs font-medium text-[var(--muted-foreground)] sm:text-[13px]">
              {HERO_PILLARS.map((item) => (
                <span key={item.label} className="inline-flex items-center gap-1.5">
                  <CheckCircle2
                    className={
                      item.warm
                        ? "h-3.5 w-3.5 text-[#d97757] dark:text-[#f5b69e]"
                        : "h-3.5 w-3.5 text-[#2563eb] dark:text-[#8db9f0]"
                    }
                  />
                  {item.label}
                </span>
              ))}
            </div>
          </motion.div>

          {/* Right Interactive 3D Crystal Stage + Liquid Glass Telemetry Pills */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: "easeOut", delay: 0.08 }}
            className="relative flex w-full min-w-0 items-center justify-center lg:col-span-6"
          >
            <div className="relative mx-auto w-full min-w-0 max-w-[490px]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-8 rounded-full bg-gradient-to-tr from-[#8db9f0]/24 via-[#e9e8f8]/45 to-[#f5b69e]/22 blur-2xl"
              />

              <div className="relative z-10">
                <CrystalJellyOrb />
              </div>

              {/* Liquid Glass Telemetry Card 1 */}
              <div className="pointer-events-none animate-nexora-float [animation-delay:0.8s] absolute top-2 -right-2 z-20 hidden rounded-2xl border border-white/75 bg-white/85 px-3.5 py-2.5 shadow-[0_12px_30px_-10px_rgba(37,99,235,0.2),inset_0_1px_1px_rgba(255,255,255,0.9)] backdrop-blur-xl sm:flex sm:items-center sm:gap-2.5 dark:border-white/10 dark:bg-[#111827]/85 dark:shadow-[0_12px_30px_-10px_rgba(0,0,0,0.5)]">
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

              {/* Liquid Glass Telemetry Card 2 */}
              <div className="pointer-events-none animate-nexora-float [animation-delay:1.6s] absolute bottom-3 -left-3 z-20 hidden rounded-2xl border border-white/75 bg-white/85 px-3.5 py-2.5 shadow-[0_12px_30px_-10px_rgba(37,99,235,0.2),inset_0_1px_1px_rgba(255,255,255,0.9)] backdrop-blur-xl sm:flex sm:items-center sm:gap-2.5 dark:border-white/10 dark:bg-[#111827]/85 dark:shadow-[0_12px_30px_-10px_rgba(0,0,0,0.5)]">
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
          </motion.div>
        </div>
      </section>
    </MotionConfig>
  );
}
