"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Eye,
  FolderOpen,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  Trash2,
} from "lucide-react";

import { DocumentPreviewDialog } from "@/components/documents/document-preview-dialog";
import { DocumentShareDialog } from "@/components/documents/document-share-dialog";
import { DocumentUploadZone } from "@/components/documents/document-upload-zone";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/ui/state-views";
import { useAsyncData } from "@/hooks/use-async-data";
import {
  deleteDocument,
  fetchDocuments,
  indexDocumentVectors,
  reprocessDocument,
} from "@/lib/api";
import { getDocumentFileIcon, getStatusBadgeVariant } from "@/lib/document-ui";
import { getErrorMessage } from "@/lib/errors";
import { formatBytes, formatRelativeTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { DocumentItem } from "@/types/document";

/**
 * Full Document Management Workspace:
 * Upload, Search/Filter, Auto-polling Status, Text Preview, Sharing & Delete.
 */
export function DocumentsView() {
  const [search, setSearch] = useState("");
  const [scope, setScope] = useState<"all" | "owned" | "shared">("all");
  const [fileType, setFileType] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [previewDocId, setPreviewDocId] = useState<string | null>(null);
  const [shareDoc, setShareDoc] = useState<DocumentItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [indexingDocId, setIndexingDocId] = useState<string | null>(null);

  const fetcher = useCallback(
    () =>
      fetchDocuments({
        search,
        scope,
        fileType,
        status: statusFilter,
      }),
    [search, scope, fileType, statusFilter]
  );

  const { data, setData, loading, error, setError, reload } =
    useAsyncData<DocumentItem[]>(fetcher, {
      fallbackError:
        "Failed to load documents. Verify backend server is running.",
    });
  const documents = data ?? [];

  // Auto-poll while any document is extracting or queued for background RAG indexing
  const hasActiveProcessing = documents.some(
    (doc) =>
      doc.status === "pending" ||
      doc.status === "processing" ||
      doc.rag_status === "queued" ||
      doc.rag_status === "indexing"
  );

  useEffect(() => {
    if (!hasActiveProcessing) return;
    const timer = setInterval(() => {
      void reload();
    }, 2500);
    return () => clearInterval(timer);
  }, [hasActiveProcessing, reload]);

  const handleReprocess = async (docId: string) => {
    try {
      await reprocessDocument(docId);
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to start reprocessing."));
    }
  };

  const handleIndexVectors = async (docId: string) => {
    setIndexingDocId(docId);
    setError(null);
    try {
      const res = await indexDocumentVectors(docId);
      if (res.rag_error) {
        setError(res.rag_error);
      }
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to start vector indexing."));
    } finally {
      setIndexingDocId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDocument(deleteTarget.id);
      setData((prev) =>
        (prev ?? []).filter((item) => item.id !== deleteTarget.id)
      );
      setDeleteTarget(null);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete document."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <DocumentUploadZone
        onUploaded={() => {
          void reload();
        }}
      />

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Document Library ({documents.length})</CardTitle>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                Uploaded and shared files — click Preview to inspect extracted text.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void reload()}
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", hasActiveProcessing && "animate-spin")}
              />
              Refresh
            </Button>
          </div>

          {/* Search & Filters */}
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by title or filename..."
                className="pl-9"
                aria-label="Search documents"
              />
            </div>

            <div className="flex gap-1.5 md:col-span-3">
              {(["all", "owned", "shared"] as const).map((tab) => (
                <Button
                  key={tab}
                  type="button"
                  size="sm"
                  variant={scope === tab ? "primary" : "outline"}
                  onClick={() => setScope(tab)}
                  className="flex-1 capitalize"
                >
                  {tab}
                </Button>
              ))}
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Filter by file type"
                value={fileType}
                onChange={(e) => setFileType(e.target.value)}
                className="h-10 w-full rounded-full border border-[var(--border)] bg-white/85 px-3.5 font-[family-name:var(--font-outfit)] text-xs font-medium text-[var(--foreground)] dark:border-white/[0.12] dark:bg-white/[0.04] dark:text-white"
              >
                <option value="all" className="dark:bg-[#0b0e16]">All Types</option>
                <option value="pdf" className="dark:bg-[#0b0e16]">PDF</option>
                <option value="docx" className="dark:bg-[#0b0e16]">DOCX</option>
                <option value="xlsx" className="dark:bg-[#0b0e16]">Excel (.xlsx)</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Filter by processing status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10 w-full rounded-full border border-[var(--border)] bg-white/85 px-3.5 font-[family-name:var(--font-outfit)] text-xs font-medium text-[var(--foreground)] dark:border-white/[0.12] dark:bg-white/[0.04] dark:text-white"
              >
                <option value="all" className="dark:bg-[#0b0e16]">All Status</option>
                <option value="ready" className="dark:bg-[#0b0e16]">Ready</option>
                <option value="processing" className="dark:bg-[#0b0e16]">Processing</option>
                <option value="pending" className="dark:bg-[#0b0e16]">Pending</option>
                <option value="failed" className="dark:bg-[#0b0e16]">Failed</option>
              </select>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <LoadingState rows={3} />
          ) : error ? (
            <ErrorState message={error} onRetry={() => void reload()} />
          ) : documents.length === 0 ? (
            <EmptyState
              icon={FolderOpen}
              title="No Documents Found"
              description="Upload your first PDF, DOCX, or Excel document using the drag-and-drop box above."
            />
          ) : (
            <div className="space-y-3">
              {documents.map((doc) => {
                const Icon = getDocumentFileIcon(doc.file_type);
                const canEdit = doc.is_owner || doc.access_level === "editor";

                return (
                  <div
                    key={doc.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border)]/85 bg-white/75 p-4 transition-all hover:border-[var(--primary)]/75 dark:border-white/[0.08] dark:bg-white/[0.025] dark:hover:border-white/25 dark:hover:bg-white/[0.045] sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-start gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#8db9f0]/20 text-[#2563eb] dark:bg-[#8db9f0]/15 dark:text-[#8db9f0]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate font-[family-name:var(--font-outfit)] text-[15px] font-bold text-[var(--foreground)] dark:text-white">
                            {doc.title}
                          </h3>
                          <Badge
                            variant={getStatusBadgeVariant(doc.status)}
                            className="capitalize text-[10px]"
                          >
                            {doc.status}
                          </Badge>
                          <Badge variant="outline" className="text-[10px]">
                            {doc.is_owner ? "Owner" : `Shared (${doc.access_level})`}
                          </Badge>
                          <Badge
                            variant={
                              doc.rag_status === "indexed"
                                ? "primary"
                                : doc.rag_status === "needs_key" ||
                                    doc.rag_status === "queued" ||
                                    doc.rag_status === "indexing"
                                  ? "warm"
                                  : doc.rag_status === "failed"
                                    ? "danger"
                                    : "surface"
                            }
                            className="font-[family-name:var(--font-space)] font-medium tabular-nums text-[10px]"
                          >
                            {doc.rag_status === "indexed"
                              ? `Vectors: ${doc.indexed_chunks}`
                              : doc.rag_status === "queued" ||
                                  doc.rag_status === "indexing"
                                ? "Indexing..."
                                : doc.rag_status === "needs_key"
                                  ? "Needs API Key"
                                  : doc.rag_status === "failed"
                                    ? "Vector Failed"
                                    : "Not Indexed"}
                          </Badge>
                        </div>

                        <p className="truncate font-[family-name:var(--font-space)] font-medium tabular-nums text-[10.5px] text-[var(--muted-foreground)]">
                          {doc.filename} · {formatBytes(doc.file_size)} ·{" "}
                          {doc.total_pages}{" "}
                          {doc.file_type === "xlsx" ? "sheet(s)" : "page(s)"} ·{" "}
                          {formatRelativeTime(doc.created_at)}
                        </p>

                        {doc.error_message ? (
                          <p className="text-xs font-medium text-[var(--danger-fg)]">
                            Error: {doc.error_message}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setPreviewDocId(doc.id)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Preview
                      </Button>

                      {doc.is_owner ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setShareDoc(doc)}
                        >
                          <Share2 className="h-3.5 w-3.5" />
                          Share
                        </Button>
                      ) : null}

                      {canEdit && doc.status === "ready" ? (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          isLoading={
                            indexingDocId === doc.id ||
                            doc.rag_status === "queued" ||
                            doc.rag_status === "indexing"
                          }
                          onClick={() => void handleIndexVectors(doc.id)}
                          title="Generate Gemini embeddings in pgvector"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {doc.rag_status === "queued" ||
                          doc.rag_status === "indexing"
                            ? "Indexing..."
                            : doc.rag_status === "indexed"
                              ? "Re-index"
                              : "Index Vectors"}
                        </Button>
                      ) : null}

                      {canEdit ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void handleReprocess(doc.id)}
                          title="Re-run text extraction"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Re-extract
                        </Button>
                      ) : null}

                      {doc.is_owner ? (
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => setDeleteTarget(doc)}
                          aria-label={`Delete ${doc.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <DocumentPreviewDialog
        documentId={previewDocId}
        onClose={() => setPreviewDocId(null)}
      />

      <DocumentShareDialog
        document={shareDoc}
        onClose={() => setShareDoc(null)}
      />

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Document?"
        description={
          deleteTarget
            ? `"${deleteTarget.filename}" will be permanently deleted along with extracted pages and shared permissions.`
            : undefined
        }
      >
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setDeleteTarget(null)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            isLoading={deleting}
            onClick={() => void handleConfirmDelete()}
          >
            {deleting ? "Deleting..." : "Delete Permanently"}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
