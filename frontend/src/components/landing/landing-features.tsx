"use client";

import { useRef } from "react";
import { motion } from "framer-motion";
import {
  BarChart3,
  BookOpenCheck,
  Database,
  FileSpreadsheet,
  FileText,
  FileUp,
  Layers,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { CrystalLatticeCanvas } from "@/components/landing/studio-canvases";
import {
  RollingPillButton,
  ScrollLuminanceHeading,
  StudioCard,
  StudioEyebrow,
} from "@/components/landing/studio-primitives";

const SPOTLIGHT_FEATURES = [
  {
    icon: FileUp,
    title: "Multi-Format Document Ingestion",
    description:
      "Upload PDF reports, Word (.docx) policies, and multi-sheet Excel (.xlsx) workbooks with MIME validation, page/sheet extraction, and live indexing status.",
    accent: "primary" as const,
    meta: "PDF · DOCX · XLSX",
  },
  {
    icon: BookOpenCheck,
    title: "Verifiable Citations & Guardrails",
    description:
      "Every grounded answer maps directly to its [S1] file, page number, or Excel sheet — and out-of-context queries safely decline without hallucinating.",
    accent: "warm" as const,
    meta: "Inline [S1] Inspector",
  },
];

const CORE_FEATURES = [
  {
    icon: LockKeyhole,
    title: "Document-Level RBAC",
    description:
      "Vector retrieval filters strictly within owner and shared permission grants so private team files never leak.",
  },
  {
    icon: Database,
    title: "PostgreSQL + pgvector",
    description:
      "Accounts, OTP challenges, permissions, chats, and 768-dim HNSW vectors unified in one ACID PostgreSQL store.",
  },
  {
    icon: Sparkles,
    title: "Hybrid Search & RRF",
    description:
      "Merges semantic vector similarity with PostgreSQL full-text matching, query rewriting, and RRF reranking.",
  },
  {
    icon: BarChart3,
    title: "Analytics & PWA",
    description:
      "Track grounding rates, response latency, cited documents, and install Nexora cleanly across desktop & mobile.",
  },
];

const SPEC_KPIS = [
  {
    numeral: "768",
    unit: "dimensions",
    description:
      "High-density Gemini embedding vectors indexed with HNSW cosine similarity.",
    icon: Database,
  },
  {
    numeral: "3",
    unit: "enterprise formats",
    description:
      "Structured extraction across PDF pages, DOCX policies, and multi-sheet XLSX.",
    icon: FileSpreadsheet,
  },
  {
    numeral: "0",
    unit: "invented claims",
    description:
      "Strict grounding guardrails cite verified chunks or abstain gracefully.",
    icon: ShieldCheck,
  },
];

/**
 * Dialedweb-inspired Capabilities Bento + Fade-Masked Specs Metrics + Scroll-Driven
 * Crystalline Lattice Statement Showcase.
 */
export function LandingFeatures() {
  const bloomRef = useRef<HTMLDivElement | null>(null);

  return (
    <section
      id="features"
      className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
    >
      {/* Part A: Asymmetric Studio Capabilities Bento */}
      <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
        <StudioEyebrow icon={Layers} label="Capabilities" />
        <ScrollLuminanceHeading className="mt-4">
          Engineered for Enterprise RAG
        </ScrollLuminanceHeading>
        <p className="mt-3.5 font-[family-name:var(--font-ubuntu)] text-base text-[var(--muted-foreground)] dark:text-white/65">
          Modular architecture designed from day one for retrieval precision,
          passwordless access, and verifiable citations.
        </p>
      </div>

      {/* Top Spotlight Bento Pair */}
      <div className="mt-12 grid gap-4 lg:grid-cols-2">
        {SPOTLIGHT_FEATURES.map((feature, idx) => {
          const Icon = feature.icon;
          const isWarm = feature.accent === "warm";
          return (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.45, delay: idx * 0.08 }}
            >
              <StudioCard withGrid className="h-full p-7">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={
                      isWarm
                        ? "flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f5b69e]/30 text-[#9a3412] dark:bg-[#f5b69e]/15 dark:text-[#f5b69e]"
                        : "flex h-11 w-11 items-center justify-center rounded-2xl bg-[#8db9f0]/25 text-[#2563eb] dark:bg-[#8db9f0]/15 dark:text-[#8db9f0]"
                    }
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-[family-name:var(--font-bitcount)] text-[11px] font-medium text-[var(--muted-foreground)]">
                    {feature.meta}
                  </span>
                </div>

                <h3 className="mt-5 font-[family-name:var(--font-outfit)] text-xl font-bold text-[var(--foreground)] dark:text-white">
                  {feature.title}
                </h3>
                <p className="mt-2.5 font-[family-name:var(--font-ubuntu)] text-sm leading-relaxed text-[var(--muted-foreground)] dark:text-white/65">
                  {feature.description}
                </p>
              </StudioCard>
            </motion.div>
          );
        })}
      </div>

      {/* Bottom Asymmetric 4-Card Strip */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {CORE_FEATURES.map((feature, idx) => {
          const Icon = feature.icon;
          return (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.45, delay: idx * 0.06 }}
            >
              <StudioCard className="flex h-full flex-col p-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)]/70 bg-[var(--surface)]/70 text-[#2563eb] dark:border-white/10 dark:bg-white/[0.04] dark:text-[#8db9f0]">
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <h3 className="mt-4 font-[family-name:var(--font-outfit)] text-[15.5px] font-bold text-[var(--foreground)] dark:text-white">
                  {feature.title}
                </h3>
                <p className="mt-2 flex-1 font-[family-name:var(--font-ubuntu)] text-sm leading-relaxed text-[var(--muted-foreground)] dark:text-white/65">
                  {feature.description}
                </p>
              </StudioCard>
            </motion.div>
          );
        })}
      </div>

      {/* Part B: Dialedweb-Inspired Fade-Masked Architectural Metrics */}
      <div className="mt-20">
        <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
          <StudioEyebrow icon={BarChart3} label="Core Architecture Specs" />
          <ScrollLuminanceHeading className="mt-4">
            Numbers Built for Precision
          </ScrollLuminanceHeading>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {SPEC_KPIS.map((item) => {
            const Icon = item.icon;
            return (
              <StudioCard key={item.unit} withGrid className="p-6 sm:p-7">
                <div className="flex flex-col justify-between gap-6">
                  <div>
                    <div className="flex items-baseline gap-2.5">
                      <span className="studio-numeral-fade font-[family-name:var(--font-bitcount)] text-6xl leading-none font-semibold tracking-tight text-slate-900 sm:text-[4.25rem] dark:text-white">
                        {item.numeral}
                      </span>
                      <span className="font-[family-name:var(--font-outfit)] text-lg font-semibold text-[#2563eb] dark:text-[#8db9f0]">
                        {item.unit}
                      </span>
                    </div>
                    <p className="mt-3 font-[family-name:var(--font-ubuntu)] text-sm leading-relaxed text-[var(--muted-foreground)] dark:text-white/65">
                      {item.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-white/80 text-[var(--foreground)] dark:border-white/15 dark:bg-white/[0.04] dark:text-white">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="font-[family-name:var(--font-bitcount)] text-[10px] tracking-wider text-[var(--muted-foreground)] uppercase">
                      Verified Spec
                    </span>
                  </div>
                </div>
              </StudioCard>
            );
          })}
        </div>
      </div>

      {/* Part C: Dialedweb Scroll-Driven Crystalline Lattice & Inline-Icon Statement */}
      <div ref={bloomRef} className="mt-20">
        <StudioCard className="overflow-hidden p-6 sm:p-10 lg:p-12">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-6">
              <StudioEyebrow icon={Sparkles} label="Knowledge Bloom" />

              <h3 className="font-[family-name:var(--font-outfit)] text-3xl leading-[1.2] font-bold tracking-tight text-[var(--foreground)] sm:text-4xl lg:text-[2.85rem] dark:text-white">
                <span className="block">Turn Scattered</span>
                <span className="mt-1 flex flex-wrap items-center gap-2.5">
                  <span>Files Into</span>
                  <span
                    aria-hidden="true"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[#2563eb] shadow-xs dark:border-white/15 dark:bg-white/[0.06] dark:text-[#8db9f0]"
                  >
                    <FileText className="h-5 w-5" />
                  </span>
                  <span>Cited</span>
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-2.5">
                  <span>Enterprise</span>
                  <span
                    aria-hidden="true"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[#f5b69e]/30 text-[#9a3412] shadow-xs dark:border-white/15 dark:bg-[#f5b69e]/15 dark:text-[#f5b69e]"
                  >
                    <Sparkles className="h-5 w-5" />
                  </span>
                  <span className="bg-gradient-to-r from-[#2563eb] to-[#7c5df6] bg-clip-text text-transparent dark:from-[#8db9f0] dark:to-[#f5b69e]">
                    Clarity
                  </span>
                </span>
              </h3>

              <p className="max-w-md font-[family-name:var(--font-ubuntu)] text-sm leading-relaxed text-[var(--muted-foreground)] sm:text-base dark:text-white/65">
                Watch your raw folders organize into searchable semantic vectors.
                Scroll smoothly through connected insights across every file type.
              </p>

              <RollingPillButton
                href="/documents"
                label="Upload Documents"
                variant="glass"
              />
            </div>

            <div className="relative h-[260px] sm:h-[320px] lg:col-span-6">
              <CrystalLatticeCanvas containerRef={bloomRef} />
            </div>
          </div>
        </StudioCard>
      </div>
    </section>
  );
}
