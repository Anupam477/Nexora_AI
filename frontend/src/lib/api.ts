import type {
  AdminDocumentItem,
  AdminOverview,
  AdminPermissionEntry,
  AdminUserItem,
} from "@/types/admin";
import type { AnalyticsOverview } from "@/types/analytics";
import type {
  AuthResponse,
  LoginPayload,
  RegisterPayload,
  User,
} from "@/types/auth";
import type {
  AskQuestionResponse,
  ConversationDetail,
  ConversationSummary,
} from "@/types/chat";
import type { DashboardSummaryResponse } from "@/types/dashboard";
import type {
  DocumentDetail,
  DocumentItem,
  DocumentPermissionItem,
  DocumentStatusItem,
  EvaluationResponse,
  IndexDocumentResponse,
  SearchMode,
  VectorSearchResponse,
} from "@/types/document";

export interface DatabaseHealth {
  status: "connected" | "disconnected";
  pgvector_enabled: boolean;
  message: string;
}

export interface HealthResponse {
  status: string;
  app_name: string;
  version: string;
  environment: string;
  gemini_configured: boolean;
  database: DatabaseHealth;
}

/**
 * Browser aur SSR dono ke liye safe API base URL resolver.
 * Localhost vs 127.0.0.1 host match karta hai taaki HttpOnly cookies hamesha kaam karein.
 */
export function getApiBaseUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

  if (typeof window !== "undefined") {
    const pageHost = window.location.hostname;
    if (
      (pageHost === "localhost" || pageHost === "127.0.0.1") &&
      (configured.includes("://localhost") || configured.includes("://127.0.0.1"))
    ) {
      try {
        const parsed = new URL(configured);
        const portPart = parsed.port ? `:${parsed.port}` : ":8000";
        return `${parsed.protocol}//${pageHost}${portPart}`;
      } catch {
        return `http://${pageHost}:8000`;
      }
    }
  }

  return configured;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function parseErrorDetail(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      detail?: string | Array<{ msg?: string }>;
    };
    if (typeof body.detail === "string") {
      return body.detail;
    }
    if (Array.isArray(body.detail) && body.detail[0]?.msg) {
      return body.detail[0].msg.replace(/^Value error,\s*/i, "");
    }
  } catch {
    // Non-JSON error body
  }
  return `Request failed with HTTP ${response.status}`;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...options,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    const message = await parseErrorDetail(response);
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export function fetchBackendHealth(): Promise<HealthResponse> {
  return apiRequest<HealthResponse>("/api/v1/health", { method: "GET" });
}

export function registerUser(payload: RegisterPayload): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function loginUser(payload: LoginPayload): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function logoutUser(): Promise<{ message: string }> {
  return apiRequest<{ message: string }>("/api/v1/auth/logout", {
    method: "POST",
  });
}

export function fetchCurrentUser(): Promise<User> {
  return apiRequest<User>("/api/v1/auth/me", { method: "GET" });
}

export function fetchSessionStatus(): Promise<{
  authenticated: boolean;
  user: User | null;
}> {
  return apiRequest<{ authenticated: boolean; user: User | null }>(
    "/api/v1/auth/session",
    { method: "GET" }
  );
}

export function fetchDashboardSummary(): Promise<DashboardSummaryResponse> {
  return apiRequest<DashboardSummaryResponse>("/api/v1/dashboard/summary", {
    method: "GET",
  });
}

export function uploadDocument(
  file: File,
  title?: string
): Promise<DocumentItem> {
  const formData = new FormData();
  formData.append("file", file);
  if (title && title.trim()) {
    formData.append("title", title.trim());
  }
  return apiRequest<DocumentItem>("/api/v1/documents/upload", {
    method: "POST",
    body: formData,
  });
}

export function fetchDocuments(params?: {
  search?: string;
  fileType?: string;
  status?: string;
  scope?: string;
}): Promise<DocumentItem[]> {
  const query = new URLSearchParams();
  if (params?.search?.trim()) query.set("search", params.search.trim());
  if (params?.fileType && params.fileType !== "all") {
    query.set("file_type", params.fileType);
  }
  if (params?.status && params.status !== "all") {
    query.set("status", params.status);
  }
  if (params?.scope && params.scope !== "all") {
    query.set("scope", params.scope);
  }
  const qs = query.toString();
  return apiRequest<DocumentItem[]>(
    `/api/v1/documents${qs ? `?${qs}` : ""}`,
    { method: "GET" }
  );
}

export function fetchDocumentDetail(documentId: string): Promise<DocumentDetail> {
  return apiRequest<DocumentDetail>(`/api/v1/documents/${documentId}`, {
    method: "GET",
  });
}

export function reprocessDocument(
  documentId: string
): Promise<DocumentStatusItem> {
  return apiRequest<DocumentStatusItem>(
    `/api/v1/documents/${documentId}/reprocess`,
    { method: "POST" }
  );
}

