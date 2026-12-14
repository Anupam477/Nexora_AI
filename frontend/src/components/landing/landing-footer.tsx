import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { NexoraLogo } from "@/components/layout/nexora-logo";
import { buttonVariants } from "@/components/ui/button";

/** CTA Banner + Enterprise Footer with working section and app links */
export function LandingFooter() {
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface)]/45">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        {/* Bottom CTA Strip */}
        <div className="relative mb-12 overflow-hidden rounded-3xl border border-[var(--border)] bg-gradient-to-br from-[#E9E8F8]/65 via-[var(--card)] to-[#F5B69E]/25 p-6 shadow-[0_14px_40px_-24px_rgba(37,79,141,0.28)] sm:flex sm:items-center sm:justify-between sm:gap-8 sm:p-9 dark:from-[#192642]/80 dark:via-[var(--card)] dark:to-[#2b1e21]/55">
          <div className="relative z-10 max-w-xl space-y-2">
            <h2 className="font-[family-name:var(--font-jakarta)] text-xl font-bold tracking-tight text-[var(--foreground)] sm:text-2xl">
              Bring verifiable AI answers to your private documents.
            </h2>
            <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
              Upload PDF, DOCX, and Excel workbooks to query your workspace with
              scoped permissions and clickable page citations.
            </p>
          </div>
          <div className="relative z-10 mt-5 flex flex-wrap items-center gap-3 sm:mt-0 sm:shrink-0">
            <Link
              href="/login"
              className={buttonVariants({ variant: "outline", size: "md", className: "rounded-full px-5" })}
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className={buttonVariants({ variant: "primary", size: "md", className: "rounded-full px-6" })}
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Footer Links Grid */}
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3 sm:col-span-2 lg:col-span-2">
            <NexoraLogo href="/" />
            <p className="max-w-sm text-sm leading-relaxed text-[var(--muted-foreground)]">
              Enterprise Retrieval-Augmented Generation platform for accurate,
              permission-aware answers across PDF, DOCX, and Excel files.
            </p>
            <p className="pt-0.5 font-mono text-[11px] tracking-wide text-[var(--muted-foreground)]">
              Next.js 16 · FastAPI · PostgreSQL pgvector · Gemini AI
            </p>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-mono text-xs font-semibold tracking-wider text-[var(--foreground)] uppercase">
              Product
            </h3>
            <ul className="space-y-2 text-sm text-[var(--muted-foreground)]">
              <li>
                <a href="#live-preview" className="hover:text-[var(--foreground)]">
                  Interactive Demo
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-[var(--foreground)]">
                  Capabilities
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-[var(--foreground)]">
                  Architecture
                </a>
              </li>
              <li>
                <a href="#tiers" className="hover:text-[var(--foreground)]">
                  Editions
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-mono text-xs font-semibold tracking-wider text-[var(--foreground)] uppercase">
              Workspace
            </h3>
            <ul className="space-y-2 text-sm text-[var(--muted-foreground)]">
              <li>
                <Link href="/dashboard" className="hover:text-[var(--foreground)]">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link href="/documents" className="hover:text-[var(--foreground)]">
                  Documents
                </Link>
              </li>
              <li>
                <Link href="/chat" className="hover:text-[var(--foreground)]">
                  AI Chat
                </Link>
              </li>
              <li>
                <Link href="/analytics" className="hover:text-[var(--foreground)]">
                  Analytics
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[var(--border)] pt-6 text-xs text-[var(--muted-foreground)] sm:flex-row">
          <p>&copy; 2026 Nexora AI. Built for Enterprise Document Intelligence.</p>
          <p className="font-mono">Enterprise RAG · PWA Ready</p>
        </div>
      </div>
    </footer>
  );
}
