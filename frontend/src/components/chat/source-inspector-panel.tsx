"use client";

import { BookOpenCheck, FileSpreadsheet, FileText } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { CitationItem } from "@/types/chat";

interface SourceInspectorPanelProps {
  citations: CitationItem[];
  selectedLabel: string | null;
  onSelectCitation: (label: string) => void;
}

/**
 * Displays verified source excerpts, page/sheet numbers, and similarity scores
 * for the active AI Chat answer.
 */
export function SourceInspectorPanel({
  citations,
  selectedLabel,
  onSelectCitation,
}: SourceInspectorPanelProps) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3.5">
        <div className="flex items-center gap-2">
          <BookOpenCheck className="h-4 w-4 text-[var(--primary-deep)]" />
          <h3 className="font-[family-name:var(--font-jakarta)] text-sm font-semibold text-[var(--foreground)]">
            Source Inspector
          </h3>
        </div>
        <Badge variant="surface" className="font-mono text-[10px]">
          {citations.length} Source(s)
        </Badge>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {citations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)]/35 p-5 text-center">
            <p className="text-xs font-semibold text-[var(--foreground)]">
              No Sources Selected
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted-foreground)]">
              Jab AI kisi document se answer degi, tab kisi bhi citation pill (e.g.,{" "}
              <code className="font-mono">[S1]</code>) par click karke yahan exact page
              excerpt dekhein.
            </p>
          </div>
        ) : (
          citations.map((item) => {
            const active = selectedLabel === item.citation_label;
            const Icon = item.file_type === "xlsx" ? FileSpreadsheet : FileText;
            const scorePct = Math.round(item.similarity_score * 100);

            return (
              <button
                key={`${item.citation_label}-${item.chunk_index}-${item.document_id}`}
                type="button"
                onClick={() => onSelectCitation(item.citation_label)}
                className={cn(
                  "w-full rounded-2xl border p-3.5 text-left transition-all cursor-pointer",
                  active
                    ? "border-[var(--primary)] bg-[var(--primary)]/15 shadow-xs"
                    : "border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]/60"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Badge variant="primary" className="font-mono text-[10px]">
                      [{item.citation_label}]
                    </Badge>
                    <Badge variant="warm" className="font-mono text-[10px]">
                      {item.sheet_name
                        ? `Sheet: ${item.sheet_name}`
                        : `Page ${item.page_number}`}
                    </Badge>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[var(--primary-deep)]">
                    {scorePct}% match
                  </span>
                </div>

                <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--foreground)]">
                  <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--primary-deep)]" />
                  <span className="truncate">{item.filename}</span>
                </div>

                {/* Similarity Visual Bar */}
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                  <div
                    className="h-full rounded-full bg-[var(--primary)]"
                    style={{ width: `${Math.max(8, scorePct)}%` }}
                  />
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-[var(--muted-foreground)]">
                  &ldquo;{item.excerpt}&rdquo;
                </p>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
