"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Lock,
  Play,
  Sparkles,
} from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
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
  citation: string;
}

const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "finance",
    label: "Financial PDF",
    fileType: "PDF",
    fileName: "Q4_Enterprise_Report.pdf",
    question: "What was our net recurring revenue growth in Q4?",
    chunkMeta: "pgvector cosine: 0.94 · chunk #18 · access: finance-team",
    chunkExcerpt:
      "Net recurring revenue reached $14.8M in Q4, marking a 28% year-over-year increase driven by enterprise renewals.",
    answer:
      "Q4 net recurring revenue reached $14.8M, representing 28% YoY growth primarily led by enterprise contract renewals.",
    citation: "Q4_Enterprise_Report.pdf · Page 14",
  },
  {
    id: "hr",
    label: "HR Policy DOCX",
    fileType: "DOCX",
    fileName: "Employee_Handbook_2026.docx",
    question: "How many annual remote work days are approved?",
    chunkMeta: "pgvector cosine: 0.91 · chunk #07 · access: all-staff",
    chunkExcerpt:
      "Full-time team members may work remotely up to 60 business days per calendar year with manager notification.",
    answer:
      "Approved full-time employees are eligible for up to 60 remote work business days per calendar year after notifying their manager.",
    citation: "Employee_Handbook_2026.docx · Section 4.2",
  },
  {
    id: "sales",
    label: "Sales Sheet XLSX",
    fileType: "XLSX",
    fileName: "Regional_Sales_Targets.xlsx",
    question: "Which region exceeded its Q3 target by the highest margin?",
    chunkMeta: "pgvector cosine: 0.92 · chunk #11 · sheet: APAC_Summary",
    chunkExcerpt:
      "APAC recorded 118.4% target attainment ($4.2M actual vs $3.55M plan), ahead of EMEA (106.2%) and NA (103.8%).",
    answer:
      "APAC achieved the highest Q3 margin above target at 118.4% attainment ($4.2M actual vs $3.55M planned).",
    citation: "Regional_Sales_Targets.xlsx · Sheet: APAC_Summary",
  },
];

/** Hero section with original Nexora AI Interactive RAG Preview card */
export function LandingHero() {
  const [activeId, setActiveId] = useState<string>(DEMO_SCENARIOS[0].id);
  const { isAuthenticated } = useAuth();
  const scenario =
    DEMO_SCENARIOS.find((item) => item.id === activeId) ?? DEMO_SCENARIOS[0];

  return (
    <section className="relative overflow-hidden border-b border-[var(--border)]">
      {/* Subtle Brand Ambient Glows (#8DB9F0, #E9E8F8, #F5B69E) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 h-[420px] w-[420px] rounded-full bg-[#8db9f0]/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-[#e9e8f8]/70 dark:bg-[#8db9f0]/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -bottom-24 h-[380px] w-[380px] rounded-full bg-[#f5b69e]/25 blur-3xl"
      />

      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-24">
        {/* Left Value Proposition */}
        <div className="space-y-6 lg:col-span-6">
          <div className="inline-flex flex-wrap items-center gap-2">
            <Badge variant="primary" className="px-3 py-1">
              <Sparkles className="h-3.5 w-3.5" />
              Enterprise RAG Platform
            </Badge>
            <Badge variant="warm" className="font-mono text-[11px]">
              PDF · DOCX · EXCEL
            </Badge>
          </div>

          <h1 className="font-[family-name:var(--font-jakarta)] text-4xl font-extrabold tracking-tight text-[var(--foreground)] sm:text-5xl lg:text-[3.25rem] lg:leading-[1.12]">
            Answers From Your{" "}
            <span className="bg-gradient-to-r from-[#3b76c4] via-[#6b8ee6] to-[#d97757] dark:from-[#8db9f0] dark:via-[#e9e8f8] dark:to-[#f5b69e] bg-clip-text text-transparent">
              Private Documents
            </span>
            , Backed by Citations.
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-[var(--muted-foreground)] sm:text-lg">
            Nexora AI lets teams upload PDFs, Word documents, and Excel workbooks, enforce
            document-level permissions, and query internal knowledge with verifiable page
            citations — zero hallucinations.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href={isAuthenticated ? "/dashboard" : "/signup"}
              className={buttonVariants({ variant: "primary", size: "lg" })}
            >
              {isAuthenticated ? "Open Workspace" : "Get Started Free"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#how-it-works"
              className={buttonVariants({ variant: "secondary", size: "lg" })}
            >
              <Play className="h-3.5 w-3.5" />
              How RAG Works
            </a>
          </div>

          <ul className="grid gap-2.5 pt-2 text-xs font-medium text-[var(--muted-foreground)] sm:grid-cols-2 sm:text-sm">
            {[
              "Permission-filtered pgvector search",
              "Page & Excel sheet source citations",
              "Strict out-of-context refusal",
              "Multi-user & Admin RBAC isolation",
            ].map((point) => (
              <li key={point} className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--primary-deep)]" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Right Interactive RAG Preview Card */}
        <div className="lg:col-span-6">
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--card)]/95 p-4 shadow-xl backdrop-blur-md sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3.5">
              <div className="flex items-center gap-2">
                <Lock className="h-3.5 w-3.5 text-[var(--primary-deep)]" />
                <span className="font-mono text-xs font-semibold text-[var(--foreground)]">
                  Interactive RAG Preview
                </span>
              </div>
              <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[var(--muted-foreground)]">
                Simulated Sample Data
              </span>
            </div>

            {/* Scenario Selector Tabs */}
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
                    onClick={() => setActiveId(item.id)}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-all cursor-pointer",
                      selected
                        ? "border-[var(--primary)] bg-[var(--primary)]/30 text-[var(--foreground)] shadow-2xs"
                        : "border-[var(--border)] bg-[var(--surface)]/45 text-[var(--muted-foreground)] hover:bg-[var(--surface)]"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div key={scenario.id} className="mt-4 space-y-3.5 transition-all">
                {/* User Question */}
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/70 p-3.5">
                  <p className="font-mono text-[10px] font-semibold text-[var(--muted-foreground)] uppercase">
                    User Question
                  </p>
                  <p className="mt-1 text-sm font-medium text-[var(--foreground)]">
                    &ldquo;{scenario.question}&rdquo;
                  </p>
                </div>

                {/* Retrieved Chunk */}
                <div className="rounded-2xl border border-dashed border-[var(--primary)]/60 bg-[var(--primary)]/10 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold text-[var(--primary-deep)] uppercase">
                      Retrieved Vector Context
                    </span>
                    <span className="font-mono text-[10px] text-[var(--muted-foreground)]">
                      {scenario.chunkMeta}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted-foreground)]">
                    &ldquo;{scenario.chunkExcerpt}&rdquo;
                  </p>
                </div>

                {/* Grounded AI Answer + Citation */}
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--foreground)]">
                      <Sparkles className="h-3.5 w-3.5 text-[var(--primary-deep)]" />
                      Nexora AI Response
                    </span>
                    <Badge variant="warm" className="font-mono text-[10px]">
                      {scenario.fileType} Grounded
                    </Badge>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--foreground)]">
                    {scenario.answer}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-2.5">
                    <span className="text-[11px] font-medium text-[var(--muted-foreground)]">
                      Source Citation:
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface)] px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--foreground)]">
                      <FileText className="h-3 w-3 text-[var(--primary-deep)]" />
                      {scenario.citation}
                    </span>
                  </div>
                </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
