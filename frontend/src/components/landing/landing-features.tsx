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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const FEATURES = [
  {
    icon: FileUp,
    title: "Multi-Format Document Ingestion",
    description:
      "Upload PDF reports, Word (.docx) policies, and multi-sheet Excel (.xlsx) workbooks with automatic validation and live processing status.",
    accent: "primary",
    tag: "PDF · DOCX · XLSX",
  },
  {
    icon: BookOpenCheck,
    title: "Page & Sheet Source Citations",
    description:
      "Every AI statement maps back to its source filename, exact page number or Excel sheet, and retrieved snippet so teams can verify facts instantly.",
    accent: "warm",
    tag: "Audit Ready",
  },
  {
    icon: LockKeyhole,
    title: "Document-Level Access Control",
    description:
      "Vector retrieval runs strictly inside each user's authorized document scope. Private files never leak across teams or accounts.",
    accent: "surface",
    tag: "RBAC + Isolation",
  },
  {
    icon: Database,
    title: "PostgreSQL + pgvector Unified Store",
    description:
      "Users, permissions, chat history, and vector embeddings live in one ACID database — eliminating sync drift between relational and vector stores.",
    accent: "surface",
    tag: "Hybrid SQL + Vector",
  },
  {
    icon: ShieldAlert,
    title: "Anti-Hallucination Guardrails",
    description:
      "When an answer is missing from uploaded knowledge files, Nexora AI refuses to guess and reports the gap transparently.",
    accent: "warm",
    tag: "Grounded AI",
  },
  {
    icon: BarChart3,
    title: "Chat History & Usage Analytics",
    description:
      "Track saved conversations, document indexing health, query throughput, and retrieval latency inside a clean executive dashboard.",
    accent: "primary",
    tag: "Observability",
  },
] as const;

/** Feature Bento Grid showcasing Nexora AI enterprise capabilities */
export function LandingFeatures() {
  return (
    <section
      id="features"
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
    >
      <div className="mx-auto max-w-2xl text-center">
        <Badge variant="surface" className="font-mono text-[11px]">
          PLATFORM CAPABILITIES
        </Badge>
        <h2 className="mt-3 font-[family-name:var(--font-jakarta)] text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">
          Built for Trustworthy Enterprise Answers
        </h2>
        <p className="mt-3 text-base text-[var(--muted-foreground)]">
          Designed from the ground up for accuracy, multi-user privacy, and clear source
          traceability.
        </p>
      </div>

      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((feature) => {
          const Icon = feature.icon;
          const iconBoxClass =
            feature.accent === "warm"
              ? "bg-[var(--warm)]/35 text-[var(--warm-foreground)] dark:text-[#ffd9cb]"
              : "bg-[var(--primary)]/25 text-[var(--primary-deep)]";

          return (
            <div key={feature.title}>
              <Card
                tinted={feature.accent === "surface"}
                className="h-full transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary)]"
              >
                <CardHeader className="pb-3">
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
                  <CardTitle className="pt-3 text-base">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
                    {feature.description}
                  </p>
                </CardContent>
              </Card>
            </div>
          );
        })}
      </div>
    </section>
  );
}
