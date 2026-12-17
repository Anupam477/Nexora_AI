"use client";

import { useRef, useState } from "react";
import {
  FileSpreadsheet,
  FileText,
  FileUp,
  UploadCloud,
  X,
} from "lucide-react";

import { AlertBanner } from "@/components/ui/alert-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FormField, Input } from "@/components/ui/input";
import { uploadDocument } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";
import { formatBytes } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { DocumentItem } from "@/types/document";

const MAX_BYTES = 20 * 1024 * 1024;
const ALLOWED_EXTS = [".pdf", ".docx", ".xlsx"];

interface DocumentUploadZoneProps {
  onUploaded: (doc: DocumentItem) => void;
}

/**
 * Interactive drag-and-drop upload card with client-side extension/size validation.
 */
export function DocumentUploadZone({ onUploaded }: DocumentUploadZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [customTitle, setCustomTitle] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const validateAndSelectFile = (file: File | null) => {
    setError(null);
    setSuccessMsg(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const lower = file.name.toLowerCase();
    const validExt = ALLOWED_EXTS.some((ext) => lower.endsWith(ext));
    if (!validExt) {
      setError("Unsupported file type. Only .pdf, .docx, and .xlsx files are allowed.");
      setSelectedFile(null);
      return;
    }

    if (file.size === 0) {
      setError("The selected file is empty (0 bytes).");
      setSelectedFile(null);
      return;
    }

    if (file.size > MAX_BYTES) {
      setError("File size exceeds the 20 MB limit.");
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0] ?? null;
    validateAndSelectFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const created = await uploadDocument(selectedFile, customTitle);
      setSuccessMsg(
        `${created.filename} uploaded! Background text extraction is running.`
      );
      setSelectedFile(null);
      setCustomTitle("");
      if (inputRef.current) inputRef.current.value = "";
      onUploaded(created);
    } catch (err) {
      setError(
        getErrorMessage(err, "Upload failed. Verify backend server is running.")
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card tinted withGrid>
      <CardContent className="space-y-4 pt-6">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={cn(
            "flex flex-col items-center justify-center rounded-3xl border-2 border-dashed p-6 text-center transition-all sm:p-8",
            dragging
              ? "border-[var(--primary)] bg-[var(--primary)]/15 scale-[1.005]"
              : "border-[var(--border)] bg-white/75 hover:border-[var(--primary)]/70 dark:border-white/[0.14] dark:bg-white/[0.025] dark:hover:border-white/30"
          )}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#8db9f0]/20 text-[#2563eb] dark:bg-[#8db9f0]/15 dark:text-[#8db9f0]">
            <UploadCloud className="h-6 w-6" />
          </div>

          <h2 className="mt-3 font-[family-name:var(--font-crimson)] text-xl font-bold text-[var(--foreground)] sm:text-2xl dark:text-white">
            Drag &amp; drop your <span className="italic text-[#2563eb] dark:text-[#8db9f0]">document</span> here
          </h2>
          <p className="mt-1 font-[family-name:var(--font-ubuntu)] text-xs text-[var(--muted-foreground)] sm:text-sm">
            Supports PDF, Word (.docx), and Excel (.xlsx) up to 20 MB
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Badge variant="surface" className="font-[family-name:var(--font-space)] font-semibold tabular-nums text-[10px]">
              <FileText className="h-3 w-3 text-[#2563eb] dark:text-[#8db9f0]" />
              .PDF
            </Badge>
            <Badge variant="surface" className="font-[family-name:var(--font-space)] font-semibold tabular-nums text-[10px]">
              <FileText className="h-3 w-3 text-[#2563eb] dark:text-[#8db9f0]" />
              .DOCX
            </Badge>
            <Badge variant="warm" className="font-[family-name:var(--font-space)] font-semibold tabular-nums text-[10px]">
              <FileSpreadsheet className="h-3 w-3" />
              .XLSX
            </Badge>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,.xlsx"
            className="hidden"
            aria-label="Choose document file"
            onChange={(e) => validateAndSelectFile(e.target.files?.[0] ?? null)}
          />

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => inputRef.current?.click()}
            className="mt-4"
          >
            <FileUp className="h-4 w-4" />
            Browse Computer
          </Button>
        </div>

        {selectedFile ? (
          <div className="space-y-3 rounded-2xl border border-[var(--primary)]/60 bg-white/90 p-4 dark:border-[#8db9f0]/35 dark:bg-white/[0.04]">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-[family-name:var(--font-outfit)] text-sm font-semibold text-[var(--foreground)] dark:text-white">
                  {selectedFile.name}
                </p>
                <p className="font-[family-name:var(--font-space)] font-semibold tabular-nums text-[11px] text-[var(--muted-foreground)]">
                  {formatBytes(selectedFile.size)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Remove selected file"
                onClick={() => {
                  setSelectedFile(null);
                  if (inputRef.current) inputRef.current.value = "";
                }}
                className="rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--surface)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <FormField id="doc-title" label="Document Title (Optional)">
                  <Input
                    id="doc-title"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="e.g., Q4 Revenue Report"
                  />
                </FormField>
              </div>
              <Button
                type="button"
                variant="primary"
                size="md"
                isLoading={uploading}
                onClick={() => void handleUpload()}
              >
                <UploadCloud className="h-4 w-4" />
                {uploading ? "Uploading..." : "Upload & Extract"}
              </Button>
            </div>
          </div>
        ) : null}

        {error ? <AlertBanner message={error} /> : null}

        {successMsg ? (
          <AlertBanner variant="success" message={successMsg} />
        ) : null}
      </CardContent>
    </Card>
  );
}
