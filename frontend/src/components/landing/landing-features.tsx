"use client";

import {
  BarChart3,
  BookOpenCheck,
  Database,
  FileUp,
  LockKeyhole,
  Sparkles,
} from "lucide-react";

const SPOTLIGHT_FEATURES = [
  {
    icon: FileUp,
    title: "Multi-Format Document Ingestion",
    description:
      "Upload PDF reports, Word (.docx) policies, and multi-sheet Excel (.xlsx) workbooks with automatic MIME validation, page/sheet extraction, and real-time indexing status.",
    accent: "primary" as const,
    meta: "PDF · DOCX · XLSX",
  },
  {
    icon: BookOpenCheck,
    title: "Verifiable Citations & Guardrails",
    description:
      "Every grounded claim maps directly to its [S1] file, page number, or Excel tab — and questions outside your documents politely refuse instead of inventing answers.",
    accent: "warm" as const,
    meta: "Inline [S1] Source Inspector",
  },
];

const CORE_FEATURES = [
  {
    icon: LockKeyhole,
    title: "Document-Level RBAC",
    description:
      "Retrieval runs strictly inside each user's owner or shared permission scope so private team files never leak.",
    accent: "surface" as const,
  },
  {
    icon: Database,
    title: "PostgreSQL + pgvector",
    description:
      "Accounts, permissions, chat threads, and 768-dim HNSW vectors stay unified in one ACID PostgreSQL store.",
    accent: "primary" as const,
  },
  {
    icon: Sparkles,
    title: "Hybrid Search & Reranking",
    description:
      "Combines semantic vector search with PostgreSQL full-text keyword matching, query rewriting, and RRF fusion.",
    accent: "warm" as const,
  },
  {
    icon: BarChart3,
    title: "History & Observability",
    description:
      "Save searchable AI Chat conversations and track grounding accuracy, response latency, and top-cited files.",
    accent: "surface" as const,
  },
];

/** Clean asymmetric Bento Grid showcasing Nexora AI platform capabilities */
export function LandingFeatures() {
  return (
    <section
      id="features"
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-xs font-semibold tracking-[0.18em] text-[var(--primary-deep)] uppercase">
          Capabilities
        </p>
        <h2 className="mt-3 font-[family-name:var(--font-jakarta)] text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">
          Built for Trustworthy Enterprise Answers
        </h2>
        <p className="mt-3.5 text-base text-[var(--muted-foreground)]">
          Clean architecture designed from day one for retrieval accuracy, multi-user
          privacy, and clear source traceability.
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
              className="group flex flex-col justify-between rounded-3xl border border-[var(--border)]/80 bg-[var(--card)] p-7 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary)]/75 hover:shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={
                      isWarm
                        ? "flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--warm)]/35 text-[var(--warm-foreground)] dark:text-[#ffd9cb]"
                        : "flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--primary)]/20 text-[var(--primary-deep)]"
                    }
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[var(--muted-foreground)]">
                    {feature.meta}
                  </span>
                </div>

                <h3 className="mt-5 font-[family-name:var(--font-jakarta)] text-xl font-bold text-[var(--foreground)]">
                  {feature.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--muted-foreground)]">
                  {feature.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Row: Four Clean Bento Cards */}
      <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {CORE_FEATURES.map((feature) => {
          const Icon = feature.icon;
          const iconBoxClass =
            feature.accent === "warm"
              ? "bg-[var(--warm)]/30 text-[var(--warm-foreground)] dark:text-[#ffd9cb]"
              : feature.accent === "primary"
                ? "bg-[var(--primary)]/20 text-[var(--primary-deep)]"
                : "bg-[var(--surface)] text-[var(--primary-deep)]";

          return (
            <div
              key={feature.title}
              className="flex flex-col rounded-3xl border border-[var(--border)]/80 bg-[var(--card)] p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary)]/75 hover:shadow-sm"
            >
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconBoxClass}`}>
                <Icon className="h-5 w-5" />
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
