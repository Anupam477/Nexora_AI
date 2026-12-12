"use client";

import { Cpu, FileCheck2, MessagesSquare } from "lucide-react";

import { Badge } from "@/components/ui/badge";

const STEPS = [
  {
    step: "01",
    icon: FileCheck2,
    title: "Upload & Validate Files",
    description:
      "Upload PDF, DOCX, or Excel files. Nexora checks file size, MIME type, and assigns user permissions before storing safely.",
    meta: "Validation · Access Scoping",
  },
  {
    step: "02",
    icon: Cpu,
    title: "Chunk & Embed into pgvector",
    description:
      "Text is extracted per page or spreadsheet sheet, split into overlapping semantic chunks, converted to embeddings, and indexed in PostgreSQL.",
    meta: "Page Metadata · Vector Index",
  },
  {
    step: "03",
    icon: MessagesSquare,
    title: "Retrieve & Cite Answers",
    description:
      "When you ask a question, similarity search fetches only your permitted chunks and Gemini generates a grounded answer with page citations.",
    meta: "Filtered Search · Citations",
  },
];

/** 3-Step RAG Architecture explanation section */
export function LandingWorkflow() {
  return (
    <section
      id="how-it-works"
      className="border-y border-[var(--border)] bg-[var(--surface)]/45"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="primary" className="font-mono text-[11px]">
            HOW IT WORKS
          </Badge>
          <h2 className="mt-3 font-[family-name:var(--font-jakarta)] text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">
            From Raw Documents to Cited Intelligence
          </h2>
          <p className="mt-3 text-base text-[var(--muted-foreground)]">
            Every query passes through a deterministic 3-stage Retrieval-Augmented
            Generation pipeline.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="relative flex flex-col rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-xs transition-transform duration-200 hover:-translate-y-0.5 hover:border-[var(--primary)]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--primary)]/25 text-[var(--primary-deep)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-2xl font-bold text-[var(--warm-foreground)]/65 dark:text-[var(--warm)]/80">
                    {item.step}
                  </span>
                </div>

                <h3 className="mt-5 font-[family-name:var(--font-jakarta)] text-lg font-semibold text-[var(--foreground)]">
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
