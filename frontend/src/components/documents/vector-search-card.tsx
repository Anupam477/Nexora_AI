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
  ApiError,
  evaluateRetrieval,
  searchVectorChunks,
} from "@/lib/api";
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
 * Hybrid Search (Vector + Keyword + RRF), Reranking toggle, aur Retrieval Evaluation.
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
      setSearchError("Search query kam se kam 2 characters ki honi chahiye.");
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
        err instanceof ApiError
          ? err.message
          : "Retrieval search fail hui. Backend aur GEMINI_API_KEY check karein."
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
      setEvalError(
        err instanceof ApiError
          ? err.message
          : "Retrieval evaluation run nahi ho paayi."
      );
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <Card>
      <CardHeader className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[var(--primary-deep)]" />
            <CardTitle>Advanced RAG Inspector (Hybrid + Eval)</CardTitle>
          </div>
          <Badge
            variant={indexedCount > 0 ? "primary" : "warm"}
            className="font-mono text-[10px]"
          >
            {indexedCount} Indexed Document(s)
          </Badge>
        </div>

        <CardDescription>
          Hybrid Search (pgvector + PostgreSQL full-text RRF), Reranking, aur Hit@K /
          MRR evaluation test karein.
        </CardDescription>

        {/* Mode Switcher Tabs + Rerank Control */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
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
              className="h-8 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs font-semibold text-[var(--foreground)]"
            >
              <option value="hybrid">Hybrid (Vector + Keyword RRF)</option>
              <option value="vector">Vector Only</option>
              <option value="keyword">Keyword Only</option>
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
                  placeholder="e.g., Q4 revenue growth ya INV-2026-884"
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
                      className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/45 p-4"
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="primary" className="font-mono text-[10px]">
                            <FileText className="h-3 w-3" />
                            {match.filename}
                          </Badge>
                          <Badge variant="surface" className="font-mono text-[10px]">
                            {match.sheet_name
                              ? `Sheet: ${match.sheet_name}`
                              : `Page ${match.page_number}`}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" className="font-mono text-[10px]">
                            Vec: {(match.vector_score * 100).toFixed(0)}%
                          </Badge>
                          <Badge variant="outline" className="font-mono text-[10px]">
                            KW: {(match.keyword_score * 100).toFixed(0)}%
                          </Badge>
                          <Badge variant="warm" className="font-mono text-[10px]">
                            Rerank: {(match.rerank_score * 100).toFixed(1)}%
                          </Badge>
                        </div>
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--foreground)]">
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
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/45 p-4">
              <div>
                <p className="text-sm font-semibold text-[var(--foreground)]">
                  Auto-Benchmark on Indexed Documents
                </p>
                <p className="text-xs text-[var(--muted-foreground)]">
                  Indexed chunks se test queries bana kar Hit Rate@5, Precision@5, aur
                  MRR measure karta hai.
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
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)]/70 p-3.5">
                    <span className="font-mono text-[10px] text-[var(--muted-foreground)] uppercase">
                      Hit Rate@{evalResult.top_k}
                    </span>
                    <p className="mt-1 font-[family-name:var(--font-jakarta)] text-2xl font-bold text-[var(--foreground)]">
                      {(evalResult.hit_rate_at_k * 100).toFixed(0)}%
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)]/70 p-3.5">
                    <span className="font-mono text-[10px] text-[var(--muted-foreground)] uppercase">
                      MRR Score
                    </span>
                    <p className="mt-1 font-[family-name:var(--font-jakarta)] text-2xl font-bold text-[var(--foreground)]">
                      {evalResult.mrr.toFixed(2)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)]/70 p-3.5">
                    <span className="font-mono text-[10px] text-[var(--muted-foreground)] uppercase">
                      Precision@{evalResult.top_k}
                    </span>
                    <p className="mt-1 font-[family-name:var(--font-jakarta)] text-2xl font-bold text-[var(--foreground)]">
                      {(evalResult.precision_at_k * 100).toFixed(0)}%
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)]/70 p-3.5">
                    <span className="font-mono text-[10px] text-[var(--muted-foreground)] uppercase">
                      Avg Latency
                    </span>
                    <p className="mt-1 font-[family-name:var(--font-jakarta)] text-2xl font-bold text-[var(--foreground)]">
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
