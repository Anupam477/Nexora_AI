"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  ArrowUp,
  BookOpen,
  Check,
  Filter,
  FolderOpen,
  MessageSquarePlus,
  MessagesSquare,
  Pencil,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

import {
  AuthCompanionOrb,
  type CompanionMood,
} from "@/components/auth/auth-companion-orb";
import { useAuth } from "@/components/auth/auth-provider";
import {
  ChatMessageItem,
  ChatThinkingIndicator,
  getDisplayCitations,
} from "@/components/chat/chat-message-item";
import { SourceInspectorPanel } from "@/components/chat/source-inspector-panel";
import { AlertBanner } from "@/components/ui/alert-banner";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/state-views";
import {
  askChatQuestionStream,
  deleteConversation,
  fetchConversationDetail,
  fetchConversations,
  fetchDocuments,
  renameConversation,
} from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";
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

const noopSubscribe = () => () => {};

function getGreetingSnapshot(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

function getGreetingServerSnapshot(): string {
  return "Good Day";
}

function createOptimisticUserMessage(
  seq: number,
  convoId: string | null,
  content: string
): ChatMessage {
  return {
    id: `temp-user-${seq}`,
    conversation_id: convoId ?? "pending",
    role: "user",
    content,
    citations: [],
    is_grounded: true,
    latency_ms: null,
    model_name: null,
    created_at: "",
  };
}

function getLatestCitationsState(msgs: ChatMessage[]): {
  citations: CitationItem[];
  selectedLabel: string | null;
} {
  const lastGrounded = [...msgs]
    .reverse()
    .find((m) => m.role === "assistant" && getDisplayCitations(m).length > 0);
  if (!lastGrounded) return { citations: [], selectedLabel: null };
  const citations = getDisplayCitations(lastGrounded);
  return { citations, selectedLabel: citations[0]?.citation_label ?? null };
}

/**
 * 3-Pane Enterprise RAG Chat Workspace:
 * Left: Animated Conversations Sidebar | Center: Grounded Q&A Stream + Composer | Right: Source Inspector.
 */
export function ChatWorkspace({ initialConversationId }: ChatWorkspaceProps) {
  const router = useRouter();
  const { user } = useAuth();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const tempSeqRef = useRef(0);
  const streamAbortRef = useRef<AbortController | null>(null);

  const greeting = useSyncExternalStore(
    noopSubscribe,
    getGreetingSnapshot,
    getGreetingServerSnapshot
  );
  const [composerFocused, setComposerFocused] = useState(false);
  const [desktopInspectorOpen, setDesktopInspectorOpen] = useState(false);

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [threadSearch, setThreadSearch] = useState("");
  const [activeConvoId, setActiveConvoId] = useState<string | null>(
    initialConversationId ?? null
  );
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
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const [convos, docs] = await Promise.all([
          fetchConversations(),
          fetchDocuments({ status: "ready" }),
        ]);
        if (!active) return;

        setConversations(convos);
        setIndexedDocs(docs.filter((doc) => doc.rag_status === "indexed"));

        const targetId = initialConversationId ?? convos[0]?.id ?? null;
        if (targetId) {
          setActiveConvoId(targetId);
          const detail = await fetchConversationDetail(targetId);
          if (!active) return;
          setMessages(detail.messages);
          setSelectedDocIds(detail.selected_doc_ids);
          const latest = getLatestCitationsState(detail.messages);
          setActiveCitations(latest.citations);
          setSelectedCitationLabel(latest.selectedLabel);
        }
      } catch (err) {
        if (active) {
          setError(getErrorMessage(err, "Failed to load AI Chat workspace."));
        }
      } finally {
        if (active) setLoadingInit(false);
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [initialConversationId]);

  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: streamingMsgId ? "auto" : "smooth",
      });
    }
  }, [messages, sending, streamingMsgId]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [question]);

  const handleOpenConversation = async (convoId: string) => {
    streamAbortRef.current?.abort();
    setStreamingMsgId(null);
    setSending(false);
    setThreadsDrawerOpen(false);
    setDesktopInspectorOpen(false);
    setLoadingThread(true);
    setError(null);
    setLastRewrittenQuery(null);
    try {
      const detail = await fetchConversationDetail(convoId);
      setActiveConvoId(detail.id);
      setMessages(detail.messages);
      setSelectedDocIds(detail.selected_doc_ids);
      const latest = getLatestCitationsState(detail.messages);
      setActiveCitations(latest.citations);
      setSelectedCitationLabel(latest.selectedLabel);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load conversation."));
    } finally {
      setLoadingThread(false);
    }
  };

  const handleNewChat = () => {
    streamAbortRef.current?.abort();
    setStreamingMsgId(null);
    setSending(false);
    setThreadsDrawerOpen(false);
    setDesktopInspectorOpen(false);
    setActiveConvoId(null);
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
    if (text.length < 2 || sending || streamingMsgId) return;

    streamAbortRef.current?.abort();
    const controller = new AbortController();
    streamAbortRef.current = controller;

    tempSeqRef.current += 1;
    const seq = tempSeqRef.current;
    const optimisticMsg = createOptimisticUserMessage(seq, activeConvoId, text);
    const tempUserId = optimisticMsg.id;
    const tempAssistantId = `temp-assistant-${seq}`;

    const priorConvoId = activeConvoId;
    let currentUserId = tempUserId;
    let activeStreamConvoId = activeConvoId ?? "pending";
    let targetStreamText = "";
    let revealedLen = 0;
    let assistantMounted = false;
    let pacerTimer: ReturnType<typeof setInterval> | null = null;

    const ensureAssistantMounted = () => {
      if (assistantMounted) return;
      assistantMounted = true;
      setStreamingMsgId(tempAssistantId);
      setMessages((prev) => [
        ...prev,
        {
          id: tempAssistantId,
          conversation_id: activeStreamConvoId,
          role: "assistant",
          content: "",
          citations: [],
          is_grounded: false,
          latency_ms: null,
          model_name: null,
          created_at: "",
        },
      ]);
    };

    const startPacer = () => {
      if (pacerTimer) return;
      pacerTimer = setInterval(() => {
        if (revealedLen >= targetStreamText.length) {
          if (pacerTimer) {
            clearInterval(pacerTimer);
            pacerTimer = null;
          }
          return;
        }
        const remaining = targetStreamText.length - revealedLen;
        const step = Math.max(2, Math.ceil(remaining / 5));
        revealedLen = Math.min(targetStreamText.length, revealedLen + step);
        const visibleText = targetStreamText.slice(0, revealedLen);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempAssistantId ? { ...m, content: visibleText } : m
          )
        );
      }, 16);
    };

    setSending(true);
    setError(null);
    setLastRewrittenQuery(null);
    setMessages((prev) => [...prev, optimisticMsg]);
    if (!overrideText) setQuestion("");

    try {
      const res = await askChatQuestionStream(
        {
          question: text,
          conversation_id: activeConvoId,
          document_ids: selectedDocIds,
        },
        {
          signal: controller.signal,
          onMeta: (meta) => {
            activeStreamConvoId = meta.conversation_id;
            setActiveConvoId(meta.conversation_id);
            setLastRewrittenQuery(meta.rewritten_query);
            currentUserId = meta.user_message.id;
            setMessages((prev) =>
              prev.map((m) => (m.id === tempUserId ? meta.user_message : m))
            );
          },
          onDelta: (delta) => {
            if (!delta) return;
            ensureAssistantMounted();
            targetStreamText += delta;
            startPacer();
          },
        }
      );

      if (pacerTimer) {
        clearInterval(pacerTimer);
        pacerTimer = null;
      }

      setActiveConvoId(res.conversation_id);
      setLastRewrittenQuery(res.rewritten_query);
      setMessages((prev) => [
        ...prev.filter(
          (m) =>
            m.id !== tempUserId &&
            m.id !== currentUserId &&
            m.id !== tempAssistantId
        ),
        res.user_message,
        res.assistant_message,
      ]);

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
      if (pacerTimer) {
        clearInterval(pacerTimer);
        pacerTimer = null;
      }
      if (controller.signal.aborted) return;
      if (priorConvoId === null) {
        setActiveConvoId(null);
      }
      setMessages((prev) =>
        prev.filter(
          (m) =>
            m.id !== tempUserId &&
            m.id !== currentUserId &&
            m.id !== tempAssistantId
        )
      );
      setError(getErrorMessage(err, "Failed to generate answer."));
      if (!overrideText) setQuestion(text);
    } finally {
      if (pacerTimer) {
        clearInterval(pacerTimer);
        pacerTimer = null;
      }
      if (streamAbortRef.current === controller) {
        streamAbortRef.current = null;
      }
      setStreamingMsgId(null);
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
      setError(getErrorMessage(err, "Failed to delete conversation."));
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

  const filteredConversations = conversations.filter((c) => {
    const q = threadSearch.trim().toLowerCase();
    return !q || c.title.toLowerCase().includes(q);
  });

  const renderThreadsList = (layoutPrefix: string) => (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 space-y-2.5 border-b border-[var(--border)]/75 p-3">
        <motion.button
          type="button"
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          onClick={handleNewChat}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--primary)]/50 bg-[var(--primary)]/18 px-3.5 py-2.5 text-xs font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--primary)]/28 cursor-pointer"
        >
          <MessageSquarePlus className="h-4 w-4 text-[var(--primary-deep)]" />
          New Chat
        </motion.button>

        {conversations.length > 3 ? (
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <input
              type="text"
              value={threadSearch}
              onChange={(e) => setThreadSearch(e.target.value)}
              placeholder="Filter threads..."
              aria-label="Filter conversations"
              className="h-8 w-full rounded-lg border border-[var(--border)]/70 bg-[var(--background)]/60 pr-2.5 pl-8 text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--primary)] focus:outline-none"
            />
          </div>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2.5">
        {filteredConversations.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--muted-foreground)]">
            {conversations.length === 0
              ? "Your conversations will appear here."
              : "No matching threads found."}
          </p>
        ) : (
          filteredConversations.map((convo) => {
            const active = convo.id === activeConvoId;
            const isRenaming = renamingId === convo.id;

            return (
              <div
                key={convo.id}
                className={cn(
                  "group relative rounded-xl px-2.5 py-2 transition-colors",
                  active
                    ? "text-[var(--foreground)]"
                    : "text-[var(--muted-foreground)] hover:bg-[var(--surface)]/55 hover:text-[var(--foreground)]"
                )}
              >
                {active ? (
                  <motion.div
                    layoutId={`${layoutPrefix}-active-chat-thread`}
                    transition={{ type: "spring", stiffness: 360, damping: 32 }}
                    className="absolute inset-0 rounded-xl border border-[var(--primary)]/50 bg-[var(--primary)]/14"
                  />
                ) : null}

                {active ? (
                  <span className="absolute top-2 bottom-2 left-0.5 w-1 rounded-full bg-[var(--primary-deep)]" />
                ) : null}

                <div className="relative z-10">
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
                    <div className="flex items-start justify-between gap-2 pl-1">
                      <button
                        type="button"
                        onClick={() => void handleOpenConversation(convo.id)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <p className="truncate font-[family-name:var(--font-outfit)] text-xs font-semibold text-[var(--foreground)] dark:text-white">
                          {convo.title}
                        </p>
                        <p className="mt-0.5 font-[family-name:var(--font-space)] font-medium tracking-wide text-[10px] text-[var(--muted-foreground)]">
                          {convo.message_count} msgs · {formatRelativeTime(convo.updated_at)}
                        </p>
                      </button>

                      <div className="flex shrink-0 items-center gap-0.5 opacity-80 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(convo.id);
                            setRenameText(convo.title);
                          }}
                          aria-label={`Rename ${convo.title}`}
                          className="rounded p-1 text-[var(--muted-foreground)] hover:bg-[var(--card)] hover:text-[var(--foreground)] cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteConversation(convo.id)}
                          aria-label={`Delete ${convo.title}`}
                          className="rounded p-1 text-[var(--danger-fg)] hover:bg-[var(--danger-bg)] cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  const scopeLabel =
    selectedDocIds.length > 0
      ? `${selectedDocIds.length} Doc(s)`
      : `All Indexed (${indexedDocs.length})`;

  const firstName = user?.full_name?.trim().split(/\s+/)[0] || "there";
  const isTyping = (composerFocused || question.trim().length > 0) && !sending;
  const orbMood: CompanionMood = sending
    ? "thinking"
    : isTyping
      ? "typing"
      : "idle";
  const orbLookX = isTyping
    ? Math.min(1, question.length / 42) * 1.5 - 0.75
    : 0;
  const showDesktopInspector = activeCitations.length > 0 || desktopInspectorOpen;

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-[calc(100dvh-10.25rem)] min-h-[520px] overflow-hidden rounded-[28px] border border-[var(--border)]/90 bg-white/90 shadow-[0_20px_50px_-24px_rgba(37,79,141,0.18),inset_0_1px_1px_rgba(255,255,255,0.95)] backdrop-blur-xl dark:border-white/[0.1] dark:bg-[#090b11]/88 dark:shadow-[0_24px_64px_-16px_rgba(0,0,0,0.88),inset_0_0_28px_rgba(255,255,255,0.035)]">
        {/* Left Pane: Desktop Conversations Sidebar */}
        <aside className="hidden w-64 min-h-0 shrink-0 border-r border-[var(--border)]/75 bg-[var(--surface)]/30 md:flex md:flex-col dark:border-white/[0.08] dark:bg-white/[0.015]">
          {renderThreadsList("desktop")}
        </aside>

        {/* Center Pane: Centered Conversation & Composer */}
        <section className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          {/* Chat Top Header */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)]/75 bg-white/70 px-4 py-2.5 backdrop-blur-md dark:border-white/[0.08] dark:bg-white/[0.02]">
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
              <AuthCompanionOrb
                size="sm"
                mood={orbMood}
                lookX={orbLookX}
              />
              <h2 className="font-[family-name:var(--font-outfit)] text-sm font-bold tracking-wide text-[var(--foreground)] dark:text-white">
                LUNA
              </h2>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setScopeOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-white/80 px-3 py-1.5 font-[family-name:var(--font-outfit)] text-xs font-medium text-[var(--foreground)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--surface)] dark:border-white/[0.12] dark:bg-white/[0.04] dark:text-white/85 dark:hover:border-white/25 cursor-pointer"
              >
                <Filter className="h-3.5 w-3.5 text-[#2563eb] dark:text-[#8db9f0]" />
                <span>{scopeLabel}</span>
              </button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (typeof window !== "undefined" && window.innerWidth >= 1280) {
                    setDesktopInspectorOpen((prev) => !prev);
                  } else {
                    setSourcesDrawerOpen(true);
                  }
                }}
                className={activeCitations.length === 0 ? "xl:inline-flex" : "xl:hidden"}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Sources ({activeCitations.length})
              </Button>
            </div>
          </div>

          {/* Messages Stream */}
          <div
            ref={scrollRef}
            className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-6 sm:px-6"
          >
            {loadingThread ? (
              <div className="mx-auto w-full max-w-3xl">
                <LoadingState label="Loading conversation..." rows={3} />
              </div>
            ) : messages.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28 }}
                className="mx-auto my-auto flex w-full max-w-2xl flex-col items-center justify-center py-4 text-center"
              >
                <AuthCompanionOrb size="lg" mood={orbMood} lookX={orbLookX} />

                <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--primary)]/35 bg-[var(--surface)]/80 px-3 py-0.5 font-[family-name:var(--font-outfit)] text-[11px] font-bold tracking-widest text-[#2563eb] dark:border-white/[0.12] dark:bg-white/[0.05] dark:text-[#8db9f0]">
                  LUNA AI
                </span>

                <h3 className="mt-2.5 font-[family-name:var(--font-crimson)] text-[1.65rem] leading-[1.18] font-bold tracking-tight text-[var(--foreground)] sm:text-[2.1rem] dark:text-white">
                  <span className="block">
                    {greeting}, {firstName}
                  </span>
                  <span className="mt-0.5 block">
                    How Can I{" "}
                    <span className="italic font-semibold text-[#2563eb] dark:text-[#8db9f0]">
                      Assist You Today?
                    </span>
                  </span>
                </h3>
                <p className="mt-2 max-w-md font-[family-name:var(--font-ubuntu)] text-xs leading-relaxed text-[var(--muted-foreground)] sm:text-sm">
                  {indexedDocs.length > 0
                    ? "Chat casually or ask grounded questions across your indexed PDFs, DOCX, and Excel files."
                    : "Chat freely like an AI assistant, or upload PDFs, DOCX, and Excel files for cited document answers."}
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
                ) : null}
              </motion.div>
            ) : (
              <div className="mx-auto w-full max-w-3xl space-y-6">
                <AnimatePresence initial={false}>
                  {messages.map((msg) => (
                    <ChatMessageItem
                      key={msg.id}
                      message={msg}
                      activeCitations={activeCitations}
                      selectedCitationLabel={selectedCitationLabel}
                      onCitationClick={handleCitationClick}
                      isStreaming={msg.id === streamingMsgId}
                    />
                  ))}
                  {sending && !streamingMsgId ? (
                    <ChatThinkingIndicator
                      key="chat-thinking"
                      hasDocs={indexedDocs.length > 0}
                    />
                  ) : null}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* Animated Query Rewrite & Error Chips */}
          <div className="mx-auto w-full max-w-3xl px-4">
            <AnimatePresence>
              {lastRewrittenQuery ? (
                <motion.div
                  key="rewrite-chip"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-3 py-1.5 text-[11px] text-[var(--foreground)]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--primary-deep)]" />
                    <span className="truncate">
                      <strong>Query Rewritten:</strong> &ldquo;{lastRewrittenQuery}&rdquo;
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLastRewrittenQuery(null)}
                    aria-label="Dismiss rewritten query"
                    className="rounded p-0.5 text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </motion.div>
              ) : null}
            </AnimatePresence>

            {error ? <AlertBanner message={error} className="mb-2 px-3.5 py-2.5" /> : null}
          </div>

          {/* Floating Frosted Glass Composer Dock */}
          <div className="shrink-0 px-4 pb-3.5 pt-1 sm:px-6 sm:pb-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendQuestion();
              }}
              className="mx-auto max-w-3xl rounded-3xl border border-[var(--border)]/90 bg-white/85 p-3 shadow-sm backdrop-blur-xl transition-all focus-within:border-[var(--primary)] focus-within:ring-2 focus-within:ring-[var(--primary)]/20 dark:border-white/[0.11] dark:bg-white/[0.035] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
            >
              <textarea
                ref={textareaRef}
                rows={1}
                value={question}
                onFocus={() => setComposerFocused(true)}
                onBlur={() => setComposerFocused(false)}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendQuestion();
                  }
                }}
                placeholder="Ask Luna a question or chat normally..."
                aria-label="Ask AI question"
                className="max-h-[140px] min-h-[38px] w-full resize-none bg-transparent px-1.5 py-1 font-[family-name:var(--font-ubuntu)] text-sm leading-relaxed text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none dark:text-white"
              />

              <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-[var(--border)]/50 pt-2 dark:border-white/[0.08]">
                <div className="flex items-center gap-2 text-[11px] text-[var(--muted-foreground)]">
                  <button
                    type="button"
                    onClick={() => setScopeOpen(true)}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border)]/75 bg-[var(--surface)]/75 px-2.5 py-0.5 font-[family-name:var(--font-space)] font-medium tracking-wide text-[10px] font-medium text-[var(--foreground)] hover:bg-[var(--surface)] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-white/85 cursor-pointer"
                  >
                    <Filter className="h-2.5 w-2.5 text-[#2563eb] dark:text-[#8db9f0]" />
                    {scopeLabel}
                  </button>
                  <span className="hidden sm:inline">
                    <kbd className="rounded-full border border-[var(--border)] px-1.5 font-[family-name:var(--font-space)] font-medium tracking-wide text-[9.5px] dark:border-white/15">
                      Enter
                    </kbd>{" "}
                    to send ·{" "}
                    <kbd className="rounded-full border border-[var(--border)] px-1.5 font-[family-name:var(--font-space)] font-medium tracking-wide text-[9.5px] dark:border-white/15">
                      Shift+Enter
                    </kbd>{" "}
                    newline
                  </span>
                </div>

                <motion.button
                  type="submit"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  disabled={sending || Boolean(streamingMsgId) || question.trim().length < 2}
                  aria-label="Send question"
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-full px-4 font-[family-name:var(--font-outfit)] text-xs font-semibold transition-all cursor-pointer",
                    "bg-slate-900 text-white hover:bg-slate-800 dark:bg-gradient-to-r dark:from-[#8db9f0] dark:to-[#e9e8f8] dark:text-slate-950",
                    "disabled:cursor-not-allowed disabled:opacity-45"
                  )}
                >
                  <span>
                    {streamingMsgId
                      ? "Luna writing..."
                      : sending
                        ? "Luna thinking..."
                        : "Ask"}
                  </span>
                  <ArrowUp className="h-3.5 w-3.5" />
                </motion.button>
              </div>
            </form>
          </div>
        </section>

        {/* Right Pane: Desktop Source Inspector (auto-shown when sources exist or toggled) */}
        {showDesktopInspector ? (
          <aside className="hidden w-80 min-h-0 shrink-0 border-l border-[var(--border)]/75 bg-[var(--surface)]/30 xl:flex xl:flex-col dark:border-white/[0.08] dark:bg-white/[0.015]">
            <SourceInspectorPanel
              citations={activeCitations}
              selectedLabel={selectedCitationLabel}
              onSelectCitation={(label) => setSelectedCitationLabel(label)}
            />
          </aside>
        ) : null}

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
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)]/45 px-3 py-2.5 text-sm transition-colors hover:border-[var(--primary)]/60"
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
          <div className="h-80">{renderThreadsList("mobile")}</div>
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
    </MotionConfig>
  );
}
