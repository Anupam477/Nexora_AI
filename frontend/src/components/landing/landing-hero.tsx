"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  BadgeCheck,
  Database,
  FileSpreadsheet,
  FileText,
  LockKeyhole,
  Sparkles,
} from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { CrystalJellyOrb } from "@/components/landing/crystal/crystal-jelly-orb";
import {
  RollingPillButton,
  StudioCard,
  StudioEyebrow,
} from "@/components/landing/studio-primitives";

const SHOWCASE_DOCS = [
  {
    name: "Q4_Enterprise_Report.pdf",
    tag: "Finance PDF · Page 14",
    metric: "+41% APAC YoY Expansion",
    match: "94% RRF",
    type: "PDF" as const,
  },
  {
    name: "Employee_Security_Handbook.docx",
    tag: "Compliance DOCX · Sec 3",
    metric: "15-Min Incident SLA",
    match: "91% RRF",
    type: "DOCX" as const,
  },
  {
    name: "Regional_Sales_Targets.xlsx",
    tag: "Revenue XLSX · Product_Breakdown",
    metric: "$390K Enterprise MRR",
    match: "92% RRF",
    type: "XLSX" as const,
  },
];

const VECTOR_BARS = [
  { label: "Dense Vector (768d)", pct: 91, accent: "bg-[#8db9f0]" },
  { label: "PostgreSQL FTS", pct: 86, accent: "bg-[#b7aefc]" },
  { label: "RRF Reranked Match", pct: 94, accent: "bg-[#f5b69e]" },
];

/**
 * Dialedweb-inspired centered Studio Hero + 3-column Interactive Bento Showcase:
 * volumetric light rays, architectural hairline grid, rolling pill CTAs, cycling
 * proof showcase, interactive CrystalJellyOrb center stage, and live vector bars.
 */
