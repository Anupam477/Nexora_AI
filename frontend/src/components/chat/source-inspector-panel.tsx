"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { BookOpenCheck, Check, ChevronDown, ChevronUp, Copy } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { getDocumentFileIcon } from "@/lib/document-ui";
import { cn } from "@/lib/utils";
import type { CitationItem } from "@/types/chat";

interface SourceInspectorPanelProps {
  citations: CitationItem[];
  selectedLabel: string | null;
  onSelectCitation: (label: string) => void;
}

const EXCERPT_PREVIEW_LIMIT = 340;

/**
 * Displays verified source excerpts, animated relevance bars, copy controls,
 * and page/sheet citations for the active AI Chat answer.
 */
export function SourceInspectorPanel({
  citations,
  selectedLabel,
  onSelectCitation,
}: SourceInspectorPanelProps) {
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!selectedLabel || citations.length === 0) return;
    if (selectedLabel === citations[0]?.citation_label && scrollAreaRef.current) {
      scrollAreaRef.current.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const targetEl = itemRefs.current[selectedLabel];
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [selectedLabel, citations]);

  const handleCopyExcerpt = async (key: string, excerpt: string) => {
    try {
      await navigator.clipboard.writeText(excerpt);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)]/75 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--primary)]/15 text-[var(--primary-deep)]">
            <BookOpenCheck className="h-3.5 w-3.5" />
          </span>
          <h3 className="font-[family-name:var(--font-space)] font-semibold tracking-wide text-[11px] font-medium tracking-wider text-[var(--foreground)] uppercase dark:text-white">
            Source Inspector
          </h3>
        </div>
        <Badge variant="surface" className="font-[family-name:var(--font-space)] font-semibold tracking-wide text-[10px]">
          {citations.length} {citations.length === 1 ? "Source" : "Sources"}
        </Badge>
      </div>

      <div ref={scrollAreaRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5">
        {citations.length === 0 ? (
          <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--background)]/40 p-6 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--surface)] text-[var(--primary-deep)]">
              <BookOpenCheck className="h-5 w-5 opacity-80" />
            </div>
            <p className="mt-3 font-[family-name:var(--font-crimson)] text-base font-bold text-[var(--foreground)] dark:text-white">
              No Sources Active
            </p>
            <p className="mt-1 max-w-[220px] font-[family-name:var(--font-ubuntu)] text-[11px] leading-relaxed text-[var(--muted-foreground)]">
              Click any citation badge (like <code className="font-mono">[S1]</code>)
              inside an answer to inspect its verified source passage.
            </p>
          </div>
        ) : (
          citations.map((item, idx) => {
            const cardKey = `${item.citation_label}-${item.chunk_index}-${item.document_id}`;
            const active = selectedLabel === item.citation_label;
            const Icon = getDocumentFileIcon(item.file_type);
            const scorePct = Math.min(
              100,
              Math.max(0, Math.round(item.similarity_score * 100))
            );
            const isLong = item.excerpt.length > EXCERPT_PREVIEW_LIMIT;
            const isExpanded = Boolean(expandedKeys[cardKey]);
            const displayedExcerpt =
              isLong && !isExpanded
                ? `${item.excerpt.slice(0, EXCERPT_PREVIEW_LIMIT).trimEnd()}...`
                : item.excerpt;

            return (
              <motion.div
                key={cardKey}
                ref={(el) => {
                  itemRefs.current[item.citation_label] = el;
                }}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: Math.min(idx * 0.05, 0.2) }}
                className={cn(
                  "rounded-2xl border p-3.5 transition-all",
                  active
                    ? "border-[var(--primary)] bg-[#8db9f0]/12 shadow-xs ring-1 ring-[var(--primary)]/25 dark:border-[#8db9f0]/50 dark:bg-[#8db9f0]/10"
                    : "border-[var(--border)]/80 bg-white/80 hover:border-[var(--primary)]/55 dark:border-white/[0.08] dark:bg-white/[0.025] dark:hover:border-white/25"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectCitation(item.citation_label)}
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
                  >
                    <Badge variant="primary" className="font-[family-name:var(--font-space)] font-semibold tracking-wide text-[10px]">
                      {item.citation_label}
                    </Badge>
                    <Badge variant="warm" className="font-[family-name:var(--font-space)] font-semibold tracking-wide text-[10px]">
                      {item.sheet_name
                        ? `Sheet: ${item.sheet_name}`
                        : `Page ${item.page_number}`}
                    </Badge>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="rounded-md bg-[var(--surface)] px-1.5 py-0.5 font-[family-name:var(--font-space)] font-semibold tracking-wide text-[10px] font-semibold text-[var(--primary-deep)]">
                      {scorePct}%
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyExcerpt(cardKey, item.excerpt)}
                      title="Copy source excerpt"
                      aria-label={`Copy excerpt for ${item.citation_label}`}
                      className="rounded-lg p-1 text-[var(--muted-foreground)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--foreground)] cursor-pointer"
                    >
                      {copiedKey === cardKey ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectCitation(item.citation_label)}
                  className="mt-2.5 flex w-full items-center gap-1.5 text-left text-xs font-semibold text-[var(--foreground)] cursor-pointer"
                  title={item.filename}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--primary-deep)]" />
                  <span className="truncate">{item.filename}</span>
                </button>

                {/* Animated Relevance Meter */}
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(8, scorePct)}%` }}
                    transition={{ duration: 0.45, ease: "easeOut" }}
                    className="h-full rounded-full bg-gradient-to-r from-[var(--primary)] to-[var(--primary-deep)]"
                  />
                </div>

                {/* Clean Excerpt Reader Box */}
                <div className="mt-2.5 rounded-xl border border-[var(--border)]/60 bg-[var(--background)]/65 p-2.5 dark:border-white/[0.07] dark:bg-black/30">
                  <p className="text-[11.5px] leading-relaxed text-[var(--muted-foreground)]">
                    {displayedExcerpt}
                  </p>
                  {isLong ? (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedKeys((prev) => ({
                          ...prev,
                          [cardKey]: !isExpanded,
                        }))
                      }
                      className="mt-1.5 inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[var(--primary-deep)] hover:underline cursor-pointer"
                    >
                      {isExpanded ? (
                        <>
                          Show less <ChevronUp className="h-3 w-3" />
                        </>
                      ) : (
                        <>
                          Read full excerpt <ChevronDown className="h-3 w-3" />
                        </>
                      )}
                    </button>
                  ) : null}
                </div>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
}
