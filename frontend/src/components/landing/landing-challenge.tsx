"use client";

import { useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Layers,
  Lock,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

import {
  ScrollLuminanceHeading,
  StudioCard,
  StudioEyebrow,
} from "@/components/landing/studio-primitives";
import { Badge } from "@/components/ui/badge";
import { LiquidTabs, type LiquidTabOption } from "@/components/ui/liquid-tabs";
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
    chunkMeta: "Hybrid RRF: 0.94 · Page 1 · Finance Team",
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
    chunkMeta: "Hybrid RRF: 0.91 · Page 1 · All Staff",
    chunkExcerpt:
      "Any suspected unauthorized data access or credential exposure must be reported to security@nexora.ai within 15 minutes. Security Engineering enforces a 60-minute P1 SLA.",
    answer:
      "Suspected credential exposure must be reported to security@nexora.ai within 15 minutes, with a maximum 60-minute containment SLA for P1 incidents.",
    citationLabel: "S1",
    citation: "Nexora_Employee_Security_Handbook.docx · p.1",
  },
  {
    id: "sales",
    label: "Sales XLSX",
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
    problem: "Unified Multi-Format Ingestion",
    solution:
      "Extract pages from PDFs, sections from DOCX policies, and multi-tab Excel sheets into clean semantic chunks.",
  },
  {
    icon: ShieldAlert,
    problem: "Verifiable Citations, Zero Guessing",
    solution:
      "Every answer includes inline [S1] source links and declines out-of-context prompts instead of hallucinating.",
  },
  {
    icon: Lock,
    problem: "Document-Level Access Control",
    solution:
      "Vector retrieval filters strictly within owner and shared permission grants so private files stay isolated.",
  },
];

const SCENARIO_TABS: LiquidTabOption<string>[] = DEMO_SCENARIOS.map((item) => ({
  id: item.id,
  label: item.label,
  icon: item.fileType === "XLSX" ? FileSpreadsheet : FileText,
}));

/**
 * Interactive RAG Workbench section featuring Dialedweb-inspired frosted studio cards,
 * LiquidTabs switching, clickable [S1] source pills, and live excerpt highlight.
 */
