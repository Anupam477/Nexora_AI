"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { NexoraLogo } from "@/components/layout/nexora-logo";
import { buttonVariants } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";

const LANDING_LINKS = [
  { label: "Features", href: "#features" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Security", href: "#challenge" },
  { label: "Deployment", href: "#tiers" },
];

/** Editorial sticky navigation bar for Nexora AI landing page */
export function LandingNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)]/80 bg-white/85 dark:bg-[#0b0f1a]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <NexoraLogo href="/" />

        <nav
          aria-label="Landing page sections"
          className="hidden items-center gap-8 md:flex"
        >
          {LANDING_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-[13.5px] font-medium text-[var(--muted-foreground)] transition-colors hover:text-[var(--foreground)]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <ThemeToggle />
          <Link
            href="/status"
            className="hidden rounded-full px-3 py-1.5 text-xs font-medium text-[var(--muted-foreground)] transition-colors hover:bg-[var(--surface)]/70 hover:text-[var(--foreground)] lg:inline-flex"
          >
            Status
          </Link>
          {isAuthenticated ? (
            <Link
              href="/dashboard"
              className={cn(
                buttonVariants({ variant: "primary", size: "sm" }),
                "rounded-full px-4 font-semibold"
              )}
            >
              Open Workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--surface)]"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 font-mono text-[11px] font-semibold tracking-wider text-slate-900 uppercase shadow-2xs transition-all hover:border-[var(--primary)] hover:bg-[var(--surface)]/65 dark:border-[var(--border)] dark:bg-[var(--card)] dark:text-[var(--foreground)] dark:hover:border-[var(--primary)]"
              >
                Get Started
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Controls */}
        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)]"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div className="overflow-hidden border-t border-[var(--border)] bg-[var(--card)] md:hidden">
          <div className="flex flex-col gap-2 px-4 py-4">
            {LANDING_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface)]"
              >
                {link.label}
              </a>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-[var(--border)] pt-3">
              <Link
                href="/status"
                onClick={() => setMobileOpen(false)}
                className={buttonVariants({ variant: "outline", size: "md" })}
              >
                System Status
              </Link>
              {isAuthenticated ? (
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className={buttonVariants({ variant: "primary", size: "md" })}
                >
                  Open Workspace
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className={buttonVariants({ variant: "outline", size: "md" })}
                  >
                    Login
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setMobileOpen(false)}
                    className={buttonVariants({ variant: "primary", size: "md" })}
                  >
                    Create Free Account
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