export function deleteDocument(
  documentId: string
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/api/v1/documents/${documentId}`, {
    method: "DELETE",
  });
}

export function fetchDocumentPermissions(
  documentId: string
): Promise<DocumentPermissionItem[]> {
  return apiRequest<DocumentPermissionItem[]>(
    `/api/v1/documents/${documentId}/permissions`,
    { method: "GET" }
  );
}

export function shareDocument(
  documentId: string,
  email: string,
  accessLevel: "viewer" | "editor"
): Promise<DocumentPermissionItem> {
  return apiRequest<DocumentPermissionItem>(
    `/api/v1/documents/${documentId}/permissions`,
    {
      method: "POST",
      body: JSON.stringify({ email, access_level: accessLevel }),
    }
  );
}

export function revokeDocumentPermission(
  documentId: string,
  permissionId: string
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(
    `/api/v1/documents/${documentId}/permissions/${permissionId}`,
    { method: "DELETE" }
  );
}

export function indexDocumentVectors(
  documentId: string
): Promise<IndexDocumentResponse> {
  return apiRequest<IndexDocumentResponse>(
    `/api/v1/rag/documents/${documentId}/index`,
    { method: "POST" }
  );
}

export function searchVectorChunks(
  query: string,
  topK = 5,
  documentIds?: string[],
  searchMode: SearchMode = "hybrid",
  useReranking = true
): Promise<VectorSearchResponse> {
  return apiRequest<VectorSearchResponse>("/api/v1/rag/search", {
    method: "POST",
    body: JSON.stringify({
      query,
      top_k: topK,
      document_ids: documentIds?.length ? documentIds : undefined,
      search_mode: searchMode,
      use_reranking: useReranking,
    }),
  });
}

export function evaluateRetrieval(params?: {
  searchMode?: SearchMode;
  useReranking?: boolean;
  topK?: number;
}): Promise<EvaluationResponse> {
  return apiRequest<EvaluationResponse>("/api/v1/rag/evaluate", {
    method: "POST",
    body: JSON.stringify({
      search_mode: params?.searchMode ?? "hybrid",
      use_reranking: params?.useReranking ?? true,
      top_k: params?.topK ?? 5,
      max_auto_cases: 5,
    }),
  });
}

export function askChatQuestion(payload: {
  question: string;
  conversation_id?: string | null;
  document_ids?: string[] | null;
}): Promise<AskQuestionResponse> {
  return apiRequest<AskQuestionResponse>("/api/v1/chat/ask", {
    method: "POST",
    body: JSON.stringify({
      question: payload.question,
      conversation_id: payload.conversation_id ?? undefined,
      document_ids:
        payload.document_ids && payload.document_ids.length > 0
          ? payload.document_ids
          : undefined,
    }),
  });
}

export function fetchConversations(): Promise<ConversationSummary[]> {
  return apiRequest<ConversationSummary[]>("/api/v1/chat/conversations", {
    method: "GET",
  });
}

export function createConversation(payload?: {
  title?: string;
  selected_doc_ids?: string[];
}): Promise<ConversationSummary> {
  return apiRequest<ConversationSummary>("/api/v1/chat/conversations", {
    method: "POST",
    body: JSON.stringify({
      title: payload?.title,
      selected_doc_ids: payload?.selected_doc_ids ?? [],
    }),
  });
}

export function fetchConversationDetail(
  conversationId: string
): Promise<ConversationDetail> {
  return apiRequest<ConversationDetail>(
    `/api/v1/chat/conversations/${conversationId}`,
    { method: "GET" }
  );
}

export function renameConversation(
  conversationId: string,
  title: string
): Promise<ConversationSummary> {
  return apiRequest<ConversationSummary>(
    `/api/v1/chat/conversations/${conversationId}`,
    {
      method: "PATCH",
      body: JSON.stringify({ title }),
    }
  );
}

export function deleteConversation(
  conversationId: string
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(
    `/api/v1/chat/conversations/${conversationId}`,
    { method: "DELETE" }
  );
}

export function updateUserProfile(fullName: string): Promise<User> {
  return apiRequest<User>("/api/v1/auth/me", {
    method: "PATCH",
    body: JSON.stringify({ full_name: fullName }),
  });
}

export function fetchAnalyticsOverview(days = 14): Promise<AnalyticsOverview> {
  return apiRequest<AnalyticsOverview>(`/api/v1/analytics/overview?days=${days}`, {
    method: "GET",
  });
}

export function fetchAdminOverview(): Promise<AdminOverview> {
  return apiRequest<AdminOverview>("/api/v1/admin/overview", { method: "GET" });
}

export function fetchAdminUsers(search?: string): Promise<AdminUserItem[]> {
  const qs = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
  return apiRequest<AdminUserItem[]>(`/api/v1/admin/users${qs}`, {
    method: "GET",
  });
}

export function updateAdminUserRole(
  userId: string,
  role: "admin" | "member"
): Promise<AdminUserItem> {
  return apiRequest<AdminUserItem>(`/api/v1/admin/users/${userId}/role`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
}

export function updateAdminUserStatus(
  userId: string,
  isActive: boolean
): Promise<AdminUserItem> {
  return apiRequest<AdminUserItem>(`/api/v1/admin/users/${userId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ is_active: isActive }),
  });
}

export function fetchAdminDocuments(
  search?: string
): Promise<AdminDocumentItem[]> {
  const qs = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
  return apiRequest<AdminDocumentItem[]>(`/api/v1/admin/documents${qs}`, {
    method: "GET",
  });
}

export function fetchAdminPermissions(): Promise<AdminPermissionEntry[]> {
  return apiRequest<AdminPermissionEntry[]>("/api/v1/admin/permissions", {
    method: "GET",
  });
}

export function adminGrantDocumentPermission(
  documentId: string,
  email: string,
  accessLevel: "viewer" | "editor"
): Promise<AdminPermissionEntry> {
  return apiRequest<AdminPermissionEntry>(
    `/api/v1/admin/documents/${documentId}/permissions`,
    {
      method: "POST",
      body: JSON.stringify({ email, access_level: accessLevel }),
    }
  );
}

export function adminRevokeDocumentPermission(
  permissionId: string
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(
    `/api/v1/admin/permissions/${permissionId}`,
    { method: "DELETE" }
  );
}
