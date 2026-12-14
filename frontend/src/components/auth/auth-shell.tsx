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
 * Editorial split-screen Auth layout inspired by luminous frosted SaaS aesthetics:
 * Left: Warm aurora gradient showcase with live RAG bento preview cards.
 * Right: Airy, spacious form stage crowned by the reactive Crystal Core Companion.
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
      <div className="relative flex min-h-screen flex-col bg-background text-foreground">
        {/* Top Navigation Bar */}
        <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <NexoraLogo href="/" />
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-[var(--muted-foreground)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--foreground)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Home
            </Link>
            <ThemeToggle />
          </div>
        </header>

        {/* Main Split Editorial Workspace */}
        <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-4 pb-8 pt-2 sm:px-6 lg:px-8">
          <div className="grid w-full grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
            {/* Left Showcase Card: Luminous Nexora Aurora + Floating RAG Bento Preview */}
            <motion.aside
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              className="relative hidden overflow-hidden rounded-[32px] border border-white/60 bg-gradient-to-br from-[#8db9f0]/40 via-[#e9e8f8] to-[#f5b69e]/55 p-8 shadow-[0_24px_60px_-15px_rgba(37,99,235,0.16)] dark:border-[var(--border)] dark:from-[#162645] dark:via-[#12192b] dark:to-[#321f27] lg:col-span-6 lg:flex lg:flex-col lg:justify-between"
            >
              {/* Soft Drifting Mesh Light Blobs */}
              <motion.div
                aria-hidden="true"
                animate={{ x: [0, 18, 0], y: [0, -14, 0] }}
                transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
                className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-[#8db9f0]/45 blur-3xl dark:bg-[#8db9f0]/20"
              />
              <motion.div
                aria-hidden="true"
                animate={{ x: [0, -14, 0], y: [0, 18, 0] }}
                transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
                className="pointer-events-none absolute -bottom-24 -left-12 h-72 w-72 rounded-full bg-[#f5b69e]/55 blur-3xl dark:bg-[#f5b69e]/20"
              />

              {/* Top Pill Header */}
              <div className="relative z-10 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/75 px-3 py-1 font-mono text-[10px] font-semibold tracking-wider text-slate-800 uppercase backdrop-blur-md dark:border-white/10 dark:bg-slate-900/75 dark:text-slate-100">
                  <Sparkles className="h-3 w-3 text-[#2563eb] dark:text-[#8db9f0]" />
                  Enterprise RAG Cloud
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-white/75 px-2.5 py-1 font-mono text-[10px] font-semibold text-emerald-700 backdrop-blur-md dark:bg-slate-900/75 dark:text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  pgvector Active
                </span>
              </div>

              {/* Frosted Floating RAG Bento Stage */}
              <div className="relative z-10 my-8 flex items-center justify-center">
                <div className="relative w-full max-w-[390px]">
                  {/* Floating Micro Chip: Citation Preview */}
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: [0, -4, 0] }}
                    transition={{
                      opacity: { duration: 0.4, delay: 0.15 },
                      y: { duration: 4.5, repeat: Infinity, ease: "easeInOut" },
                    }}
                    className="relative z-20 ml-auto mb-[-18px] mr-2 flex w-fit items-center gap-2 rounded-2xl border border-white/80 bg-white/90 px-3.5 py-2 shadow-lg backdrop-blur-md dark:border-[var(--border)] dark:bg-[#111827]/90"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#8db9f0]/25 text-[#2563eb] dark:text-[#8db9f0]">
                      <FileText className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <p className="font-mono text-[10px] font-bold text-[var(--primary-deep)]">
                        [S1] Page 14 · 94% match
                      </p>
                      <p className="text-[11px] font-semibold text-[var(--foreground)]">
                        Q4_Enterprise_Report.pdf
                      </p>
                    </div>
                  </motion.div>

                  {/* Center Main Frosted RAG Telemetry Card */}
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.1 }}
                    className="rounded-3xl border border-white/80 bg-white/85 p-5 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.12)] backdrop-blur-xl dark:border-[var(--border)] dark:bg-[#111827]/85"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-[var(--muted-foreground)]">
                          Grounding Precision
                        </p>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="font-[family-name:var(--font-jakarta)] text-3xl font-extrabold tracking-tight text-[var(--foreground)]">
                            98.6%
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                            Verified
                          </span>
                        </div>
                      </div>
                      <span className="rounded-xl bg-[var(--surface)] px-2.5 py-1 font-mono text-[10px] font-semibold text-[var(--foreground)]">
                        Hybrid RRF
                      </span>
                    </div>

                    {/* Animated Telemetry Sparkline */}
                    <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--border)]/60 bg-[var(--background)]/75 px-3 pt-3 pb-1">
                      <svg
                        viewBox="0 0 280 72"
                        className="h-16 w-full overflow-visible"
                        aria-hidden="true"
                      >
                        <defs>
                          <linearGradient
                            id="authCurveFill"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor="#8db9f0"
                              stopOpacity="0.38"
                            />
                            <stop
                              offset="100%"
                              stopColor="#8db9f0"
                              stopOpacity="0"
                            />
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
                          stroke="#2563eb"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                        <circle cx="280" cy="12" r="4" fill="#f5b69e" />
                      </svg>
                    </div>

                    {/* Multi-Format Chips Row */}
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-[var(--muted-foreground)]">
                      <span className="inline-flex items-center gap-1.5">
                        <FileSpreadsheet className="h-3.5 w-3.5 text-[#2563eb] dark:text-[#8db9f0]" />
                        PDF · DOCX · XLSX
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[10px]">
                        <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                        Zero Hallucinations
                      </span>
                    </div>
                  </motion.div>

                  {/* Bottom Floating Micro Pill: Security & RBAC */}
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: [0, 4, 0] }}
                    transition={{
                      opacity: { duration: 0.4, delay: 0.25 },
                      y: { duration: 5.2, repeat: Infinity, ease: "easeInOut" },
                    }}
                    className="relative z-20 mt-[-14px] ml-4 flex w-fit items-center gap-2 rounded-2xl border border-white/80 bg-white/95 px-3.5 py-2 shadow-lg backdrop-blur-md dark:border-[var(--border)] dark:bg-[#111827]/95"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#f5b69e]/35 text-[#9a3412] dark:text-[#f5b69e]">
                      <Lock className="h-3.5 w-3.5" />
                    </span>
                    <div className="text-[11px]">
                      <p className="font-semibold text-[var(--foreground)]">
                        Document-Level RBAC
                      </p>
                      <p className="font-mono text-[10px] text-[var(--muted-foreground)]">
                        Email OTP · HttpOnly JWT
                      </p>
                    </div>
                  </motion.div>
                </div>
              </div>

              {/* Bottom Editorial Tagline */}
              <div className="relative z-10 space-y-1.5">
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Private document intelligence
                </p>
                <h2 className="font-[family-name:var(--font-jakarta)] text-2xl leading-snug font-bold tracking-tight text-slate-900 dark:text-white">
                  Search, analyze, and get cited answers from all your files in one place.
                </h2>
              </div>
            </motion.aside>

            {/* Right Clean Form Stage with Reactive Crystal Core Companion */}
            <motion.section
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              className="flex min-w-0 flex-col justify-center px-2 py-4 sm:px-6 lg:col-span-6 lg:px-10"
            >
              <div className="mx-auto w-full max-w-[390px] space-y-6">
                {/* Companion Header */}
                <div className="flex flex-col items-center text-center">
                  <AuthCompanionOrb mood={companionMood} lookX={lookX} />

                  <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)]/75 px-3 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[var(--muted-foreground)] uppercase">
                    <ShieldCheck className="h-3 w-3 text-[var(--primary-deep)]" />
                    {badge}
                  </span>

                  <h1 className="mt-3 font-[family-name:var(--font-jakarta)] text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-3xl">
                    {title}
                  </h1>
                  <p className="mt-1.5 text-sm text-[var(--muted-foreground)]">
                    {subtitle}
                  </p>
                </div>

                {children}
              </div>
            </motion.section>
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}
