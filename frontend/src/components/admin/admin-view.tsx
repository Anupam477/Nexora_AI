"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  FileText,
  KeyRound,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { AlertBanner } from "@/components/ui/alert-banner";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { FormField, Input } from "@/components/ui/input";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/ui/state-views";
import { useAsyncData } from "@/hooks/use-async-data";
import {
  adminGrantDocumentPermission,
  adminRevokeDocumentPermission,
  fetchAdminDocuments,
  fetchAdminOverview,
  fetchAdminPermissions,
  fetchAdminUsers,
  updateAdminUserRole,
  updateAdminUserStatus,
} from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";
import { formatBytes, formatRelativeTime } from "@/lib/formatters";
import type {
  AdminDocumentItem,
  AdminOverview,
  AdminPermissionEntry,
  AdminUserItem,
} from "@/types/admin";

type AdminTab = "users" | "documents" | "permissions";

interface AdminBundle {
  overview: AdminOverview;
  users: AdminUserItem[];
  documents: AdminDocumentItem[];
  permissions: AdminPermissionEntry[];
}

/** Admin-only workspace control panel for users, documents, and permissions */
export function AdminView() {
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>("users");

  const [search, setSearch] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const [grantDoc, setGrantDoc] = useState<AdminDocumentItem | null>(null);
  const [grantEmail, setGrantEmail] = useState("");
  const [grantLevel, setGrantLevel] = useState<"viewer" | "editor">("viewer");
  const [granting, setGranting] = useState(false);

  const isAdmin = currentUser?.role === "admin";

  const fetcher = useCallback(async (): Promise<AdminBundle> => {
    const [overview, users, documents, permissions] = await Promise.all([
      fetchAdminOverview(),
      fetchAdminUsers(search),
      fetchAdminDocuments(search),
      fetchAdminPermissions(),
    ]);
    return { overview, users, documents, permissions };
  }, [search]);

  const { data, setData, loading, error, reload } = useAsyncData<AdminBundle>(
    fetcher,
    { enabled: isAdmin, fallbackError: "Failed to load admin data." }
  );

  const overview = data?.overview ?? null;
  const users = data?.users ?? [];
  const documents = data?.documents ?? [];
  const permissions = data?.permissions ?? [];

  if (currentUser && !isAdmin) {
    return (
      <Card className="border-[var(--warm)] bg-[var(--warm)]/15">
        <CardContent className="flex flex-col items-start gap-4 pt-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--warm)]/45 text-[var(--warm-foreground)] dark:text-[#ffd9cb]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h2 className="font-[family-name:var(--font-crimson)] text-xl font-bold text-[var(--foreground)] dark:text-white">
              Admin Access Required
            </h2>
            <p className="text-sm text-[var(--muted-foreground)]">
              Your current role is <code className="font-mono">{currentUser.role}</code>.
              The Admin Panel is restricted to <code className="font-mono">admin</code>{" "}
              role users only.
            </p>
          </div>
          <Link
            href="/dashboard"
            className={buttonVariants({ variant: "primary", size: "md" })}
          >
            <ArrowLeft className="h-4 w-4" />
            Return to Dashboard
          </Link>
        </CardContent>
      </Card>
    );
  }

  const applyUserUpdate = async (updated: AdminUserItem) => {
    const ov = await fetchAdminOverview();
    setData((prev) =>
      prev
        ? {
            ...prev,
            overview: ov,
            users: prev.users.map((u) => (u.id === updated.id ? updated : u)),
          }
        : prev
    );
  };

  const handleToggleRole = async (target: AdminUserItem) => {
    setActionError(null);
    const nextRole = target.role === "admin" ? "member" : "admin";
    try {
      const updated = await updateAdminUserRole(target.id, nextRole);
      await applyUserUpdate(updated);
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to update user role."));
    }
  };

  const handleToggleStatus = async (target: AdminUserItem) => {
    setActionError(null);
    try {
      const updated = await updateAdminUserStatus(target.id, !target.is_active);
      await applyUserUpdate(updated);
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to update user status."));
    }
  };

  const handleGrantSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!grantDoc || !grantEmail.trim()) return;
    setGranting(true);
    setActionError(null);
    try {
      await adminGrantDocumentPermission(
        grantDoc.id,
        grantEmail.trim(),
        grantLevel
      );
      setGrantDoc(null);
      setGrantEmail("");
      await reload();
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to grant permission."));
    } finally {
      setGranting(false);
    }
  };

  const handleRevokePermission = async (permissionId: string) => {
    setActionError(null);
    try {
      await adminRevokeDocumentPermission(permissionId);
      await reload();
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to revoke permission."));
    }
  };

  if (loading) {
    return <LoadingState label="Loading admin console..." rows={4} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => void reload()} />;
  }

  return (
    <div className="space-y-6">
      {/* Admin KPI Strip */}
      {overview ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardContent className="pt-5">
              <span className="font-[family-name:var(--font-space)] tabular-nums text-[10.5px] font-medium text-[var(--muted-foreground)] uppercase">
                Users ({overview.active_users} Active)
              </span>
              <p className="mt-2 font-[family-name:var(--font-space)] tabular-nums text-3xl font-semibold text-[var(--foreground)] dark:text-white">
                {overview.total_users}
              </p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                {overview.admin_count} Admin(s)
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5">
              <span className="font-[family-name:var(--font-space)] tabular-nums text-[10.5px] font-medium text-[var(--muted-foreground)] uppercase">
                Total Documents
              </span>
              <p className="mt-2 font-[family-name:var(--font-space)] tabular-nums text-3xl font-semibold text-[var(--foreground)] dark:text-white">
                {overview.total_documents}
              </p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                {overview.total_chunks} indexed vector chunks
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5">
              <span className="font-[family-name:var(--font-space)] tabular-nums text-[10.5px] font-medium text-[var(--muted-foreground)] uppercase">
                AI Conversations
              </span>
              <p className="mt-2 font-[family-name:var(--font-space)] tabular-nums text-3xl font-semibold text-[var(--foreground)] dark:text-white">
                {overview.total_conversations}
              </p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                Across workspace users
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5">
              <span className="font-[family-name:var(--font-space)] tabular-nums text-[10.5px] font-medium text-[var(--muted-foreground)] uppercase">
                Active Share Grants
              </span>
              <p className="mt-2 font-[family-name:var(--font-space)] tabular-nums text-3xl font-semibold text-[var(--foreground)] dark:text-white">
                {overview.total_permissions}
              </p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                Per-document permissions
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {actionError ? <AlertBanner message={actionError} /> : null}

      {/* Main Tabbed Console */}
      <Card withGrid>
        <CardHeader className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[var(--primary-deep)]" />
              <CardTitle>Workspace Governance</CardTitle>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => void reload()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={activeTab === "users" ? "primary" : "outline"}
                onClick={() => setActiveTab("users")}
              >
                <Users className="h-3.5 w-3.5" />
                Users ({users.length})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={activeTab === "documents" ? "primary" : "outline"}
                onClick={() => setActiveTab("documents")}
              >
                <FileText className="h-3.5 w-3.5" />
                Documents ({documents.length})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={activeTab === "permissions" ? "primary" : "outline"}
                onClick={() => setActiveTab("permissions")}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Permissions ({permissions.length})
              </Button>
            </div>

            {activeTab !== "permissions" ? (
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter by name, email, or file..."
                  className="pl-9"
                  aria-label="Search admin records"
                />
              </div>
            ) : null}
          </div>
        </CardHeader>

        <CardContent>
          {activeTab === "users" ? (
            <div className="space-y-3">
              {users.map((u) => {
                const isSelf = u.id === currentUser?.id;
                return (
                  <div
                    key={u.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border)]/85 bg-white/75 p-4 dark:border-white/[0.08] dark:bg-white/[0.025] sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <UserCheck className="h-4 w-4 text-[var(--primary-deep)]" />
                        <span className="font-[family-name:var(--font-outfit)] text-sm font-semibold text-[var(--foreground)] dark:text-white">
                          {u.full_name}
                        </span>
                        <Badge
                          variant={u.role === "admin" ? "warm" : "primary"}
                          className="font-[family-name:var(--font-space)] tabular-nums text-[10px] uppercase"
                        >
                          {u.role}
                        </Badge>
                        <Badge variant={u.is_active ? "success" : "danger"} className="text-[10px]">
                          {u.is_active ? "Active" : "Disabled"}
                        </Badge>
                        {isSelf ? (
                          <Badge variant="outline" className="text-[10px]">
                            You
                          </Badge>
                        ) : null}
                      </div>
                      <p className="truncate font-[family-name:var(--font-space)] tabular-nums text-[11px] text-[var(--muted-foreground)]">
                        {u.email} · {u.document_count} docs · {u.conversation_count} chats ·
                        Joined {formatRelativeTime(u.created_at)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isSelf}
                        onClick={() => void handleToggleRole(u)}
                        title={
                          isSelf
                            ? "Self-demotion blocked for safety"
                            : "Switch user role"
                        }
                      >
                        {u.role === "admin" ? "Make Member" : "Make Admin"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={u.is_active ? "destructive" : "secondary"}
                        disabled={isSelf}
                        onClick={() => void handleToggleStatus(u)}
                      >
                        {u.is_active ? "Deactivate" : "Activate"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : activeTab === "documents" ? (
            documents.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No Workspace Documents"
                description="All documents uploaded by workspace users appear here for administrative auditing."
              />
            ) : (
              <div className="space-y-3">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border)]/85 bg-white/75 p-4 dark:border-white/[0.08] dark:bg-white/[0.025] sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold text-[var(--foreground)]">
                          {doc.title}
                        </span>
                        <Badge variant="surface" className="font-mono text-[10px] uppercase">
                          {doc.file_type}
                        </Badge>
                        <Badge
                          variant={doc.rag_status === "indexed" ? "primary" : "warm"}
                          className="font-mono text-[10px]"
                        >
                          {doc.rag_status === "indexed"
                            ? `${doc.indexed_chunks} chunks`
                            : doc.rag_status}
                        </Badge>
                      </div>
                      <p className="truncate font-mono text-xs text-[var(--muted-foreground)]">
                        {doc.filename} · {formatBytes(doc.file_size)} · Owner:{" "}
                        {doc.owner_email} · Shared: {doc.shared_user_count}
                      </p>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => setGrantDoc(doc)}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Grant Access
                    </Button>
                  </div>
                ))}
              </div>
            )
          ) : permissions.length === 0 ? (
            <EmptyState
              icon={KeyRound}
              title="No Shared Permissions"
              description="All workspace documents are currently private. Assign sharing access from the Documents tab."
            />
          ) : (
            <div className="space-y-3">
              {permissions.map((perm) => (
                <div
                  key={perm.permission_id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border)]/85 bg-white/75 p-4 dark:border-white/[0.08] dark:bg-white/[0.025] sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-[var(--foreground)]">
                        {perm.document_filename}
                      </span>
                      <Badge variant="primary" className="capitalize text-[10px]">
                        {perm.access_level}
                      </Badge>
                    </div>
                    <p className="truncate font-mono text-xs text-[var(--muted-foreground)]">
                      Owner: {perm.owner_email} → Shared with: {perm.shared_with_email}
                    </p>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() => void handleRevokePermission(perm.permission_id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Revoke
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(grantDoc)}
        onClose={() => setGrantDoc(null)}
        title={grantDoc ? `Assign Access: ${grantDoc.filename}` : "Grant Access"}
        description="Assign viewer or editor access to any active user via admin override."
      >
        <form onSubmit={handleGrantSubmit} className="space-y-4">
          <FormField id="admin-grant-email" label="Target User Email">
            <Input
              id="admin-grant-email"
              type="email"
              value={grantEmail}
              onChange={(e) => setGrantEmail(e.target.value)}
              placeholder="member@nexora.ai"
              required
            />
          </FormField>

          <FormField id="admin-grant-level" label="Access Level">
            <select
              id="admin-grant-level"
              value={grantLevel}
              onChange={(e) => setGrantLevel(e.target.value as "viewer" | "editor")}
              className="h-10 w-full rounded-full border border-[var(--border)] bg-white/90 px-3.5 text-sm text-[var(--foreground)] dark:border-white/[0.12] dark:bg-white/[0.04] dark:text-white"
            >
              <option value="viewer" className="dark:bg-[#0b0e16]">Viewer (Read & RAG Search)</option>
              <option value="editor" className="dark:bg-[#0b0e16]">Editor (Read, Search & Re-index)</option>
            </select>
          </FormField>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setGrantDoc(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={granting}>
              Grant Permission
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
