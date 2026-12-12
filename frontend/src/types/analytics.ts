export interface DailyUsagePoint {
  date: string;
  queries: number;
  uploads: number;
  avg_latency_ms: number;
}

export interface TopDocumentUsage {
  document_id: string;
  title: string;
  filename: string;
  file_type: string;
  citation_count: number;
  indexed_chunks: number;
}

export interface AnalyticsOverview {
  days: number;
  total_queries: number;
  grounded_queries: number;
  out_of_context_queries: number;
  grounding_rate_pct: number;
  avg_latency_ms: number;
  p95_latency_ms: number;
  total_conversations: number;
  accessible_documents: number;
  indexed_documents: number;
  total_chunks: number;
  format_distribution: {
    pdf: number;
    docx: number;
    xlsx: number;
  };
  daily_usage: DailyUsagePoint[];
  top_cited_documents: TopDocumentUsage[];
}
