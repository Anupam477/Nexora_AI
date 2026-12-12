export interface FileTypeBreakdown {
  pdf: number;
  docx: number;
  xlsx: number;
}

export interface DocumentStats {
  total_documents: number;
  owned_documents: number;
  shared_with_me: number;
  ready_count: number;
  processing_count: number;
  pending_count: number;
  failed_count: number;
  total_size_bytes: number;
  by_type: FileTypeBreakdown;
}

export interface RecentDocumentItem {
  id: string;
  title: string;
  filename: string;
  file_type: string;
  file_size: number;
  status: string;
  is_owner: boolean;
  created_at: string;
}

export interface ActivityItem {
  id: string;
  action: string;
  description: string;
  resource_type: string | null;
  created_at: string;
}

export interface DashboardSummaryResponse {
  user_name: string;
  user_role: string;
  stats: DocumentStats;
  recent_documents: RecentDocumentItem[];
  recent_activity: ActivityItem[];
}
