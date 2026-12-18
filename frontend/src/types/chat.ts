export interface CitationItem {
  citation_label: string;
  document_id: string;
  document_title: string;
  filename: string;
  file_type: string;
  page_number: number;
  sheet_name: string | null;
  chunk_index: number;
  excerpt: string;
  similarity_score: number;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | string;
  content: string;
  citations: CitationItem[];
  is_grounded: boolean;
  latency_ms: number | null;
  model_name: string | null;
  created_at: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  selected_doc_ids: string[];
  message_count: number;
  last_message_preview: string | null;
  created_at: string;
  updated_at: string;
}

export interface ConversationDetail {
  id: string;
  title: string;
  selected_doc_ids: string[];
  messages: ChatMessage[];
  created_at: string;
  updated_at: string;
}

export interface AskQuestionResponse {
  conversation_id: string;
  conversation_title: string;
  rewritten_query: string | null;
  retrieval_mode: string;
  user_message: ChatMessage;
  assistant_message: ChatMessage;
}

export interface ChatStreamMetaEvent {
  type: "meta";
  conversation_id: string;
  conversation_title: string;
  rewritten_query: string | null;
  retrieval_mode: string;
  user_message: ChatMessage;
}

export type ChatStreamEvent =
  | ChatStreamMetaEvent
  | { type: "delta"; content: string }
  | { type: "done"; response: AskQuestionResponse }
  | { type: "error"; detail: string };
