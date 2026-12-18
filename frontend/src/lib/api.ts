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
  ChatStreamEvent,
  ChatStreamMetaEvent,
  ConversationDetail,
  ConversationSummary,
} from "@/types/chat";
import type { DashboardSummaryResponse } from "@/types/dashboard";
import type {
  DocumentDetail,
  DocumentItem,
  DocumentPermissionItem,
  DocumentStatusItem,
  IndexDocumentResponse,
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
        const portPart = parsed.port ? `:${parsed.port}` : "";
        return `${parsed.protocol}//${pageHost}${portPart}`;
      } catch {
        return `http://${pageHost}:8000`;
      }
    }
  }

  return configured;
}

const AUTH_TOKEN_STORAGE_KEY = "nexora_auth_token";

function getStoredAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function setStoredAuthToken(token: string | null | undefined): void {
  if (typeof window === "undefined") return;
  try {
    if (token && token.trim()) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token.trim());
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors in locked-down browser contexts.
  }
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

async function fetchRaw(
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(options.headers);
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }
  const token = getStoredAuthToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...options,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    if (response.status === 401) {
      setStoredAuthToken(null);
    }
    const message = await parseErrorDetail(response);
    throw new ApiError(message, response.status);
  }
  return response;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetchRaw(path, options);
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

export async function registerUser(payload: RegisterPayload): Promise<AuthResponse> {
  const res = await mutateJson<AuthResponse>("POST", "/api/v1/auth/register", payload);
  setStoredAuthToken(res.access_token);
  return res;
}

export async function loginUser(payload: LoginPayload): Promise<AuthResponse> {
  const res = await mutateJson<AuthResponse>("POST", "/api/v1/auth/login", payload);
  setStoredAuthToken(res.access_token);
  return res;
}

export function requestEmailOtp(
  payload: OtpRequestPayload
): Promise<OtpRequestResponse> {
  return mutateJson<OtpRequestResponse>("POST", "/api/v1/auth/otp/request", payload);
}

export async function verifyEmailOtp(payload: OtpVerifyPayload): Promise<AuthResponse> {
  const res = await mutateJson<AuthResponse>("POST", "/api/v1/auth/otp/verify", payload);
  setStoredAuthToken(res.access_token);
  return res;
}

export async function logoutUser(): Promise<{ message: string }> {
  try {
    return await mutateJson<{ message: string }>("POST", "/api/v1/auth/logout");
  } finally {
    setStoredAuthToken(null);
  }
}

export function fetchCurrentUser(): Promise<User> {
  return getJson<User>("/api/v1/auth/me");
}

export async function fetchSessionStatus(): Promise<{
  authenticated: boolean;
  user: User | null;
}> {
  const session = await getJson<{ authenticated: boolean; user: User | null }>(
    "/api/v1/auth/session"
  );
  if (!session.authenticated) {
    setStoredAuthToken(null);
  }
  return session;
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

function buildAskChatPayload(payload: {
  question: string;
  conversation_id?: string | null;
  document_ids?: string[] | null;
}) {
  let clientTimezone: string | undefined;
  try {
    clientTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    clientTimezone = undefined;
  }
  return {
    question: payload.question,
    conversation_id: payload.conversation_id ?? undefined,
    document_ids: payload.document_ids?.length ? payload.document_ids : undefined,
    client_timezone: clientTimezone,
  };
}

export function askChatQuestion(payload: {
  question: string;
  conversation_id?: string | null;
  document_ids?: string[] | null;
}): Promise<AskQuestionResponse> {
  return mutateJson<AskQuestionResponse>(
    "POST",
    "/api/v1/chat/ask",
    buildAskChatPayload(payload)
  );
}

export async function askChatQuestionStream(
  payload: {
    question: string;
    conversation_id?: string | null;
    document_ids?: string[] | null;
  },
  handlers: {
    signal?: AbortSignal;
    onMeta?: (meta: ChatStreamMetaEvent) => void;
    onDelta?: (delta: string) => void;
  } = {}
): Promise<AskQuestionResponse> {
  let response: Response;
  try {
    response = await fetchRaw("/api/v1/chat/ask/stream", {
      method: "POST",
      signal: handlers.signal,
      body: JSON.stringify(buildAskChatPayload(payload)),
    });
  } catch (err) {
    if (
      err instanceof ApiError &&
      err.status === 404 &&
      err.message.trim().toLowerCase() === "not found"
    ) {
      const fallback = await askChatQuestion(payload);
      handlers.onMeta?.({
        type: "meta",
        conversation_id: fallback.conversation_id,
        conversation_title: fallback.conversation_title,
        rewritten_query: fallback.rewritten_query,
        retrieval_mode: fallback.retrieval_mode,
        user_message: fallback.user_message,
      });
      if (fallback.assistant_message.content) {
        handlers.onDelta?.(fallback.assistant_message.content);
      }
      return fallback;
    }
    throw err;
  }

  if (!response.body) {
    throw new ApiError("Streaming response body was unavailable.", response.status);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let finalResponse: AskQuestionResponse | null = null;

  const processEventBlock = (rawBlock: string) => {
    const dataLines = rawBlock
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart());
    if (dataLines.length === 0) return;

    const event = JSON.parse(dataLines.join("\n")) as ChatStreamEvent;
    if (event.type === "meta") {
      handlers.onMeta?.(event);
    } else if (event.type === "delta") {
      handlers.onDelta?.(event.content);
    } else if (event.type === "done") {
      finalResponse = event.response;
    } else if (event.type === "error") {
      throw new ApiError(event.detail || "Failed to generate answer.", 500);
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (value) {
      buffer += decoder.decode(value, { stream: !done });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? "";
      for (const block of blocks) {
        if (block.trim()) processEventBlock(block);
      }
    }
    if (done) {
      if (buffer.trim()) processEventBlock(buffer);
      break;
    }
  }

  if (!finalResponse) {
    throw new ApiError("Stream completed without a final response.", 500);
  }
  return finalResponse;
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
