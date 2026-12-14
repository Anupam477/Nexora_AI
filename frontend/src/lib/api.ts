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
  OtpRequestPayload,
  OtpRequestResponse,
  OtpVerifyPayload,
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
 * Safe API base URL resolver for both browser and SSR contexts.
 * Matches localhost vs 127.0.0.1 hostnames so HttpOnly cookies always work.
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

function getJson<T>(path: string): Promise<T> {
  return apiRequest<T>(path, { method: "GET" });
}

function mutateJson<T>(
  method: "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown
): Promise<T> {
  return apiRequest<T>(path, {
    method,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

function withSearchQuery(path: string, search?: string): string {
  const cleaned = search?.trim();
  return cleaned ? `${path}?search=${encodeURIComponent(cleaned)}` : path;
}

export function fetchBackendHealth(): Promise<HealthResponse> {
  return getJson<HealthResponse>("/api/v1/health");
}

export function registerUser(payload: RegisterPayload): Promise<AuthResponse> {
  return mutateJson<AuthResponse>("POST", "/api/v1/auth/register", payload);
}

export function loginUser(payload: LoginPayload): Promise<AuthResponse> {
  return mutateJson<AuthResponse>("POST", "/api/v1/auth/login", payload);
}

export function requestEmailOtp(
  payload: OtpRequestPayload
): Promise<OtpRequestResponse> {
  return mutateJson<OtpRequestResponse>("POST", "/api/v1/auth/otp/request", payload);
}

export function verifyEmailOtp(payload: OtpVerifyPayload): Promise<AuthResponse> {
  return mutateJson<AuthResponse>("POST", "/api/v1/auth/otp/verify", payload);
}

export function logoutUser(): Promise<{ message: string }> {
  return mutateJson<{ message: string }>("POST", "/api/v1/auth/logout");
}

export function fetchCurrentUser(): Promise<User> {
  return getJson<User>("/api/v1/auth/me");
}

export function fetchSessionStatus(): Promise<{
  authenticated: boolean;
  user: User | null;
}> {
  return getJson<{ authenticated: boolean; user: User | null }>(
    "/api/v1/auth/session"
  );
}

export function fetchDashboardSummary(): Promise<DashboardSummaryResponse> {
  return getJson<DashboardSummaryResponse>("/api/v1/dashboard/summary");
}

export function uploadDocument(
  file: File,
  title?: string
): Promise<DocumentItem> {
  const formData = new FormData();
  formData.append("file", file);
  if (title?.trim()) {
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
  return getJson<DocumentItem[]>(`/api/v1/documents${qs ? `?${qs}` : ""}`);
}

export function fetchDocumentDetail(documentId: string): Promise<DocumentDetail> {
  return getJson<DocumentDetail>(`/api/v1/documents/${documentId}`);
}

export function reprocessDocument(
  documentId: string
): Promise<DocumentStatusItem> {
  return mutateJson<DocumentStatusItem>(
    "POST",
    `/api/v1/documents/${documentId}/reprocess`
  );
}

export function deleteDocument(
  documentId: string
): Promise<{ message: string }> {
  return mutateJson<{ message: string }>(
    "DELETE",
    `/api/v1/documents/${documentId}`
  );
}

export function fetchDocumentPermissions(
  documentId: string
): Promise<DocumentPermissionItem[]> {
  return getJson<DocumentPermissionItem[]>(
    `/api/v1/documents/${documentId}/permissions`
  );
}

export function shareDocument(
  documentId: string,
  email: string,
  accessLevel: "viewer" | "editor"
): Promise<DocumentPermissionItem> {
  return mutateJson<DocumentPermissionItem>(
    "POST",
    `/api/v1/documents/${documentId}/permissions`,
    { email, access_level: accessLevel }
  );
}

export function revokeDocumentPermission(
  documentId: string,
  permissionId: string
): Promise<{ message: string }> {
  return mutateJson<{ message: string }>(
    "DELETE",
    `/api/v1/documents/${documentId}/permissions/${permissionId}`
  );
}

export function indexDocumentVectors(
  documentId: string
): Promise<IndexDocumentResponse> {
  return mutateJson<IndexDocumentResponse>(
    "POST",
    `/api/v1/rag/documents/${documentId}/index`
  );
}

export function searchVectorChunks(
  query: string,
  topK = 5,
  documentIds?: string[],
  searchMode: SearchMode = "hybrid",
  useReranking = true
): Promise<VectorSearchResponse> {
  return mutateJson<VectorSearchResponse>("POST", "/api/v1/rag/search", {
    query,
    top_k: topK,
    document_ids: documentIds?.length ? documentIds : undefined,
    search_mode: searchMode,
    use_reranking: useReranking,
  });
}

export function evaluateRetrieval(params?: {
  searchMode?: SearchMode;
  useReranking?: boolean;
  topK?: number;
}): Promise<EvaluationResponse> {
  return mutateJson<EvaluationResponse>("POST", "/api/v1/rag/evaluate", {
    search_mode: params?.searchMode ?? "hybrid",
    use_reranking: params?.useReranking ?? true,
    top_k: params?.topK ?? 5,
    max_auto_cases: 5,
  });
}

export function askChatQuestion(payload: {
  question: string;
  conversation_id?: string | null;
  document_ids?: string[] | null;
}): Promise<AskQuestionResponse> {
  return mutateJson<AskQuestionResponse>("POST", "/api/v1/chat/ask", {
    question: payload.question,
    conversation_id: payload.conversation_id ?? undefined,
    document_ids: payload.document_ids?.length ? payload.document_ids : undefined,
  });
}

export function fetchConversations(): Promise<ConversationSummary[]> {
  return getJson<ConversationSummary[]>("/api/v1/chat/conversations");
}

export function createConversation(payload?: {
  title?: string;
  selected_doc_ids?: string[];
}): Promise<ConversationSummary> {
  return mutateJson<ConversationSummary>("POST", "/api/v1/chat/conversations", {
    title: payload?.title,
    selected_doc_ids: payload?.selected_doc_ids ?? [],
  });
}

export function fetchConversationDetail(
  conversationId: string
): Promise<ConversationDetail> {
  return getJson<ConversationDetail>(
    `/api/v1/chat/conversations/${conversationId}`
  );
}

export function renameConversation(
  conversationId: string,
  title: string
): Promise<ConversationSummary> {
  return mutateJson<ConversationSummary>(
    "PATCH",
    `/api/v1/chat/conversations/${conversationId}`,
    { title }
  );
}

export function deleteConversation(
  conversationId: string
): Promise<{ message: string }> {
  return mutateJson<{ message: string }>(
    "DELETE",
    `/api/v1/chat/conversations/${conversationId}`
  );
}

export function updateUserProfile(fullName: string): Promise<User> {
  return mutateJson<User>("PATCH", "/api/v1/auth/me", { full_name: fullName });
}

export function fetchAnalyticsOverview(days = 14): Promise<AnalyticsOverview> {
  return getJson<AnalyticsOverview>(`/api/v1/analytics/overview?days=${days}`);
}

export function fetchAdminOverview(): Promise<AdminOverview> {
  return getJson<AdminOverview>("/api/v1/admin/overview");
}

export function fetchAdminUsers(search?: string): Promise<AdminUserItem[]> {
  return getJson<AdminUserItem[]>(withSearchQuery("/api/v1/admin/users", search));
}

export function updateAdminUserRole(
  userId: string,
  role: "admin" | "member"
): Promise<AdminUserItem> {
  return mutateJson<AdminUserItem>("PATCH", `/api/v1/admin/users/${userId}/role`, {
    role,
  });
}

export function updateAdminUserStatus(
  userId: string,
  isActive: boolean
): Promise<AdminUserItem> {
  return mutateJson<AdminUserItem>(
    "PATCH",
    `/api/v1/admin/users/${userId}/status`,
    { is_active: isActive }
  );
}

export function fetchAdminDocuments(
  search?: string
): Promise<AdminDocumentItem[]> {
  return getJson<AdminDocumentItem[]>(
    withSearchQuery("/api/v1/admin/documents", search)
  );
}

export function fetchAdminPermissions(): Promise<AdminPermissionEntry[]> {
  return getJson<AdminPermissionEntry[]>("/api/v1/admin/permissions");
}

export function adminGrantDocumentPermission(
  documentId: string,
  email: string,
  accessLevel: "viewer" | "editor"
): Promise<AdminPermissionEntry> {
  return mutateJson<AdminPermissionEntry>(
    "POST",
    `/api/v1/admin/documents/${documentId}/permissions`,
    { email, access_level: accessLevel }
  );
}

export function adminRevokeDocumentPermission(
  permissionId: string
): Promise<{ message: string }> {
  return mutateJson<{ message: string }>(
    "DELETE",
    `/api/v1/admin/permissions/${permissionId}`
  );
}
