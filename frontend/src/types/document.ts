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

export type SearchMode = "hybrid" | "vector" | "keyword";

export interface RetrievedChunkMatch {
  chunk_id: string;
  document_id: string;
  document_title: string;
  filename: string;
  file_type: string;
  chunk_index: number;
  page_number: number;
  sheet_name: string | null;
  content: string;
  similarity_score: number;
  vector_score: number;
  keyword_score: number;
  rerank_score: number;
  retrieval_mode: string;
}

export interface VectorSearchResponse {
  query: string;
  search_mode: SearchMode | string;
  use_reranking: boolean;
  total_matches: number;
  matches: RetrievedChunkMatch[];
}

export interface EvaluationCaseResult {
  query: string;
  expected_document_id: string;
  expected_page_number: number | null;
  hit: boolean;
  first_relevant_rank: number | null;
  reciprocal_rank: number;
  precision_at_k: number;
  top_retrieved_filename: string | null;
  top_score: number;
  latency_ms: number;
}

export interface EvaluationResponse {
  search_mode: string;
  use_reranking: boolean;
  top_k: number;
  total_cases: number;
  hit_rate_at_k: number;
  precision_at_k: number;
  mrr: number;
  avg_latency_ms: number;
  cases: EvaluationCaseResult[];
}

export interface IndexDocumentResponse {
  document_id: string;
  rag_status: RagIndexStatus | string;
  indexed_chunks: number;
  rag_error: string | null;
}
