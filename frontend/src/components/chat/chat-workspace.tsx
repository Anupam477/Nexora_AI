"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  Check,
  FileSpreadsheet,
  FileText,
  Filter,
  FolderOpen,
  MessageSquarePlus,
  MessagesSquare,
  Pencil,
  SendHorizontal,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";

import { ChatMarkdown } from "@/components/chat/chat-markdown";
import { SourceInspectorPanel } from "@/components/chat/source-inspector-panel";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/state-views";
import {
  ApiError,
  askChatQuestion,
  deleteConversation,
  fetchConversationDetail,
  fetchConversations,
  fetchDocuments,
  renameConversation,
} from "@/lib/api";
import { formatRelativeTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type {
  ChatMessage,
  CitationItem,
  ConversationSummary,
} from "@/types/chat";
import type { DocumentItem } from "@/types/document";

interface ChatWorkspaceProps {
  initialConversationId?: string;
}

const STARTER_PROMPTS = [
  "Summarize the key takeaways from my uploaded documents.",
  "What important metrics, dates, or financial numbers are mentioned?",
  "List any policies, rules, or action items found in these files.",
];

/** Filter displayed citations to labels actually referenced in the message text when present. */
function getDisplayCitations(msg: ChatMessage): CitationItem[] {
  if (msg.citations.length === 0) return [];
  const referenced = new Set<string>();
  const matches = msg.content.matchAll(/\[(S\d+(?:\s*,\s*S\d+)*)\]/g);
  for (const match of matches) {
    const labels = match[1].match(/S\d+/g);
    if (labels) {
      for (const label of labels) referenced.add(label);
    }
  }
  if (referenced.size === 0) return msg.citations;
  const matched = msg.citations.filter((c) => referenced.has(c.citation_label));
  return matched.length > 0 ? matched : msg.citations;
}

/**
 * 3-Pane Enterprise RAG Chat Workspace:
 * Left: Conversations | Center: Q&A Stream + Citations | Right: Source Inspector.
 */
export function ChatWorkspace({ initialConversationId }: ChatWorkspaceProps) {
  const router = useRouter();
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvoId, setActiveConvoId] = useState<string | null>(
    initialConversationId ?? null
  );
  const [activeTitle, setActiveTitle] = useState<string>("New Conversation");
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [indexedDocs, setIndexedDocs] = useState<DocumentItem[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [scopeOpen, setScopeOpen] = useState(false);

  const [threadsDrawerOpen, setThreadsDrawerOpen] = useState(false);
  const [sourcesDrawerOpen, setSourcesDrawerOpen] = useState(false);

  const [activeCitations, setActiveCitations] = useState<CitationItem[]>([]);
  const [selectedCitationLabel, setSelectedCitationLabel] = useState<string | null>(null);

  const [question, setQuestion] = useState("");
  const [lastRewrittenQuery, setLastRewrittenQuery] = useState<string | null>(null);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");

  const selectLatestCitations = useCallback((msgs: ChatMessage[]) => {
    const lastGrounded = [...msgs]
      .reverse()
      .find((m) => m.role === "assistant" && getDisplayCitations(m).length > 0);
    if (lastGrounded) {
      const displayCitations = getDisplayCitations(lastGrounded);
      setActiveCitations(displayCitations);
      setSelectedCitationLabel(displayCitations[0]?.citation_label ?? null);
    } else {
      setActiveCitations([]);
      setSelectedCitationLabel(null);
    }
  }, []);

  const loadSidebarAndDocs = useCallback(async () => {
    const [convos, docs] = await Promise.all([
      fetchConversations(),
      fetchDocuments({ status: "ready" }),
    ]);
    setConversations(convos);
    setIndexedDocs(docs.filter((doc) => doc.rag_status === "indexed"));
    return convos;
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const convos = await loadSidebarAndDocs();
        if (!active) return;

        const targetId = initialConversationId ?? convos[0]?.id ?? null;
        if (targetId) {
          setActiveConvoId(targetId);
          const detail = await fetchConversationDetail(targetId);
          if (!active) return;
          setActiveTitle(detail.title);
          setMessages(detail.messages);
          setSelectedDocIds(detail.selected_doc_ids);
          selectLatestCitations(detail.messages);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Failed to load AI Chat workspace."
          );
        }
      } finally {
        if (active) setLoadingInit(false);
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [initialConversationId, loadSidebarAndDocs, selectLatestCitations]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const handleOpenConversation = async (convoId: string) => {
    setThreadsDrawerOpen(false);
    setLoadingThread(true);
    setError(null);
    try {
      const detail = await fetchConversationDetail(convoId);
      setActiveConvoId(detail.id);
      setActiveTitle(detail.title);
      setMessages(detail.messages);
      setSelectedDocIds(detail.selected_doc_ids);
      selectLatestCitations(detail.messages);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load conversation."
      );
    } finally {
      setLoadingThread(false);
    }
  };

  const handleNewChat = () => {
    setThreadsDrawerOpen(false);
    setActiveConvoId(null);
    setActiveTitle("New Conversation");
    setMessages([]);
    setActiveCitations([]);
    setSelectedCitationLabel(null);
    setLastRewrittenQuery(null);
    setError(null);
    if (initialConversationId) {
      router.push("/chat");
    }
  };

  const handleSendQuestion = async (overrideText?: string) => {
    const text = (overrideText ?? question).trim();
    if (text.length < 2 || sending) return;

    setSending(true);
    setError(null);
    setLastRewrittenQuery(null);
    if (!overrideText) setQuestion("");

    try {
      const res = await askChatQuestion({
        question: text,
        conversation_id: activeConvoId,
        document_ids: selectedDocIds,
      });

      setActiveConvoId(res.conversation_id);
      setActiveTitle(res.conversation_title);
      setLastRewrittenQuery(res.rewritten_query);
      setMessages((prev) => [...prev, res.user_message, res.assistant_message]);

      const replyCitations = getDisplayCitations(res.assistant_message);
      if (replyCitations.length > 0) {
        setActiveCitations(replyCitations);
        setSelectedCitationLabel(replyCitations[0]?.citation_label ?? null);
      } else {
        setActiveCitations([]);
        setSelectedCitationLabel(null);
      }

      const updatedList = await fetchConversations();
      setConversations(updatedList);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to generate answer."
      );
      if (!overrideText) setQuestion(text);
    } finally {
      setSending(false);
    }
  };

  const handleSaveRename = async (convoId: string) => {
    const trimmed = renameText.trim();
    if (!trimmed) {
      setRenamingId(null);
      return;
    }
    try {
      const updated = await renameConversation(convoId, trimmed);
      setConversations((prev) =>
        prev.map((c) => (c.id === convoId ? { ...c, title: updated.title } : c))
      );
      if (activeConvoId === convoId) {
        setActiveTitle(updated.title);
      }
    } finally {
      setRenamingId(null);
    }
  };

  const handleDeleteConversation = async (convoId: string) => {
    try {
      await deleteConversation(convoId);
      setConversations((prev) => prev.filter((c) => c.id !== convoId));
      if (activeConvoId === convoId) {
        handleNewChat();
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to delete conversation."
      );
    }
  };

  const handleCitationClick = (msg: ChatMessage, label: string) => {
    setActiveCitations(getDisplayCitations(msg));
    setSelectedCitationLabel(label);
    if (typeof window !== "undefined" && window.innerWidth < 1280) {
      setSourcesDrawerOpen(true);
    }
  };

  const toggleDocScope = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  if (loadingInit) {
    return <LoadingState label="Loading AI Chat workspace..." rows={4} />;
  }

  const threadsListContent = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b border-[var(--border)] p-3.5">
        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={handleNewChat}
          className="w-full"
        >
          <MessageSquarePlus className="h-4 w-4" />
          New Chat
        </Button>
      </div>

      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3">
        {conversations.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--muted-foreground)]">
            Your conversations will appear here.
          </p>
        ) : (
          conversations.map((convo) => {
            const active = convo.id === activeConvoId;
            const isRenaming = renamingId === convo.id;

            return (
              <div
                key={convo.id}
                className={cn(
                  "group rounded-xl border p-2.5 transition-colors",
                  active
                    ? "border-[var(--primary)] bg-[var(--primary)]/20"
                    : "border-transparent hover:bg-[var(--surface)]/70"
                )}
              >
                {isRenaming ? (
                  <div className="flex items-center gap-1.5">
                    <Input
                      autoFocus
                      value={renameText}
                      onChange={(e) => setRenameText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void handleSaveRename(convo.id);
                        if (e.key === "Escape") setRenamingId(null);
                      }}
                      className="h-8 text-xs"
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="primary"
                      onClick={() => void handleSaveRename(convo.id)}
                      aria-label="Save title"
                      className="h-8 w-8 shrink-0"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void handleOpenConversation(convo.id)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p className="truncate text-xs font-semibold text-[var(--foreground)]">
                        {convo.title}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-[var(--muted-foreground)]">
                        {convo.message_count} msgs · {formatRelativeTime(convo.updated_at)}
                      </p>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5 opacity-80 sm:opacity-0 sm:group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(convo.id);
                          setRenameText(convo.title);
                        }}
                        aria-label={`Rename ${convo.title}`}
                        className="rounded p-1 text-[var(--muted-foreground)] hover:bg-[var(--card)] hover:text-[var(--foreground)]"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteConversation(convo.id)}
                        aria-label={`Delete ${convo.title}`}
                        className="rounded p-1 text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-[calc(100dvh-11.5rem)] min-h-[500px] overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--card)] shadow-sm">
      {/* Left Pane: Desktop Conversations Sidebar */}
      <aside className="hidden w-64 min-h-0 shrink-0 border-r border-[var(--border)] bg-[var(--surface)]/35 md:flex md:flex-col">
        {threadsListContent}
      </aside>

      {/* Center Pane: Conversation & Composer */}
      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Chat Top Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--card)] px-4 py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setThreadsDrawerOpen(true)}
              className="shrink-0 md:hidden"
            >
              <MessagesSquare className="h-3.5 w-3.5" />
              Chats
            </Button>
            <h2 className="truncate font-[family-name:var(--font-jakarta)] text-sm font-semibold text-[var(--foreground)]">
              {activeTitle}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setScopeOpen(true)}
            >
              <Filter className="h-3.5 w-3.5" />
              {selectedDocIds.length > 0
                ? `${selectedDocIds.length} Doc(s)`
                : `All Indexed (${indexedDocs.length})`}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSourcesDrawerOpen(true)}
              className="xl:hidden"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Sources ({activeCitations.length})
            </Button>
          </div>
        </div>

        {/* Messages Stream */}
        <div
          ref={scrollRef}
          className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6"
        >
          {loadingThread ? (
            <LoadingState label="Loading conversation..." rows={3} />
          ) : messages.length === 0 ? (
            <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-3xl bg-gradient-to-br from-[#8db9f0]/40 via-[#e9e8f8] to-[#f5b69e]/40 text-[var(--primary-deep)]">
                <Sparkles className="h-7 w-7" />
              </div>
              <h3 className="mt-4 font-[family-name:var(--font-jakarta)] text-xl font-bold text-[var(--foreground)]">
                Ask Nexora AI Anything in Your Docs
              </h3>
              <p className="mt-1.5 text-sm text-[var(--muted-foreground)]">
                {indexedDocs.length > 0
                  ? `${indexedDocs.length} indexed document(s) ready. Every answer includes verifiable page citations.`
                  : "No indexed documents available yet. Go to Documents to upload and index PDF, DOCX, or Excel files first."}
              </p>

              {indexedDocs.length === 0 ? (
                <Link
                  href="/documents"
                  className={cn(
                    buttonVariants({ variant: "primary", size: "md" }),
                    "mt-5"
                  )}
                >
                  <FolderOpen className="h-4 w-4" />
                  Upload & Index Documents
                </Link>
              ) : (
                <div className="mt-6 grid w-full gap-2.5">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void handleSendQuestion(prompt)}
                      className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/50 px-4 py-3 text-left text-xs font-medium text-[var(--foreground)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--surface)] cursor-pointer sm:text-sm"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === "user";

              return (
                <div
                  key={msg.id}
                  className={cn("flex", isUser ? "justify-end" : "justify-start")}
                >
                  <div
                    className={cn(
                      "max-w-[88%] rounded-2xl border px-4 py-3.5 sm:max-w-[78%]",
                      isUser
                        ? "border-[var(--primary)]/50 bg-[var(--primary)]/25 text-[var(--foreground)]"
                        : "border-[var(--border)] bg-[var(--surface)]/65 text-[var(--foreground)]"
                    )}
                  >
                    {!isUser ? (
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Badge
                            variant={msg.is_grounded ? "success" : "warm"}
                            className="text-[10px]"
                          >
                            {msg.is_grounded ? (
                              "Document Grounded"
                            ) : (
                              <>
                                <ShieldAlert className="h-3 w-3" />
                                Out of Context
                              </>
                            )}
                          </Badge>
                          {msg.latency_ms !== null ? (
                            <span className="font-mono text-[10px] text-[var(--muted-foreground)]">
                              {msg.latency_ms} ms
                            </span>
                          ) : null}
                        </div>
                      </div>
                    ) : null}

                    {isUser ? (
                      <div className="whitespace-pre-wrap text-sm leading-relaxed">
                        {msg.content}
                      </div>
                    ) : (
                      (() => {
                        const displayCitations = getDisplayCitations(msg);
                        const validLabels = new Set(
                          displayCitations.map((c) => c.citation_label)
                        );
                        return (
                          <ChatMarkdown
                            content={msg.content}
                            validLabels={validLabels}
                            onCitationClick={(label) =>
                              handleCitationClick(msg, label)
                            }
                          />
                        );
                      })()
                    )}

                    {!isUser
                      ? (() => {
                          const displayCitations = getDisplayCitations(msg);
                          if (displayCitations.length === 0) return null;
                          return (
                            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-2.5">
                              <span className="text-[11px] font-medium text-[var(--muted-foreground)]">
                                Sources:
                              </span>
                              {displayCitations.map((cit) => {
                                const isSelected =
                                  selectedCitationLabel === cit.citation_label &&
                                  activeCitations.some(
                                    (c) =>
                                      c.document_id === cit.document_id &&
                                      c.chunk_index === cit.chunk_index
                                  );
                                const CitIcon =
                                  cit.file_type === "xlsx"
                                    ? FileSpreadsheet
                                    : FileText;
                                return (
                                  <button
                                    key={`${msg.id}-${cit.citation_label}-${cit.chunk_index}`}
                                    type="button"
                                    onClick={() =>
                                      handleCitationClick(msg, cit.citation_label)
                                    }
                                    className={cn(
                                      "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-left font-mono text-[11px] font-semibold transition-colors cursor-pointer",
                                      isSelected
                                        ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                                        : "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:border-[var(--primary)]"
                                    )}
                                  >
                                    <CitIcon className="h-3 w-3 shrink-0" />
                                    [{cit.citation_label}] {cit.filename} ·{" "}
                                    {cit.sheet_name
                                      ? cit.sheet_name
                                      : `p.${cit.page_number}`}
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })()
                      : null}
                  </div>
                </div>
              );
            })
          )}

          {sending ? (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/75 px-4 py-3 text-xs font-medium text-[var(--muted-foreground)]">
                <span className="flex gap-1">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-[var(--primary)] [animation-delay:-0.2s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-[var(--primary)] [animation-delay:-0.1s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-[var(--warm)]" />
                </span>
                Searching pgvector & generating cited answer...
              </div>
            </div>
          ) : null}
        </div>

        {/* Error Banner */}
        {lastRewrittenQuery ? (
          <div className="mx-4 mb-2 flex items-center gap-2 rounded-xl border border-[var(--primary)]/50 bg-[var(--primary)]/15 px-3 py-1.5 text-[11px] text-[var(--foreground)]">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--primary-deep)]" />
            <span className="truncate">
              <strong>Query Rewritten:</strong> &ldquo;{lastRewrittenQuery}&rdquo; (Hybrid + Reranked)
            </span>
          </div>
        ) : null}

        {error ? (
          <div className="mx-4 mb-2 flex items-start gap-2 rounded-2xl border border-[var(--danger-fg)]/30 bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger-fg)]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSendQuestion();
          }}
          className="border-t border-[var(--border)] bg-[var(--card)] p-3.5 sm:p-4"
        >
          <div className="flex items-end gap-2.5">
            <textarea
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleSendQuestion();
                }
              }}
              placeholder="Ask a question about your uploaded documents... (Enter to send)"
              aria-label="Ask AI Chat question"
              className="max-h-36 min-h-[44px] flex-1 resize-none rounded-2xl border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus-visible:border-[var(--primary)] focus-visible:outline-none"
            />
            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={sending}
              disabled={question.trim().length < 2}
            >
              <SendHorizontal className="h-4 w-4" />
              <span className="hidden sm:inline">Ask</span>
            </Button>
          </div>
        </form>
      </section>

      {/* Right Pane: Desktop Source Inspector */}
      <aside className="hidden w-80 min-h-0 shrink-0 border-l border-[var(--border)] bg-[var(--surface)]/30 xl:flex xl:flex-col">
        <SourceInspectorPanel
          citations={activeCitations}
          selectedLabel={selectedCitationLabel}
          onSelectCitation={(label) => setSelectedCitationLabel(label)}
        />
      </aside>

      {/* Document Scope Filter Dialog */}
      <Dialog
        open={scopeOpen}
        onClose={() => setScopeOpen(false)}
        title="Filter Document Scope"
        description="Select specific documents to query or leave all indexed files selected."
      >
        <div className="space-y-4">
          {indexedDocs.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)]">
              No indexed documents found.
            </p>
          ) : (
            <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
              {indexedDocs.map((doc) => {
                const checked = selectedDocIds.includes(doc.id);
                return (
                  <label
                    key={doc.id}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)]/45 px-3 py-2.5 text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDocScope(doc.id)}
                        className="h-4 w-4 accent-[#3b76c4]"
                      />
                      <span className="truncate font-medium text-[var(--foreground)]">
                        {doc.title}
                      </span>
                    </div>
                    <Badge variant="surface" className="font-mono text-[10px]">
                      {doc.indexed_chunks} chunks
                    </Badge>
                  </label>
                );
              })}
            </div>
          )}

          <div className="flex justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSelectedDocIds([])}
            >
              Reset (All Docs)
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setScopeOpen(false)}
            >
              Apply Scope
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Mobile Conversations Dialog */}
      <Dialog
        open={threadsDrawerOpen}
        onClose={() => setThreadsDrawerOpen(false)}
        title="Conversations"
      >
        <div className="h-80">{threadsListContent}</div>
      </Dialog>

      {/* Mobile/Tablet Source Inspector Dialog */}
      <Dialog
        open={sourcesDrawerOpen}
        onClose={() => setSourcesDrawerOpen(false)}
        title="Source Citations"
      >
        <div className="h-80">
          <SourceInspectorPanel
            citations={activeCitations}
            selectedLabel={selectedCitationLabel}
            onSelectCitation={(label) => setSelectedCitationLabel(label)}
          />
        </div>
      </Dialog>
    </div>
  );
}
