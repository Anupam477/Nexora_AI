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

        <div className="relative mt-12 grid gap-5 lg:grid-cols-3">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-11 right-[18%] left-[18%] hidden h-px bg-gradient-to-r from-[var(--primary)]/40 via-[var(--accent)]/60 to-[var(--warm)]/40 lg:block"
          />
          {STEPS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="group relative flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--card)]/90 p-6 backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary)]/60 hover:shadow-md"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="relative z-10 flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--primary-deep)] shadow-2xs">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--background)]/80 px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--muted-foreground)]">
                    <span>Step {item.step}</span>
                    {idx < STEPS.length - 1 ? (
                      <ArrowRight className="hidden h-3 w-3 text-[var(--primary-deep)] lg:inline" aria-hidden="true" />
                    ) : null}
                  </div>
                </div>

                <h3 className="mt-5 font-[family-name:var(--font-jakarta)] text-[17px] font-semibold tracking-tight text-[var(--foreground)]">
                  {item.title}
                </h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-[var(--muted-foreground)]">
                  {item.description}
                </p>

                <div className="mt-5 border-t border-[var(--border)]/70 pt-3">
                  <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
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
