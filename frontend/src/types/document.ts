export type DocumentFileType = "pdf" | "docx" | "xlsx";
export type DocumentStatus = "pending" | "processing" | "ready" | "failed";
export type RagIndexStatus = "not_indexed" | "indexed" | "needs_key" | "failed";
export type AccessLevel = "owner" | "editor" | "viewer";

export interface DocumentItem {
  id: string;
  owner_id: string;
  owner_name: string;
  title: string;
  filename: string;
  file_type: DocumentFileType | string;
  file_size: number;
  status: DocumentStatus | string;
  error_message: string | null;
  total_pages: number;
  rag_status: RagIndexStatus | string;
  indexed_chunks: number;
  rag_error: string | null;
  is_owner: boolean;
  access_level: AccessLevel | string;
  created_at: string;
  updated_at: string;
}

export interface DocumentPagePreview {
  page_number: number;
  sheet_name: string | null;
  content: string;
  char_count: number;
}

export interface DocumentDetail extends DocumentItem {
  pages: DocumentPagePreview[];
}

export interface DocumentStatusItem {
  id: string;
  status: DocumentStatus | string;
  total_pages: number;
  error_message: string | null;
  updated_at: string;
}

export interface DocumentPermissionItem {
  id: string;
  document_id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  access_level: "viewer" | "editor";
  created_at: string;
}

export interface IndexDocumentResponse {
  document_id: string;
  rag_status: RagIndexStatus | string;
  indexed_chunks: number;
  rag_error: string | null;
}
