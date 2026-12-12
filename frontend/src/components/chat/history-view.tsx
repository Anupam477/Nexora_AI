"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  History,
  MessageSquarePlus,
  Pencil,
  Search,
  Trash2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/ui/state-views";
import {
  ApiError,
  deleteConversation,
  fetchConversations,
  renameConversation,
} from "@/lib/api";
import { formatRelativeTime } from "@/lib/formatters";
import type { ConversationSummary } from "@/types/chat";

/** Dedicated searchable Chat History manager page */
export function HistoryView() {
  const router = useRouter();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ConversationSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const list = await fetchConversations();
      setConversations(list);
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Chat history load nahi ho paayi."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const list = await fetchConversations();
        if (active) setConversations(list);
      } catch (err) {
        if (active) {
          setError(
            err instanceof ApiError ? err.message : "Chat history load nahi ho paayi."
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
  }, []);

  const handleSaveRename = async (id: string) => {
    const cleaned = renameText.trim();
    if (!cleaned) {
      setRenamingId(null);
      return;
    }
    try {
      const updated = await renameConversation(id, cleaned);
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, title: updated.title } : c))
      );
    } finally {
      setRenamingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteConversation(deleteTarget.id);
      setConversations((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Conversation delete nahi ho paayi."
      );
    } finally {
      setDeleting(false);
    }
  };

  const filtered = conversations.filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      (item.last_message_preview ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Saved Conversations ({filtered.length})</CardTitle>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                Apne pichhle AI Chat threads search, rename, resume ya delete karein.
              </p>
            </div>
            <Link
              href="/chat"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              <MessageSquarePlus className="h-4 w-4" />
              New AI Chat
            </Link>
          </div>

          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations or message previews..."
              className="pl-9"
              aria-label="Search chat history"
            />
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <LoadingState rows={3} />
          ) : error ? (
            <ErrorState message={error} onRetry={() => void loadHistory()} />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={History}
              title="No Conversations Yet"
              description="AI Chat mein apna pehla sawaal poochhein — har thread yahan save ho jayega."
              actionLabel="Open AI Chat"
              onAction={() => router.push("/chat")}
            />
          ) : (
            <div className="space-y-3">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--background)]/65 p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    {renamingId === item.id ? (
                      <div className="flex max-w-sm items-center gap-2">
                        <Input
                          autoFocus
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") void handleSaveRename(item.id);
                            if (e.key === "Escape") setRenamingId(null);
                          }}
                          className="h-8 text-xs"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          onClick={() => void handleSaveRename(item.id)}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate font-[family-name:var(--font-jakarta)] text-sm font-semibold text-[var(--foreground)]">
                          {item.title}
                        </h3>
                        <Badge variant="surface" className="font-mono text-[10px]">
                          {item.message_count} messages
                        </Badge>
                        <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
                          {formatRelativeTime(item.updated_at)}
                        </span>
                      </div>
                    )}

                    {item.last_message_preview ? (
                      <p className="truncate text-xs text-[var(--muted-foreground)]">
                        {item.last_message_preview}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/chat/${item.id}`}
                      className={buttonVariants({ variant: "secondary", size: "sm" })}
                    >
                      Open
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setRenamingId(item.id);
                        setRenameText(item.title);
                      }}
                      aria-label={`Rename ${item.title}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Conversation?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" aur iske saare messages permanently delete ho jayenge.`
            : undefined
        }
      >
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            isLoading={deleting}
            onClick={() => void handleConfirmDelete()}
          >
            {deleting ? "Deleting..." : "Delete"}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
