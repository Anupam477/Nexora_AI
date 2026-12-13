import { FileSpreadsheet, FileText } from "lucide-react";

import type { BadgeProps } from "@/components/ui/badge";

/** Map document extraction lifecycle status to its Badge visual variant. */
export function getStatusBadgeVariant(
  status: string
): NonNullable<BadgeProps["variant"]> {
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

/** Return spreadsheet icon for Excel files or text icon for PDF/DOCX documents. */
export function getDocumentFileIcon(fileType: string) {
  return fileType.toLowerCase() === "xlsx" ? FileSpreadsheet : FileText;
}
