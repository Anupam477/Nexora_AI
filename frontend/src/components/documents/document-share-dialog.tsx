"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Trash2, UserPlus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormField, Input } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/state-views";
import {
  ApiError,
  fetchDocumentPermissions,
  revokeDocumentPermission,
  shareDocument,
} from "@/lib/api";
import type { DocumentItem, DocumentPermissionItem } from "@/types/document";

interface DocumentShareDialogProps {
  document: DocumentItem | null;
  onClose: () => void;
}

/** Owner-only modal to grant or revoke per-document user permissions */
export function DocumentShareDialog({
  document,
  onClose,
}: DocumentShareDialogProps) {
  const [permissions, setPermissions] = useState<DocumentPermissionItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [accessLevel, setAccessLevel] = useState<"viewer" | "editor">("viewer");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!document) return;
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const list = await fetchDocumentPermissions(document!.id);
        if (active) setPermissions(list);
      } catch (err) {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Permissions load nahi ho paayin."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [document]);

  const handleShare = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!document || !email.trim()) return;
    setSubmitting(true);
    setError(null);

    try {
      const updated = await shareDocument(
        document.id,
        email.trim(),
        accessLevel
      );
      setPermissions((prev) => {
        const withoutSame = prev.filter((item) => item.id !== updated.id);
        return [updated, ...withoutSame];
      });
      setEmail("");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Permission grant karne mein error aaya."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (permissionId: string) => {
    if (!document) return;
    setError(null);
    try {
      await revokeDocumentPermission(document.id, permissionId);
      setPermissions((prev) => prev.filter((item) => item.id !== permissionId));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Permission revoke nahi ho paayi."
      );
    }
  };

  return (
    <Dialog
      open={Boolean(document)}
      onClose={onClose}
      title={document ? `Share "${document.title}"` : "Document Permissions"}
      description="Sirf selected users ko is document ka viewer ya editor access dein."
    >
      <div className="space-y-5">
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-[var(--danger-fg)]/30 bg-[var(--danger-bg)] p-3 text-xs font-medium text-[var(--danger-fg)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <form onSubmit={handleShare} className="space-y-3">
          <FormField id="share-email" label="Workspace User Email">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="share-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="colleague@nexora.ai"
                required
              />
              <select
                aria-label="Access level"
                value={accessLevel}
                onChange={(e) =>
                  setAccessLevel(e.target.value as "viewer" | "editor")
                }
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-sm text-[var(--foreground)]"
              >
                <option value="viewer">Viewer</option>
                <option value="editor">Editor</option>
              </select>
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={submitting}
              >
                <UserPlus className="h-4 w-4" />
                Share
              </Button>
            </div>
          </FormField>
        </form>

        <div className="space-y-2 border-t border-[var(--border)] pt-4">
          <p className="font-mono text-[11px] font-semibold text-[var(--muted-foreground)] uppercase">
            Users With Access
          </p>

          {loading ? (
            <LoadingState rows={2} />
          ) : permissions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--muted-foreground)]">
              Abhi yeh document private hai — kisi ke saath share nahi kiya gaya.
            </p>
          ) : (
            <ul className="max-h-52 space-y-2 overflow-y-auto">
              {permissions.map((perm) => (
                <li
                  key={perm.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)]/45 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--foreground)]">
                      {perm.user_name}
                    </p>
                    <p className="truncate text-[11px] text-[var(--muted-foreground)]">
                      {perm.user_email}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="primary" className="capitalize text-[10px]">
                      {perm.access_level}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => void handleRevoke(perm.id)}
                      aria-label={`Revoke access for ${perm.user_email}`}
                      className="rounded-lg p-1.5 text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Dialog>
  );
}
