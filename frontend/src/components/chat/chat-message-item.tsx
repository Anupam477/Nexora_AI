"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  Copy,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

import { AuthCompanionOrb } from "@/components/auth/auth-companion-orb";
import { ChatMarkdown } from "@/components/chat/chat-markdown";
import { Badge } from "@/components/ui/badge";
import { getDocumentFileIcon } from "@/lib/document-ui";
import { cn } from "@/lib/utils";
import type { ChatMessage, CitationItem } from "@/types/chat";

/** Filter displayed citations to labels actually referenced in the message text when present. */
export function getDisplayCitations(msg: ChatMessage): CitationItem[] {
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

interface ChatMessageItemProps {
  message: ChatMessage;
  activeCitations: CitationItem[];
  selectedCitationLabel: string | null;
  onCitationClick: (msg: ChatMessage, label: string) => void;
  isStreaming?: boolean;
}

/** Animated User Bubble or Editorial Grounded AI Response Card */
export function ChatMessageItem({
  message,
  activeCitations,
  selectedCitationLabel,
  onCitationClick,
  isStreaming = false,
}: ChatMessageItemProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (isUser) {
    return (
      <motion.div
        layout="position"
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className="flex justify-end"
      >
        <div className="max-w-[85%] rounded-2xl rounded-tr-sm border border-[var(--primary)]/35 bg-gradient-to-br from-[var(--primary)]/22 via-[var(--primary)]/16 to-[var(--surface)]/70 px-4 py-2.5 text-[14px] leading-relaxed text-[var(--foreground)] shadow-xs sm:max-w-[72%]">
          <div className="whitespace-pre-wrap">{message.content}</div>
        </div>
      </motion.div>
    );
  }

  const displayCitations = getDisplayCitations(message);
  const validLabels = new Set(displayCitations.map((c) => c.citation_label));

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      className="group flex items-start gap-3 sm:gap-3.5"
    >
      {/* Clean Login-Style Companion Orb Avatar */}
      <div className="shrink-0">
        <AuthCompanionOrb size="sm" mood={isStreaming ? "typing" : "idle"} />
      </div>

      {/* Editorial Assistant Response Surface */}
      <div className="min-w-0 flex-1 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-[family-name:var(--font-outfit)] text-xs font-bold tracking-wide text-[var(--foreground)] dark:text-white">
              LUNA
            </span>
            {isStreaming ? (
              <Badge
                variant="primary"
                className="gap-1.5 px-2 py-0 font-[family-name:var(--font-space)] font-semibold tracking-wide text-[9.5px]"
              >
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#2563eb] dark:bg-[#8db9f0]" />
                Responding
              </Badge>
            ) : (
              <Badge
                variant={
                  message.is_grounded
                    ? "success"
                    : message.model_name === "rag-guardrail"
                      ? "warm"
                      : "primary"
                }
                className="gap-1 px-2 py-0 font-[family-name:var(--font-space)] font-semibold tracking-wide text-[9.5px]"
              >
                {message.is_grounded ? (
                  <>
                    <CheckCircle2 className="h-2.5 w-2.5" />
                    Document Grounded
                  </>
                ) : message.model_name === "rag-guardrail" ? (
                  <>
                    <ShieldAlert className="h-2.5 w-2.5" />
                    Out of Context
                  </>
                ) : (
                  <>
                    <Sparkles className="h-2.5 w-2.5" />
                    General AI
                  </>
                )}
              </Badge>
            )}
            {!isStreaming && message.latency_ms !== null ? (
              <span className="font-[family-name:var(--font-space)] font-semibold tracking-wide text-[10px] text-[var(--muted-foreground)]">
                {(message.latency_ms / 1000).toFixed(2)}s
              </span>
            ) : null}
          </div>

          {!isStreaming ? (
            <button
              type="button"
              onClick={() => void handleCopy()}
              title="Copy answer"
              aria-label="Copy AI response"
              className="inline-flex items-center gap-1 rounded-lg border border-transparent px-2 py-1 text-[11px] font-medium text-[var(--muted-foreground)] transition-all hover:border-[var(--border)] hover:bg-[var(--surface)]/70 hover:text-[var(--foreground)] cursor-pointer sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          ) : null}
        </div>

        <div className="rounded-3xl border border-[var(--border)]/75 bg-white/80 px-4 py-3.5 text-[var(--foreground)] dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-white/90">
          <ChatMarkdown
            content={message.content}
            validLabels={validLabels}
            onCitationClick={(label) => onCitationClick(message, label)}
          />
          {isStreaming ? (
            <span
              aria-hidden="true"
              className="mt-1 inline-block h-3.5 w-1.5 animate-pulse rounded-full bg-[#2563eb] align-middle dark:bg-[#8db9f0]"
            />
          ) : null}

          {!isStreaming && displayCitations.length > 0 ? (
            <div className="mt-3.5 border-t border-[var(--border)]/60 pt-2.5 dark:border-white/[0.08]">
              <p className="mb-2 font-[family-name:var(--font-space)] font-semibold tracking-wide text-[10px] font-medium tracking-wider text-[var(--muted-foreground)] uppercase">
                Verified Sources ({displayCitations.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {displayCitations.map((cit) => {
                  const isSelected =
                    selectedCitationLabel === cit.citation_label &&
                    activeCitations.some(
                      (c) =>
                        c.document_id === cit.document_id &&
                        c.chunk_index === cit.chunk_index
                    );
                  const CitIcon = getDocumentFileIcon(cit.file_type);
                  return (
                    <motion.button
                      key={`${message.id}-${cit.citation_label}-${cit.chunk_index}`}
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => onCitationClick(message, cit.citation_label)}
                      className={cn(
                        "inline-flex max-w-full items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-left text-[11px] transition-all cursor-pointer",
                        isSelected
                          ? "border-[var(--primary)] bg-[var(--primary)]/20 text-[var(--foreground)] shadow-xs ring-1 ring-[var(--primary)]/35"
                          : "border-[var(--border)] bg-[var(--card)]/90 text-[var(--foreground)] hover:border-[var(--primary)]/70 hover:bg-[var(--card)]"
                      )}
                    >
                      <span className="rounded bg-[var(--primary)]/20 px-1 py-0.5 font-mono text-[10px] font-bold text-[var(--primary-deep)]">
                        {cit.citation_label}
                      </span>
                      <CitIcon className="h-3 w-3 shrink-0 text-[var(--primary-deep)]" />
                      <span className="max-w-[165px] truncate font-medium">
                        {cit.filename}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-[var(--muted-foreground)]">
                        · {cit.sheet_name ? cit.sheet_name : `p.${cit.page_number}`}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </motion.div>
  );
}

const DOC_THINKING_STAGES = [
  "Luna thinking...",
  "Understanding your question...",
  "Checking relevant context...",
  "Writing your answer...",
];

const GENERAL_THINKING_STAGES = [
  "Luna thinking...",
  "Understanding your question...",
  "Writing your reply...",
];

/** Clean animated Luna thinking indicator with cycling orb expressions */
export function ChatThinkingIndicator({ hasDocs = true }: { hasDocs?: boolean }) {
  const [stageIdx, setStageIdx] = useState(0);
  const stages = hasDocs ? DOC_THINKING_STAGES : GENERAL_THINKING_STAGES;

  useEffect(() => {
    const timer = setInterval(() => {
      setStageIdx((prev) => (prev + 1) % stages.length);
    }, 1500);
    return () => clearInterval(timer);
  }, [stages.length]);

  const activeStage = stages[stageIdx % stages.length];

  return (
    <motion.div
      data-testid="chat-thinking-indicator"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2 }}
      className="flex items-start gap-3 sm:gap-3.5"
    >
      <div className="shrink-0">
        <AuthCompanionOrb size="sm" mood="thinking" />
      </div>

      <div className="min-w-0 space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="font-[family-name:var(--font-outfit)] text-xs font-bold tracking-wide text-[var(--foreground)] dark:text-white">
            LUNA
          </span>
          <span className="font-[family-name:var(--font-space)] text-[10px] font-medium tracking-wide text-[#2563eb] dark:text-[#8db9f0]">
            Thinking
          </span>
        </div>

        <div className="inline-flex items-center gap-2.5 rounded-2xl border border-[var(--primary)]/35 bg-[var(--surface)]/55 px-4 py-2.5 dark:border-white/[0.1] dark:bg-white/[0.04]">
          <div className="flex items-center gap-1">
            {[0, 1, 2].map((dot) => (
              <motion.span
                key={dot}
                animate={{ y: [0, -3.5, 0], opacity: [0.45, 1, 0.45] }}
                transition={{
                  duration: 0.9,
                  repeat: Infinity,
                  delay: dot * 0.16,
                  ease: "easeInOut",
                }}
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  dot === 2 ? "bg-[var(--warm)]" : "bg-[var(--primary)]"
                )}
              />
            ))}
          </div>

          <div className="min-w-[165px] overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.p
                key={activeStage}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="font-[family-name:var(--font-ubuntu)] text-xs font-medium text-[var(--muted-foreground)] dark:text-white/75"
              >
                {activeStage}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
