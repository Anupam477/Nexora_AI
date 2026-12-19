"use client";

import Link from "next/link";
import { Globe2 } from "lucide-react";

import { EnterpriseBeaconGlobe } from "@/components/landing/studio-canvases";
import {
  RollingPillButton,
  ScrollLuminanceHeading,
  StudioCard,
  StudioEyebrow,
} from "@/components/landing/studio-primitives";
import { NexoraLogo } from "@/components/layout/nexora-logo";

/**
 * Dialedweb-inspired Contained Split Global CTA Card (interactive particle globe)
 * followed by a crisp minimalist 2-column enterprise footer.
 */
export function LandingFooter() {
  return (
    <footer className="border-t border-[var(--border)]/65 bg-[var(--background)] pt-12 pb-10 dark:border-white/10 dark:bg-[#020307]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Split Contained Global Card */}
        <StudioCard withGrid className="mb-14 overflow-hidden p-6 sm:p-10">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            {/* Left Action Column */}
            <div className="space-y-5 lg:col-span-6">
              <StudioEyebrow icon={Globe2} label="Ready to Start" />

              <ScrollLuminanceHeading>
                Verify Every Answer With Your Files
              </ScrollLuminanceHeading>

              <p className="max-w-md font-[family-name:var(--font-ubuntu)] text-sm leading-relaxed text-[var(--muted-foreground)] sm:text-base dark:text-white/65">
                Sign up with passwordless 6-digit email OTP, upload PDF, DOCX,
                and Excel workbooks, and query your workspace with instant page
                citations.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <RollingPillButton
                  href="/signup"
                  label="Start With Email OTP"
                  variant="contrast"
                  showLiveDot
                />
                <RollingPillButton
                  href="/login"
                  label="Sign in"
                  variant="glass"
                />
              </div>

              {/* Micro Team & Region Trust Row */}
              <div className="flex flex-wrap items-center gap-3 pt-2 text-xs text-[var(--muted-foreground)] dark:text-white/60">
                <div className="flex -space-x-2">
                  {["AK", "RS", "DW"].map((initials, idx) => (
                    <span
                      key={initials}
                      className={
                        idx === 0
                          ? "flex h-7 w-7 items-center justify-center rounded-full border border-white/80 bg-[#8db9f0] font-[family-name:var(--font-outfit)] text-[10px] font-bold text-slate-950"
                          : idx === 1
                            ? "flex h-7 w-7 items-center justify-center rounded-full border border-white/80 bg-[#e9e8f8] font-[family-name:var(--font-outfit)] text-[10px] font-bold text-slate-900"
                            : "flex h-7 w-7 items-center justify-center rounded-full border border-white/80 bg-[#f5b69e] font-[family-name:var(--font-outfit)] text-[10px] font-bold text-slate-950"
                      }
                    >
                      {initials}
                    </span>
                  ))}
                </div>
                <span className="font-[family-name:var(--font-ubuntu)]">
                  Owner &amp; Member RBAC · Multi-device PWA
                </span>
              </div>
            </div>

            {/* Right Interactive 3D Particle Globe Stage */}
            <div className="relative h-[260px] sm:h-[320px] lg:col-span-6">
              <EnterpriseBeaconGlobe />

              {/* Floating Location Tag 1 */}
              <div className="pointer-events-none absolute top-4 right-2 rounded-2xl border border-[var(--border)]/80 bg-white/85 px-3 py-1.5 backdrop-blur-md shadow-sm sm:right-6 dark:border-white/15 dark:bg-[#0b1120]/80">
                <p className="font-[family-name:var(--font-outfit)] text-[11px] font-bold text-[var(--foreground)] dark:text-white">
                  APAC · India &amp; SG
                </p>
                <p className="font-[family-name:var(--font-bitcount)] text-[9.5px] text-[var(--primary-deep)]">
                  pgvector HNSW Ready
                </p>
              </div>

              {/* Floating Location Tag 2 */}
              <div className="pointer-events-none absolute bottom-4 left-2 rounded-2xl border border-[var(--border)]/80 bg-white/85 px-3 py-1.5 backdrop-blur-md shadow-sm sm:left-6 dark:border-white/15 dark:bg-[#0b1120]/80">
                <p className="font-[family-name:var(--font-outfit)] text-[11px] font-bold text-[var(--foreground)] dark:text-white">
                  Email OTP + JWT
                </p>
                <p className="font-[family-name:var(--font-bitcount)] text-[9.5px] text-[#c2410c] dark:text-[#f5b69e]">
                  Zero Password Risk
                </p>
              </div>
            </div>
          </div>
        </StudioCard>

        {/* Minimalist Footer Grid */}
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3 sm:col-span-2 lg:col-span-2">
            <NexoraLogo href="/" />
            <p className="max-w-sm font-[family-name:var(--font-ubuntu)] text-sm leading-relaxed text-[var(--muted-foreground)] dark:text-white/60">
              Enterprise Retrieval-Augmented Generation platform for accurate,
              permission-aware answers across PDF, DOCX, and Excel files.
            </p>
            <p className="pt-0.5 font-[family-name:var(--font-bitcount)] text-[11px] tracking-wide text-[var(--muted-foreground)]">
              Next.js 16 · FastAPI · PostgreSQL pgvector · Gemini AI
            </p>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-[family-name:var(--font-outfit)] text-xs font-semibold tracking-wider text-[var(--foreground)] uppercase dark:text-white">
              Product
            </h3>
            <ul className="space-y-2 font-[family-name:var(--font-ubuntu)] text-sm text-[var(--muted-foreground)] dark:text-white/60">
              <li>
                <a href="#live-preview" className="hover:text-[var(--foreground)] dark:hover:text-white">
                  Interactive Demo
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-[var(--foreground)] dark:hover:text-white">
                  Architecture
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-[var(--foreground)] dark:hover:text-white">
                  Capabilities
                </a>
              </li>
              <li>
                <a href="#tiers" className="hover:text-[var(--foreground)] dark:hover:text-white">
                  Use Cases
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-[family-name:var(--font-outfit)] text-xs font-semibold tracking-wider text-[var(--foreground)] uppercase dark:text-white">
              Workspace
            </h3>
            <ul className="space-y-2 font-[family-name:var(--font-ubuntu)] text-sm text-[var(--muted-foreground)] dark:text-white/60">
              <li>
                <Link href="/dashboard" className="hover:text-[var(--foreground)] dark:hover:text-white">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link href="/documents" className="hover:text-[var(--foreground)] dark:hover:text-white">
                  Documents
                </Link>
              </li>
              <li>
                <Link href="/chat" className="hover:text-[var(--foreground)] dark:hover:text-white">
                  AI Chat
                </Link>
              </li>
              <li>
                <Link href="/analytics" className="hover:text-[var(--foreground)] dark:hover:text-white">
                  Analytics
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[var(--border)]/75 pt-6 text-xs text-[var(--muted-foreground)] sm:flex-row dark:border-white/10">
          <p className="font-[family-name:var(--font-ubuntu)]">
            &copy; 2026 Nexora AI. Built for Enterprise Document Intelligence.
          </p>
          <p className="font-[family-name:var(--font-bitcount)]">
            Enterprise RAG · PWA Ready
          </p>
        </div>
      </div>
    </footer>
  );
}