export function LandingChallenge() {
  const [activeId, setActiveId] = useState<string>(DEMO_SCENARIOS[0].id);
  const [inspectHighlight, setInspectHighlight] = useState<boolean>(true);
  const scenario =
    DEMO_SCENARIOS.find((item) => item.id === activeId) ?? DEMO_SCENARIOS[0];

  return (
    <MotionConfig reducedMotion="user">
      <section id="challenge" className="relative py-16 sm:py-24">
        <div
          id="live-preview"
          className="mx-auto max-w-6xl scroll-mt-24 px-4 sm:px-6 lg:px-8"
        >
          {/* Centered Section Header */}
          <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
            <StudioEyebrow icon={Sparkles} label="Interactive Workbench" />
            <ScrollLuminanceHeading className="mt-4">
              Built for Cited Accuracy
            </ScrollLuminanceHeading>
            <p className="mt-3.5 font-[family-name:var(--font-ubuntu)] text-base leading-relaxed text-[var(--muted-foreground)] dark:text-white/65">
              Switch document formats below to inspect how Nexora retrieves chunks,
              verifies evidence, and cites exact pages or sheets.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            {/* Left: Studio Value Pillars */}
            <div className="min-w-0 space-y-4 lg:col-span-5">
              {CHALLENGES.map((item) => {
                const Icon = item.icon;
                return (
                  <StudioCard key={item.problem} className="p-5">
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)]/70 bg-[var(--surface)]/75 text-[#2563eb] dark:border-white/10 dark:bg-white/[0.04] dark:text-[#8db9f0]">
                        <Icon className="h-4.5 w-4.5" />
                      </div>
                      <div>
                        <h3 className="font-[family-name:var(--font-outfit)] text-[15px] font-bold text-[var(--foreground)] dark:text-white">
                          {item.problem}
                        </h3>
                        <p className="mt-1 font-[family-name:var(--font-ubuntu)] text-sm leading-relaxed text-[var(--muted-foreground)] dark:text-white/65">
                          {item.solution}
                        </p>
                      </div>
                    </div>
                  </StudioCard>
                );
              })}
            </div>

            {/* Right: Liquid-Tabbed Interactive Citation Showcase */}
            <div className="min-w-0 lg:col-span-7">
              <StudioCard className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)]/70 pb-4 dark:border-white/10">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#8db9f0]/20 text-[#2563eb] dark:text-[#8db9f0]">
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-[family-name:var(--font-outfit)] text-sm font-semibold text-[var(--foreground)] dark:text-white">
                      Interactive RAG Workbench
                    </span>
                  </div>
                  <Badge
                    variant="surface"
                    className="font-[family-name:var(--font-bitcount)] text-[10.5px]"
                  >
                    Live Citation Preview
                  </Badge>
                </div>

                {/* Liquid Glass Scenario Switcher */}
                <div className="mt-4">
                  <LiquidTabs
                    tabs={SCENARIO_TABS}
                    activeId={activeId}
                    onChange={(nextId) => {
                      setActiveId(nextId);
                      setInspectHighlight(true);
                    }}
                    layoutId="nexora-landing-demo-tab"
                    ariaLabel="Document preview formats"
                  />
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={scenario.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="mt-4 space-y-3.5"
                  >
                    {/* User Query Pill */}
                    <div className="rounded-2xl border border-[var(--border)]/75 bg-[var(--surface)]/45 px-4 py-3 dark:border-white/10 dark:bg-white/[0.03]">
                      <p className="font-[family-name:var(--font-bitcount)] text-[10.5px] font-medium text-[var(--muted-foreground)] uppercase">
                        User Question
                      </p>
                      <p className="mt-1 font-[family-name:var(--font-outfit)] text-sm font-medium text-[var(--foreground)] dark:text-white">
                        &ldquo;{scenario.question}&rdquo;
                      </p>
                    </div>

                    {/* Grounded Response Card */}
                    <div className="rounded-2xl border border-[var(--border)]/80 bg-[var(--background)]/65 p-4 dark:border-white/10 dark:bg-white/[0.02]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-[family-name:var(--font-outfit)] text-xs font-semibold text-[var(--foreground)] dark:text-white">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                          Document Grounded
                        </span>
                        <Badge
                          variant="warm"
                          className="font-[family-name:var(--font-bitcount)] text-[10.5px]"
                        >
                          {scenario.fileType} Verified
                        </Badge>
                      </div>

                      <p className="mt-2.5 font-[family-name:var(--font-ubuntu)] text-sm leading-relaxed text-[var(--foreground)] dark:text-white/90">
                        {scenario.answer}{" "}
                        <button
                          type="button"
                          onClick={() => setInspectHighlight((prev) => !prev)}
                          title="Highlight source excerpt"
                          className="inline-flex -translate-y-[1px] items-center rounded-md border border-[var(--primary)]/50 bg-[var(--primary)]/15 px-1.5 py-[1px] font-[family-name:var(--font-bitcount)] text-[11px] font-medium text-[var(--primary-deep)] transition-colors hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)] cursor-pointer"
                        >
                          {scenario.citationLabel}
                        </button>
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)]/65 pt-2.5 dark:border-white/10">
                        <span className="shrink-0 text-[11px] font-medium text-[var(--muted-foreground)]">
                          Source:
                        </span>
                        <button
                          type="button"
                          onClick={() => setInspectHighlight(true)}
                          className="inline-flex max-w-full items-center gap-1.5 rounded-xl border border-[var(--primary)]/60 bg-[var(--primary)]/18 px-2.5 py-1 text-left font-[family-name:var(--font-ubuntu)] text-[11.5px] font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--primary)]/28 cursor-pointer"
                        >
                          {scenario.fileType === "XLSX" ? (
                            <FileSpreadsheet className="h-3 w-3 shrink-0 text-[var(--primary-deep)]" />
                          ) : (
                            <FileText className="h-3 w-3 shrink-0 text-[var(--primary-deep)]" />
                          )}
                          <span className="truncate">
                            [{scenario.citationLabel}] {scenario.citation}
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* Source Inspector Excerpt */}
                    <div
                      className={cn(
                        "rounded-2xl border p-4 transition-all",
                        inspectHighlight
                          ? "border-[var(--primary)]/70 bg-[var(--primary)]/10 shadow-2xs"
                          : "border-dashed border-[var(--border)] bg-[var(--surface)]/30 dark:border-white/12 dark:bg-white/[0.02]"
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-[family-name:var(--font-bitcount)] text-[10.5px] font-medium text-[var(--primary-deep)] uppercase">
                          Source Excerpt
                        </span>
                        <span className="font-[family-name:var(--font-bitcount)] text-[10.5px] text-[var(--muted-foreground)]">
                          {scenario.chunkMeta}
                        </span>
                      </div>
                      <p className="mt-1.5 font-[family-name:var(--font-ubuntu)] text-xs italic leading-relaxed text-[var(--muted-foreground)] dark:text-white/70">
                        &ldquo;{scenario.chunkExcerpt}&rdquo;
                      </p>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </StudioCard>
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}
