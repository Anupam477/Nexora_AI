"use client";

import { useState } from "react";
import {
  Activity,
  CheckCircle2,
  Database,
  FileText,
  Gauge,
  Search,
  Sparkles,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState, ErrorState } from "@/components/ui/state-views";
import {
  evaluateRetrieval,
  searchVectorChunks,
} from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";
import type {
  EvaluationResponse,
  RetrievedChunkMatch,
  SearchMode,
} from "@/types/document";

interface VectorSearchCardProps {
  indexedCount: number;
}

/**
 * Advanced RAG Inspector:
 * Hybrid Search (Vector + Keyword + RRF), Reranking toggle, and Retrieval Evaluation.
 */
export function VectorSearchCard({ indexedCount }: VectorSearchCardProps) {
  const [activeTab, setActiveTab] = useState<"search" | "eval">("search");
  const [searchMode, setSearchMode] = useState<SearchMode>("hybrid");
  const [useReranking, setUseReranking] = useState(true);

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [matches, setMatches] = useState<RetrievedChunkMatch[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [evaluating, setEvaluating] = useState(false);
  const [evalResult, setEvalResult] = useState<EvaluationResponse | null>(null);
  const [evalError, setEvalError] = useState<string | null>(null);

  const handleSearch = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSearchError("Search query must be at least 2 characters.");
      return;
    }

    setSearching(true);
    setSearchError(null);
    try {
      const res = await searchVectorChunks(
        trimmed,
        5,
        undefined,
        searchMode,
        useReranking
      );
      setMatches(res.matches);
      setHasSearched(true);
    } catch (err) {
      setSearchError(
        getErrorMessage(
          err,
          "Retrieval search failed. Check backend server and GEMINI_API_KEY."
        )
      );
    } finally {
      setSearching(false);
    }
  };

  const handleRunEvaluation = async () => {
    setEvaluating(true);
    setEvalError(null);
    try {
      const report = await evaluateRetrieval({
        searchMode,
        useReranking,
        topK: 5,
      });
      setEvalResult(report);
    } catch (err) {
      setEvalError(getErrorMessage(err, "Failed to run retrieval evaluation."));
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <Card withGrid>
      <CardHeader className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[#2563eb] dark:text-[#8db9f0]" />
            <CardTitle>Advanced RAG Inspector (Hybrid + Eval)</CardTitle>
          </div>
          <Badge
            variant={indexedCount > 0 ? "primary" : "warm"}
            className="font-[family-name:var(--font-bitcount)] text-[10px]"
          >
            {indexedCount} Indexed Document(s)
          </Badge>
        </div>

        <CardDescription>
          Test Hybrid Search (pgvector + PostgreSQL full-text RRF), Reranking, and
          Hit@K / MRR evaluation.
        </CardDescription>

        {/* Mode Switcher Tabs + Rerank Control */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)]/80 pt-3 dark:border-white/[0.08]">
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={activeTab === "search" ? "primary" : "outline"}
              onClick={() => setActiveTab("search")}
            >
              <Search className="h-3.5 w-3.5" />
              Hybrid Search
            </Button>
            <Button
              type="button"
              size="sm"
              variant={activeTab === "eval" ? "primary" : "outline"}
              onClick={() => setActiveTab("eval")}
            >
              <Gauge className="h-3.5 w-3.5" />
              Retrieval Evaluation
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Retrieval mode"
              value={searchMode}
              onChange={(e) => setSearchMode(e.target.value as SearchMode)}
              className="h-8 rounded-full border border-[var(--border)] bg-white/85 px-3 font-[family-name:var(--font-outfit)] text-xs font-semibold text-[var(--foreground)] dark:border-white/[0.12] dark:bg-white/[0.04] dark:text-white"
            >
              <option value="hybrid" className="dark:bg-[#0b0e16]">Hybrid (Vector + Keyword RRF)</option>
              <option value="vector" className="dark:bg-[#0b0e16]">Vector Only</option>
              <option value="keyword" className="dark:bg-[#0b0e16]">Keyword Only</option>
            </select>

            <Button
              type="button"
              size="sm"
              variant={useReranking ? "secondary" : "outline"}
              onClick={() => setUseReranking((prev) => !prev)}
            >
              Reranking: {useReranking ? "ON" : "OFF"}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {activeTab === "search" ? (
          <>
            <form onSubmit={handleSearch} className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g., Q4 revenue growth or INV-2026-884"
                  className="pl-9"
                  aria-label="Advanced retrieval search query"
                />
              </div>
              <Button type="submit" variant="primary" size="md" isLoading={searching}>
                <Sparkles className="h-4 w-4" />
                {searching ? "Searching..." : "Run Search"}
              </Button>
            </form>

            {searchError ? (
              <ErrorState title="Retrieval Search Error" message={searchError} />
            ) : null}

            {hasSearched && !searchError ? (
              matches.length === 0 ? (
                <EmptyState
                  icon={Search}
                  title="No Matching Chunks Found"
                  description="Ensure at least one document is indexed and matches your query."
                />
              ) : (
                <div className="space-y-3">
                  {matches.map((match) => (
                    <div
                      key={match.chunk_id}
                      className="rounded-2xl border border-[var(--border)]/80 bg-white/75 p-4 dark:border-white/[0.08] dark:bg-white/[0.025]"
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="primary" className="font-[family-name:var(--font-bitcount)] text-[10px]">
                            <FileText className="h-3 w-3" />
                            {match.filename}
                          </Badge>
                          <Badge variant="surface" className="font-[family-name:var(--font-bitcount)] text-[10px]">
                            {match.sheet_name
                              ? `Sheet: ${match.sheet_name}`
                              : `Page ${match.page_number}`}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" className="font-[family-name:var(--font-bitcount)] text-[10px]">
                            Vec: {(match.vector_score * 100).toFixed(0)}%
                          </Badge>
                          <Badge variant="outline" className="font-[family-name:var(--font-bitcount)] text-[10px]">
                            KW: {(match.keyword_score * 100).toFixed(0)}%
                          </Badge>
                          <Badge variant="warm" className="font-[family-name:var(--font-bitcount)] text-[10px]">
                            Rerank: {(match.rerank_score * 100).toFixed(1)}%
                          </Badge>
                        </div>
                      </div>
                      <p className="font-[family-name:var(--font-ubuntu)] text-xs leading-relaxed text-[var(--foreground)] dark:text-white/80">
                        {match.content}
                      </p>
                    </div>
                  ))}
                </div>
              )
            ) : null}
          </>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)]/80 bg-white/75 p-4 dark:border-white/[0.08] dark:bg-white/[0.025]">
              <div>
                <p className="font-[family-name:var(--font-outfit)] text-sm font-bold text-[var(--foreground)] dark:text-white">
                  Auto-Benchmark on Indexed Documents
                </p>
                <p className="text-xs text-[var(--muted-foreground)]">
                  Generates test queries from indexed chunks to measure Hit Rate@5,
                  Precision@5, and MRR.
                </p>
              </div>
              <Button
                type="button"
                variant="primary"
                size="md"
                isLoading={evaluating}
                onClick={() => void handleRunEvaluation()}
              >
                <Activity className="h-4 w-4" />
                {evaluating ? "Evaluating..." : "Run Retrieval Eval"}
              </Button>
            </div>

            {evalError ? (
              <ErrorState title="Evaluation Error" message={evalError} />
            ) : null}

            {evalResult ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="rounded-2xl border border-[var(--border)]/80 bg-white/80 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
                    <span className="font-[family-name:var(--font-bitcount)] text-[10px] text-[var(--muted-foreground)] uppercase">
                      Hit Rate@{evalResult.top_k}
                    </span>
                    <p className="mt-1 font-[family-name:var(--font-bitcount)] text-2xl font-semibold text-[var(--foreground)] dark:text-white">
                      {(evalResult.hit_rate_at_k * 100).toFixed(0)}%
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)]/80 bg-white/80 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
                    <span className="font-[family-name:var(--font-bitcount)] text-[10px] text-[var(--muted-foreground)] uppercase">
                      MRR Score
                    </span>
                    <p className="mt-1 font-[family-name:var(--font-bitcount)] text-2xl font-semibold text-[var(--foreground)] dark:text-white">
                      {evalResult.mrr.toFixed(2)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)]/80 bg-white/80 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
                    <span className="font-[family-name:var(--font-bitcount)] text-[10px] text-[var(--muted-foreground)] uppercase">
                      Precision@{evalResult.top_k}
                    </span>
                    <p className="mt-1 font-[family-name:var(--font-bitcount)] text-2xl font-semibold text-[var(--foreground)] dark:text-white">
                      {(evalResult.precision_at_k * 100).toFixed(0)}%
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)]/80 bg-white/80 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
                    <span className="font-[family-name:var(--font-bitcount)] text-[10px] text-[var(--muted-foreground)] uppercase">
                      Avg Latency
                    </span>
                    <p className="mt-1 font-[family-name:var(--font-bitcount)] text-2xl font-semibold text-[var(--foreground)] dark:text-white">
                      {evalResult.avg_latency_ms} ms
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {evalResult.cases.map((c, idx) => (
                    <div
                      key={`${c.expected_document_id}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-[var(--foreground)]">
                          &ldquo;{c.query}&rdquo;
                        </p>
                        <p className="font-mono text-[10px] text-[var(--muted-foreground)]">
                          Top match: {c.top_retrieved_filename ?? "None"} ·{" "}
                          {c.latency_ms} ms
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={c.hit ? "success" : "danger"} className="text-[10px]">
                          {c.hit ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" />
                              Rank #{c.first_relevant_rank}
                            </>
                          ) : (
                            "Missed"
                          )}
                        </Badge>
                        <Badge variant="surface" className="font-mono text-[10px]">
                          RR: {c.reciprocal_rank.toFixed(2)}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
