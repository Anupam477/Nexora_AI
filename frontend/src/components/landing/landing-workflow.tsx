"use client";

import { ArrowRight, Cpu, FileCheck2, MessagesSquare } from "lucide-react";

const STEPS = [
  {
    step: "01",
    icon: FileCheck2,
    title: "Upload & Scope Access",
    description:
      "Upload PDF, DOCX, or Excel files. Nexora validates MIME signatures and binds explicit owner or team permissions.",
    meta: "Validation · RBAC Scoping",
  },
  {
    step: "02",
    icon: Cpu,
    title: "Chunk & Embed via pgvector",
    description:
      "Pages and spreadsheet tabs are cleanly extracted, chunked with metadata, and indexed using HNSW vectors + PostgreSQL FTS.",
    meta: "Hybrid Vectors · Page Metadata",
  },
  {
    step: "03",
    icon: MessagesSquare,
    title: "Rerank & Cite Answers",
    description:
      "Follow-ups trigger query rewriting, RRF merges top chunks strictly within your permissions, and Gemini cites exact [S1] excerpts.",
    meta: "Query Rewrite · Grounded Citations",
  },
];

/** Editorial 3-Step RAG Pipeline section with directional flow */
export function LandingWorkflow() {
  return (
    <section
      id="how-it-works"
      className="border-y border-[var(--border)] bg-white/75 dark:bg-[var(--surface)]/25"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-xs font-semibold tracking-[0.18em] text-[var(--primary-deep)] uppercase">
            How It Works
          </p>
          <h2 className="mt-3 font-[family-name:var(--font-jakarta)] text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">
            From Raw Documents to Cited Intelligence
          </h2>
          <p className="mt-3.5 text-base text-[var(--muted-foreground)]">
            Every query passes through a deterministic 3-stage Retrieval-Augmented
            Generation pipeline.
          </p>
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-3">
          {STEPS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="relative flex flex-col rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary)]"
              >
                {idx < STEPS.length - 1 ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-11 -right-4 z-10 hidden h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--card)] text-[var(--primary-deep)] shadow-xs lg:flex"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                ) : null}

                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--surface)] text-[var(--primary-deep)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-2xl font-bold text-[var(--primary-deep)]/40 dark:text-[var(--warm)]/75">
                    {item.step}
                  </span>
                </div>

                <h3 className="mt-5 font-[family-name:var(--font-jakarta)] text-lg font-bold text-[var(--foreground)]">
                  {item.title}
                </h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-[var(--muted-foreground)]">
                  {item.description}
                </p>

                <div className="mt-5 border-t border-[var(--border)] pt-3">
                  <span className="font-mono text-[11px] font-medium text-[var(--muted-foreground)]">
                    {item.meta}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
