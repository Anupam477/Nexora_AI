"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Eye,
  FileSpreadsheet,
  FileText,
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
import { VectorSearchCard } from "@/components/documents/vector-search-card";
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
import {
  ApiError,
  deleteDocument,
  fetchDocuments,
  indexDocumentVectors,
  reprocessDocument,
} from "@/lib/api";
import { formatBytes, formatRelativeTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { DocumentItem } from "@/types/document";

function getStatusVariant(
  status: string
): "success" | "primary" | "warm" | "danger" | "surface" {
  switch (status) {
    case "ready":
      return "success";
    case "processing":
      return "primary";
    case "pending":
      return "warm";
    case "failed":
      return "danger";
    default:
      return "surface";
  }
}

/**
 * Full Document Management Workspace:
 * Upload, Search/Filter, Auto-polling Status, Text Preview, Sharing & Delete.
 */
export function DocumentsView() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [scope, setScope] = useState<"all" | "owned" | "shared">("all");
  const [fileType, setFileType] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [previewDocId, setPreviewDocId] = useState<string | null>(null);
  const [shareDoc, setShareDoc] = useState<DocumentItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [indexingDocId, setIndexingDocId] = useState<string | null>(null);

  const loadDocuments = useCallback(async () => {
    try {
      const list = await fetchDocuments({
        search,
        scope,
        fileType,
        status: statusFilter,
      });
      setDocuments(list);
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Documents load nahi ho paaye. Backend server check karein."
      );
    } finally {
      setLoading(false);
    }
  }, [search, scope, fileType, statusFilter]);

  useEffect(() => {
    let active = true;

    async function runFetch() {
      try {
        const list = await fetchDocuments({
          search,
          scope,
          fileType,
          status: statusFilter,
        });
        if (active) {
          setDocuments(list);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Documents load nahi ho paaye. Backend server check karein."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void runFetch();
    return () => {
      active = false;
    };
  }, [search, scope, fileType, statusFilter]);

  // Auto-poll jab tak koi document pending ya processing state mein ho
  const hasActiveProcessing = documents.some(
    (doc) => doc.status === "pending" || doc.status === "processing"
  );

  useEffect(() => {
    if (!hasActiveProcessing) return;
    const timer = setInterval(() => {
      void loadDocuments();
    }, 2500);
    return () => clearInterval(timer);
  }, [hasActiveProcessing, loadDocuments]);

  const handleReprocess = async (docId: string) => {
    try {
      await reprocessDocument(docId);
      await loadDocuments();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Reprocess start nahi ho paaya."
      );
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
      await loadDocuments();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Vector indexing start nahi ho paayi."
      );
    } finally {
      setIndexingDocId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDocument(deleteTarget.id);
      setDocuments((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Document delete nahi ho paaya."
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <DocumentUploadZone
        onUploaded={() => {
          void loadDocuments();
        }}
      />

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Document Library ({documents.length})</CardTitle>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                Uploaded aur shared files — click Preview to inspect extracted text.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadDocuments()}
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
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-xs font-medium text-[var(--foreground)]"
              >
                <option value="all">All Types</option>
                <option value="pdf">PDF</option>
                <option value="docx">DOCX</option>
                <option value="xlsx">Excel (.xlsx)</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Filter by processing status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-xs font-medium text-[var(--foreground)]"
              >
                <option value="all">All Status</option>
                <option value="ready">Ready</option>
                <option value="processing">Processing</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
              </select>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <LoadingState rows={3} />
          ) : error ? (
            <ErrorState message={error} onRetry={() => void loadDocuments()} />
          ) : documents.length === 0 ? (
            <EmptyState
              icon={FolderOpen}
              title="No Documents Found"
              description="Upar drag-and-drop box se apna pehla PDF, DOCX, ya Excel document upload karein."
            />
          ) : (
            <div className="space-y-3">
              {documents.map((doc) => {
                const Icon =
                  doc.file_type === "xlsx" ? FileSpreadsheet : FileText;
                const canEdit = doc.is_owner || doc.access_level === "editor";

                return (
                  <div
                    key={doc.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--background)]/65 p-4 transition-colors hover:border-[var(--primary)]/70 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-start gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--surface)] text-[var(--primary-deep)]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate font-[family-name:var(--font-jakarta)] text-sm font-semibold text-[var(--foreground)]">
                            {doc.title}
                          </h3>
                          <Badge
                            variant={getStatusVariant(doc.status)}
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
                                : doc.rag_status === "needs_key"
                                  ? "warm"
                                  : doc.rag_status === "failed"
                                    ? "danger"
                                    : "surface"
                            }
                            className="font-mono text-[10px]"
                          >
                            {doc.rag_status === "indexed"
                              ? `Vectors: ${doc.indexed_chunks}`
                              : doc.rag_status === "needs_key"
                                ? "Needs API Key"
                                : doc.rag_status === "failed"
                                  ? "Vector Failed"
                                  : "Not Indexed"}
                          </Badge>
                        </div>

                        <p className="truncate font-mono text-xs text-[var(--muted-foreground)]">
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
                          isLoading={indexingDocId === doc.id}
                          onClick={() => void handleIndexVectors(doc.id)}
                          title="Generate Gemini embeddings in pgvector"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {doc.rag_status === "indexed" ? "Re-index" : "Index Vectors"}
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

      <VectorSearchCard
        indexedCount={documents.filter((doc) => doc.rag_status === "indexed").length}
      />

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
            ? `"${deleteTarget.filename}" permanently delete ho jayega (extracted pages aur shared permissions ke saath).`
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
