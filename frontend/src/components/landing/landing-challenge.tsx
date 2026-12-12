"use client";

import { useState } from "react";
import {
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Layers,
  Lock,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface DemoScenario {
  id: string;
  label: string;
  fileType: "PDF" | "DOCX" | "XLSX";
  fileName: string;
  question: string;
  chunkMeta: string;
  chunkExcerpt: string;
  answer: string;
  citationLabel: string;
  citation: string;
}

const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "finance",
    label: "Financial PDF",
    fileType: "PDF",
    fileName: "Nexora_Q4_Enterprise_Report.pdf",
    question: "Which region grew the fastest in Q4 2026?",
    chunkMeta: "Hybrid RRF: 0.94 · Page 1 · access: finance-team",
    chunkExcerpt:
      "Regional Expansion Breakdown: APAC led overall growth at 41% YoY driven by enterprise deployments in India and Singapore, followed by EMEA at 24% YoY.",
    answer:
      "APAC was the fastest-growing region in Q4 2026, achieving 41% YoY expansion led by India and Singapore.",
    citationLabel: "S1",
    citation: "Nexora_Q4_Enterprise_Report.pdf · p.1",
  },
  {
    id: "hr",
    label: "Security DOCX",
    fileType: "DOCX",
    fileName: "Nexora_Employee_Security_Handbook.docx",
    question: "Within how many minutes must credential exposure be reported?",
    chunkMeta: "Hybrid RRF: 0.91 · Page 1 · access: all-staff",
    chunkExcerpt:
      "Any suspected unauthorized data access or credential exposure must be reported to security@nexora.ai within 15 minutes. Security Engineering enforces a 60-minute P1 SLA.",
    answer:
      "Suspected credential exposure must be reported to security@nexora.ai within 15 minutes, with a maximum 60-minute containment SLA for P1 incidents.",
    citationLabel: "S1",
    citation: "Nexora_Employee_Security_Handbook.docx · p.1",
  },
  {
    id: "sales",
    label: "Sales Sheet XLSX",
    fileType: "XLSX",
    fileName: "Nexora_Regional_Sales_Targets.xlsx",
    question: "Which product tier generates the highest monthly revenue?",
    chunkMeta: "Hybrid RRF: 0.92 · Sheet: Product_Breakdown",
    chunkExcerpt:
      "Row 4: Enterprise VPC | 34 Active Orgs | $390K Monthly Revenue | 0.5% Annual Churn.",
    answer:
      "Enterprise VPC leads monthly revenue at $390K across 34 active organizations while maintaining the lowest annual churn at 0.5%.",
    citationLabel: "S1",
    citation: "Nexora_Regional_Sales_Targets.xlsx · Product_Breakdown",
  },
];

const CHALLENGES = [
  {
    icon: Layers,
    problem: "Scattered PDF, Word & Excel Silos",
    solution:
      "Unified ingestion extracts every page and Excel sheet into searchable semantic chunks with exact location metadata.",
  },
  {
    icon: ShieldAlert,
    problem: "Hallucinated AI Claims Without Proof",
    solution:
      "Strict inline [S1] source inspection plus automatic Out-of-Context refusal whenever facts are absent from your files.",
  },
  {
    icon: Lock,
    problem: "Private Document Leaks Across Teams",
    solution:
      "PostgreSQL + pgvector permission filtering ensures every query searches strictly inside your authorized document scope.",
  },
];

/**
 * Editorial "Core Challenge" section paired with an interactive
 * Live RAG + Citation Inspector preview workbench.
 */
