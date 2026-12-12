import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { NexoraLogo } from "@/components/layout/nexora-logo";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

/** CTA Banner + Enterprise Footer with working section and app links */
export function LandingFooter() {
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface)]/45">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        {/* Bottom CTA Strip */}
        <div className="mb-12 flex flex-col items-start justify-between gap-6 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-xs sm:flex-row sm:items-center sm:p-8">
          <div className="space-y-1.5">
            <h2 className="font-[family-name:var(--font-jakarta)] text-xl font-bold text-[var(--foreground)] sm:text-2xl">
              Ready to Explore the Nexora AI Workspace?
            </h2>
            <p className="text-sm text-[var(--muted-foreground)]">
              Inspect the UI Foundation, test Light/Dark modes, and verify live FastAPI +
              pgvector system health.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/status"
              className={buttonVariants({ variant: "outline", size: "md", className: "rounded-full px-5" })}
            >
              System Health
            </Link>
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "primary", size: "md", className: "rounded-full px-5" })}
            >
              Open Workspace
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
            <div className="flex flex-wrap gap-1.5 pt-1">
              {["Next.js 16", "FastAPI", "pgvector", "Gemini AI"].map((tech) => (
                <Badge key={tech} variant="surface" className="font-mono text-[10px]">
                  {tech}
                </Badge>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-mono text-xs font-semibold tracking-wider text-[var(--foreground)] uppercase">
              Product
            </h3>
            <ul className="space-y-2 text-sm text-[var(--muted-foreground)]">
              <li>
                <a href="#features" className="hover:text-[var(--foreground)]">
                  Features
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-[var(--foreground)]">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#tiers" className="hover:text-[var(--foreground)]">
                  Deployment Tiers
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
                <Link href="/status" className="hover:text-[var(--foreground)]">
                  System Status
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
