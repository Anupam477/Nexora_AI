"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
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
import {
  adminGrantDocumentPermission,
  adminRevokeDocumentPermission,
  ApiError,
  fetchAdminDocuments,
  fetchAdminOverview,
  fetchAdminPermissions,
  fetchAdminUsers,
  updateAdminUserRole,
  updateAdminUserStatus,
} from "@/lib/api";
import { formatBytes, formatRelativeTime } from "@/lib/formatters";
import type {
  AdminDocumentItem,
  AdminOverview,
  AdminPermissionEntry,
  AdminUserItem,
} from "@/types/admin";

type AdminTab = "users" | "documents" | "permissions";

/** Admin-only workspace control panel for users, documents, and permissions */
export function AdminView() {
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>("users");

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [documents, setDocuments] = useState<AdminDocumentItem[]>([]);
  const [permissions, setPermissions] = useState<AdminPermissionEntry[]>([]);

  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [grantDoc, setGrantDoc] = useState<AdminDocumentItem | null>(null);
  const [grantEmail, setGrantEmail] = useState("");
  const [grantLevel, setGrantLevel] = useState<"viewer" | "editor">("viewer");
  const [granting, setGranting] = useState(false);

  const isAdmin = currentUser?.role === "admin";

  const loadAll = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    try {
      const [ov, us, ds, ps] = await Promise.all([
        fetchAdminOverview(),
        fetchAdminUsers(search),
        fetchAdminDocuments(search),
        fetchAdminPermissions(),
      ]);
      setOverview(ov);
      setUsers(us);
      setDocuments(ds);
      setPermissions(ps);
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Admin data load nahi ho paaya."
      );
    } finally {
      setLoading(false);
    }
  }, [isAdmin, search]);

  useEffect(() => {
    if (!isAdmin) {
      return;
    }
    let active = true;
    async function init() {
      try {
        const [ov, us, ds, ps] = await Promise.all([
          fetchAdminOverview(),
          fetchAdminUsers(search),
          fetchAdminDocuments(search),
          fetchAdminPermissions(),
        ]);
        if (active) {
          setOverview(ov);
          setUsers(us);
          setDocuments(ds);
          setPermissions(ps);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof ApiError ? err.message : "Admin data load nahi ho paaya."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [isAdmin, search]);

  if (currentUser && !isAdmin) {
    return (
      <Card className="border-[var(--warm)] bg-[var(--warm)]/15">
        <CardContent className="flex flex-col items-start gap-4 pt-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--warm)]/45 text-[var(--warm-foreground)] dark:text-[#ffd9cb]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h2 className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-[var(--foreground)]">
              Admin Access Required
            </h2>
            <p className="text-sm text-[var(--muted-foreground)]">
              Aapka current role <code className="font-mono">{currentUser.role}</code>{" "}
              hai. Admin Panel sirf <code className="font-mono">admin</code> role
              users ke liye accessible hai.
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

  const handleToggleRole = async (target: AdminUserItem) => {
    setActionError(null);
    const nextRole = target.role === "admin" ? "member" : "admin";
    try {
      const updated = await updateAdminUserRole(target.id, nextRole);
      setUsers((prev) => prev.map((u) => (u.id === target.id ? updated : u)));
      const ov = await fetchAdminOverview();
      setOverview(ov);
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Role update nahi ho paaya."
      );
    }
  };

  const handleToggleStatus = async (target: AdminUserItem) => {
    setActionError(null);
    try {
      const updated = await updateAdminUserStatus(target.id, !target.is_active);
      setUsers((prev) => prev.map((u) => (u.id === target.id ? updated : u)));
      const ov = await fetchAdminOverview();
      setOverview(ov);
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Status update nahi ho paaya."
      );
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
      await loadAll();
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Permission grant fail hui."
      );
    } finally {
      setGranting(false);
    }
  };

  const handleRevokePermission = async (permissionId: string) => {
    setActionError(null);
    try {
      await adminRevokeDocumentPermission(permissionId);
      await loadAll();
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Permission revoke fail hui."
      );
    }
  };

  if (loading) {
    return <LoadingState label="Loading admin console..." rows={4} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => void loadAll()} />;
  }

  return (
    <div className="space-y-6">
      {/* Admin KPI Strip */}
      {overview ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardContent className="pt-5">
              <span className="text-xs font-semibold text-[var(--muted-foreground)] uppercase">
                Users ({overview.active_users} Active)
              </span>
              <p className="mt-2 font-[family-name:var(--font-jakarta)] text-3xl font-extrabold">
                {overview.total_users}
              </p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                {overview.admin_count} Admin(s)
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5">
              <span className="text-xs font-semibold text-[var(--muted-foreground)] uppercase">
                Total Documents
              </span>
              <p className="mt-2 font-[family-name:var(--font-jakarta)] text-3xl font-extrabold">
                {overview.total_documents}
              </p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                {overview.total_chunks} indexed vector chunks
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5">
              <span className="text-xs font-semibold text-[var(--muted-foreground)] uppercase">
                AI Conversations
              </span>
              <p className="mt-2 font-[family-name:var(--font-jakarta)] text-3xl font-extrabold">
                {overview.total_conversations}
              </p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                Across workspace users
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5">
              <span className="text-xs font-semibold text-[var(--muted-foreground)] uppercase">
                Active Share Grants
              </span>
              <p className="mt-2 font-[family-name:var(--font-jakarta)] text-3xl font-extrabold">
                {overview.total_permissions}
              </p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                Per-document permissions
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-[var(--danger-fg)]/30 bg-[var(--danger-bg)] p-3.5 text-xs font-medium text-[var(--danger-fg)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      ) : null}

      {/* Main Tabbed Console */}
      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[var(--primary-deep)]" />
              <CardTitle>Workspace Governance</CardTitle>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadAll()}>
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
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--background)]/65 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <UserCheck className="h-4 w-4 text-[var(--primary-deep)]" />
                        <span className="text-sm font-semibold text-[var(--foreground)]">
                          {u.full_name}
                        </span>
                        <Badge
                          variant={u.role === "admin" ? "warm" : "primary"}
                          className="font-mono text-[10px] uppercase"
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
                      <p className="truncate font-mono text-xs text-[var(--muted-foreground)]">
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
                description="Workspace users ke upload kiye gaye sabhi documents yahan audit ke liye dikhenge."
              />
            ) : (
              <div className="space-y-3">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--background)]/65 p-4 sm:flex-row sm:items-center"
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
              description="Abhi sabhi documents private hain. Documents tab se kisi bhi file par access assign karein."
            />
          ) : (
            <div className="space-y-3">
              {permissions.map((perm) => (
                <div
                  key={perm.permission_id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--background)]/65 p-4 sm:flex-row sm:items-center"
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
        description="Admin override se kisi bhi active user ko viewer ya editor access dein."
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
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm text-[var(--foreground)]"
            >
              <option value="viewer">Viewer (Read & RAG Search)</option>
              <option value="editor">Editor (Read, Search & Re-index)</option>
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
