"use client";

import {
  BarChart3,
  BookOpenCheck,
  Database,
  FileUp,
  LockKeyhole,
  ShieldAlert,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";

const SPOTLIGHT_FEATURES = [
  {
    icon: FileUp,
    title: "Multi-Format Document Ingestion",
    description:
      "Upload PDF reports, Word (.docx) policies, and multi-sheet Excel (.xlsx) workbooks with automatic validation, chunk extraction, and live processing status.",
    accent: "primary" as const,
    tag: "PDF · DOCX · XLSX",
    chips: ["Page Numbers", "Sheet Names", "MIME Validation"],
  },
  {
    icon: BookOpenCheck,
    title: "Strict Source Citations & Guardrails",
    description:
      "Every grounded sentence maps to its exact [S1] source file, page number, or sheet tab — and out-of-context questions refuse transparently instead of guessing.",
    accent: "warm" as const,
    tag: "Audit Verified",
    chips: ["Inline [S1] Links", "Source Inspector", "Out-of-Context Guard"],
  },
];

const CORE_FEATURES = [
  {
    icon: LockKeyhole,
    title: "Document-Level Access Control",
    description:
      "Vector retrieval runs strictly inside each user's authorized document scope. Private files never leak across teams.",
    accent: "surface" as const,
    tag: "RBAC Isolation",
  },
  {
    icon: Database,
    title: "PostgreSQL + pgvector Unified Store",
    description:
      "Users, permissions, chat history, and HNSW vector embeddings live in one ACID database without sync drift.",
    accent: "primary" as const,
    tag: "SQL + HNSW",
  },
  {
    icon: ShieldAlert,
    title: "Hybrid RRF Search & Reranking",
    description:
      "Combines semantic vector similarity with full-text keyword rescue and contextual query rewriting.",
    accent: "warm" as const,
    tag: "Hybrid Retrieval",
  },
  {
    icon: BarChart3,
    title: "Chat History & Usage Analytics",
    description:
      "Track saved threads, most-cited knowledge files, grounded accuracy rates, and query latency in real time.",
    accent: "surface" as const,
    tag: "Observability",
  },
];

/** Editorial Asymmetric Bento Grid showcasing Nexora AI capabilities */
export function LandingFeatures() {
  return (
    <section
      id="features"
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-xs font-semibold tracking-[0.18em] text-[var(--primary-deep)] uppercase">
          Platform Capabilities
        </p>
        <h2 className="mt-3 font-[family-name:var(--font-jakarta)] text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">
          Built for Trustworthy Enterprise Answers
        </h2>
        <p className="mt-3.5 text-base text-[var(--muted-foreground)]">
          Engineered from the ground up for retrieval accuracy, multi-user privacy, and
          crystal-clear source traceability.
        </p>
      </div>

      {/* Top Row: Two Wide Spotlight Bento Cards */}
      <div className="mt-12 grid gap-5 lg:grid-cols-2">
        {SPOTLIGHT_FEATURES.map((feature) => {
          const Icon = feature.icon;
          const isWarm = feature.accent === "warm";
          return (
            <div
              key={feature.title}
              className="group relative flex flex-col justify-between rounded-3xl border border-[var(--border)] bg-[var(--card)] p-7 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary)]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={
                      isWarm
                        ? "flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--warm)]/35 text-[var(--warm-foreground)] dark:text-[#ffd9cb]"
                        : "flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--primary)]/25 text-[var(--primary-deep)]"
                    }
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <Badge
                    variant={isWarm ? "warm" : "primary"}
                    className="font-mono text-[10px]"
                  >
                    {feature.tag}
                  </Badge>
                </div>

                <h3 className="mt-5 font-[family-name:var(--font-jakarta)] text-xl font-bold text-[var(--foreground)]">
                  {feature.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--muted-foreground)]">
                  {feature.description}
                </p>
              </div>

              <div className="mt-6 flex flex-wrap gap-2 border-t border-[var(--border)]/80 pt-4">
                {feature.chips.map((chip) => (
                  <span
                    key={chip}
                    className="rounded-full bg-[var(--surface)]/80 px-3 py-1 font-mono text-[11px] font-medium text-[var(--foreground)]"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Row: Four Precision Bento Cards */}
      <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {CORE_FEATURES.map((feature) => {
          const Icon = feature.icon;
          const iconBoxClass =
            feature.accent === "warm"
              ? "bg-[var(--warm)]/30 text-[var(--warm-foreground)] dark:text-[#ffd9cb]"
              : feature.accent === "primary"
                ? "bg-[var(--primary)]/25 text-[var(--primary-deep)]"
                : "bg-[var(--surface)] text-[var(--primary-deep)]";

          return (
            <div
              key={feature.title}
              className="flex flex-col rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary)]"
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconBoxClass}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <Badge
                  variant={feature.accent === "warm" ? "warm" : "surface"}
                  className="font-mono text-[10px]"
                >
                  {feature.tag}
                </Badge>
              </div>
              <h3 className="mt-4 font-[family-name:var(--font-jakarta)] text-base font-bold text-[var(--foreground)]">
                {feature.title}
              </h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-[var(--muted-foreground)]">
                {feature.description}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