export function LandingChallenge() {
  const [activeId, setActiveId] = useState<string>(DEMO_SCENARIOS[0].id);
  const [inspectHighlight, setInspectHighlight] = useState<boolean>(true);
  const scenario =
    DEMO_SCENARIOS.find((item) => item.id === activeId) ?? DEMO_SCENARIOS[0];

  return (
    <section
      id="challenge"
      className="border-b border-[var(--border)] bg-[var(--background)]"
    >
      <div
        id="live-preview"
        className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
      >
        {/* Editorial Section Heading */}
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-xs font-semibold tracking-[0.18em] text-[var(--primary-deep)] uppercase">
            The Core Challenge
          </p>
          <h2 className="mt-3 font-[family-name:var(--font-jakarta)] text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">
            When documents are scattered, knowledge is lost.
          </h2>
          <p className="mt-3.5 text-base leading-relaxed text-[var(--muted-foreground)]">
            Replace manual file hunting and unverified AI summaries with one unified
            workspace engineered for citation-backed accuracy.
          </p>
        </div>

        <div className="mt-14 grid items-center gap-10 lg:grid-cols-12">
          {/* Left: Problem -> Precision Engineering Contrast Cards */}
          <div className="space-y-4 lg:col-span-5">
            {CHALLENGES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.problem}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-2xs transition-colors hover:border-[var(--primary)]"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface)] text-[var(--primary-deep)]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-mono font-semibold text-[var(--muted-foreground)] uppercase">
                        {item.problem}
                      </p>
                      <p className="mt-1.5 text-sm leading-relaxed font-medium text-[var(--foreground)]">
                        {item.solution}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: Interactive Live Citation Workbench */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-lg sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[var(--primary-deep)]" />
                  <span className="font-[family-name:var(--font-jakarta)] text-sm font-semibold text-[var(--foreground)]">
                    Interactive RAG &amp; Citation Preview
                  </span>
                </div>
                <Badge variant="surface" className="font-mono text-[10px]">
                  Click a scenario below
                </Badge>
              </div>

              {/* Format Switcher Tabs */}
              <div
                role="tablist"
                aria-label="Document type preview scenarios"
                className="mt-4 grid grid-cols-3 gap-2"
              >
                {DEMO_SCENARIOS.map((item) => {
                  const selected = item.id === activeId;
                  const Icon =
                    item.fileType === "XLSX" ? FileSpreadsheet : FileText;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => {
                        setActiveId(item.id);
                        setInspectHighlight(true);
                      }}
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all cursor-pointer",
                        selected
                          ? "border-[var(--primary)] bg-[var(--primary)]/25 text-[var(--foreground)] shadow-2xs"
                          : "border-[var(--border)] bg-[var(--surface)]/45 text-[var(--muted-foreground)] hover:bg-[var(--surface)]"
                      )}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 space-y-3.5">
                {/* User Query */}
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/55 px-4 py-3">
                  <p className="font-mono text-[10px] font-semibold text-[var(--muted-foreground)] uppercase">
                    Question Asked
                  </p>
                  <p className="mt-1 text-sm font-medium text-[var(--foreground)]">
                    &ldquo;{scenario.question}&rdquo;
                  </p>
                </div>

                {/* Grounded Answer + Interactive Source Pill */}
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--foreground)]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      Document Grounded
                    </span>
                    <Badge variant="warm" className="font-mono text-[10px]">
                      {scenario.fileType} Verified
                    </Badge>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--foreground)]">
                    {scenario.answer}{" "}
                    <button
                      type="button"
                      onClick={() => setInspectHighlight((prev) => !prev)}
                      className="inline-flex items-center rounded-md border border-[var(--primary)] bg-[var(--primary)]/25 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--primary-deep)] cursor-pointer hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)]"
                    >
                      [{scenario.citationLabel}]
                    </button>
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-2.5">
                    <span className="text-[11px] font-medium text-[var(--muted-foreground)]">
                      Source:
                    </span>
                    <button
                      type="button"
                      onClick={() => setInspectHighlight(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--primary)] bg-[var(--primary)] px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--primary-foreground)] cursor-pointer"
                    >
                      {scenario.fileType === "XLSX" ? (
                        <FileSpreadsheet className="h-3 w-3" />
                      ) : (
                        <FileText className="h-3 w-3" />
                      )}
                      [{scenario.citationLabel}] {scenario.citation}
                    </button>
                  </div>
                </div>

                {/* Retrieved Chunk Inspector Strip */}
                <div
                  className={cn(
                    "rounded-2xl border p-4 transition-all",
                    inspectHighlight
                      ? "border-[var(--primary)] bg-[var(--primary)]/12 shadow-xs"
                      : "border-dashed border-[var(--border)] bg-[var(--surface)]/35"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold text-[var(--primary-deep)] uppercase">
                      Source Inspector Excerpt
                    </span>
                    <span className="font-mono text-[10px] text-[var(--muted-foreground)]">
                      {scenario.chunkMeta}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted-foreground)]">
                    &ldquo;{scenario.chunkExcerpt}&rdquo;
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
