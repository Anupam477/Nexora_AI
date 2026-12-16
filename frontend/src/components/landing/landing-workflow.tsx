"use client";

import { motion } from "framer-motion";
import {
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  FileUp,
  Lock,
  Network,
  Plus,
} from "lucide-react";

import {
  RollingPillButton,
  ScrollLuminanceHeading,
  StudioCard,
  StudioEyebrow,
} from "@/components/landing/studio-primitives";

const ENGINE_MODULES = [
  {
    icon: FileUp,
    title: "PDF Extractor",
    subtitle: "pypdf · Page metadata",
    accent: "text-[#2563eb] dark:text-[#8db9f0]",
  },
  {
    icon: FileText,
    title: "DOCX Parser",
    subtitle: "python-docx · Policy chunks",
    accent: "text-[#6366f1] dark:text-[#c7c2fb]",
  },
  {
    icon: FileSpreadsheet,
    title: "Excel Matrix",
    subtitle: "openpyxl · Sheet-aware rows",
    accent: "text-[#c2410c] dark:text-[#f5b69e]",
  },
  {
    icon: Lock,
    title: "RBAC Filter",
    subtitle: "Owner + Team isolation",
    accent: "text-emerald-600 dark:text-emerald-400",
  },
];

const TRACE_PATHS = [
  "M 110 0 L 110 42 L 380 96 L 380 128",
  "M 295 0 L 295 36 L 395 96 L 395 128",
  "M 505 0 L 505 36 L 405 96 L 405 128",
  "M 690 0 L 690 42 L 420 96 L 420 128",
];

/**
 * Dialedweb-inspired RAG Signal Architecture section:
 * centered pill eyebrow + scroll-revealed heading + 4 vertical glass monolith nodes
 * feeding animated glowing SVG traces into the central Grounded Citation Engine hub.
 */
export function LandingWorkflow() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-24 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
          <StudioEyebrow icon={Network} label="RAG Architecture" />
          <ScrollLuminanceHeading className="mt-4">
            Your Unified Enterprise Brain
          </ScrollLuminanceHeading>
          <p className="mt-3.5 max-w-xl font-[family-name:var(--font-ubuntu)] text-base leading-relaxed text-[var(--muted-foreground)] dark:text-white/65">
            Four ingestion &amp; access modules merge through hybrid pgvector search
            and query rewriting into one verifiable citation stream.
          </p>
          <div className="mt-6">
            <RollingPillButton href="/chat" label="Open AI Chat" variant="contrast" />
          </div>
        </div>

        {/* Flowing Signal Circuit Diagram Card */}
        <StudioCard withGrid className="mt-12 p-5 sm:p-8 lg:p-10">
          {/* Top Row: 4 Sleek Glass Monolith Cards */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {ENGINE_MODULES.map((mod, idx) => {
              const Icon = mod.icon;
              return (
                <motion.div
                  key={mod.title}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.45, delay: idx * 0.08 }}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border)]/80 bg-white/85 p-4 sm:p-5 backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-[var(--primary)]/70 dark:border-white/10 dark:bg-white/[0.03] dark:shadow-[inset_0_0_20px_rgba(255,255,255,0.03)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)]/70 bg-[var(--surface)]/70 dark:border-white/10 dark:bg-white/5">
                      <Icon className={`h-4 w-4 ${mod.accent}`} />
                    </span>
                    <span className="font-[family-name:var(--font-bitcount)] text-[10px] text-[var(--muted-foreground)]">
                      0{idx + 1}
                    </span>
                  </div>
                  <div className="mt-6">
                    <h3 className="font-[family-name:var(--font-outfit)] text-[15px] font-bold text-[var(--foreground)] dark:text-white">
                      {mod.title}
                    </h3>
                    <p className="mt-1 font-[family-name:var(--font-bitcount)] text-[10.5px] text-[var(--muted-foreground)] dark:text-white/55">
                      {mod.subtitle}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Animated SVG Converging Signal Traces (Desktop) */}
          <div className="relative hidden md:block">
            <svg
              viewBox="0 0 800 132"
              className="h-32 w-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="nexoraTraceBlue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8db9f0" stopOpacity="0.18" />
                  <stop offset="55%" stopColor="#8db9f0" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#f5b69e" stopOpacity="0.95" />
                </linearGradient>
              </defs>

              {TRACE_PATHS.map((d, i) => (
                <g key={d}>
                  <path
                    d={d}
                    fill="none"
                    stroke="currentColor"
                    className="text-[var(--border)] dark:text-white/12"
                    strokeWidth="1.5"
                  />
                  <motion.path
                    d={d}
                    fill="none"
                    stroke="url(#nexoraTraceBlue)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray="36 180"
                    animate={{ strokeDashoffset: [216, 0] }}
                    transition={{
                      duration: 2.6,
                      repeat: Infinity,
                      ease: "linear",
                      delay: i * 0.35,
                    }}
                  />
                </g>
              ))}
            </svg>
          </div>

          {/* Mobile subtle connector */}
          <div className="my-4 flex justify-center md:hidden" aria-hidden="true">
            <div className="h-8 w-px bg-gradient-to-b from-[#8db9f0] to-[#f5b69e]" />
          </div>

          {/* Central Glossy Hub Node (+ Grounded Citation Engine) */}
          <div className="flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-[#8db9f0]/60 bg-slate-950 px-5 py-2.5 text-white shadow-[0_0_40px_-8px_rgba(141,185,240,0.65),inset_0_1px_1px_rgba(255,255,255,0.2)] dark:border-[#8db9f0]/50 dark:bg-white/[0.06]">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-tr from-[#8db9f0] to-[#6366f1] text-slate-950 shadow-sm">
                <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              </span>
              <span className="font-[family-name:var(--font-outfit)] text-sm font-bold tracking-tight">
                Grounded Citation Engine
              </span>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-xs text-[var(--muted-foreground)] dark:text-white/65">
              {[
                "Hybrid RRF + Query Rewrite",
                "Inline [S1] Page & Sheet Links",
                "Out-of-Context Guardrail",
              ].map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)]/75 bg-[var(--surface)]/50 px-3 py-1 font-[family-name:var(--font-ubuntu)] dark:border-white/10 dark:bg-white/[0.03]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#2563eb] dark:text-[#8db9f0]" />
                  {item}
                </span>
              ))}
            </div>
          </div>
        </StudioCard>
      </div>
    </section>
  );
}
