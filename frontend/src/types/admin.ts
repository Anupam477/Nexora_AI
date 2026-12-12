export interface AdminOverview {
  total_users: number;
  active_users: number;
  admin_count: number;
  total_documents: number;
  total_chunks: number;
  total_conversations: number;
  total_permissions: number;
}

export interface AdminUserItem {
  id: string;
  full_name: string;
  email: string;
  role: "admin" | "member" | string;
  is_active: boolean;
  document_count: number;
  conversation_count: number;
  created_at: string;
}

export interface AdminDocumentItem {
  id: string;
  title: string;
  filename: string;
  file_type: string;
  file_size: number;
  status: string;
  rag_status: string;
  indexed_chunks: number;
  owner_name: string;
  owner_email: string;
  shared_user_count: number;
  created_at: string;
}

export interface AdminPermissionEntry {
  permission_id: string;
  document_id: string;
  document_filename: string;
  owner_email: string;
  shared_with_name: string;
  shared_with_email: string;
  access_level: "viewer" | "editor" | string;
  created_at: string;
}