export function LandingHero() {
  const { isAuthenticated } = useAuth();
  const [docIndex, setDocIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setDocIndex((prev) => (prev + 1) % SHOWCASE_DOCS.length);
    }, 3400);
    return () => clearInterval(id);
  }, []);

  const currentDoc = SHOWCASE_DOCS[docIndex];
  const DocIcon = currentDoc.type === "XLSX" ? FileSpreadsheet : FileText;

  return (
    <MotionConfig reducedMotion="user">
      <section className="relative overflow-hidden bg-[#f8fafe] pt-24 pb-16 sm:pt-28 sm:pb-20 dark:bg-[#020307]">
        {/* Architectural Masked Hairline Grid */}
        <div
          aria-hidden="true"
          className="studio-hero-grid pointer-events-none absolute inset-0"
        />

        {/* Volumetric Diagonal Light Rays (#8DB9F0 & #F5B69E) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 left-[-10%] h-[520px] w-[420px] -rotate-24 rounded-full bg-gradient-to-b from-[#8db9f0]/28 via-[#e9e8f8]/15 to-transparent blur-3xl dark:from-[#8db9f0]/20 dark:via-[#8db9f0]/5"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 right-[-8%] h-[460px] w-[380px] rotate-24 rounded-full bg-gradient-to-b from-[#f5b69e]/22 via-[#e9e8f8]/12 to-transparent blur-3xl dark:from-[#f5b69e]/14 dark:via-transparent"
        />

        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          {/* Centered High-Impact Studio Statement */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.19, 1, 0.22, 1] }}
            className="mx-auto max-w-3xl text-center"
          >
            <StudioEyebrow label="Enterprise RAG · PDF · DOCX · XLSX" />

            <h1 className="mt-5 font-[family-name:var(--font-bitcount)] text-[2.15rem] leading-[1.1] font-medium tracking-tight text-slate-900 sm:text-[3rem] lg:text-[3.5rem] lg:leading-[1.06] dark:text-white">
              <span className="block">Answers from your</span>
              <span className="block bg-gradient-to-r from-[#284b7a] via-[#2563eb] to-[#7c5df6] bg-clip-text py-0.5 text-transparent dark:from-[#8db9f0] dark:via-[#e9e8f8] dark:to-[#f5b69e]">
                Private Documents.
              </span>
              <span className="block font-semibold">Backed by Citations.</span>
            </h1>

            <p className="mx-auto mt-4 max-w-xl font-[family-name:var(--font-ubuntu)] text-[15px] leading-relaxed text-[var(--muted-foreground)] sm:text-base dark:text-white/65">
              Turn scattered PDFs, Word policies, and Excel workbooks into cited,
              access-scoped intelligence with{" "}
              <span className="italic text-[var(--foreground)] dark:text-white">
                zero guesswork
              </span>
              .
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <RollingPillButton
                href={isAuthenticated ? "/dashboard" : "/signup"}
                label={isAuthenticated ? "Open Workspace" : "Get Started Free"}
                variant="contrast"
                showLiveDot
              />
              <RollingPillButton
                href="#live-preview"
                label="Explore Workbench"
                variant="glass"
                icon="arrow-right"
              />
            </div>
          </motion.div>

          {/* Dialedweb-Inspired 3-Column Bento Media Showcase */}
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.12, ease: [0.19, 1, 0.22, 1] }}
            className="mt-12 grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12"
          >
            {/* Left Column: 2 Stacked Bento Cards */}
            <div className="flex min-w-0 flex-col gap-4 lg:col-span-4">
              {/* Auto-Cycling Verified Document Showcase */}
              <StudioCard withGrid className="flex-1 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-[family-name:var(--font-bitcount)] text-[10.5px] tracking-wider text-[var(--primary-deep)] uppercase">
                    Verified Source Stream
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 font-[family-name:var(--font-outfit)] text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Indexed
                  </span>
                </div>

                <div className="mt-4 min-h-[126px]">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={currentDoc.name}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.28 }}
                      className="rounded-2xl border border-[var(--border)]/80 bg-[var(--surface)]/55 p-4 dark:border-white/10 dark:bg-white/[0.03]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#8db9f0]/25 text-[#2563eb] dark:text-[#8db9f0]">
                          <DocIcon className="h-4 w-4" />
                        </span>
                        <span className="font-[family-name:var(--font-bitcount)] text-[10.5px] font-medium text-[#2563eb] dark:text-[#8db9f0]">
                          {currentDoc.match}
                        </span>
                      </div>
                      <p className="mt-3 truncate font-[family-name:var(--font-outfit)] text-sm font-bold text-[var(--foreground)] dark:text-white">
                        {currentDoc.metric}
                      </p>
                      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[var(--muted-foreground)] dark:text-white/60">
                        <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#2563eb] dark:text-[#8db9f0]" />
                        <span className="truncate">{currentDoc.name}</span>
                      </div>
                      <p className="mt-1 font-[family-name:var(--font-bitcount)] text-[10px] text-[var(--muted-foreground)]/80">
                        {currentDoc.tag}
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Progress dots */}
                <div className="mt-3 flex items-center gap-1.5">
                  {SHOWCASE_DOCS.map((item, idx) => (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => setDocIndex(idx)}
                      aria-label={`Show ${item.name}`}
                      className={
                        idx === docIndex
                          ? "h-1.5 w-6 rounded-full bg-[#2563eb] transition-all dark:bg-[#8db9f0] cursor-pointer"
                          : "h-1.5 w-2 rounded-full bg-[var(--border)] transition-all dark:bg-white/15 cursor-pointer"
                      }
                    />
                  ))}
                </div>
              </StudioCard>

              {/* Passwordless Access & RBAC Micro Card */}
              <StudioCard className="p-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#f5b69e]/30 text-[#9a3412] dark:bg-[#f5b69e]/15 dark:text-[#f5b69e]">
                    <LockKeyhole className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-[family-name:var(--font-outfit)] text-sm font-bold text-[var(--foreground)] dark:text-white">
                      Zero-Trust Document RBAC
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--muted-foreground)] dark:text-white/60">
                      6-digit Email OTP · HttpOnly JWT · Scoped retrieval
                    </p>
                  </div>
                </div>
              </StudioCard>
            </div>

            {/* Center Column: Interactive 3D Crystal Jelly Orb Showcase */}
            <div className="min-w-0 lg:col-span-4">
              <StudioCard className="flex h-full flex-col justify-between p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-[family-name:var(--font-outfit)] text-xs font-semibold text-[var(--foreground)] dark:text-white">
                    <Sparkles className="h-3.5 w-3.5 text-[#2563eb] dark:text-[#8db9f0]" />
                    Interactive AI Core
                  </span>
                  <span className="font-[family-name:var(--font-bitcount)] text-[10px] text-[var(--muted-foreground)]">
                    Drag · Click to bounce
                  </span>
                </div>

                <div className="relative my-2 flex flex-1 items-center justify-center">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-4 rounded-full bg-gradient-to-tr from-[#8db9f0]/25 via-[#e9e8f8]/35 to-[#f5b69e]/25 blur-2xl dark:from-[#8db9f0]/18 dark:via-transparent dark:to-[#f5b69e]/14"
                  />
                  <CrystalJellyOrb className="h-[260px] sm:h-[290px] lg:h-[300px]" />
                </div>

                <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)]/70 bg-[var(--surface)]/45 px-3.5 py-2 dark:border-white/10 dark:bg-white/[0.03]">
                  <span className="font-[family-name:var(--font-bitcount)] text-[10.5px] font-medium text-[#2563eb] dark:text-[#8db9f0]">
                    [S1] Page 14 · 94% match
                  </span>
                  <span className="font-[family-name:var(--font-ubuntu)] text-[11px] font-medium text-[var(--muted-foreground)]">
                    Zero Hallucinations
                  </span>
                </div>
              </StudioCard>
            </div>

            {/* Right Column: 2 Stacked Bento Cards */}
            <div className="flex min-w-0 flex-col gap-4 lg:col-span-4">
              {/* Compact Directional Action Card (Dialedweb Right Top Card Pattern) */}
              <StudioCard withGrid className="flex flex-col items-center justify-center p-6 text-center">
                <p className="font-[family-name:var(--font-bitcount)] text-[10.5px] tracking-wider text-[var(--primary-deep)] uppercase">
                  Live Citation Demo
                </p>
                <p className="mt-1.5 font-[family-name:var(--font-outfit)] text-base font-bold text-[var(--foreground)] dark:text-white">
                  Inspect RAG Citations in Action
                </p>
                <div className="mt-4">
                  <RollingPillButton
                    href="#live-preview"
                    label="Try Live Preview"
                    variant="brand"
                    size="sm"
                  />
                </div>
              </StudioCard>

              {/* Hybrid RRF Vector Telemetry Bars Card */}
              <StudioCard className="flex-1 p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Database className="h-4 w-4 text-[#2563eb] dark:text-[#8db9f0]" />
                    <span className="font-[family-name:var(--font-outfit)] text-xs font-bold text-[var(--foreground)] dark:text-white">
                      pgvector Hybrid Fusion
                    </span>
                  </div>
                  <span className="font-[family-name:var(--font-bitcount)] text-[10.5px] text-[var(--muted-foreground)]">
                    HNSW Active
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  {VECTOR_BARS.map((bar, i) => (
                    <div key={bar.label} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--muted-foreground)] dark:text-white/70">
                          {bar.label}
                        </span>
                        <span className="font-[family-name:var(--font-bitcount)] font-medium text-[var(--foreground)] dark:text-white">
                          0.{bar.pct}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface)] dark:bg-white/10">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${bar.pct}%` }}
                          transition={{ duration: 0.9, delay: 0.2 + i * 0.12 }}
                          className={`h-full rounded-full ${bar.accent}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </StudioCard>
            </div>
          </motion.div>
        </div>
      </section>
    </MotionConfig>
  );
}
