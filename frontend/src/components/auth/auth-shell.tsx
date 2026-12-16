"use client";

import Link from "next/link";
import { MotionConfig, motion } from "framer-motion";
import {
  ArrowLeft,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import {
  AuthCompanionOrb,
  type CompanionMood,
} from "@/components/auth/auth-companion-orb";
import { StudioEyebrow } from "@/components/landing/studio-primitives";
import { NexoraLogo } from "@/components/layout/nexora-logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";

interface AuthShellProps {
  badge: string;
  title: string;
  subtitle: string;
  companionMood?: CompanionMood;
  lookX?: number;
  children: React.ReactNode;
}

/**
 * Split-screen Dialedweb-aligned Studio Auth layout:
 * Obsidian/Porcelain hairline-grid backdrop + volumetric rays + floating top capsule bar,
 * paired with a frosted bento RAG telemetry panel and reactive Crystal Core Companion.
 */
export function AuthShell({
  badge,
  title,
  subtitle,
  companionMood = "idle",
  lookX = 0,
  children,
}: AuthShellProps) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-screen flex-col overflow-hidden bg-[#f8fafe] font-[family-name:var(--font-ubuntu)] text-foreground dark:bg-[#020307]">
        {/* Architectural Masked Hairline Grid & Volumetric Glows */}
        <div
          aria-hidden="true"
          className="studio-hero-grid pointer-events-none fixed inset-0"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none fixed -top-32 left-[-8%] h-[460px] w-[420px] -rotate-12 rounded-full bg-gradient-to-b from-[#8db9f0]/26 via-[#e9e8f8]/15 to-transparent blur-3xl dark:from-[#8db9f0]/18"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none fixed -bottom-32 right-[-6%] h-[420px] w-[380px] rotate-12 rounded-full bg-gradient-to-t from-[#f5b69e]/22 via-transparent to-transparent blur-3xl dark:from-[#f5b69e]/12"
        />

        {/* Floating Frosted Capsule Header */}
        <header className="relative z-10 mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6 lg:px-8">
          <div className="flex h-[58px] items-center justify-between gap-3 rounded-full border border-[var(--border)]/90 bg-[radial-gradient(65%_140%_at_50%_0%,rgba(255,255,255,0.98),rgba(235,241,252,0.86)_75%)] px-4 backdrop-blur-xl shadow-[0_14px_34px_-14px_rgba(15,23,42,0.14),inset_0_1px_0_rgba(255,255,255,0.95)] dark:border-white/[0.11] dark:bg-[radial-gradient(60%_145%_at_50%_0%,rgba(255,255,255,0.11),rgba(13,15,21,0.84)_72%)] dark:shadow-[0_18px_44px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12)]">
            <NexoraLogo href="/" />
            <div className="flex items-center gap-2">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)]/80 bg-white/75 px-3.5 py-1.5 font-[family-name:var(--font-outfit)] text-xs font-semibold text-[var(--muted-foreground)] transition-all hover:border-[var(--primary)] hover:text-[var(--foreground)] dark:border-white/[0.12] dark:bg-white/[0.04] dark:text-white/75 dark:hover:border-white/25 dark:hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Home
              </Link>
              <ThemeToggle className="h-8 w-8 rounded-full border-transparent bg-transparent hover:bg-[var(--surface)]/80 dark:hover:bg-white/[0.08]" />
            </div>
          </div>
        </header>

        {/* Main Split Studio Workspace */}
        <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="grid w-full grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Left Showcase Panel: Frosted Studio RAG Bento Stage */}
            <motion.aside
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="relative hidden overflow-hidden rounded-[28px] border border-[var(--border)]/90 bg-gradient-to-br from-white/95 via-[#f1f4fc] to-[#e9e8f8]/80 p-8 shadow-[0_24px_60px_-20px_rgba(37,79,141,0.18),inset_0_1px_1px_rgba(255,255,255,0.95)] dark:border-white/[0.1] dark:bg-[radial-gradient(90%_120%_at_15%_0%,rgba(141,185,240,0.16),rgba(11,14,22,0.92)_58%,rgba(245,182,158,0.08)_100%)] dark:shadow-[0_28px_70px_-18px_rgba(0,0,0,0.9),inset_0_0_28px_rgba(255,255,255,0.05)] lg:col-span-6 lg:flex lg:flex-col lg:justify-between"
            >
              <div
                aria-hidden="true"
                className="studio-card-grid pointer-events-none absolute inset-0 opacity-75"
              />

              {/* Top Eyebrow Strip */}
              <div className="relative z-10 flex items-center justify-between gap-2">
                <StudioEyebrow icon={Sparkles} label="Enterprise RAG Cloud" />
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-white/80 px-3 py-1 font-[family-name:var(--font-bitcount)] text-[10px] font-medium text-emerald-700 backdrop-blur-md dark:border-emerald-400/25 dark:bg-white/[0.04] dark:text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  pgvector Active
                </span>
              </div>

              {/* Frosted Floating RAG Bento Telemetry Stack */}
              <div className="relative z-10 my-8 flex items-center justify-center">
                <div className="relative w-full max-w-[390px]">
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: [0, -4, 0] }}
                    transition={{
                      opacity: { duration: 0.4, delay: 0.15 },
                      y: { duration: 4.5, repeat: Infinity, ease: "easeInOut" },
                    }}
                    className="relative z-20 ml-auto mb-[-18px] mr-2 flex w-fit items-center gap-2 rounded-2xl border border-white/90 bg-white/92 px-3.5 py-2 shadow-lg backdrop-blur-xl dark:border-white/[0.14] dark:bg-[#0d1019]/92"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#8db9f0]/25 text-[#2563eb] dark:text-[#8db9f0]">
                      <FileText className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <p className="font-[family-name:var(--font-bitcount)] text-[10px] font-medium text-[#2563eb] dark:text-[#8db9f0]">
                        [S1] Page 14 · 94% match
                      </p>
                      <p className="font-[family-name:var(--font-outfit)] text-[11px] font-semibold text-[var(--foreground)] dark:text-white">
                        Q4_Enterprise_Report.pdf
                      </p>
                    </div>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.1 }}
                    className="rounded-3xl border border-white/90 bg-white/88 p-5 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.14)] backdrop-blur-xl dark:border-white/[0.11] dark:bg-white/[0.035] dark:shadow-[inset_0_0_24px_rgba(255,255,255,0.04)]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-[family-name:var(--font-bitcount)] text-[10.5px] tracking-wider text-[var(--muted-foreground)] uppercase">
                          Grounding Precision
                        </p>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="font-[family-name:var(--font-bitcount)] text-3xl font-semibold tracking-tight text-[var(--foreground)] dark:text-white">
                            98.6%
                          </span>
                          <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2 py-0.5 font-[family-name:var(--font-outfit)] text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                            Verified
                          </span>
                        </div>
                      </div>
                      <span className="rounded-full border border-[var(--border)] bg-[var(--surface)]/75 px-2.5 py-1 font-[family-name:var(--font-bitcount)] text-[10px] font-medium text-[var(--foreground)] dark:border-white/12 dark:bg-white/[0.05] dark:text-white/85">
                        Hybrid RRF
                      </span>
                    </div>

                    <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--border)]/70 bg-[var(--background)]/75 px-3 pt-3 pb-1 dark:border-white/[0.08] dark:bg-black/30">
                      <svg
                        viewBox="0 0 280 72"
                        className="h-16 w-full overflow-visible"
                        aria-hidden="true"
                      >
                        <defs>
                          <linearGradient id="authCurveFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#8db9f0" stopOpacity="0.4" />
                            <stop offset="100%" stopColor="#8db9f0" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        <path
                          d="M0 56 C 35 54, 52 38, 86 42 C 122 46, 138 22, 176 26 C 210 30, 232 10, 280 12 L 280 72 L 0 72 Z"
                          fill="url(#authCurveFill)"
                        />
                        <motion.path
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 1.2, ease: "easeOut", delay: 0.25 }}
                          d="M0 56 C 35 54, 52 38, 86 42 C 122 46, 138 22, 176 26 C 210 30, 232 10, 280 12"
                          fill="none"
                          stroke="#8db9f0"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                        <circle cx="280" cy="12" r="4" fill="#f5b69e" />
                      </svg>
                    </div>

                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-[var(--muted-foreground)] dark:text-white/65">
                      <span className="inline-flex items-center gap-1.5 font-[family-name:var(--font-bitcount)] text-[10.5px]">
                        <FileSpreadsheet className="h-3.5 w-3.5 text-[#2563eb] dark:text-[#8db9f0]" />
                        PDF · DOCX · XLSX
                      </span>
                      <span className="inline-flex items-center gap-1 font-[family-name:var(--font-bitcount)] text-[10px]">
                        <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                        Zero Hallucinations
                      </span>
                    </div>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: [0, 4, 0] }}
                    transition={{
                      opacity: { duration: 0.4, delay: 0.25 },
                      y: { duration: 5.2, repeat: Infinity, ease: "easeInOut" },
                    }}
                    className="relative z-20 mt-[-14px] ml-4 flex w-fit items-center gap-2 rounded-2xl border border-white/90 bg-white/95 px-3.5 py-2 shadow-lg backdrop-blur-xl dark:border-white/[0.14] dark:bg-[#0d1019]/95"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#f5b69e]/30 text-[#9a3412] dark:bg-[#f5b69e]/15 dark:text-[#f5b69e]">
                      <Lock className="h-3.5 w-3.5" />
                    </span>
                    <div className="text-[11px]">
                      <p className="font-[family-name:var(--font-outfit)] font-semibold text-[var(--foreground)] dark:text-white">
                        Document-Level RBAC
                      </p>
                      <p className="font-[family-name:var(--font-bitcount)] text-[9.5px] text-[var(--muted-foreground)]">
                        Email OTP · HttpOnly JWT
                      </p>
                    </div>
                  </motion.div>
                </div>
              </div>

              {/* Bottom Editorial Tagline */}
              <div className="relative z-10 space-y-1.5">
                <p className="font-[family-name:var(--font-bitcount)] text-[10.5px] tracking-wider text-[var(--primary-deep)] uppercase">
                  Private Document Intelligence
                </p>
                <h2 className="font-[family-name:var(--font-outfit)] text-2xl leading-snug font-bold tracking-tight text-slate-900 dark:text-white">
                  Search, analyze, and get cited answers from all your files in one place.
                </h2>
              </div>
            </motion.aside>

            {/* Right Studio Form Stage with Reactive Crystal Core Companion */}
            <motion.section
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              className="flex min-w-0 flex-col justify-center lg:col-span-6"
            >
              <div className="relative mx-auto w-full max-w-[430px] overflow-hidden rounded-[28px] border border-[var(--border)]/90 bg-white/90 p-6 shadow-[0_20px_50px_-20px_rgba(37,79,141,0.16),inset_0_1px_1px_rgba(255,255,255,0.95)] backdrop-blur-xl sm:p-8 dark:border-white/[0.1] dark:bg-white/[0.03] dark:shadow-[0_24px_60px_-16px_rgba(0,0,0,0.9),inset_0_0_24px_rgba(255,255,255,0.045)]">
                <div
                  aria-hidden="true"
                  className="studio-card-grid pointer-events-none absolute inset-0 opacity-55"
                />
                <div className="relative z-10 space-y-6">
                  {/* Companion Header */}
                  <div className="flex flex-col items-center text-center">
                    <AuthCompanionOrb mood={companionMood} lookX={lookX} />

                    <StudioEyebrow icon={ShieldCheck} label={badge} className="mt-2" />

                    <h1 className="mt-3 font-[family-name:var(--font-outfit)] text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-3xl dark:text-white">
                      {title}
                    </h1>
                    <p className="mt-1.5 font-[family-name:var(--font-ubuntu)] text-sm text-[var(--muted-foreground)] dark:text-white/65">
                      {subtitle}
                    </p>
                  </div>

                  {children}
                </div>
              </div>
            </motion.section>
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}
