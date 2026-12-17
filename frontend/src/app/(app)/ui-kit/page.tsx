"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Copy,
  FileText,
  Layers,
  Palette,
  Sparkles,
  Type,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { FormField, Input } from "@/components/ui/input";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/ui/state-views";

const PALETTE = [
  {
    rank: "01 · Primary",
    name: "Sky Periwinkle",
    hex: "#8DB9F0",
    usage: "Primary buttons, active navigation pill, focus rings",
    swatchClass: "bg-[#8db9f0]",
  },
  {
    rank: "02 · Surface",
    name: "Lavender Mist",
    hex: "#E9E8F8",
    usage: "Sidebar backdrop, tinted cards, soft AI chat panels",
    swatchClass: "bg-[#e9e8f8] border border-[var(--border)]",
  },
  {
    rank: "03 · Warm Accent",
    name: "Warm Peach",
    hex: "#F5B69E",
    usage: "Phase badges, citation highlights, warm callouts",
    swatchClass: "bg-[#f5b69e]",
  },
];

type StatePreviewMode = "ready" | "loading" | "empty" | "error";

/** Preserved Phase 2 Design System & UI Components Reference */
export default function UiKitPage() {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [emailSuccess, setEmailSuccess] = useState(false);
  const [stateMode, setStateMode] = useState<StatePreviewMode>("ready");

  const handleCopyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedHex(hex);
      setTimeout(() => setCopiedHex(null), 1500);
    } catch {
      setCopiedHex(hex);
    }
  };

  const handleValidateEmail = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = emailInput.trim();
    if (!trimmed) {
      setEmailError("Email is required.");
      setEmailSuccess(false);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError("Please enter a valid email address (e.g., anupam@nexora.ai).");
      setEmailSuccess(false);
      return;
    }
    setEmailError(undefined);
    setEmailSuccess(true);
  };

  const handleLoadingTest = () => {
    setLoadingDemo(true);
    setTimeout(() => setLoadingDemo(false), 1200);
  };

  return (
    <div className="space-y-6">
      <Card tinted withGrid>
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <Badge variant="primary" className="font-[family-name:var(--font-space)] font-semibold tracking-wide text-[10px]">
              <Layers className="h-3.5 w-3.5" />
              Studio Reference · UI Kit
            </Badge>
            <h2 className="font-[family-name:var(--font-crimson)] text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-[2rem] dark:text-white">
              Nexora AI <span className="italic text-[#2563eb] dark:text-[#8db9f0]">Design System</span> Studio
            </h2>
            <p className="text-sm text-[var(--muted-foreground)]">
              Interactive playground for Nexora AI color hierarchy, typography, reusable
              inputs, modals, and UI states.
            </p>
          </div>
          <Link
            href="/dashboard"
            className={buttonVariants({ variant: "primary", size: "md" })}
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-[var(--primary-deep)]" />
              <CardTitle>Color Hierarchy (Click to Copy)</CardTitle>
            </div>
            <CardDescription>
              User-defined color order paired with accessible Slate contrast tokens
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {PALETTE.map((item) => {
              const copied = copiedHex === item.hex;
              return (
                <button
                  key={item.hex}
                  type="button"
                  onClick={() => void handleCopyHex(item.hex)}
                  className="flex w-full items-center gap-3.5 rounded-2xl border border-[var(--border)] bg-[var(--background)]/70 p-3 text-left transition-colors hover:border-[var(--primary)]"
                >
                  <div
                    className={`h-11 w-11 shrink-0 rounded-xl ${item.swatchClass}`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--foreground)]">
                        {item.name}
                      </span>
                      <Badge variant="surface" className="font-mono text-[10px]">
                        {item.rank}
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[var(--muted-foreground)]">
                      {item.usage}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-lg bg-[var(--surface)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--surface-foreground)]">
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3 opacity-70" />
                        {item.hex}
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Type className="h-4 w-4 text-[#2563eb] dark:text-[#8db9f0]" />
              <CardTitle>Studio 4-Font Typography Scale</CardTitle>
            </div>
            <CardDescription>
              Crimson Text (Editorial Titles), Outfit (Nav &amp; UI), Ubuntu (Body Copy), and Space Grotesk (KPIs &amp; Telemetry)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl border border-[var(--border)]/80 bg-white/75 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.025]">
              <span className="font-[family-name:var(--font-space)] font-semibold tracking-wide text-[10px] text-[var(--muted-foreground)] uppercase">
                Editorial Display · Crimson Text (Regular &amp; Italic)
              </span>
              <p className="mt-1 font-[family-name:var(--font-crimson)] text-2xl font-bold tracking-tight text-[var(--foreground)] dark:text-white">
                Workspace <span className="italic font-semibold text-[#2563eb] dark:text-[#8db9f0]">Intelligence</span> Overview
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)]/80 bg-white/75 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.025]">
              <span className="font-[family-name:var(--font-space)] font-semibold tracking-wide text-[10px] text-[var(--muted-foreground)] uppercase">
                UI Controls &amp; Navigation · Outfit
              </span>
              <p className="mt-1 font-[family-name:var(--font-outfit)] text-lg font-bold tracking-tight text-[var(--foreground)] dark:text-white">
                Enterprise Knowledge Retrieval
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)]/80 bg-white/75 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.025]">
              <span className="font-[family-name:var(--font-space)] font-semibold tracking-wide text-[10px] text-[var(--muted-foreground)] uppercase">
                Body &amp; Excerpts · Ubuntu
              </span>
              <p className="mt-1 font-[family-name:var(--font-ubuntu)] text-sm leading-relaxed text-[var(--muted-foreground)] dark:text-white/70">
                Ask natural questions over PDF, DOCX, and Excel reports with grounded
                answers and verifiable page-level citations.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)]/80 bg-white/75 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.025]">
              <span className="font-[family-name:var(--font-space)] font-semibold tracking-wide text-[10px] text-[var(--muted-foreground)] uppercase">
                Telemetry &amp; Eyebrows · Space Grotesk
              </span>
              <p className="mt-1 font-[family-name:var(--font-space)] font-semibold tracking-wide text-xs text-[var(--foreground)] dark:text-[#8db9f0]">
                98.6% GROUNDED · PGVECTOR HNSW · [S1] PAGE 14
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Interactive Components & Form Validation</CardTitle>
            <CardDescription>
              Test buttons, badges, dialog modal, and input validation error state
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>
                <Sparkles className="h-3.5 w-3.5" />
                Open Modal
              </Button>
              <Button
                variant="secondary"
                size="sm"
                isLoading={loadingDemo}
                onClick={handleLoadingTest}
              >
                {loadingDemo ? "Running..." : "Test Loader"}
              </Button>
              <Button variant="warm" size="sm" onClick={() => setStateMode("error")}>
                Preview Error
              </Button>
              <Button variant="outline" size="sm" onClick={() => setStateMode("empty")}>
                Preview Empty
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              <Badge variant="primary">Primary</Badge>
              <Badge variant="surface">Surface</Badge>
              <Badge variant="warm">Warm Accent</Badge>
              <Badge variant="success">Ready</Badge>
              <Badge variant="danger">Failed</Badge>
              <Badge variant="outline">Outline</Badge>
            </div>

            <form
              onSubmit={handleValidateEmail}
              className="space-y-3 border-t border-[var(--border)] pt-4"
            >
              <FormField
                id="demo-email"
                label="Form Input Validation Check"
                hint="Submit an empty or invalid email to preview the validation error state."
                error={emailError}
              >
                <div className="flex gap-2">
                  <Input
                    id="demo-email"
                    value={emailInput}
                    onChange={(event) => {
                      setEmailInput(event.target.value);
                      if (emailError) setEmailError(undefined);
                      if (emailSuccess) setEmailSuccess(false);
                    }}
                    hasError={Boolean(emailError)}
                    placeholder="name@company.com"
                  />
                  <Button type="submit" variant="primary" size="md">
                    Validate
                  </Button>
                </div>
              </FormField>
              {emailSuccess ? (
                <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  Valid email format confirmed!
                </p>
              ) : null}
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Reusable UI State Views</CardTitle>
              <CardDescription>
                Loading, Empty, and Error states reused across every workspace module
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(["ready", "loading", "empty", "error"] as const).map((mode) => (
                <Button
                  key={mode}
                  type="button"
                  size="sm"
                  variant={stateMode === mode ? "primary" : "outline"}
                  onClick={() => setStateMode(mode)}
                  className="capitalize"
                >
                  {mode}
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            {stateMode === "loading" ? <LoadingState rows={2} /> : null}
            {stateMode === "empty" ? (
              <EmptyState
                icon={FileText}
                title="No Documents Indexed Yet"
                description="Upload PDF, DOCX, and Excel files in the Documents workspace to see them listed here."
                actionLabel="Reset Preview"
                onAction={() => setStateMode("ready")}
              />
            ) : null}
            {stateMode === "error" ? (
              <ErrorState
                title="Sample Upload Validation Error"
                message="Unsupported file format (.exe). Only PDF, DOCX, and XLSX are allowed."
                onRetry={() => setStateMode("ready")}
              />
            ) : null}
            {stateMode === "ready" ? (
              <div className="rounded-2xl border border-[var(--border)]/80 bg-white/75 p-5 dark:border-white/[0.08] dark:bg-white/[0.025]">
                <p className="font-[family-name:var(--font-outfit)] text-sm font-bold text-[var(--foreground)] dark:text-white">
                  Studio Foundation Ready
                </p>
                <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                  Click the buttons above (`Loading`, `Empty`, `Error`) to preview all
                  reusable states live.
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Reusable Nexora Dialog"
        description="This accessible modal supports the Escape key, backdrop click, and keyboard focus styling."
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--muted-foreground)]">
            This Dialog component is reused for Document Permissions, Delete Confirmation,
            and Citation Preview modals.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Close
            </Button>
            <Button variant="primary" onClick={() => setModalOpen(false)}>
              Got It
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
