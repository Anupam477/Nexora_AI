"use client";

import { useEffect, useState } from "react";
import { FileText } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ErrorState, LoadingState } from "@/components/ui/state-views";
import { ApiError, fetchDocumentDetail } from "@/lib/api";
import type { DocumentDetail } from "@/types/document";

interface DocumentPreviewDialogProps {
  documentId: string | null;
  onClose: () => void;
}

/** Modal displaying extracted page-by-page or sheet-by-sheet text for a document */
export function DocumentPreviewDialog({
  documentId,
  onClose,
}: DocumentPreviewDialogProps) {
  const [detail, setDetail] = useState<DocumentDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!documentId) return;
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchDocumentDetail(documentId as string);
        if (active) setDetail(res);
      } catch (err) {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Extracted content load nahi ho paaya."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [documentId]);

  return (
    <Dialog
      open={Boolean(documentId)}
      onClose={onClose}
      title={detail?.title ?? "Document Text Preview"}
      description={
        detail
          ? `${detail.filename} · ${detail.total_pages} extracted unit(s)`
          : "Extracted content ready for RAG indexing"
      }
      className="max-w-2xl"
    >
      {loading ? (
        <LoadingState label="Loading extracted text..." rows={3} />
      ) : error ? (
        <ErrorState message={error} />
      ) : detail ? (
        <div className="space-y-4">
          {detail.error_message ? (
            <ErrorState title="Extraction Failed" message={detail.error_message} />
          ) : detail.pages.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--muted-foreground)]">
              Text extraction abhi complete nahi hui hai (`status: {detail.status}`).
            </p>
          ) : (
            <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
              {detail.pages.map((page) => (
                <div
                  key={page.page_number}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/45 p-4"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="primary" className="font-mono text-[10px]">
                      <FileText className="h-3 w-3" />
                      {page.sheet_name
                        ? `Sheet: ${page.sheet_name}`
                        : `Page ${page.page_number}`}
                    </Badge>
                    <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
                      {page.char_count} chars
                    </span>
                  </div>
                  <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-[var(--foreground)]">
                    {page.content}
                  </pre>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}
